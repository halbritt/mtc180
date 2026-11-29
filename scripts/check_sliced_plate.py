#!/usr/bin/env python3
"""Check a sliced Bambu plate (.gcode.3mf) against what cad/print_remaining_plate.star promises, and print its totals.

    python3 scripts/check_sliced_plate.py exports/mtc180_remaining_plate_h2s.gcode.3mf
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
    "filament_colour": "#D6001C;#0086D6;#FCE300;#FF671F",
    "filament_settings_id": ";".join(['"Bambu PETG Basic @BBL H2S"'] * 4),
    "filament_max_volumetric_speed": "21,21,21,21",
}
# Print order of the colour groups and the three changes between them, as AMS slot numbers.
EXPECT_SLOTS = [2, 3, 4, 1]


def main(path):
    with zipfile.ZipFile(path) as archive:
        gcode = archive.read("Metadata/plate_1.gcode").decode("utf-8", "replace")
    header = dict(re.findall(r"^; ([a-z0-9_]+) = (.*)$", gcode, re.MULTILINE))
    bad = [f"{k}: {header.get(k)!r}, expected {v!r}" for k, v in EXPECT.items() if header.get(k) != v]
    loads = [int(s) + 1 for s in re.findall(r"^M620 S(\d+)A", gcode, re.MULTILINE)]
    if loads != EXPECT_SLOTS:
        bad.append(f"filament loads in order {loads}, expected {EXPECT_SLOTS}")
    time = re.search(r"total estimated time: (.+)", gcode).group(1).strip()
    grams = [float(g) for g in re.search(r"total filament weight \[g\] : (.+)", gcode).group(1).split(",")]
    layers = re.search(r"total layer number: (\d+)", gcode).group(1)
    print(f"{path}: {time}, {sum(grams):.1f} g "
          f"(red {grams[0]:.1f}, blue {grams[1]:.1f}, yellow {grams[2]:.1f}, orange {grams[3]:.1f}), "
          f"{len(loads) - 1} filament changes, {layers} layers over the four objects")
    if bad:
        raise SystemExit("sliced plate does not match:\n  " + "\n  ".join(bad))
    print("settings and print order match")


if __name__ == "__main__":
    main(sys.argv[1])
