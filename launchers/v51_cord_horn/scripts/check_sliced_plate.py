#!/usr/bin/env python3
"""Check a sliced Bambu plate (.gcode.3mf) against the settings the plate models promise, and print its totals.

    python3 launchers/v51_cord_horn/scripts/check_sliced_plate.py launchers/v51_cord_horn/exports/mtc180_remaining_plate_h2s.gcode.3mf
    python3 launchers/v51_cord_horn/scripts/check_sliced_plate.py --slots 2 launchers/v51_cord_horn/exports/mtc180_spacers_h2s.gcode.3mf
    python3 launchers/v51_cord_horn/scripts/check_sliced_plate.py --slots 1 --colours '#009639' --brim launchers/v51_cord_horn/exports/mtc180_throwing_arm_h2s.gcode.3mf

--slots gives the AMS slots in the order the plate loads them. The default is the remaining-parts plate's.
--colours gives the colour each of those slots must carry, in the same order, where a part's design colour is not
the template's (the green arm prints as filament 1, whose template colour is red).
--brim requires a brim, printed on the first layer only.
"""
import re
import sys
import zipfile

EXPECT = {
    "printer_settings_id": "Bambu Lab H2S 0.4 nozzle",
    "nozzle_volume_type": "High Flow",
    "print_settings_id": "0.24mm Standard @BBL H2S",
    "print_sequence": "by object",
    "enable_prime_tower": "0",
    "layer_height": "0.24",
    "wall_loops": "4",
    "wall_generator": "arachne",
    "sparse_infill_density": "15%",
    "sparse_infill_pattern": "cubic",
    "top_shell_layers": "5",
    "bottom_shell_layers": "4",
    "enable_support": "0",
    "curr_bed_type": "Textured PEI Plate",
}
# The template's four filaments, AMS slots 1-4. A project lists filaments only up to the highest slot it uses,
# and gives a slot it does not use a placeholder colour.
FILAMENT = '"Bambu PETG Basic @BBL H2S"'
COLOURS = ["#D6001C", "#0086D6", "#FCE300", "#FF671F"]
# Names of the parts' design colours: the template's four, and the arm's green.
NAMES = {"#D6001C": "red", "#0086D6": "blue", "#FCE300": "yellow", "#FF671F": "orange", "#009639": "green"}
MAX_FLOW = "21"
# Print order of the remaining-parts plate's colour groups and the three changes between them, as AMS slot numbers.
DEFAULT_SLOTS = [2, 3, 4, 1]


def brim_layers(gcode):
    """Heights of the layers that print a brim."""
    heights, z = set(), None
    for line in gcode.splitlines():
        if line.startswith("; Z_HEIGHT:"):
            z = line.split(":", 1)[1].strip()
        elif line.strip() == "; FEATURE: Brim":
            heights.add(z)
    return sorted(heights)


def main(path, expect_slots, expect_colours=None, expect_brim=False):
    with zipfile.ZipFile(path) as archive:
        gcode = archive.read("Metadata/plate_1.gcode").decode("utf-8", "replace")
    header = dict(re.findall(r"^; ([a-z0-9_]+) = (.*)$", gcode, re.MULTILINE))
    bad = [f"{k}: {header.get(k)!r}, expected {v!r}" for k, v in EXPECT.items() if header.get(k) != v]
    brims = brim_layers(gcode)
    if expect_brim and brims != [header.get("initial_layer_print_height")]:
        bad.append(f"brim on layers at {brims}, expected the first layer only")
    loads = [int(s) + 1 for s in re.findall(r"^M620 S(\d+)A", gcode, re.MULTILINE)]
    colours = header.get("filament_colour", "").split(";")
    want = dict(enumerate(COLOURS, 1))
    want.update(expect_colours or {})
    for slot in sorted(set(expect_slots)):
        got = colours[slot - 1] if slot <= len(colours) else None
        if got != want[slot]:
            bad.append(f"filament {slot} is {got!r}, expected {NAMES.get(want[slot], '')} {want[slot]!r}")
    for key, want, sep in (("filament_settings_id", FILAMENT, ";"), ("filament_max_volumetric_speed", MAX_FLOW, ",")):
        got = header.get(key, "").split(sep)
        if len(got) != len(colours) or any(g != want for g in got):
            bad.append(f"{key}: {header.get(key)!r}, expected {want!r} for each of {len(colours)} filaments")
    if loads != expect_slots:
        bad.append(f"filament loads in order {loads}, expected {expect_slots}")
    time = re.search(r"total estimated time: (.+)", gcode).group(1).strip()
    grams = [float(g) for g in re.search(r"total filament weight \[g\] : (.+)", gcode).group(1).split(",")]
    layers = re.search(r"total layer number: (\d+)", gcode).group(1)
    used = sorted(set(loads))
    split = ", ".join(f"{NAMES.get(colours[s - 1], colours[s - 1])} {g:.1f}" for s, g in zip(used, grams)) if len(used) == len(grams) else str(grams)
    print(f"{path}: {time}, {sum(grams):.1f} g ({split}), "
          f"{len(loads) - 1} filament changes, {layers} layers over {len(loads)} object(s)"
          + (", with a brim" if brims else ""))
    if bad:
        raise SystemExit("sliced plate does not match:\n  " + "\n  ".join(bad))
    print("settings and print order match")


if __name__ == "__main__":
    args = sys.argv[1:]
    slots, colours, brim = DEFAULT_SLOTS, None, False
    while args[:1] in (["--slots"], ["--colours"], ["--brim"]):
        if args[0] == "--brim":
            brim, args = True, args[1:]
            continue
        if args[0] == "--slots":
            slots = [int(s) for s in args[1].split(",")]
        else:
            colours = args[1].split(",")
        args = args[2:]
    main(args[0], slots, dict(zip(dict.fromkeys(slots), colours)) if colours else None, brim)
