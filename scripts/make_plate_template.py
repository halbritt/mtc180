#!/usr/bin/env python3
"""Write cad/assets/h2s_hf_petg_basic_4color.3mf, the Bambu Studio project that carries the print settings.

`cad/print_remaining_plate.star` passes this file to Cadpole's `export(..., template=)`, so the exported plate
opens in Bambu Studio with the printer, process and four filaments already set.

The settings are Bambu Studio's own system presets, flattened and written by Bambu Studio's command line, with
the values in PROCESS_SETTINGS on top. The printer and filament presets are stock:

    printer   Bambu Lab H2S 0.4 nozzle, High Flow hotend (the printer reported nozzle HH01, 0.4 mm)
    process   0.24mm Standard @BBL H2S
    filament  in AMS order: black Bambu PETG Matte, then blue, yellow and orange Bambu PETG Basic

The file keeps its first name, from when all four were PETG Basic. The two presets print alike on this nozzle
(245 C, 21 mm3/s); PETG Matte is denser, 1.37 against 1.25 g/cm3.

Run it with a Python that can import the bambu-studio-ai skill's package (its .venv works):

    ~/git/bambu-studio-ai/.venv/bin/python scripts/make_plate_template.py

Environment: BAMBU_STUDIO_ROOT is the unpacked Bambu Studio AppImage (bin/bambu-studio and resources/profiles);
BAMBU_STUDIO_AI is the bambu-studio-ai checkout.
"""
import json
import os
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
OUT = REPO / "cad" / "assets" / "h2s_hf_petg_basic_4color.3mf"
STUDIO_ROOT = Path(os.environ.get("BAMBU_STUDIO_ROOT", Path.home() / ".cache/bambu-bow-job/studio/squashfs-root"))
SKILL = Path(os.environ.get("BAMBU_STUDIO_AI", Path.home() / "git/bambu-studio-ai"))

MACHINE = "Bambu Lab H2S 0.4 nozzle"
PROCESS = "0.24mm Standard @BBL H2S"
# AMS slots 1-4 as the printer reported them on 2026-11-30: (preset, colour). Slot 1 held red PETG Basic until then.
FILAMENTS = [("Bambu PETG Matte @BBL H2S", "#000000"), ("Bambu PETG Basic @BBL H2S", "#0086D6"),
             ("Bambu PETG Basic @BBL H2S", "#FCE300"), ("Bambu PETG Basic @BBL H2S", "#FF671F")]

# Every process value this plate depends on, and why. Some equal the stock preset; the script works out which
# ones differ and records only those as edits.
PROCESS_SETTINGS = {
    # One colour group at a time: 3 filament changes for the plate instead of one or more on every layer.
    "print_sequence": "by object",
    # Bambu Studio has no prime tower in by-object mode; purging goes to the chute.
    "enable_prime_tower": "0",
    # 4 x 0.45 mm = the 1.8 mm solid shell the stress analysis assumes; the arm was printed with 4 walls too.
    "wall_loops": "4",
    # 15% is the analysed density; the analysis treats the core as a uniform soft solid, not as a pattern.
    # Cubic is a 3D pattern like gyroid but made of straight lines: the plate slices 38 min shorter with it.
    "sparse_infill_pattern": "cubic",
    "sparse_infill_density": "15%",
    # Stock layer height for this nozzle's fastest Bambu profile. 0.28 mm would save 18 min more and 0.20 mm
    # costs 28 min; 0.24 keeps the layers better fused than 0.28.
    "layer_height": "0.24",
    # Arachne walls, as the README's plates specify; here they also slice 4 min shorter than classic.
    "wall_generator": "arachne",
    # 5 x 0.24 = 1.2 mm top and 0.2 + 3 x 0.24 = 0.92 mm bottom skins.
    "top_shell_layers": "5",
    "bottom_shell_layers": "4",
    # The parts are designed to print without support.
    "enable_support": "0",
}

# Project-level values that live outside the three presets.
PROJECT_VALUES = {"curr_bed_type": "Textured PEI Plate"}


def cube_stl(path, size=10.0):
    """A 10 mm cube: the command line needs a model to write a project around."""
    s = size
    v = [(0, 0, 0), (s, 0, 0), (s, s, 0), (0, s, 0), (0, 0, s), (s, 0, s), (s, s, s), (0, s, s)]
    faces = [(0, 2, 1), (0, 3, 2), (4, 5, 6), (4, 6, 7), (0, 1, 5), (0, 5, 4),
             (1, 2, 6), (1, 6, 5), (2, 3, 7), (2, 7, 6), (3, 0, 4), (3, 4, 7)]
    lines = ["solid cube"]
    for a, b, c in faces:
        lines += ["facet normal 0 0 0", "outer loop"]
        lines += ["vertex %g %g %g" % v[i] for i in (a, b, c)]
        lines += ["endloop", "endfacet"]
    lines.append("endsolid cube")
    Path(path).write_text("\n".join(lines) + "\n")


def main():
    sys.path.insert(0, str(SKILL / "scripts"))
    from bambu_studio_ai.slicing.profiles import ProfileLibrary

    lib = ProfileLibrary(STUDIO_ROOT / "resources" / "profiles")
    machine = lib.flatten("machine", MACHINE)
    machine["nozzle_volume_type"] = ["High Flow"]
    process = lib.flatten("process", PROCESS)
    stock = dict(process)
    process.update(PROCESS_SETTINGS)
    process.update(PROJECT_VALUES)

    env = dict(os.environ, LD_LIBRARY_PATH=str(STUDIO_ROOT / "bin"), LC_ALL="C")
    with tempfile.TemporaryDirectory(prefix="mtc180-template-") as tmp:
        tmp = Path(tmp)
        (tmp / "machine.json").write_text(json.dumps(machine))
        (tmp / "process.json").write_text(json.dumps(process))
        names = []
        for i, (preset, colour) in enumerate(FILAMENTS, 1):
            (tmp / f"filament{i}.json").write_text(json.dumps(dict(lib.flatten("filament", preset), filament_colour=[colour])))
            names.append(str(tmp / f"filament{i}.json"))
        cube_stl(tmp / "cube.stl")
        done = subprocess.run(
            [str(STUDIO_ROOT / "bin" / "bambu-studio"), "--debug", "1",
             "--load-settings", f"{tmp / 'machine.json'};{tmp / 'process.json'}",
             "--load-filaments", ";".join(names),
             "--outputdir", str(tmp), "--export-3mf", "template.3mf", str(tmp / "cube.stl")],
            cwd=tmp, env=env, capture_output=True, text=True, timeout=300)
        made = tmp / "template.3mf"
        if not made.is_file():
            raise SystemExit("Bambu Studio wrote no project:\n" + done.stdout[-2000:] + done.stderr[-2000:])

        # Name the changed keys the way Bambu Studio does when it saves a project, so the app shows them as
        # edits to the stock presets: [process, filament 1..N, printer].
        with zipfile.ZipFile(made) as src:
            members = {n: src.read(n) for n in src.namelist()}
        settings = json.loads(members["Metadata/project_settings.config"])
        # Compare against what Bambu Studio wrote for an untouched preset key, so a value the stock preset
        # leaves to the program default (enable_support) is not listed as an edit.
        edited = sorted(k for k, v in PROCESS_SETTINGS.items() if k in stock and stock[k] != v)
        diff = [";".join(edited)] + [""] * len(FILAMENTS) + [""]
        settings["different_settings_to_system"] = diff
        for key, value in {**PROCESS_SETTINGS, **PROJECT_VALUES}.items():
            if settings.get(key) != value:
                raise SystemExit(f"Bambu Studio wrote {key}={settings.get(key)!r}, expected {value!r}")
        if settings.get("nozzle_volume_type") != ["High Flow"]:
            raise SystemExit(f"nozzle_volume_type is {settings.get('nozzle_volume_type')!r}")
        members["Metadata/project_settings.config"] = json.dumps(settings, indent=4).encode()

        OUT.parent.mkdir(parents=True, exist_ok=True)
        with zipfile.ZipFile(OUT, "w", zipfile.ZIP_DEFLATED) as dst:
            for name in sorted(members):
                # A fixed timestamp keeps the file byte-stable when the settings have not changed.
                info = zipfile.ZipInfo(name, date_time=(2026, 1, 1, 0, 0, 0))
                info.compress_type = zipfile.ZIP_DEFLATED
                dst.writestr(info, members[name])
    print(f"wrote {OUT.relative_to(REPO)}: {len(settings)} settings, Bambu Studio {settings.get('version')}")
    print("process edits:", diff[0])


if __name__ == "__main__":
    main()
