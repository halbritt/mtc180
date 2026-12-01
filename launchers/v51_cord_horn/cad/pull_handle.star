# The rear pull handle: the 32 x 8.4 mm toggle on the end of the trigger string, red PETG.
# Printed by print_remaining_plate.star (with every other part but the arm) and print_colour_plates.star (alone).

HANDLE_LEN = 32.0
HANDLE_W = 8.4
HANDLE_CHAMFER = 1.8
HANDLE_CORD_D = 3.4


def build_pull_handle(name="mtc180_pull_handle"):
    # The assembly's rear pull handle (a 32 x 8.4 mm toggle) as a part that prints lying down: a square bar with
    # every long edge chamfered 45 degrees (no overhang past 45) and a vertical hole for the trigger string.
    w, c = HANDLE_W, HANDLE_CHAMFER
    section = sketch(YZ, name=name + "_sk").polygon([
        (c, 0.0), (w - c, 0.0), (w, c), (w, w - c), (w - c, w), (c, w), (0.0, w - c), (0.0, c),
    ])
    bar = extrude(section, HANDLE_LEN, name=name + "_bar")
    hole = cylinder(HANDLE_CORD_D / 2.0, w + 0.4, at=(HANDLE_LEN / 2.0, w / 2.0, -0.2), name=name + "_cord_hole")
    handle = subtract([bar, hole], kernel=kernel.mesh, name=name)
    handle.material(preset=preset.petg_glossy, color="#D6001C", roughness=0.34)
    return handle
