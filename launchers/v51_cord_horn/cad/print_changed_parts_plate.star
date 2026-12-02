# Bambu Lab H2S plate of the parts that changed after the first test shots (2026-12-02), printed by object: one
# colour at a time, 2 filament changes. Everything else from the first build is reused as it is: the arm, the
# coupler, the stop sleeve, the cord roller, the six spacers and the pull handle.
#
#   blue   #0086D6, slot 2 -> both stanchions, third version: cord roller (bolt B) 3 mm lower, bolt E 3.5 mm lower
#   yellow #FCE300, slot 3 -> gravity sear with the deeper nose and the push-down tab, and bolt E's roller
#   red    #D6001C, slot 1 -> trigger-string guide
#
# Each colour is ONE object, printed to full height before the next starts. Bambu Studio only accepts that sequence
# when the objects' convex hulls stay `extruder_clearance_max_radius` (81 mm on the H2S) apart, so the yellow and
# red parts sit in the right-hand corners, clear of the stanchions' arrowhead hull.
# Printer, process and filament settings come from assets/h2s_hf_petg_basic_4color.3mf (scripts/make_plate_template.py).
load("stanchion_trigger.star", "build_stanchion_cheek", "build_trigger_and_rollers", "build_guide_roller")
load("pull_handle.star", "build_string_guide")

SLOT_RED = 1
SLOT_BLUE = 2
SLOT_YELLOW = 3

BED_X = 340.0
BED_Y = 320.0
BY_OBJECT_CLEARANCE = 81.0   # Bambu Lab H2S 0.4 nozzle: extruder_clearance_max_radius
TALLEST_BY_OBJECT = 33.0     # extruder_clearance_height_to_rod: taller objects may only print last

# Bed coordinates in mm. The stanchions base to base with both towers at the left edge, as on the other plates.
CHEEK_X = 162.0
CHEEK_MID_Y = 164.0
CHEEK_GAP = 4.0
SEAR_AT = (284.0, 303.5)          # sear spans x 230..304.8, y 297.6..315; its tab stands 31 mm tall
GUIDE_ROLLER_AT = (318.0, 306.0)
STRING_GUIDE_AT = (316.0, 10.0)   # string guide spans x 300..332, y 4..16


def place_parts(prefix="mtc180"):
    cheek_l = build_stanchion_cheek(side=1, name=prefix + "_stl_raw").translate(
        (CHEEK_X, CHEEK_MID_Y + CHEEK_GAP / 2.0, 0.0), name=prefix + "_stanchion_left")
    cheek_r = build_stanchion_cheek(side=-1, name=prefix + "_str_raw").rotate(180.0, axis=(0.0, 0.0, 1.0)).translate(
        (CHEEK_X, CHEEK_MID_Y - CHEEK_GAP / 2.0, 0.0), name=prefix + "_stanchion_right")
    _sleeve, _roller, pawl = build_trigger_and_rollers(prefix=prefix + "_kit")
    sear = pawl.translate((SEAR_AT[0], SEAR_AT[1], 0.0), name=prefix + "_gravity_sear")
    guide_roller = build_guide_roller(prefix=prefix + "_gr").translate(
        (GUIDE_ROLLER_AT[0], GUIDE_ROLLER_AT[1], 0.0), name=prefix + "_guide_roller")
    string_guide = build_string_guide(name=prefix + "_sg_raw").translate(
        (STRING_GUIDE_AT[0], STRING_GUIDE_AT[1], 0.0), name=prefix + "_string_guide")
    return {"blue": [cheek_l, cheek_r], "yellow": [sear, guide_roller], "red": [string_guide]}


groups = place_parts()
PROJECT = "mtc180_changed_parts_h2s.3mf"
PLATE = "MTC-180 v5.1 Changed Parts after the First Shots, By Object (H2S)"
TEMPLATE = asset("h2s_hf_petg_basic_4color.3mf")

# One export() per colour: each call is one Bambu object, and Bambu prints objects one at a time.
export(groups["blue"], PROJECT, flavor=flavor.bambu, plate=PLATE, name="blue_stanchions",
       extruder=SLOT_BLUE, template=TEMPLATE, tolerance=0.01)
export(groups["yellow"], PROJECT, flavor=flavor.bambu, plate=PLATE, name="yellow_sear_and_guide_roller",
       extruder=SLOT_YELLOW, template=TEMPLATE, tolerance=0.01)
export(groups["red"], PROJECT, flavor=flavor.bambu, plate=PLATE, name="red_string_guide",
       extruder=SLOT_RED, template=TEMPLATE, tolerance=0.01)
plate_images(PROJECT, background="studio")

COLOURS = ["blue", "yellow", "red"]


def verify_parts_print_and_fit():
    g = place_parts(prefix="chk")
    parts = g["blue"] + g["yellow"] + g["red"]
    for p in parts:
        assert_solid(p)
        assert_printable(p, printer="bambu_h2s", nozzle=0.4, layer_height=0.24, max_overhang=46)
        lo, hi = p.bbox()
        assert_true(lo[0] >= 3.0 and lo[1] >= 3.0 and hi[0] <= BED_X - 3.0 and hi[1] <= BED_Y - 3.0 and abs(lo[2]) < 0.01,
                    msg="%s leaves the 3 mm bed margin or is off the bed: %s .. %s" % (p.name, lo, hi))
        assert_true(hi[2] - lo[2] < TALLEST_BY_OBJECT,
                    msg="%s is %s mm tall; by-object printing needs every object under %s mm" % (p.name, hi[2] - lo[2], TALLEST_BY_OBJECT))
    for i in range(len(parts)):
        for j in range(i + 1, len(parts)):
            c = distance(parts[i], parts[j])
            assert_true(not c.overlap and c.distance >= 3.0,
                        msg="%s and %s are %s mm apart on the plate" % (parts[i].name, parts[j].name, c.distance))
    counts = {n: len(g[n]) for n in COLOURS}
    assert_true(counts == {"blue": 2, "yellow": 2, "red": 1}, msg="parts per colour: %s" % counts)
    return counts


def verify_by_object_clearance():
    # Bambu Studio grows each object's convex hull by half the clearance and refuses any overlap, so the hulls
    # themselves must stay a full clearance apart. Every part stands on the bed, so the 3D hulls measure the same
    # gap as their plan outlines.
    g = place_parts(prefix="hul")
    hulls = [hull(g[n], name="hull_" + n) for n in COLOURS]
    gaps = {}
    for i in range(len(hulls)):
        for j in range(i + 1, len(hulls)):
            c = distance(hulls[i], hulls[j])
            assert_true(c.distance >= BY_OBJECT_CLEARANCE + 1.0,
                        msg="%s and %s hulls are %s mm apart; by-object printing needs %s mm" % (COLOURS[i], COLOURS[j], c.distance, BY_OBJECT_CLEARANCE))
            gaps[COLOURS[i] + "-" + COLOURS[j]] = c.distance
    return gaps


test("the changed parts are solid, print without support, sit inside the H2S bed and keep 3 mm apart", verify_parts_print_and_fit)
test("the three colour objects keep Bambu's 81 mm by-object clearance between their hulls", verify_by_object_clearance)
