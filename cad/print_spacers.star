# Bambu Lab H2S plate of one-piece spacers that centre the throwing arm and the gravity sear between the stanchions.
#
# The stanchions stand 2 * Y_CHEEK = 20.4 mm apart at the board, and the 19.8 mm stop sleeve pulls their tops in
# to its own length when its nut is tightened. The 12 mm arm and the 14 mm sear are narrower than that, so each
# takes one spacer per side on its bolt:
#   arm,  bolt A: 12 mm across, 3.8 mm thick
#   sear, bolt C:  9 mm across, 2.6 mm thick
# The two kinds differ in diameter so they cannot be mixed up. The plate carries three of each: two to fit and
# one spare. Both thicknesses are a whole number of layers (0.2 mm first layer, then 0.24 mm).
# The bore is 4.8 mm, not the 4.2 mm of the earlier parts: those printed too tight for an M4 bolt.
# Printer, process and filament settings come from assets/h2s_hf_petg_basic_4color.3mf (scripts/make_plate_template.py).
load("stanchion_trigger.star", "build_trigger_and_rollers", "Y_CHEEK")
load("throwing_arm.star", "W_ARM")

SLOT_BLUE = 2            # AMS slot 2, Bambu PETG Basic blue, as loaded on 2026-11-30

BED_X = 340.0
BED_Y = 320.0
FIRST_LAYER = 0.20
LAYER = 0.24

BORE_D = 4.8
ARM_SPACER_D = 12.0
ARM_SPACER_T = 3.80
SEAR_SPACER_D = 9.0
SEAR_SPACER_T = 2.60
COUNT_EACH = 3           # two to fit, one spare

ROW_X0 = 154.0           # bed coordinates in mm; the six spacers sit in two rows at the middle of the bed
ROW_PITCH = 16.0
ARM_ROW_Y = 167.0
SEAR_ROW_Y = 153.0


def build_spacer(d, t, name):
    ring = subtract([
        cylinder(d / 2.0, t, name=name + "_body"),
        cylinder(BORE_D / 2.0, t + 0.4, at=(0.0, 0.0, -0.2), name=name + "_bore"),
    ], kernel=kernel.mesh, name=name)
    ring.material(preset=preset.petg_glossy, color="#0086D6", roughness=0.34)
    return ring


def place_spacers(prefix="mtc180"):
    arm, sear = [], []
    for i in range(COUNT_EACH):
        x = ROW_X0 + i * ROW_PITCH
        arm.append(build_spacer(ARM_SPACER_D, ARM_SPACER_T, prefix + "_arm_sp_raw_%d" % i).translate(
            (x, ARM_ROW_Y, 0.0), name=prefix + "_arm_spacer_%d" % (i + 1)))
        sear.append(build_spacer(SEAR_SPACER_D, SEAR_SPACER_T, prefix + "_sear_sp_raw_%d" % i).translate(
            (x, SEAR_ROW_Y, 0.0), name=prefix + "_sear_spacer_%d" % (i + 1)))
    return arm, sear


arm_spacers, sear_spacers = place_spacers()
PROJECT = "mtc180_spacers_h2s.3mf"
PLATE = "MTC-180 v5.1 Arm and Sear Spacers (H2S)"
TEMPLATE = asset("h2s_hf_petg_basic_4color.3mf")

# One export() is one Bambu object, so the template's "print by object" sequence has nothing to separate.
export(arm_spacers + sear_spacers, PROJECT, flavor=flavor.bambu, plate=PLATE, name="blue_arm_and_sear_spacers",
       extruder=SLOT_BLUE, template=TEMPLATE, tolerance=0.01)
plate_images(PROJECT, background="studio")


def verify_spacers_print():
    arm, sear = place_spacers(prefix="chk")
    parts = arm + sear
    for p in parts:
        assert_solid(p)
        assert_printable(p, printer="bambu_h2s", nozzle=0.4, layer_height=LAYER, max_overhang=46)
        lo, hi = p.bbox()
        assert_true(lo[0] >= 3.0 and lo[1] >= 3.0 and hi[0] <= BED_X - 3.0 and hi[1] <= BED_Y - 3.0,
                    msg="%s leaves the 3 mm bed margin: %s .. %s" % (p.name, lo, hi))
    for i in range(len(parts)):
        for j in range(i + 1, len(parts)):
            c = distance(parts[i], parts[j])
            assert_true(not c.overlap and c.distance >= 3.0,
                        msg="%s and %s are %s mm apart on the plate" % (parts[i].name, parts[j].name, c.distance))
    return len(parts)


def verify_spacer_sizes():
    for d, t, label in [(ARM_SPACER_D, ARM_SPACER_T, "arm"), (SEAR_SPACER_D, SEAR_SPACER_T, "sear")]:
        s = build_spacer(d, t, "size_" + label)
        lo, hi = s.bbox()
        assert_true(abs((hi[0] - lo[0]) - d) < 0.05 and abs((hi[1] - lo[1]) - d) < 0.05 and abs((hi[2] - lo[2]) - t) < 0.01,
                    msg="%s spacer envelope is %s .. %s" % (label, lo, hi))
        want = 3.14159265 * (d * d - BORE_D * BORE_D) / 4.0 * t
        assert_true(abs(s.volume() - want) < 0.02 * want, msg="%s spacer volume %s mm3, expected %s" % (label, s.volume(), want))
        layers = (t - FIRST_LAYER) / LAYER
        assert_true(abs(layers - int(layers + 0.5)) < 0.001, msg="%s spacer is %s mm thick: not a whole number of layers" % (label, t))
        # An M4 bolt is 4.0 mm; the 4.2 mm holes of the earlier parts printed too tight for it.
        assert_true(BORE_D >= 4.6 and (d - BORE_D) / 2.0 >= 2.0, msg="%s spacer bore %s mm in a %s mm ring" % (label, BORE_D, d))
    assert_true(ARM_SPACER_D - SEAR_SPACER_D >= 2.5, msg="the two kinds of spacer are too alike to tell apart")
    return ARM_SPACER_T, SEAR_SPACER_T


def verify_spacers_fit_between_the_stanchions():
    stop_sleeve, roller, pawl = build_trigger_and_rollers(prefix="fit")
    lo, hi = stop_sleeve.bbox()
    narrow = hi[2] - lo[2]            # the stop sleeve's length: the gap when its nut is tight
    wide = 2.0 * Y_CHEEK              # the gap as drawn
    lo, hi = pawl.bbox()
    sear_w = hi[2] - lo[2]
    arm_play_narrow = narrow - (W_ARM + 2.0 * ARM_SPACER_T)
    arm_play_wide = wide - (W_ARM + 2.0 * ARM_SPACER_T)
    sear_play_narrow = narrow - (sear_w + 2.0 * SEAR_SPACER_T)
    sear_play_wide = wide - (sear_w + 2.0 * SEAR_SPACER_T)
    # The arm must turn freely in the narrowest gap and must not wander more than 0.5 mm either way in the widest:
    # the nut on its horn bolt passes a stanchion with 1.0 mm to spare.
    assert_true(arm_play_narrow >= 0.15 and arm_play_wide <= 1.0,
                msg="arm side play is %s to %s mm in total" % (arm_play_narrow, arm_play_wide))
    # The sear drops by its own weight, so it gets more room.
    assert_true(sear_play_narrow >= 0.5 and sear_play_wide <= 1.5,
                msg="sear side play is %s to %s mm in total" % (sear_play_narrow, sear_play_wide))
    return arm_play_narrow, arm_play_wide, sear_play_narrow, sear_play_wide


test("all six spacers are solid, print without support and sit inside the H2S bed", verify_spacers_print)
test("the spacers are whole layers thick, bored 4.8 mm for an M4 bolt, and the two kinds differ in diameter", verify_spacer_sizes)
test("the arm and the sear turn freely with their spacers on, between a tight and a loose pair of stanchions", verify_spacers_fit_between_the_stanchions)
