# Bambu Lab H2S plate, all red PETG Basic (2026-12-02): the printed toggle for the drive cord at the coupler
# (cord_toggle.star) and two trigger-string guides (pull_handle.star). One object, so the parts print together layer
# by layer from one AMS slot; the build script sets it solid (100% infill) for the toggle's sake.
# Printer, process and filament settings come from assets/h2s_hf_petg_basic_4color.3mf (scripts/make_plate_template.py).
load("cord_toggle.star", "build_cord_toggle", "verify_toggle_strength", "verify_toggle_print", "TOGGLE_W")
load("pull_handle.star", "build_string_guide", "GUIDE_BASE_L", "GUIDE_W")

SLOT_RED = 1
BED_X = 340.0
BED_Y = 320.0
GAP = 5.0       # between the parts on the bed

# The toggle in the middle of the bed, a string guide either side of it, all lying along X.
TOGGLE_AT = (BED_X / 2.0, BED_Y / 2.0)
GUIDE_DY = TOGGLE_W / 2.0 + GAP + GUIDE_W / 2.0


def place_parts(prefix="red"):
    toggle = build_cord_toggle(name=prefix + "_toggle_raw").translate((TOGGLE_AT[0], TOGGLE_AT[1], 0.0), name=prefix + "_cord_toggle")
    guides = [build_string_guide(name=prefix + "_sg_raw_%d" % i).translate((TOGGLE_AT[0], TOGGLE_AT[1] + s * GUIDE_DY, 0.0),
                                                                           name=prefix + "_string_guide_%d" % (i + 1))
              for i, s in enumerate([-1.0, 1.0])]
    return [toggle] + guides


PROJECT = "mtc180_toggle_guides_h2s.3mf"
export(build_cord_toggle(), "mtc180_cord_toggle.stl", tolerance=0.01)
export(place_parts(), PROJECT, flavor=flavor.bambu, plate="MTC-180 v5.1 Red: Cord Toggle and Two String Guides (H2S)",
       name="red_cord_toggle_and_string_guides", extruder=SLOT_RED, template=asset("h2s_hf_petg_basic_4color.3mf"), tolerance=0.01)
plate_images(PROJECT, background="studio")


def verify_plate():
    parts = place_parts(prefix="chk")
    for p in parts:
        assert_solid(p)
        assert_printable(p, printer="bambu_h2s", nozzle=0.4, layer_height=0.24, max_overhang=46)
        lo, hi = p.bbox()
        assert_true(lo[0] >= 3.0 and lo[1] >= 3.0 and hi[0] <= BED_X - 3.0 and hi[1] <= BED_Y - 3.0 and abs(lo[2]) < 0.01,
                    msg="%s leaves the 3 mm bed margin or is off the bed: %s .. %s" % (p.name, lo, hi))
    for i in range(len(parts)):
        for j in range(i + 1, len(parts)):
            c = distance(parts[i], parts[j])
            assert_true(not c.overlap and c.distance >= 3.0, msg="%s and %s are %s mm apart" % (parts[i].name, parts[j].name, c.distance))
    return len(parts)


test("the cord toggle prints lying on its flat face: one solid, no overhang past 45 degrees, 32 mm long", verify_toggle_print)
test("the toggle's groove carries the 440 N full-energy cord peak across the eye's mouth", verify_toggle_strength)
test("red plate: the toggle and two string guides, solid, printable and at least 3 mm apart on the bed", verify_plate)
