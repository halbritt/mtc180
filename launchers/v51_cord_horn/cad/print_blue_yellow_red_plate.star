# Bambu Lab H2S plate of every blue, yellow and red MTC-180 v5.1 part, printed by object: one colour at a time,
# so the plate costs 2 filament changes instead of one or more per layer. The arm (print_throwing_arm.star) and the
# coupler (print_coupler.star) have plates of their own.
#
# Each colour is ONE object, printed to full height before the next starts. Bambu Studio only accepts that sequence
# when the convex hulls of the objects stay `extruder_clearance_max_radius` (81 mm on the H2S) apart, so the six
# spacers print inside the stanchions' windows, within the blue hull, and the yellow and red parts sit in the
# right-hand corners.
#
#   blue   #0086D6, slot 2 -> both stanchions, the stop sleeve and the six spacers
#   yellow #FCE300, slot 3 -> cord roller, gravity sear and bolt E's roller
#   red    #D6001C, slot 1 -> pull handle and trigger-string guide
# Printer, process and filament settings come from assets/h2s_hf_petg_basic_4color.3mf (scripts/make_plate_template.py).
load("stanchion_trigger.star", "build_stanchion_cheek", "build_trigger_and_rollers", "build_guide_roller")
load("spacers.star", "build_spacer", "ARM_SPACER_D", "ARM_SPACER_T", "SEAR_SPACER_D", "SEAR_SPACER_T", "COUNT_EACH")
load("pull_handle.star", "build_pull_handle", "build_string_guide")

SLOT_RED = 1
SLOT_BLUE = 2
SLOT_YELLOW = 3

BED_X = 340.0
BED_Y = 320.0
BY_OBJECT_CLEARANCE = 81.0   # Bambu Lab H2S 0.4 nozzle: extruder_clearance_max_radius
TALLEST_BY_OBJECT = 33.0     # extruder_clearance_height_to_rod: taller objects may only print last

# Blue: the stanchions base to base with both towers at the left edge, as on the remaining-parts plate, so their
# shared hull is an arrowhead that leaves the right-hand corners free. All positions are bed coordinates in mm.
CHEEK_X = 162.0
CHEEK_MID_Y = 164.0
CHEEK_GAP = 4.0
SLEEVE_AT = (148.44, 229.27)   # incentre of the pocket between the upper cheek's slope and the hull's diagonal
# The arm spacers in the upper stanchion's middle window (x 78..124, y 178..222), the sear spacers at the mirror
# image in the lower one's.
ARM_SPACERS_AT = [(87.0, 187.0), (102.0, 187.0), (95.0, 201.0)]
SEAR_SPACERS_AT = [(x, 2.0 * CHEEK_MID_Y - y) for x, y in ARM_SPACERS_AT]
# Yellow in the top right-hand corner, red in the bottom right-hand corner.
SEAR_AT = (284.0, 303.5)       # sear spans x 230..304.8, y 297.6..315; its tab stands 31 mm tall
ROLLER_AT = (316.0, 305.2)
GUIDE_ROLLER_AT = (330.0, 290.0)
HANDLE_AT = (300.0, 4.0)       # handle spans x 300..332, y 4..12.4
STRING_GUIDE_AT = (316.0, 26.0)   # string guide spans x 300..332, y 20..32


def place_parts(prefix="mtc180"):
    cheek_l = build_stanchion_cheek(side=1, name=prefix + "_stl_raw").translate(
        (CHEEK_X, CHEEK_MID_Y + CHEEK_GAP / 2.0, 0.0), name=prefix + "_stanchion_left")
    cheek_r = build_stanchion_cheek(side=-1, name=prefix + "_str_raw").rotate(180.0, axis=(0.0, 0.0, 1.0)).translate(
        (CHEEK_X, CHEEK_MID_Y - CHEEK_GAP / 2.0, 0.0), name=prefix + "_stanchion_right")
    stop_sl, roller, pawl = build_trigger_and_rollers(prefix=prefix + "_kit")
    sleeve = stop_sl.translate((SLEEVE_AT[0], SLEEVE_AT[1], 0.0), name=prefix + "_stop_sleeve")
    blue = [cheek_l, cheek_r, sleeve]
    for i in range(COUNT_EACH):
        ax, ay = ARM_SPACERS_AT[i]
        sx, sy = SEAR_SPACERS_AT[i]
        blue.append(build_spacer(ARM_SPACER_D, ARM_SPACER_T, prefix + "_arm_sp_raw_%d" % i).translate(
            (ax, ay, 0.0), name=prefix + "_arm_spacer_%d" % (i + 1)))
        blue.append(build_spacer(SEAR_SPACER_D, SEAR_SPACER_T, prefix + "_sear_sp_raw_%d" % i).translate(
            (sx, sy, 0.0), name=prefix + "_sear_spacer_%d" % (i + 1)))
    roller_pl = roller.translate((ROLLER_AT[0], ROLLER_AT[1], 0.0), name=prefix + "_cord_roller")
    sear = pawl.translate((SEAR_AT[0], SEAR_AT[1], 0.0), name=prefix + "_gravity_sear")
    handle = build_pull_handle(name=prefix + "_handle_raw").translate(
        (HANDLE_AT[0], HANDLE_AT[1], 0.0), name=prefix + "_pull_handle")
    guide_roller = build_guide_roller(prefix=prefix + "_gr").translate(
        (GUIDE_ROLLER_AT[0], GUIDE_ROLLER_AT[1], 0.0), name=prefix + "_guide_roller")
    string_guide = build_string_guide(name=prefix + "_sg_raw").translate(
        (STRING_GUIDE_AT[0], STRING_GUIDE_AT[1], 0.0), name=prefix + "_string_guide")
    return {"blue": blue, "yellow": [roller_pl, sear, guide_roller], "red": [handle, string_guide]}


groups = place_parts()
PROJECT = "mtc180_blue_yellow_red_h2s.3mf"
PLATE = "MTC-180 v5.1 Blue, Yellow and Red Parts, By Object (H2S)"
TEMPLATE = asset("h2s_hf_petg_basic_4color.3mf")

# One export() per colour: each call is one Bambu object, and Bambu prints objects one at a time.
export(groups["blue"], PROJECT, flavor=flavor.bambu, plate=PLATE, name="blue_stanchions_sleeve_and_spacers",
       extruder=SLOT_BLUE, template=TEMPLATE, tolerance=0.01)
export(groups["yellow"], PROJECT, flavor=flavor.bambu, plate=PLATE, name="yellow_rollers_and_sear",
       extruder=SLOT_YELLOW, template=TEMPLATE, tolerance=0.01)
export(groups["red"], PROJECT, flavor=flavor.bambu, plate=PLATE, name="red_handle_and_string_guide",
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
    # Two stanchions, the stop sleeve and three spacers of each kind; two rollers and the sear; the handle and
    # the string guide.
    counts = {n: len(g[n]) for n in COLOURS}
    assert_true(counts == {"blue": 3 + 2 * COUNT_EACH, "yellow": 3, "red": 2}, msg="parts per colour: %s" % counts)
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


test("every blue, yellow and red part is solid, prints without support, sits inside the H2S bed and keeps 3 mm from the others", verify_parts_print_and_fit)
test("the three colour objects keep Bambu's 81 mm by-object clearance between their hulls", verify_by_object_clearance)
