# Bambu Lab H2S plate for every MTC-180 v5.1 printed part except the throwing arm, one colour group per object.
#
# The plate is laid out for Bambu Studio's "print by object" sequence: each colour group is ONE object, printed
# to full height before the next starts, so the whole plate costs 3 filament changes instead of one or more per
# layer. Bambu Studio only accepts that sequence when the convex hulls of the objects stay
# `extruder_clearance_max_radius` (81 mm on the H2S) apart, which is why the small parts sit in the corners.
#
# Filament slots follow the AMS as loaded on 2026-11-30 (Bambu PETG Basic, except slot 1, Bambu PETG Matte):
#   1 black #000000  -> pull handle
#   2 blue #0086D6   -> both stanchions + stop sleeve
#   3 yellow #FCE300 -> cord roller + gravity sear
#   4 orange #FF671F -> 3-bail coupler
# Printer, process and filament settings come from assets/h2s_hf_petg_basic_4color.3mf (scripts/make_plate_template.py).
load("bail_coupler.star", "build_bail_coupler")
load("stanchion_trigger.star", "build_stanchion_cheek", "build_trigger_and_rollers")

SLOT_BLACK = 1
SLOT_BLUE = 2
SLOT_YELLOW = 3
SLOT_ORANGE = 4

BED_X = 340.0
BED_Y = 320.0
BY_OBJECT_CLEARANCE = 81.0   # Bambu Lab H2S 0.4 nozzle: extruder_clearance_max_radius
TALLEST_BY_OBJECT = 33.0     # extruder_clearance_height_to_rod: taller objects may only print last

# Blue: the cheeks sit base to base with both towers at the left edge, so their shared hull is an arrowhead that
# leaves the right-hand strip and both right-hand corners free. All positions are bed coordinates in mm.
CHEEK_X = 162.0
CHEEK_MID_Y = 164.0
CHEEK_GAP = 4.0
SLEEVE_AT = (148.44, 229.27)   # incentre of the pocket between the upper cheek's slope and the hull's diagonal
COUPLER_AT = (278.5, 136.25)   # coupler spans x 307..335, y 63..209.5
SEAR_AT = (284.0, 309.5)       # sear spans x 250..304.8, y 298..314.3
ROLLER_AT = (316.0, 305.2)
HANDLE_AT = (206.0, 4.0)       # handle spans x 206..238, y 4..12.4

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
    handle.material(preset=preset.petg_glossy, color="#000000", roughness=0.6)
    return handle


def place_parts(prefix="mtc180"):
    cheek_l = build_stanchion_cheek(side=1, name=prefix + "_stl_raw").translate(
        (CHEEK_X, CHEEK_MID_Y + CHEEK_GAP / 2.0, 0.0), name=prefix + "_stanchion_left")
    cheek_r = build_stanchion_cheek(side=-1, name=prefix + "_str_raw").rotate(180.0, axis=(0.0, 0.0, 1.0)).translate(
        (CHEEK_X, CHEEK_MID_Y - CHEEK_GAP / 2.0, 0.0), name=prefix + "_stanchion_right")
    stop_sl, roller, pawl = build_trigger_and_rollers(prefix=prefix + "_kit")
    sleeve = stop_sl.translate((SLEEVE_AT[0], SLEEVE_AT[1], 0.0), name=prefix + "_stop_sleeve")
    roller_pl = roller.translate((ROLLER_AT[0], ROLLER_AT[1], 0.0), name=prefix + "_cord_roller")
    sear = pawl.translate((SEAR_AT[0], SEAR_AT[1], 0.0), name=prefix + "_gravity_sear")
    coupler = build_bail_coupler(name=prefix + "_coupler_raw").translate(
        (COUPLER_AT[0], COUPLER_AT[1], 0.0), name=prefix + "_bail_coupler")
    handle = build_pull_handle(name=prefix + "_handle_raw").translate(
        (HANDLE_AT[0], HANDLE_AT[1], 0.0), name=prefix + "_pull_handle")
    return {
        "blue": [cheek_l, cheek_r, sleeve],
        "yellow": [roller_pl, sear],
        "orange": [coupler],
        "black": [handle],
    }


groups = place_parts()
PROJECT = "mtc180_remaining_plate_h2s.3mf"
PLATE = "MTC-180 v5.1 Remaining Parts, 4 Colours By Object (H2S)"
TEMPLATE = asset("h2s_hf_petg_basic_4color.3mf")

# One export() per colour group: each call is one Bambu object, and Bambu prints objects one at a time.
export(groups["blue"], PROJECT, flavor=flavor.bambu, plate=PLATE, name="blue_stanchions_and_stop_sleeve",
       extruder=SLOT_BLUE, template=TEMPLATE, tolerance=0.01)
export(groups["yellow"], PROJECT, flavor=flavor.bambu, plate=PLATE, name="yellow_roller_and_sear",
       extruder=SLOT_YELLOW, template=TEMPLATE, tolerance=0.01)
export(groups["orange"], PROJECT, flavor=flavor.bambu, plate=PLATE, name="orange_bail_coupler",
       extruder=SLOT_ORANGE, template=TEMPLATE, tolerance=0.01)
export(groups["black"], PROJECT, flavor=flavor.bambu, plate=PLATE, name="black_pull_handle",
       extruder=SLOT_BLACK, template=TEMPLATE, tolerance=0.01)
plate_images(PROJECT, background="studio")


def _all_parts(g):
    return g["blue"] + g["yellow"] + g["orange"] + g["black"]


def verify_parts_print_and_fit():
    g = place_parts(prefix="chk")
    parts = _all_parts(g)
    for p in parts:
        assert_solid(p)
        # 0.24 mm layers on the installed 0.4 mm nozzle is the plate's process; 0.28 is that nozzle's ceiling.
        assert_printable(p, printer="bambu_h2s", nozzle=0.4, layer_height=0.24, max_overhang=46)
        assert_printable(p, printer="bambu_h2s", nozzle=0.4, layer_height=0.28, max_overhang=46)
        lo, hi = p.bbox()
        assert_true(lo[0] >= 3.0 and lo[1] >= 3.0 and hi[0] <= BED_X - 3.0 and hi[1] <= BED_Y - 3.0,
                    msg="%s leaves the 3 mm bed margin: %s .. %s" % (p.name, lo, hi))
        assert_true(hi[2] - lo[2] < TALLEST_BY_OBJECT,
                    msg="%s is %s mm tall; by-object printing needs every object under %s mm" % (p.name, hi[2] - lo[2], TALLEST_BY_OBJECT))
    for i in range(len(parts)):
        for j in range(i + 1, len(parts)):
            c = distance(parts[i], parts[j])
            assert_true(not c.overlap and c.distance >= 3.0,
                        msg="%s and %s are %s mm apart on the plate" % (parts[i].name, parts[j].name, c.distance))
    return len(parts)


def verify_by_object_clearance():
    # Bambu Studio grows each object's convex hull by half the clearance and refuses any overlap, so the
    # hulls themselves must stay a full clearance apart. Every part stands on the bed, so the 3D hulls
    # measure the same gap as their plan outlines.
    g = place_parts(prefix="hul")
    names = ["blue", "yellow", "orange", "black"]
    hulls = [hull(g[n], name="hull_" + n) for n in names]
    worst = 1000.0
    for i in range(len(hulls)):
        for j in range(i + 1, len(hulls)):
            c = distance(hulls[i], hulls[j])
            assert_true(c.distance >= BY_OBJECT_CLEARANCE + 1.0,
                        msg="%s and %s hulls are %s mm apart; by-object printing needs %s mm" % (names[i], names[j], c.distance, BY_OBJECT_CLEARANCE))
            worst = min(worst, c.distance)
    return worst


def verify_pull_handle():
    h = build_pull_handle(name="chk_handle")
    lo, hi = h.bbox()
    assert_true(abs((hi[0] - lo[0]) - HANDLE_LEN) < 0.05 and abs((hi[1] - lo[1]) - HANDLE_W) < 0.05 and abs((hi[2] - lo[2]) - HANDLE_W) < 0.05,
                msg="pull handle envelope is %s .. %s" % (lo, hi))
    solid = HANDLE_LEN * (HANDLE_W * HANDLE_W - 2.0 * HANDLE_CHAMFER * HANDLE_CHAMFER)
    bore = 3.14159265 * (HANDLE_CORD_D / 2.0) * (HANDLE_CORD_D / 2.0) * HANDLE_W
    assert_true(abs(h.volume() - (solid - bore)) < 0.02 * solid, msg="pull handle volume %s mm3, expected %s" % (h.volume(), solid - bore))
    return h.volume()


test("every remaining part is solid, prints without support on the 0.4 mm nozzle, and sits inside the H2S bed", verify_parts_print_and_fit)
test("the four colour groups keep Bambu's 81 mm by-object clearance between their hulls", verify_by_object_clearance)
test("the pull handle is the assembly's 32 x 8.4 mm toggle with a through hole for the trigger string", verify_pull_handle)
