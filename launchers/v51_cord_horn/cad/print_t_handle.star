# Bambu Lab H2S plate of the red T-handle for the trigger string (2026-12-03), alone, from AMS slot 1. It lies flat,
# crossbar along Y, in the middle of the bed.
# Printer, process and filament settings come from assets/h2s_hf_petg_basic_4color.3mf (scripts/make_plate_template.py).
load("pull_handle.star", "build_t_handle", "verify_t_handle_print", "verify_t_handle_string_path", "t_handle_tip_x")

SLOT_RED = 1
BED_X = 340.0
BED_Y = 320.0


def place_handle(prefix="red"):
    return build_t_handle(name=prefix + "_t_raw").translate((BED_X / 2.0 - t_handle_tip_x() / 2.0, BED_Y / 2.0, 0.0),
                                                             name=prefix + "_t_handle")


PROJECT = "mtc180_t_handle_h2s.3mf"
export(build_t_handle(), "mtc180_t_handle.stl", tolerance=0.01)
export([place_handle()], PROJECT, flavor=flavor.bambu, plate="MTC-180 v5.1 Red: T-Handle for the Trigger String (H2S)",
       name="red_t_handle", extruder=SLOT_RED, template=asset("h2s_hf_petg_basic_4color.3mf"), tolerance=0.01)
plate_images(PROJECT, background="studio")


def verify_plate():
    h = place_handle(prefix="chk")
    lo, hi = h.bbox()
    assert_true(lo[0] >= 3.0 and lo[1] >= 3.0 and hi[0] <= BED_X - 3.0 and hi[1] <= BED_Y - 3.0 and abs(lo[2]) < 0.01,
                msg="the T-handle leaves the 3 mm bed margin or is off the bed: %s .. %s" % (lo, hi))
    return hi[0] - lo[0]


test("the T-handle prints lying flat: one solid, no overhang past 45 degrees, 64 mm across and 13 mm thick", verify_t_handle_print)
test("the string runs clear from the knot pocket to the stem's tip, and the pocket holds a knot", verify_t_handle_string_path)
test("red plate: the T-handle sits on the bed inside the 3 mm margin", verify_plate)
