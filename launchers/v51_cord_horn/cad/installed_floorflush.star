# Complete Animated & Clearance-Verified Floor-Flush 3-Mousetrap Catapult Assembly (MTC-180 v5.1 — Rubric Option #1)
# Verifies all competition rubric rules ("The Mousetrap Catapult.pdf") + IMG_4479.jpg spring clearance:
#   1. Base board 470 x 204 x 18.0 mm (<= 1" thick, inside 2' x 2' launch pad, sits 100% flush on floor Z = 0).
#   2. All 3 Victor mousetraps lay DEAD FLAT (0.00 deg) right-side up on the floor-flush base; springs unaltered.
#   3. Exact IMG_4479.jpg black torsion-spring legs (X = 0..25.7 mm) clear the X >= 28.5 mm bail coupler by > 2.0 mm.
#   4. Cocked golf ball bottom sits < 3.00" across Notches 6, 5, and 4 (1.09", 2.02", 2.96") in an open 45-deg V-cup.
#   5. Through-bolted M4 cord horn, dead centre at arm 53 deg. The front stop hole (56 deg) lets the arm cross it,
#      so the cord brakes the arm and the ball leaves on its own (analysis/horn_ball_sim.py); the other three
#      holes (48, 40, 32 deg) stop the arm before dead centre for shorter, steeper throws.
#   6. Zero rubber bands: gravity-counterweighted ratchet sear verified across all 6 range notches + rear pull-string.

load("../../shared/cad/bail_coupler.star", "build_bail_coupler", "TRAP_PITCH", "WIRE_HALF_CC", "Z_WIRE", "R_PULL", "X_M4", "M4_YS", "trap_centres", "coupler_half_width")
load("throwing_arm.star", "build_throwing_arm", "L_BALL", "W_ARM", "HORN_R", "HORN_A", "POST_Z", "POST_H", "NOTCH_PSIS")
load("linkage.star", "XH", "R_ROLL_EFF", "TH_REST", "TH_COCK_FULL", "cord_path", "bail_angle")
load("stanchion_trigger.star", "build_stanchion_cheek", "build_trigger_and_rollers", "build_guide_roller", "XP", "ZP", "XR", "ZR", "XS", "ZS", "T_BOARD", "Y_CHEEK", "STOP_HOLES", "STOP_ARM_DEG", "STOP_SLEEVE_R", "GUIDE_HOLE", "GUIDE_ROLLER_OD", "GUIDE_ROLLER_LEN", "SEAR_STRING_HOLE")
load("pull_handle.star", "build_string_guide", "GUIDE_HOLE_Z", "build_t_handle", "t_handle_tip_x", "T_CORD_Z")
load("cord_toggle.star", "build_cord_toggle")

stop_deg = param("stop_deg", 56, min=32, max=56, step=8, doc="Stop hole, named by the arm angle at which the sleeve stops the arm (56 = front, longest throw; 48, 40, 32)")
notch = param("notch", 6, min=1, max=6, step=1, doc="Ratchet sear range notch (6 = max throw, 1 = short; see `mise run camsim`)")
stroke = param("stroke", -0.20, min=-0.20, max=1.40, step=0.02)
traps = param("traps", 3, min=3, max=4, step=1, doc="Mousetraps butted side by side on the board; 4 takes the four-trap coupler (2026-12-02)")

ZH = T_BOARD + 8.0 + 3.50
NOTCH_LIST = list(reversed(NOTCH_PSIS))
psi_cock = NOTCH_LIST[notch - 1]
psi_stop = 1.0 * stop_deg      # whole degrees: the arm's top edge is then 0.3 to 0.4 mm short of the rubber sleeve
sweep_t = math.clamp(stroke, 0.0, 1.0)
psi_arm = psi_cock + (psi_stop - psi_cock) * sweep_t

LINK = {"zh": ZH, "r_pull": R_PULL, "xp": XP, "zp": ZP, "xr": XR, "zr": ZR, "horn_r": HORN_R, "horn_a": HORN_A}
CORD_LEN = cord_path(TH_COCK_FULL, NOTCH_LIST[5], LINK)[0]
theta_bail = bail_angle(psi_arm, CORD_LEN, LINK)
_, cord_eye, cord_ab, cord_post, cord_ah = cord_path(theta_bail, psi_arm, LINK)

base_board = box(470.0, 204.0, T_BOARD, at=(-292.0, -102.0, 0.0), name="floor_flush_base_board")
base_board.material(color="#c79c6b", roughness=0.48)

PAD_HALF = TRAP_PITCH * traps / 2.0 + 2.775     # the rubber strip runs 2.8 mm past the outer traps' sides
front_bail_pad = box(18.0, 2.0 * PAD_HALF, 2.20, at=(XH + 31.0, -PAD_HALF, T_BOARD + 8.02), name="front_bail_rubber_pad")
front_bail_pad.material(color="#2d3436", roughness=0.9)

bails, traps_wood, springs_fixed, springs_moving = [], [], [], []
c45 = 3.0 * math.cos(45.0)
for idx, yc in enumerate(trap_centres(traps)):
    t = str(idx + 1)
    tb = box(98.4, 46.1, 8.0, at=(XH - 49.2, yc - 23.05, T_BOARD + 0.01), name="victor_wood_" + t)
    tb.material(color="#e0bc87", roughness=0.6)
    traps_wood.append(tb)

    bp = (
        curve((0.0, yc - WIRE_HALF_CC, 0.0), name="bp_" + t)
        .line((41.10, yc - WIRE_HALF_CC, 0.0))
        .arc((44.10, yc - WIRE_HALF_CC + 3.0, 0.0), via=(41.10 + c45, yc - WIRE_HALF_CC + 3.0 - c45, 0.0))
        .line((44.10, yc + WIRE_HALF_CC - 3.0, 0.0))
        .arc((41.10, yc + WIRE_HALF_CC, 0.0), via=(41.10 + c45, yc + WIRE_HALF_CC - 3.0 + c45, 0.0))
        .line((0.0, yc + WIRE_HALF_CC, 0.0))
    )
    bl = sweep_along(sketch(YZ, name="bpr_" + t).circle(0.88, center=(yc - WIRE_HALF_CC, 0.0)), bp, name="bl_" + t).rotate(-theta_bail, axis=(0.0, 1.0, 0.0)).translate((XH, 0.0, ZH), name="user_bail_" + t)
    bl.material(preset=preset.steel, color="#cd7f32")
    bails.append(bl)

    coil = cylinder(3.35, 30.6, name="cl_" + t).rotate(90.0, axis=(1.0, 0.0, 0.0)).translate((XH, yc + 12.9, ZH), name="torsion_coil_" + t)
    coil.material(preset=preset.steel, color="#2f3640")
    springs_fixed.append(coil)

    sp_path = curve((0.0, yc - 16.5, 2.4), name="sp_" + t).line((25.7, yc - 21.2, 1.9))
    sp_leg = sweep_along(sketch(YZ, name="spr_" + t).circle(0.85, center=(yc - 16.5, 2.4)), sp_path, name="spl_" + t).rotate(-theta_bail, axis=(0.0, 1.0, 0.0)).translate((XH, 0.0, ZH), name="spring_moving_leg_" + t)
    sp_leg.material(preset=preset.steel, color="#2f3640")
    springs_moving.append(sp_leg)

coupler_posed = build_bail_coupler(name="coupler_raw", traps=traps).translate((0.0, 0.0, -Z_WIRE)).rotate(-theta_bail, axis=(0.0, 1.0, 0.0)).translate((XH, 0.0, ZH), name="mtc180_bail_coupler_posed")
# The red toggle through the drive cord's loop, lying along the coupler's smooth face across the cord eye, flat face down.
toggle_posed = (
    build_cord_toggle(name="toggle_raw")
    .rotate(90.0, axis=(0.0, 0.0, 1.0))
    .rotate(180.0, axis=(0.0, 1.0, 0.0))
    .translate((R_PULL, 0.0, -0.02 - Z_WIRE))
    .rotate(-theta_bail, axis=(0.0, 1.0, 0.0))
    .translate((XH, 0.0, ZH), name="cord_toggle_posed")
)
arm_posed = (
    build_throwing_arm(name="arm_raw")
    .translate((0.0, 0.0, -W_ARM / 2.0))
    .rotate(90.0, axis=(1.0, 0.0, 0.0))
    .rotate(psi_arm, axis=(0.0, 1.0, 0.0))
    .translate((XP, 0.0, ZP), name="mtc180_throwing_arm_posed")
)

# Through-bolted M4 x 16 screw + fender washer + hex nut on the horn's cord post
_tx, _tz = HORN_R * math.cos(HORN_A), HORN_R * math.sin(HORN_A)
post_screw = (
    union([
        cylinder(6.0, 1.0, at=(_tx, _tz, POST_Z + POST_H), name="post_washer"),
        cylinder(3.5, 3.0, at=(_tx, _tz, POST_Z + POST_H + 1.0), name="post_head"),
        cylinder(4.0, 3.2, at=(_tx, _tz, -3.2), name="post_nut"),
    ], kernel=kernel.mesh, name="post_screw_raw")
    .translate((0.0, 0.0, -W_ARM / 2.0))
    .rotate(90.0, axis=(1.0, 0.0, 0.0))
    .rotate(psi_arm, axis=(0.0, 1.0, 0.0))
    .translate((XP, 0.0, ZP), name="cord_post_screw_posed")
)
post_screw.material(preset=preset.steel, color="#b2bec3")

st_r = build_stanchion_cheek(side=1, name="str_raw").rotate(90.0, axis=(1.0, 0.0, 0.0)).translate((0.0, -Y_CHEEK, T_BOARD + 0.01), name="stanchion_right_posed")
st_l = build_stanchion_cheek(side=-1, name="stl_raw").rotate(90.0, axis=(1.0, 0.0, 0.0)).rotate(180.0, axis=(0.0, 0.0, 1.0)).translate((0.0, Y_CHEEK, T_BOARD + 0.01), name="stanchion_left_posed")

stop_sl, roller_raw, pawl_raw = build_trigger_and_rollers(prefix="assy")
shx, shz = STOP_HOLES[stop_deg]
stop_posed = stop_sl.translate((0.0, 0.0, -9.9)).rotate(90.0, axis=(1.0, 0.0, 0.0)).translate((shx, 0.0, T_BOARD + shz), name="stop_sleeve_posed")
stop_rubber = cylinder(10.0, 19.2, name="srb").translate((0.0, 0.0, -9.6)).rotate(90.0, axis=(1.0, 0.0, 0.0)).translate((shx, 0.0, T_BOARD + shz), name="stop_rubber_sleeve")
stop_rubber = subtract([stop_rubber, cylinder(7.25, 20.4, at=(0.0, 0.0, -10.2)).rotate(90.0, axis=(1.0, 0.0, 0.0)).translate((shx, 0.0, T_BOARD + shz))], kernel=kernel.mesh, name="stop_rubber_wrap")
stop_rubber.material(color="#2d3436", roughness=0.9)

roller_posed = roller_raw.translate((0.0, 0.0, -9.7)).rotate(90.0, axis=(1.0, 0.0, 0.0)).translate((XR, 0.0, ZR), name="cord_roller_posed")
pull_prog = math.clamp((stroke + 0.20) / 0.20, 0.0, 1.0) if stroke <= 0.0 else 1.0
SEAR_PULL_DEG = 12.0       # the nose clears the tooth tips at 8.1 deg; the tail meets the bolt-E roller past 12
pawl_deg = pull_prog * SEAR_PULL_DEG


def pose_sear(body, deg, name):
    # The sear prints on its right side with the side view upside down; rotate(-90, X) stands it up, tab to the left.
    return body.translate((0.0, 0.0, -7.0)).rotate(-90.0, axis=(1.0, 0.0, 0.0)).rotate(deg, axis=(0.0, 1.0, 0.0)).translate((XS, 0.0, ZS), name=name)


pawl_posed = pose_sear(pawl_raw, pawl_deg, "gravity_sear_posed")

# Bolt E's roller, and the red string guide on the board behind the stanchions, right of the arm.
GX, GZ = GUIDE_HOLE[0], T_BOARD + GUIDE_HOLE[1]
guide_roller_posed = build_guide_roller(prefix="assy").translate((0.0, 0.0, -GUIDE_ROLLER_LEN / 2.0)).rotate(90.0, axis=(1.0, 0.0, 0.0)).translate((GX, 0.0, GZ), name="guide_roller_posed")
STRING_GUIDE_AT = (-215.0, -30.0)    # close enough that the string drops away from the cocked arm faster than its underside does
SG_YAW = math.atan2(-STRING_GUIDE_AT[1], GX - STRING_GUIDE_AT[0])      # its hole points at the roller
string_guide_posed = build_string_guide(name="sg_raw").rotate(SG_YAW, axis=(0.0, 0.0, 1.0)).translate((STRING_GUIDE_AT[0], STRING_GUIDE_AT[1], T_BOARD + 0.01), name="string_guide_posed")

bx_c, bz_c = cord_eye
t1x, t1z = XR + R_ROLL_EFF * math.cos(cord_ab), ZR + R_ROLL_EFF * math.sin(cord_ab)
t2x, t2z = XR + R_ROLL_EFF * math.cos(cord_ah), ZR + R_ROLL_EFF * math.sin(cord_ah)
hx_c, hz_c = cord_post
dc1 = sweep_along(sketch(YZ.offset(bx_c), name="dc1_sk").circle(0.95, center=(0.0, bz_c)), curve((bx_c, 0.0, bz_c), name="dp1").line((t1x, 0.0, t1z)), name="drive_cord_lower")
dc2 = sweep_along(sketch(YZ.offset(t2x), name="dc2_sk").circle(0.95, center=(0.0, t2z)), curve((t2x, 0.0, t2z), name="dp2").line((hx_c, 0.0, hz_c)), name="drive_cord_upper")
for dc in [dc1, dc2]:
    dc.material(color="#00cec9", roughness=0.4)

# Trigger string: sear tail hole -> up the front of the bolt-E roller, over its top -> red guide -> handle.
hx_s, hz_s = SEAR_STRING_HOLE[0], SEAR_STRING_HOLE[1] - 1.0      # the string's centre, against the hole's lower edge
px_t = XS + hx_s * math.cos(pawl_deg) + hz_s * math.sin(pawl_deg)
pz_t = ZS - hx_s * math.sin(pawl_deg) + hz_s * math.cos(pawl_deg)
RS = GUIDE_ROLLER_OD / 2.0 + 0.9
gd = math.sqrt((GX - STRING_GUIDE_AT[0]) * (GX - STRING_GUIDE_AT[0]) + STRING_GUIDE_AT[1] * STRING_GUIDE_AT[1])
gux, guy = (STRING_GUIDE_AT[0] - GX) / gd, STRING_GUIDE_AT[1] / gd      # plan direction, roller -> guide
SG_HOLE = (STRING_GUIDE_AT[0], STRING_GUIDE_AT[1], T_BOARD + GUIDE_HOLE_Z)


def _touch(qx, qz, side):
    # Where a string from (qx, qz) touches the roller, in the side view; side +1 is the far side going round anticlockwise.
    dx, dz = qx - GX, qz - GZ
    a = math.atan2(dz, dx) + side * math.acos(RS / math.sqrt(dx * dx + dz * dz))
    return GX + RS * math.cos(a), GZ + RS * math.sin(a), a


t1x, t1z, a1 = _touch(px_t, pz_t, 1.0)
t2x, t2z, a2 = _touch(GX - gd, SG_HOLE[2], -1.0)
if a2 < a1:
    a2 = a2 + 360.0
am = 0.5 * (a1 + a2)
# The string ends at the red T-handle's stem tip: the handle lies on the board behind the guide, and the pull draws it
# 22 mm further back.
trig_tail = (SG_HOLE[0] + gux * (28.0 + pull_prog * 22.0), SG_HOLE[1] + guy * (28.0 + pull_prog * 22.0), T_BOARD + T_CORD_Z)


def _string(path, name):
    return sweep_along(sketch(path.start_plane, name=name + "_sk").circle(0.90), path, name=name)


tc1 = _string(curve((px_t, 0.0, pz_t), name="tp1").line((t1x, 0.0, t1z)), "pull_string_sear")
tcw = _string(curve((t1x, 0.0, t1z), name="tpw").arc((t2x, 0.0, t2z), via=(GX + RS * math.cos(am), 0.0, GZ + RS * math.sin(am))), "pull_string_wrap")
tc2 = _string(curve((t2x, 0.0, t2z), name="tp2").line(SG_HOLE), "pull_string_to_guide")
tc3 = _string(curve(SG_HOLE, name="tp3").line(trig_tail), "pull_string_to_handle")
trigger_string = [tc1, tcw, tc2, tc3]
for tc in trigger_string:
    tc.material(color="#ff5252", roughness=0.45)
th_tip = t_handle_tip_x()
pull_handle = build_t_handle(name="th_raw").rotate(SG_YAW, axis=(0.0, 0.0, 1.0)).translate(
    (trig_tail[0] - th_tip * math.cos(SG_YAW), trig_tail[1] - th_tip * math.sin(SG_YAW), trig_tail[2] - T_CORD_Z), name="rear_pull_handle")

bx0 = XP + (-L_BALL - 1.30) * math.cos(psi_arm) + 1.30 * math.sin(psi_arm)
bz0 = ZP + (L_BALL + 1.30) * math.sin(psi_arm) + 1.30 * math.cos(psi_arm)
ft = math.clamp((stroke - 1.0) * 0.12, 0.0, 0.05)
# Ball speed (mm/s) and direction (deg above horizontal) as it leaves, at full cock, three traps, from
# `mise run hornsim` (the arm with the taller lip, 2026-12-02). With the front stop the ball leaves at arm 54.6 deg,
# 2 deg before the arm reaches its stop; the animation keeps it in the cup until the stop.
FLIGHT = {56: (7590.0, 37.8), 48: (6910.0, 43.3), 40: (6220.0, 50.9), 32: (5740.0, 57.9)}
v0, launch_deg = FLIGHT[stop_deg]
ball = sphere(21.335, center=(bx0 + v0 * math.cos(launch_deg) * ft, 0.0, bz0 + v0 * math.sin(launch_deg) * ft - 0.5 * 9806.65 * ft * ft), name="regulation_golf_ball")
ball.material(preset=preset.abs, color="#f5f6fa", roughness=0.24, texture="dots", scale=4.2)

animation("floor_flush_catapult_launch", [
    # Near-side view from the trap side, so the bails' sweep (171 deg cocked -> 34 deg at the arm stop) is visible.
    keyframe(0.0, stroke=-0.20, camera=view(az=-14, el=10), ease=ease.linear),
    keyframe(0.65, stroke=0.0, camera=view(az=-14, el=10), ease=ease.ease_in),
    keyframe(1.95, stroke=1.0, camera=view(az=-14, el=10), ease=ease.linear),
    keyframe(3.20, stroke=1.40, camera=view(az=-14, el=10)),
], fps=20, loop=True)


def verify_floor_flush_rubric_and_clearances():
    assert_solid(coupler_posed)
    assert_solid(arm_posed)
    # Linkage: full cock holds bails at TH_COCK_FULL and the cord stays taut through the stroke
    if stroke <= 0.0 and notch == 6:
        assert_true(abs(theta_bail - TH_COCK_FULL) < 0.2, msg="Full-cock bail angle %s, expected %s" % (theta_bail, TH_COCK_FULL))
    assert_true(theta_bail > TH_REST + 5.0, msg="Cord goes slack at stroke=%s" % stroke)
    for cord in [dc1, dc2]:
        for obs in [arm_posed, coupler_posed, base_board, st_r, st_l, stop_rubber] + traps_wood + springs_fixed:
            dco = distance(cord, obs)
            if not ((cord.name == "drive_cord_lower" and obs.name == "mtc180_bail_coupler_posed") or (cord.name == "drive_cord_upper" and obs.name == "mtc180_throwing_arm_posed")):
                assert_true(not dco.overlap, msg="%s runs through %s at stroke=%s" % (cord.name, obs.name, stroke))
    assert_true(not distance(post_screw, roller_posed).overlap and distance(post_screw, roller_posed).distance > 2.0, msg="Cord post bolt too close to roller at stroke=%s" % stroke)
    assert_true(not distance(post_screw, st_r).overlap and not distance(post_screw, st_l).overlap, msg="Cord post through-bolt/nut hits stanchion at stroke=%s" % stroke)
    assert_true(distance(arm_posed, roller_posed).distance > 2.0, msg="Horn tip too close to roller at stroke=%s" % stroke)
    # Rubric Design #4 & #5: base <= 25.4 mm (1"), inside 609.6 x 609.6 mm (2'x2'), traps flush on base, ball < 76.2 mm (3") of ground
    assert_true(T_BOARD <= 25.4, msg="Base thicker than 1 inch")
    if stroke <= 0.0 and notch >= 4:
        assert_true((bz0 - 21.335) < 76.2 and (bz0 - 21.335) > T_BOARD + 4.0, msg="Cocked ball bottom height out of bounds: %s" % (bz0 - 21.335))
    for fl_part in traps_wood + [st_r, st_l]:
        df = distance(fl_part, base_board)
        assert_true(not df.overlap and df.distance < 0.05, msg="%s not flat on floor-flush board (gap=%s)" % (fl_part.name, df.distance))
    # Every trap, the rubber strip and the coupler at any angle stay inside the board's 204 mm width, 3 mm in.
    for part in traps_wood + [front_bail_pad, coupler_posed]:
        lo_p, hi_p = part.bbox()
        assert_true(lo_p[1] >= -99.0 and hi_p[1] <= 99.0, msg="%s reaches past the board's side: y %s .. %s" % (part.name, lo_p[1], hi_p[1]))
    for sp in springs_moving + springs_fixed:
        ds = distance(coupler_posed, sp)
        assert_true(not ds.overlap and ds.distance > 2.0, msg="Bail coupler too close to %s: %s mm" % (sp.name, ds.distance))
    for bl in bails:
        assert_true(not distance(coupler_posed, bl).overlap, msg="Bail coupler overlaps %s" % bl.name)
    # The cord toggle on the coupler's smooth face clears everything wherever the bails go, and stays 3 mm off the
    # traps and their rubber strip, which it faces as the bails come forward.
    assert_true(not distance(toggle_posed, coupler_posed).overlap, msg="toggle drawn into the coupler")
    for obs in [base_board, st_r, st_l, roller_posed, guide_roller_posed, string_guide_posed, arm_posed, stop_rubber, ball, dc1, dc2] + springs_fixed + springs_moving + bails:
        assert_true(not distance(toggle_posed, obs).overlap, msg="cord toggle hits %s at stroke=%s, notch %s, %s traps" % (obs.name, stroke, notch, traps))
    for obs in [front_bail_pad] + traps_wood:
        dt = distance(toggle_posed, obs)
        assert_true(not dt.overlap and dt.distance > 3.0, msg="cord toggle %s mm from %s at stroke=%s" % (dt.distance, obs.name, stroke))
    lo_t, hi_t = toggle_posed.bbox()
    assert_true(lo_t[1] >= -99.0 and hi_t[1] <= 99.0, msg="cord toggle reaches past the board's side")
    for obs in [base_board, st_r, st_l, roller_posed, front_bail_pad, guide_roller_posed, string_guide_posed] + traps_wood:
        assert_true(not distance(arm_posed, obs).overlap, msg="Arm hits %s at stroke=%s" % (obs.name, stroke))
        assert_true(not distance(coupler_posed, obs).overlap, msg="Coupler hits %s at stroke=%s" % (obs.name, stroke))
        assert_true(not distance(ball, obs).overlap, msg="Ball hits %s at stroke=%s" % (obs.name, stroke))
    assert_true(not distance(ball, stop_rubber).overlap, msg="Ball hits stop sleeve at stroke=%s" % stroke)
    assert_true(not distance(ball, arm_posed).overlap, msg="Ball interpenetrates throwing arm V-cup at stroke=%s" % stroke)
    if stroke <= -0.20:
        dsp = distance(arm_posed, pawl_posed)
        assert_true(not dsp.overlap and dsp.distance < 0.85, msg="Sear pawl fails to engage tooth at notch=%s (gap=%s, overlap=%s)" % (notch, dsp.distance, dsp.overlap))
    if stroke > -0.04:
        # From 9.6 deg of pull (stroke -0.04) the nose is below the tooth tips and the arm may go.
        assert_true(not distance(arm_posed, pawl_posed).overlap, msg="Arm hits sear pawl at stroke=%s" % stroke)
    # The sear, tab and tail clear the stanchions, the board and bolt E's roller wherever the string puts them.
    for obs in [st_r, st_l, base_board, guide_roller_posed]:
        assert_true(not distance(pawl_posed, obs).overlap, msg="Sear hits %s at stroke=%s" % (obs.name, stroke))
    assert_true(not distance(guide_roller_posed, st_r).overlap and not distance(guide_roller_posed, st_l).overlap, msg="bolt-E roller longer than the gap")
    if stroke <= 0.0:
        # Cocked: the trigger string runs clear of the arm, the ball and the stanchions.
        for tc in trigger_string:
            for obs in [arm_posed, ball, st_r, st_l, base_board]:
                assert_true(not distance(tc, obs).overlap, msg="%s runs through %s at notch %s, stroke=%s" % (tc.name, obs.name, notch, stroke))
        # The T-handle rests on the board behind the string guide (pulled, it is in the hand, past the rear edge),
        # clear of the guide, the cocked arm and the ball.
        lo_h, hi_h = pull_handle.bbox()
        if stroke <= -0.20:
            assert_true(lo_h[0] > -292.0 and abs(lo_h[2] - T_BOARD) < 0.01, msg="T-handle off the board: %s .. %s" % (lo_h, hi_h))
        for obs in [string_guide_posed, arm_posed, ball]:
            dh = distance(pull_handle, obs)
            assert_true(not dh.overlap and dh.distance > 3.0, msg="T-handle %s mm from %s at notch %s, stroke=%s" % (dh.distance, obs.name, notch, stroke))
    if stroke <= -0.20 and notch == 6:
        # Cocking to notch 6 pushes the arm a little past the notch until the sear clicks in. The cup end meets the
        # board about 1 deg past (the nose clears the step at the notch itself, so that is room enough); bolt E's
        # roller must stay out of the way: more than 2 mm below the arm, which is 2 deg at its distance.
        over = build_throwing_arm(name="arm_over").translate((0.0, 0.0, -W_ARM / 2.0)).rotate(90.0, axis=(1.0, 0.0, 0.0)).rotate(psi_cock - 0.8, axis=(0.0, 1.0, 0.0)).translate((XP, 0.0, ZP), name="arm_overtravel")
        for obs in [guide_roller_posed, base_board, string_guide_posed, pawl_posed]:
            assert_true(not distance(over, obs).overlap, msg="arm pushed 0.8 deg past notch 6 hits %s" % obs.name)
        gap_e = distance(arm_posed, guide_roller_posed)
        assert_true(not gap_e.overlap and gap_e.distance > 2.0, msg="bolt-E roller only %s mm under the arm at notch 6" % gap_e.distance)
    return arm_posed.volume()


def verify_sear_tab():
    # Pressed down while cocking, the sear turns nose-up until the nose meets the bottom of the notch, about
    # 3.4 deg; at 3 deg the tail and tab must still be off the board and behind the stanchions.
    pressed = pose_sear(pawl_raw, -3.0, "sear_pressed")
    for obs in [st_r, st_l, base_board]:
        assert_true(not distance(pressed, obs).overlap, msg="pressed sear hits %s" % obs.name)
    lo, hi = pawl_posed.bbox()
    assert_true(hi[1] > Y_CHEEK + 9.0 + 4.0, msg="tab reaches only %s mm to the left" % hi[1])
    assert_true(lo[1] > -7.1, msg="sear sticks out to the right: %s" % lo[1])
    return hi[1]


def _dead_centre():
    # Arm angle at which the cord post, the arm pivot and the roller line up: the cord's path from the roller to
    # the post is then at its shortest, and past it the cord pulls the arm back instead of forward.
    best, shortest = 0.0, 1.0e9
    for i in range(400, 700):
        length = cord_path(TH_REST, i / 10.0, LINK)[0]
        if length < shortest:
            best, shortest = i / 10.0, length
    return best


PSI_DEAD = _dead_centre()
PSI_BOARD = HORN_A + math.asin((ZP - T_BOARD - 8.8) / HORN_R)      # the horn tip (8.8 mm about the cord post) on the board


def verify_stop_holes():
    # Front hole: the arm must cross dead centre before it meets the stop, by enough that the ball has gone
    # (it leaves 0.4 deg past dead centre), and must stop well short of the horn tip reaching the board.
    # The other holes stop the arm before dead centre, as the first stanchions' front hole did.
    stop_at = STOP_ARM_DEG[stop_deg]
    if stop_deg == 56:
        # The ball leaves about 0.4 deg past dead centre (analysis/horn_ball_sim.py); with the roller at 22 mm
        # dead centre is at 54.2 deg, so the 56.4 deg stop still meets the arm after the ball has gone.
        assert_true(stop_at >= PSI_DEAD + 1.5, msg="front stop at %s deg is less than 1.5 deg past dead centre (%s)" % (stop_at, PSI_DEAD))
        assert_true(stop_at <= PSI_BOARD - 5.0, msg="front stop at %s deg is less than 5 deg short of the horn reaching the board (%s)" % (stop_at, PSI_BOARD))
    else:
        assert_true(stop_at <= PSI_DEAD - 4.0, msg="stop at %s deg is less than 4 deg before dead centre (%s)" % (stop_at, PSI_DEAD))
    # The hole's position must agree with its name: one degree before the stop the arm is clear of the rubber
    # sleeve, and at the whole-degree pose it is within 0.6 mm of touching.
    if stroke >= 1.0:
        gap = distance(arm_posed, stop_rubber)
        assert_true(not gap.overlap and gap.distance < 0.6, msg="arm at %s deg is %s mm from the %s deg stop sleeve (overlap %s)" % (psi_arm, gap.distance, stop_deg, gap.overlap))
        for obs in [base_board, st_r, st_l, roller_posed] + traps_wood:
            assert_true(not distance(arm_posed, obs).overlap, msg="arm on the %s deg stop hits %s" % (stop_deg, obs.name))
        assert_true(not distance(post_screw, st_r).overlap and not distance(post_screw, st_l).overlap, msg="cord post bolt hits a stanchion on the %s deg stop" % stop_deg)
        assert_true(not distance(ball, stop_rubber).overlap, msg="ball in the cup touches the %s deg stop sleeve" % stop_deg)
    if stroke >= 1.0:
        # On every stop the cord holds the bails up; the toggle under the coupler stays 3 mm off the traps and strip.
        for obs in [front_bail_pad, base_board] + traps_wood:
            dt = distance(toggle_posed, obs)
            assert_true(not dt.overlap and dt.distance > 3.0, msg="cord toggle %s mm from %s on the %s deg stop" % (dt.distance, obs.name, stop_deg))
    for hx, hz in STOP_HOLES.values():
        r = math.sqrt((hx - XP) * (hx - XP) + (hz + T_BOARD - ZP) * (hz + T_BOARD - ZP))
        assert_true(abs(r - 83.85) < 0.1, msg="stop hole at %s, %s is %s mm from the arm pivot" % (hx, hz, r))
    return PSI_DEAD, PSI_BOARD


test("floor-flush rubric compliance + IMG_4479 spring clearance (>2mm) + 8-pose sweep", verify_floor_flush_rubric_and_clearances, sweep={"stroke": [-0.20, -0.02, 0.06, 0.25, 0.50, 0.75, 0.98, 1.30]})
test("all 6 ratchet quadrant notches engage gravity sear cleanly + Notches 4-6 < 3 in", verify_floor_flush_rubric_and_clearances, sweep={"notch": [1, 2, 3, 4, 5, 6]})
test("each stop hole stops the arm where its name says; the front one past dead centre, short of the board", verify_stop_holes, sweep={"stop_deg": [32, 40, 48, 56], "stroke": [1.0]})
test("the sear's tab reaches out to the left behind the stanchions and clears them and the board when pressed", verify_sear_tab)
test("four traps side by side: the wider coupler clears every spring and bail, stays on the board, 8-pose sweep", verify_floor_flush_rubric_and_clearances, sweep={"traps": [4], "stroke": [-0.20, -0.02, 0.06, 0.25, 0.50, 0.75, 0.98, 1.30]})
