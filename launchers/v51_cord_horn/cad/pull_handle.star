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


# The trigger-string guide: a red fairlead screwed to the board behind the stanchions, right of the arm, so the
# string from the roller on bolt E to the handle runs clear of the cocked arm and the ball. Two #6 screws.
GUIDE_BASE_L = 32.0
GUIDE_W = 12.0
GUIDE_BASE_T = 4.0
GUIDE_POST_L = 10.0
GUIDE_H = 14.0
GUIDE_HOLE_Z = 9.0         # string height above the board
GUIDE_HOLE_D = 3.0
GUIDE_FLARE_D = 5.6        # the hole opens out to this at both faces, so the string never runs on a sharp edge
GUIDE_FLARE_LEN = 2.0
GUIDE_SCREW_D = 3.8        # #6 screw clearance
GUIDE_SCREW_X = 11.0


def _teardrop(sk, cy, cz, r):
    # Hole outline for a horizontal hole: a circle with a 45-degree point on top, so it prints without support.
    s = r * 0.7071
    return sk.polygon([
        (cy, cz + r * 1.414), (cy + s, cz + s), (cy + r, cz), (cy + s, cz - s),
        (cy, cz - r), (cy - s, cz - s), (cy - r, cz), (cy - s, cz + s),
    ])


def build_string_guide(name="mtc180_string_guide"):
    # Prints standing on its base. Local frame: X along the string, Z up from the board, centred on the post.
    base = box(GUIDE_BASE_L, GUIDE_W, GUIDE_BASE_T, at=(-GUIDE_BASE_L / 2.0, -GUIDE_W / 2.0, 0.0), name=name + "_base")
    post = box(GUIDE_POST_L, GUIDE_W, GUIDE_H, at=(-GUIDE_POST_L / 2.0, -GUIDE_W / 2.0, 0.0), name=name + "_post")
    h0, h1 = -GUIDE_POST_L / 2.0 - 0.2, GUIDE_POST_L / 2.0 + 0.2
    f0, f1 = -GUIDE_POST_L / 2.0 + GUIDE_FLARE_LEN, GUIDE_POST_L / 2.0 - GUIDE_FLARE_LEN
    rh, rf = GUIDE_HOLE_D / 2.0, GUIDE_FLARE_D / 2.0
    bore = extrude(_teardrop(sketch(YZ.offset(h0), name=name + "_bore_sk"), 0.0, GUIDE_HOLE_Z, rh), h1 - h0, name=name + "_bore")
    flare_a = loft([_teardrop(sketch(YZ.offset(h0), name=name + "_fa0"), 0.0, GUIDE_HOLE_Z, rf + 0.2),
                    _teardrop(sketch(YZ.offset(f0), name=name + "_fa1"), 0.0, GUIDE_HOLE_Z, rh)], ruled=True, name=name + "_flare_a")
    flare_b = loft([_teardrop(sketch(YZ.offset(f1), name=name + "_fb0"), 0.0, GUIDE_HOLE_Z, rh),
                    _teardrop(sketch(YZ.offset(h1), name=name + "_fb1"), 0.0, GUIDE_HOLE_Z, rf + 0.2)], ruled=True, name=name + "_flare_b")
    screws = [cylinder(GUIDE_SCREW_D / 2.0, GUIDE_BASE_T + 0.4, at=(sx, 0.0, -0.2), name=name + "_screw_%d" % i)
              for i, sx in enumerate([-GUIDE_SCREW_X, GUIDE_SCREW_X])]
    guide = subtract([union([base, post], kernel=kernel.mesh, name=name + "_u"), bore, flare_a, flare_b] + screws,
                     kernel=kernel.mesh, name=name)
    guide.material(preset=preset.petg_glossy, color="#D6001C", roughness=0.34)
    return guide
