# MTC-180 v5.1 (Floor-Flush): Left/Right Pivot & CoP-Stop Stanchions + Stop Sleeve + M4 Roller + Gravity Ratchet Sear
# Zero rubber bands, 100% M4 hardware, zero supports on Bambu Lab H2S.
#
# Stanchions, second version (2026-11-30). Same outline, feet and bolt positions as the first, so they fit a board
# drilled for the first and take the same arm, roller, sear and sleeve. Two changes:
#   - Bolt holes are 4.6 mm. The first version's 4.2 mm holes printed too tight for an M4 bolt.
#   - A fourth stop hole, in front of the other three, stops the arm at 56 deg, past the horn's dead centre
#     (53 deg). analysis/horn_ball_sim.py: the throw is longest when nothing stops the arm before dead centre;
#     there the cord starts to brake the arm and the ball leaves on its own. The first version's front hole
#     (48 deg) stopped the arm 5 deg early.
#
# Third version (2026-12-02), after the first test shots (4.2 m). Same outline, feet, arm pivot, sear pivot and
# stop holes; two bolt holes move, and the sear and a new roller change with them:
#   - Bolt B, the cord roller, is 3 mm lower (22 mm above the board, was 25), so the cord pulls the cocked bails
#     less end-on: 54 N on the cord at full cock instead of 84 N. analysis/horn_ball_sim.py: 5.82 m at the front
#     hole instead of 5.63 m, but the cord's peak pull rises from 140 N to 238 N, so the drive cord is tied doubled.
#     Much lower and the bails reach their pad before the horn's dead centre: below about 19 mm the throw falls
#     to about 4.2 m.
#   - Bolt E, the trigger-string bolt, is 3.5 mm lower (23.5 mm above the board, was 27) and carries a small
#     roller. At 27 mm it sat 0.7 mm under the arm at notch 6, so the arm met it before the sear could click in.
#   - The sear's nose follows the ramp of the tooth behind it and catches 2.9 mm of the locking step instead of
#     1.4 mm; its tail runs out behind the stanchions to a tab on the left for pressing the sear home while cocking.

XP = -96.0
ZP = 72.0
XR = 48.0
ZR = 40.0
XS = -116.0
ZS = 33.0
T_BOARD = 18.0
Y_CHEEK = 10.20   # 20.4 mm inner gap between stanchions clears the 12 mm arm + through-bolted M4 nut & washer
BOLT_HOLE_D = 4.60   # M4 clearance as printed; 4.2 mm came out too tight
RUNNING_BORE_D = 4.80  # roller, sear and stop sleeve: these turn or slide on their bolt (were 4.2 to 4.3 mm, too tight)
# Stop holes for bolt D and its sleeve, 8 deg apart on a circle of radius STOP_CIRCLE_R about the arm pivot, as
# (X, height above the board). The key is the arm angle, in whole degrees, at which the 20 mm rubber-wrapped sleeve
# stops the arm's top edge; STOP_ARM_DEG has the exact angles. The horn's dead centre is at arm 53.0 deg and its
# tip reaches the board at 63.7 deg. 48, 40 and 32 are the first version's holes (labelled 42, 50 and 58 there,
# after 90 deg minus the arm angle).
STOP_CIRCLE_R = 83.85
STOP_HOLES = {56: (-109.5, 136.8), 48: (-120.9, 134.1), 40: (-131.8, 129.8), 32: (-142.0, 124.1)}
STOP_ARM_DEG = {56: 56.4, 48: 48.4, 40: 40.3, 32: 32.4}
STOP_SLEEVE_R = 10.0
GUIDE_HOLE = (-150.0, 23.5)   # bolt E, the trigger-string roller: (X, height above the board)
GUIDE_ROLLER_OD = 7.4         # as small as a printed M4 roller gets: 1.3 mm wall round the 4.8 mm bore
GUIDE_ROLLER_LEN = 19.4

# Gravity sear, side view in the assembly: X forward, Z up, mm from bolt C. The nose's top follows the ramp of
# the tooth behind it, 0.4 mm clear, for the closest notch spacing (8 deg): its front corner sits 33.06 mm from
# the arm pivot, 2.94 mm inside the 36 mm tooth tips. The tail runs back past the stanchions (their back edge is
# 42 mm behind bolt C) to the tab.
SEAR_PROFILE = [
    (-54.0, -11.5), (-4.0, -11.5), (15.0, -2.5), (20.8, 0.5), (20.0, 5.94), (17.78, 2.86), (15.8, 0.6),
    (0.0, 4.8), (-10.0, 3.5), (-34.0, -2.5), (-54.0, -2.5),
]
SEAR_W = 14.0
SEAR_STRING_HOLE = (-28.5, -6.5)
SEAR_TAB_X = (-54.0, -46.0)   # the tab's front and back, behind the stanchions
SEAR_TAB_REACH = 24.0         # the tab reaches 24 mm to the left of the sear's middle (17 mm past its side)


def _teardrop_yz(sk, cy, cz, r):
    s = r * 0.7071
    return sk.polygon([
        (cy, cz + r * 1.414), (cy + s, cz + s), (cy + r, cz), (cy + s, cz - s),
        (cy, cz - r), (cy - s, cz - s), (cy - r, cz), (cy - s, cz + s),
    ])


def build_stanchion_cheek(side=1, name="stanchion_cheek"):
    s = 1.0 if side >= 0 else -1.0
    poly = [
        (s * -158.0, 0.0), (s * 58.0, 0.0), (s * 58.0, 34.0), (s * 34.0, 34.0),
        (s * -24.0, 46.0), (s * -98.0, 148.0), (s * -152.0, 136.0), (s * -140.0, 56.0), (s * -158.0, 38.0),
    ]
    w1 = [(s * -18.0, 12.0), (s * 26.0, 12.0), (s * 26.0, 22.0), (s * -18.0, 30.0)]
    w2 = [(s * -84.0, 12.0), (s * -38.0, 12.0), (s * -62.0, 56.0), (s * -84.0, 38.0)]
    w3 = [(s * -122.0, 72.0), (s * -98.0, 72.0), (s * -106.0, 116.0), (s * -126.0, 108.0)]
    if s < 0.0:
        poly, w1, w2, w3 = list(reversed(poly)), list(reversed(w1)), list(reversed(w2)), list(reversed(w3))
    sk = (
        sketch(XY, name=name + "_sk")
        .polygon(poly).polygon(w1).polygon(w2).polygon(w3)
        .circle(BOLT_HOLE_D / 2.0, center=(s * XP, ZP - T_BOARD))
        .circle(BOLT_HOLE_D / 2.0, center=(s * XR, ZR - T_BOARD))
        .circle(BOLT_HOLE_D / 2.0, center=(s * XS, ZS - T_BOARD))
        .circle(BOLT_HOLE_D / 2.0, center=(s * GUIDE_HOLE[0], GUIDE_HOLE[1]))
    )
    for hx, hz in STOP_HOLES.values():
        sk = sk.circle(BOLT_HOLE_D / 2.0, center=(s * hx, hz))
    plate = extrude(sk, 9.0, name=name + "_plate")
    flange = box(216.0, 5.5, 22.0, at=(-158.0 if s > 0 else -58.0, 0.0, 0.0), name=name + "_flange")
    cuts = [
        extrude(_teardrop_yz(sketch(XZ.offset(-6.5), name=name + "_td_" + str(i)), s * xk, 15.5, 2.10), 8.0, name=name + "_bh_" + str(i))
        for i, xk in enumerate([-142.0, -56.0, 18.0])
    ]
    cheek = subtract([union([plate, flange], kernel=kernel.mesh, name=name + "_u")] + cuts, kernel=kernel.mesh, name=name)
    cheek.material(preset=preset.petg_glossy, color="#0086D6", roughness=0.34)
    return cheek


def build_trigger_and_rollers(prefix="st"):
    # 1) Cylindrical CoP Stop Sleeve (Ø14.4 mm PETG core + 2.8 mm rubber wrap = Ø20.0 mm OD, 19.8 mm wide for 20.4 mm gap)
    bore = RUNNING_BORE_D / 2.0
    stop_sk = sketch(XY, name=prefix + "_ss_sk").circle(7.20).circle(bore)
    stop_sleeve = extrude(stop_sk, 19.8, name=prefix + "_stop_sleeve")
    stop_sleeve.material(preset=preset.petg_glossy, color="#0086D6", roughness=0.34)

    # 2) Free-spinning M4 Cord Roller Sheave (Ø14.4 mm rims, Ø11.8 mm 45-deg V-waist, 19.4 mm wide)
    rl_b = loft([sketch(XY.offset(0.0), name=prefix + "_r0").circle(7.2).circle(bore), sketch(XY.offset(8.4), name=prefix + "_r1").circle(7.2).circle(bore)], ruled=True, name=prefix + "_rb")
    rl_v1 = loft([sketch(XY.offset(8.4), name=prefix + "_r2").circle(7.2).circle(bore), sketch(XY.offset(9.7), name=prefix + "_r3").circle(5.9).circle(bore)], ruled=True, name=prefix + "_rv1")
    rl_v2 = loft([sketch(XY.offset(9.7), name=prefix + "_r4").circle(5.9).circle(bore), sketch(XY.offset(11.0), name=prefix + "_r5").circle(7.2).circle(bore)], ruled=True, name=prefix + "_rv2")
    rl_t = loft([sketch(XY.offset(11.0), name=prefix + "_r6").circle(7.2).circle(bore), sketch(XY.offset(19.4), name=prefix + "_r7").circle(7.2).circle(bore)], ruled=True, name=prefix + "_rt")
    roller = union([rl_b, rl_v1, rl_v2, rl_t], kernel=kernel.mesh, name=prefix + "_cord_roller")
    roller.material(preset=preset.petg_glossy, color="#FCE300", roughness=0.30)

    # 3) Gravity sear with a push-down tab. It prints lying on its right side, the tab standing up from the tail,
    #    so the side view is drawn upside down (Z -> -Y): in the assembly, rotate(-90, X) turns it back up and puts
    #    the tab on the left (+Y).
    flip = [(x, -z) for x, z in SEAR_PROFILE]
    pawl_sk = (
        sketch(XY, name=prefix + "_pw_sk")
        .polygon(flip)
        .circle(bore, center=(0.0, 0.0))
        .circle(1.85, center=(SEAR_STRING_HOLE[0], -SEAR_STRING_HOLE[1]))
    )
    body = extrude(pawl_sk, SEAR_W, name=prefix + "_sear_body")
    tab = box(SEAR_TAB_X[1] - SEAR_TAB_X[0], 9.0, SEAR_W / 2.0 + SEAR_TAB_REACH,
              at=(SEAR_TAB_X[0], 2.5, 0.0), name=prefix + "_sear_tab")
    pawl = union([body, tab], kernel=kernel.mesh, name=prefix + "_gravity_sear")
    pawl.material(preset=preset.petg_glossy, color="#FCE300", roughness=0.32)
    return stop_sleeve, roller, pawl


def build_guide_roller(prefix="st"):
    # Plain tube on bolt E for the trigger string to run over; prints standing on end.
    sk = sketch(XY, name=prefix + "_gr_sk").circle(GUIDE_ROLLER_OD / 2.0).circle(RUNNING_BORE_D / 2.0)
    tube = extrude(sk, GUIDE_ROLLER_LEN, name=prefix + "_guide_roller")
    tube.material(preset=preset.petg_glossy, color="#FCE300", roughness=0.30)
    return tube
