# Named rigid sub-assemblies for WebGL/Three.js runtime animation (units: mm -> GLB metres, +Y up).
load("shared/cad/bail_coupler.star", "build_bail_coupler", "WIRE_HALF_CC", "Z_WIRE", "X_M4", "M4_YS")
load("v51_cord_horn/cad/throwing_arm.star", "build_throwing_arm", "W_ARM", "HORN_R", "HORN_A", "POST_Z", "POST_H")
load("v51_cord_horn/cad/stanchion_trigger.star", "build_stanchion_cheek", "build_trigger_and_rollers", "T_BOARD", "Y_CHEEK")
load("direct_arm_rail/cad/direct_arm.star", "build_direct_arm", "build_ball_backstop", "FLOOR_T", "BLOCK_HOLE_OFF")
load("direct_arm_rail/cad/direct_trigger.star", "build_sear_hook", "build_sear_bracket", "build_stop_wedge", "stop_wedge_dims", "SEAR_T", "STOP_W", "PAD_T")

# 1) v5.1 Throwing arm + M4 horn post hardware centered at arm pivot (0, 0, 0)
v51_arm_body = build_throwing_arm(name="v51_arm_raw").translate((0.0, 0.0, -W_ARM / 2.0)).rotate(90.0, axis=(1.0, 0.0, 0.0), name="v51_arm_body")
_tx, _tz = HORN_R * math.cos(HORN_A), HORN_R * math.sin(HORN_A)
v51_post_screw = (
    union([
        cylinder(6.0, 1.0, at=(_tx, _tz, POST_Z + POST_H), name="pw"),
        cylinder(3.5, 3.0, at=(_tx, _tz, POST_Z + POST_H + 1.0), name="ph"),
        cylinder(4.0, 3.2, at=(_tx, _tz, -3.2), name="pn"),
    ], kernel=kernel.mesh, name="ps_raw")
    .translate((0.0, 0.0, -W_ARM / 2.0)).rotate(90.0, axis=(1.0, 0.0, 0.0), name="v51_post_screw")
)
v51_post_screw.material(preset=preset.steel, color="#b2bec3")

# 2) Shared 3-bail coupler centered at trap hinge (0, 0, 0), and the four-trap one (2026-12-02)
bail_coupler = build_bail_coupler(name="bc_raw").translate((0.0, 0.0, -Z_WIRE), name="bail_coupler")
bail_coupler_4 = build_bail_coupler(name="bc4_raw", traps=4).translate((0.0, 0.0, -Z_WIRE), name="bail_coupler_4")

# 3) v5.1 Stanchions (in board frame where X=0 is XH=124), roller, CoP stop sleeve + rubber, gravity sear
v51_stanchion_r = build_stanchion_cheek(side=1, name="sr_raw").rotate(90.0, axis=(1.0, 0.0, 0.0)).translate((0.0, -Y_CHEEK, T_BOARD + 0.01), name="v51_stanchion_r")
v51_stanchion_l = build_stanchion_cheek(side=-1, name="sl_raw").rotate(90.0, axis=(1.0, 0.0, 0.0)).rotate(180.0, axis=(0.0, 0.0, 1.0)).translate((0.0, Y_CHEEK, T_BOARD + 0.01), name="v51_stanchion_l")

_stop_sl, _roller_raw, _pawl_raw = build_trigger_and_rollers(prefix="sim")
v51_stop_sleeve = _stop_sl.translate((0.0, 0.0, -9.9)).rotate(90.0, axis=(1.0, 0.0, 0.0), name="v51_stop_sleeve")
v51_stop_rubber = subtract([
    cylinder(10.0, 19.2, name="srb_o").translate((0.0, 0.0, -9.6)).rotate(90.0, axis=(1.0, 0.0, 0.0)),
    cylinder(7.25, 20.4, at=(0.0, 0.0, -10.2)).rotate(90.0, axis=(1.0, 0.0, 0.0)),
], kernel=kernel.mesh, name="v51_stop_rubber")
v51_stop_rubber.material(color="#2d3436", roughness=0.9)
v51_roller = _roller_raw.translate((0.0, 0.0, -9.7)).rotate(90.0, axis=(1.0, 0.0, 0.0), name="v51_roller")
v51_sear_pawl = _pawl_raw.translate((0.0, 0.0, -7.0)).rotate(90.0, axis=(1.0, 0.0, 0.0), name="v51_sear_pawl")

# 4) Single Victor M040 trap base + coil + single bail + moving spring leg (for N=1..8 traps)
victor_wood_single = box(98.4, 46.1, 8.0, at=(-49.2, -23.05, 0.0), name="victor_wood_single")
victor_wood_single.material(color="#e0bc87", roughness=0.6)
victor_coil_single = cylinder(3.35, 30.6, name="vc_raw").rotate(90.0, axis=(1.0, 0.0, 0.0)).translate((0.0, 12.9, 11.5), name="victor_coil_single")
victor_coil_single.material(preset=preset.steel, color="#2f3640")

_c45 = 3.0 * math.cos(45.0)
_bp = (
    curve((0.0, -WIRE_HALF_CC, 0.0), name="vbp")
    .line((41.10, -WIRE_HALF_CC, 0.0))
    .arc((44.10, -WIRE_HALF_CC + 3.0, 0.0), via=(41.10 + _c45, -WIRE_HALF_CC + 3.0 - _c45, 0.0))
    .line((44.10, WIRE_HALF_CC - 3.0, 0.0))
    .arc((41.10, WIRE_HALF_CC, 0.0), via=(41.10 + _c45, WIRE_HALF_CC - 3.0 + _c45, 0.0))
    .line((0.0, WIRE_HALF_CC, 0.0))
)
victor_bail_single = sweep_along(sketch(YZ, name="vbs").circle(0.88, center=(-WIRE_HALF_CC, 0.0)), _bp, name="victor_bail_single")
victor_bail_single.material(preset=preset.steel, color="#cd7f32")
victor_spring_leg = sweep_along(
    sketch(YZ, name="vss").circle(0.85, center=(-16.5, 2.4)),
    curve((0.0, -16.5, 2.4), name="vsp").line((25.7, -21.2, 1.9)),
    name="victor_spring_leg",
)
victor_spring_leg.material(preset=preset.steel, color="#2f3640")

# 5) Direct-drive arm, coupler screws, backstop, sear bracket/hook, and foam stop wedge
direct_arm_body = build_direct_arm(name="da_raw").rotate(180.0, axis=(1.0, 0.0, 0.0)).translate((0.0, 0.0, -Z_WIRE), name="direct_arm_body")
_hw = []
for _i, _ym in enumerate(M4_YS):
    _hw.append(cylinder(4.5, 1.0, at=(X_M4, _ym, 4.0), name="dw_" + str(_i)))
    _hw.append(cylinder(3.5, 3.0, at=(X_M4, _ym, 5.0), name="dh_" + str(_i)))
direct_coupler_screws = union(_hw, kernel=kernel.mesh, name="dcs_raw").translate((0.0, 0.0, -Z_WIRE), name="direct_coupler_screws")
direct_coupler_screws.material(preset=preset.steel, color="#b2bec3")
direct_backstop_body = build_ball_backstop(name="db_raw").translate((-BLOCK_HOLE_OFF, 0.0, FLOOR_T)).rotate(180.0, axis=(1.0, 0.0, 0.0)).translate((0.0, 0.0, -Z_WIRE), name="direct_backstop_body")

direct_sear_bracket = build_sear_bracket(name="direct_sear_bracket")
direct_sear_hook = build_sear_hook(name="dsh_raw").translate((0.0, 0.0, -SEAR_T / 2.0)).rotate(90.0, axis=(1.0, 0.0, 0.0), name="direct_sear_hook")
_wx0, _wx1, _wh0, _wh1 = stop_wedge_dims(T_BOARD + 8.0 + 3.50, T_BOARD)
direct_stop_wedge = build_stop_wedge(_wx1 - _wx0, _wh0, _wh1, name="direct_stop_wedge")
direct_stop_pad = extrude(
    sketch(XZ.offset(-STOP_W / 2.0), name="dsp_sk").polygon([(0.0, _wh0 + 0.02), (_wx1 - _wx0, _wh1 + 0.02), (_wx1 - _wx0, _wh1 + PAD_T), (0.0, _wh0 + PAD_T)]),
    STOP_W, name="direct_stop_pad",
)
direct_stop_pad.material(color="#2d3436", roughness=0.9)
