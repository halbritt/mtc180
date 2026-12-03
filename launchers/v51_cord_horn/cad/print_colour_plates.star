# Bambu Lab H2S plates of every MTC-180 v5.1 part but the arm and the coupler, one plate per colour, so each prints
# from a single AMS slot with no filament change:
#   blue   #0086D6, slot 2 -> both stanchions, the stop sleeve and the six spacers
#   yellow #FCE300, slot 3 -> cord roller, gravity sear and bolt E's roller
#   red    #D6001C, slot 1 -> T-handle and trigger-string guide
# The arm (print_throwing_arm.star) and the coupler (print_coupler.star) have plates of their own.
# Printer, process and filament settings come from assets/h2s_hf_petg_basic_4color.3mf (scripts/make_plate_template.py).
load("stanchion_trigger.star", "build_stanchion_cheek", "build_trigger_and_rollers", "build_guide_roller")
load("spacers.star", "build_spacer", "ARM_SPACER_D", "ARM_SPACER_T", "SEAR_SPACER_D", "SEAR_SPACER_T", "COUNT_EACH")
load("pull_handle.star", "build_t_handle", "build_string_guide", "t_handle_tip_x")

SLOT_RED = 1
SLOT_BLUE = 2
SLOT_YELLOW = 3

BED_X = 340.0
BED_Y = 320.0

# Blue: the stanchions base to base as on the stanchions-alone plate (x 62..278, y 10..310), the stop sleeve and
# the spacers in the strip to their right. All positions are bed coordinates in mm.
CHEEK_X = 220.0
CHEEK_MID_Y = 160.0
CHEEK_GAP = 4.0
SLEEVE_AT = (310.0, 220.0)
ARM_SPACER_X = 300.0
SEAR_SPACER_X = 322.0
SPACER_Y0 = 140.0
SPACER_PITCH = 16.0

# Yellow: the sear and the roller side by side in the middle of the bed.
SEAR_CENTRE = (170.0, 160.0)
ROLLER_AT = (170.0, 190.0)
GUIDE_ROLLER_AT = (195.0, 190.0)
STRING_GUIDE_AT = (170.0, 185.0)
T_HANDLE_Y = 130.0               # the T-handle's crossbar centre: it spans y 98..162, clear of the string guide


def place_blue(prefix="mtc180"):
    left = build_stanchion_cheek(side=1, name=prefix + "_stl_raw").translate(
        (CHEEK_X, CHEEK_MID_Y + CHEEK_GAP / 2.0, 0.0), name=prefix + "_stanchion_left")
    right = build_stanchion_cheek(side=-1, name=prefix + "_str_raw").rotate(180.0, axis=(0.0, 0.0, 1.0)).translate(
        (CHEEK_X, CHEEK_MID_Y - CHEEK_GAP / 2.0, 0.0), name=prefix + "_stanchion_right")
    stop_sl, _roller, _pawl = build_trigger_and_rollers(prefix=prefix + "_blue")
    sleeve = stop_sl.translate((SLEEVE_AT[0], SLEEVE_AT[1], 0.0), name=prefix + "_stop_sleeve")
    parts = [left, right, sleeve]
    for i in range(COUNT_EACH):
        y = SPACER_Y0 + i * SPACER_PITCH
        parts.append(build_spacer(ARM_SPACER_D, ARM_SPACER_T, prefix + "_arm_sp_raw_%d" % i).translate(
            (ARM_SPACER_X, y, 0.0), name=prefix + "_arm_spacer_%d" % (i + 1)))
        parts.append(build_spacer(SEAR_SPACER_D, SEAR_SPACER_T, prefix + "_sear_sp_raw_%d" % i).translate(
            (SEAR_SPACER_X, y, 0.0), name=prefix + "_sear_spacer_%d" % (i + 1)))
    return parts


def place_yellow(prefix="mtc180"):
    _sleeve, roller, pawl = build_trigger_and_rollers(prefix=prefix + "_yellow")
    lo, hi = pawl.bbox()
    sear = pawl.translate((SEAR_CENTRE[0] - (lo[0] + hi[0]) / 2.0, SEAR_CENTRE[1] - (lo[1] + hi[1]) / 2.0, 0.0),
                          name=prefix + "_gravity_sear")
    roller_pl = roller.translate((ROLLER_AT[0], ROLLER_AT[1], 0.0), name=prefix + "_cord_roller")
    guide_roller = build_guide_roller(prefix=prefix + "_gr").translate(
        (GUIDE_ROLLER_AT[0], GUIDE_ROLLER_AT[1], 0.0), name=prefix + "_guide_roller")
    return [roller_pl, sear, guide_roller]


def place_red(prefix="mtc180"):
    handle = build_t_handle(name=prefix + "_handle_raw").translate(
        (BED_X / 2.0 - t_handle_tip_x() / 2.0, T_HANDLE_Y, 0.0), name=prefix + "_t_handle")
    string_guide = build_string_guide(name=prefix + "_sg_raw").translate(
        (STRING_GUIDE_AT[0], STRING_GUIDE_AT[1], 0.0), name=prefix + "_string_guide")
    return [handle, string_guide]


TEMPLATE = asset("h2s_hf_petg_basic_4color.3mf")
PLATES = [
    # (project, plate title, Bambu object name, slot, parts)
    ("mtc180_blue_parts_h2s.3mf", "MTC-180 v5.1 Blue: Stanchions, Stop Sleeve and Spacers (H2S)",
     "blue_stanchions_sleeve_and_spacers", SLOT_BLUE, place_blue()),
    ("mtc180_yellow_parts_h2s.3mf", "MTC-180 v5.1 Yellow: Rollers and Sear (H2S)",
     "yellow_rollers_and_sear", SLOT_YELLOW, place_yellow()),
    ("mtc180_red_handle_h2s.3mf", "MTC-180 v5.1 Red: T-Handle and String Guide (H2S)",
     "red_handle_and_string_guide", SLOT_RED, place_red()),
]
for project, title, obj, slot, parts in PLATES:
    # One export() is one Bambu object: every part of a plate prints together, layer by layer.
    export(parts, project, flavor=flavor.bambu, plate=title, name=obj, extruder=slot, template=TEMPLATE, tolerance=0.01)
    plate_images(project, background="studio")


def verify_colour_plates():
    plates = {"blue": place_blue(prefix="chkb"), "yellow": place_yellow(prefix="chky"), "red": place_red(prefix="chkr")}
    counts = {}
    for colour, parts in plates.items():
        for p in parts:
            assert_solid(p)
            assert_printable(p, printer="bambu_h2s", nozzle=0.4, layer_height=0.24, max_overhang=46)
            lo, hi = p.bbox()
            assert_true(lo[0] >= 3.0 and lo[1] >= 3.0 and hi[0] <= BED_X - 3.0 and hi[1] <= BED_Y - 3.0 and abs(lo[2]) < 0.01,
                        msg="%s leaves the 3 mm bed margin or is off the bed: %s .. %s" % (p.name, lo, hi))
        for i in range(len(parts)):
            for j in range(i + 1, len(parts)):
                c = distance(parts[i], parts[j])
                assert_true(not c.overlap and c.distance >= 3.0,
                            msg="%s and %s are %s mm apart on the %s plate" % (parts[i].name, parts[j].name, c.distance, colour))
        counts[colour] = len(parts)
    # Two stanchions, the stop sleeve and three spacers of each kind; two rollers and the sear; the T-handle and
    # the string guide.
    assert_true(counts == {"blue": 3 + 2 * COUNT_EACH, "yellow": 3, "red": 2}, msg="parts per plate: %s" % counts)
    return counts


test("each colour plate holds its parts, solid, printable without support and at least 3 mm apart on the bed", verify_colour_plates)
