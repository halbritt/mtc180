# Bambu Lab H2S plate of the two MTC-180 stanchions alone, third version (cad/stanchion_trigger.star):
# 4.6 mm bolt holes, four stop holes, and bolts B and E lower than in the second version. For reprinting the stanchions without the rest of the kit.
#
# Both stanchions are one object, base to base in the middle of the bed, blue PETG from AMS slot 2.
# Printer, process and filament settings come from assets/h2s_hf_petg_basic_4color.3mf (scripts/make_plate_template.py).
load("stanchion_trigger.star", "build_stanchion_cheek", "STOP_HOLES", "BOLT_HOLE_D", "GUIDE_HOLE", "XP", "ZP", "XR", "ZR", "XS", "ZS", "T_BOARD")

SLOT_BLUE = 2            # AMS slot 2, Bambu PETG Basic blue, as loaded on 2026-11-30

BED_X = 340.0
BED_Y = 320.0
CHEEK_X = 220.0          # bed coordinates in mm
CHEEK_MID_Y = 160.0
CHEEK_GAP = 4.0
PLATE_T = 9.0

# The stanchion's envelope and bolt holes in its own frame (X along the board, height above the board), which a
# board drilled for the first version and the other printed parts depend on.
ENVELOPE = (216.0, 148.0, 22.0)
BOLT_HOLES = [(XP, ZP - T_BOARD), (XR, ZR - T_BOARD), (XS, ZS - T_BOARD), GUIDE_HOLE] + list(STOP_HOLES.values())


def place_stanchions(prefix="mtc180"):
    left = build_stanchion_cheek(side=1, name=prefix + "_stl_raw").translate(
        (CHEEK_X, CHEEK_MID_Y + CHEEK_GAP / 2.0, 0.0), name=prefix + "_stanchion_left")
    right = build_stanchion_cheek(side=-1, name=prefix + "_str_raw").rotate(180.0, axis=(0.0, 0.0, 1.0)).translate(
        (CHEEK_X, CHEEK_MID_Y - CHEEK_GAP / 2.0, 0.0), name=prefix + "_stanchion_right")
    return [left, right]


stanchions = place_stanchions()
PROJECT = "mtc180_stanchions_h2s.3mf"
PLATE = "MTC-180 v5.1 Stanchions, Third Version (H2S)"
TEMPLATE = asset("h2s_hf_petg_basic_4color.3mf")

export(stanchions, PROJECT, flavor=flavor.bambu, plate=PLATE, name="blue_stanchions", extruder=SLOT_BLUE,
       template=TEMPLATE, tolerance=0.01)
plate_images(PROJECT, background="studio")


def verify_stanchions_print():
    parts = place_stanchions(prefix="chk")
    for p in parts:
        assert_solid(p)
        assert_printable(p, printer="bambu_h2s", nozzle=0.4, layer_height=0.24, max_overhang=46)
        lo, hi = p.bbox()
        assert_true(lo[0] >= 3.0 and lo[1] >= 3.0 and hi[0] <= BED_X - 3.0 and hi[1] <= BED_Y - 3.0,
                    msg="%s leaves the 3 mm bed margin: %s .. %s" % (p.name, lo, hi))
    c = distance(parts[0], parts[1])
    assert_true(not c.overlap and c.distance >= 3.0, msg="the stanchions are %s mm apart on the plate" % c.distance)
    return len(parts)


def verify_stanchion_fits_the_first_build():
    cheek = build_stanchion_cheek(side=1, name="fit_cheek")
    lo, hi = cheek.bbox()
    for i in range(3):
        assert_true(abs((hi[i] - lo[i]) - ENVELOPE[i]) < 0.05, msg="stanchion envelope is %s .. %s, expected %s" % (lo, hi, ENVELOPE))
    assert_true(len(STOP_HOLES) == 4 and len(BOLT_HOLES) == 8, msg="expected four stop holes and eight bolt holes")
    # Every bolt hole passes a 4.4 mm pin (an M4 bolt with the printed hole's shrinkage) and is no wider than drawn.
    for i, (x, y) in enumerate(BOLT_HOLES):
        pin = cylinder(2.2, PLATE_T + 2.0, at=(x, y, -1.0), name="pin_%d" % i)
        assert_true(not distance(cheek, pin).overlap, msg="bolt hole %d at %s, %s does not pass a 4.4 mm pin" % (i, x, y))
        plug = cylinder(BOLT_HOLE_D / 2.0 + 0.4, PLATE_T - 2.0, at=(x, y, 1.0), name="plug_%d" % i)
        ring = 3.14159265 * ((BOLT_HOLE_D / 2.0 + 0.4) * (BOLT_HOLE_D / 2.0 + 0.4) - BOLT_HOLE_D * BOLT_HOLE_D / 4.0) * (PLATE_T - 2.0)
        hit = intersect(cheek, plug, kernel=kernel.mesh, name="plug_hit_%d" % i).volume()
        assert_true(hit > 0.9 * ring, msg="bolt hole %d at %s, %s is wider than %s mm or runs out of the plate" % (i, x, y, BOLT_HOLE_D))
    return cheek.volume()


test("both stanchions are solid, print without support and sit inside the H2S bed", verify_stanchions_print)
test("the stanchion keeps the first version's envelope, and all eight bolt holes pass an M4 bolt with solid plate around them", verify_stanchion_fits_the_first_build)
