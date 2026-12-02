# Bambu Lab H2S plate of the four-trap bail coupler (2026-12-02): the three-trap coupler one trap wider, for a fourth
# Victor trap butted beside the other three, with the joint between the middle two on the board's centre line.
# Nothing else changes: the cord eye stays on the centre line at the same radius, so the drive cord, the arm and the
# stanchions are the same.
#
# Orange PETG Basic from AMS slot 4, with the printer, process and filament settings of every other plate
# (assets/h2s_hf_petg_basic_4color.3mf, scripts/make_plate_template.py).
load("../../shared/cad/bail_coupler.star", "build_bail_coupler", "trap_centres", "coupler_half_width", "WIRE_HALF_CC", "X_MIN")

TRAPS = 4
SLOT_ORANGE = 4
BED_X = 340.0
BED_Y = 320.0
BOARD_HALF = 102.0       # the board is 204 mm wide

_ref = build_bail_coupler(name="c4_ref", traps=TRAPS)
_lo, _hi = _ref.bbox()
coupler_on_bed = build_bail_coupler(name="c4_bed_raw", traps=TRAPS).translate(
    (BED_X / 2.0 - (_lo[0] + _hi[0]) / 2.0, BED_Y / 2.0 - (_lo[1] + _hi[1]) / 2.0, -_lo[2]), name="mtc180_four_trap_coupler_on_bed")
coupler_on_bed.material(preset=preset.petg_glossy, color="#FF671F", roughness=0.32)   # the plate takes its filament colour from this

PROJECT = "mtc180_coupler_4trap_h2s.3mf"
export(coupler_on_bed, PROJECT, flavor=flavor.bambu, plate="MTC-180 v5.1 Four-Trap Bail Coupler (H2S)", name="orange_four_trap_coupler",
       extruder=SLOT_ORANGE, template=asset("h2s_hf_petg_basic_4color.3mf"), tolerance=0.01)
plate_images(PROJECT, background="studio")


def verify_coupler_plate():
    assert_solid(coupler_on_bed)
    assert_printable(coupler_on_bed, printer="bambu_h2s", nozzle=0.4, layer_height=0.24, max_overhang=46)
    lo, hi = coupler_on_bed.bbox()
    assert_true(lo[0] >= 3.0 and lo[1] >= 3.0 and hi[0] <= BED_X - 3.0 and hi[1] <= BED_Y - 3.0 and abs(lo[2]) < 0.01,
                msg="the coupler leaves the 3 mm bed margin or is off the bed: %s .. %s" % (lo, hi))
    return coupler_on_bed.volume()


def verify_four_bails():
    c = build_bail_coupler(name="c4_chk", traps=TRAPS)
    lo, hi = c.bbox()
    assert_true(abs(hi[1] - coupler_half_width(TRAPS)) < 0.01 and abs(lo[1] + coupler_half_width(TRAPS)) < 0.01,
                msg="coupler spans y %s .. %s" % (lo[1], hi[1]))
    assert_true(hi[1] <= BOARD_HALF - 3.0, msg="the coupler is %s mm wide; the board is 204" % (hi[1] - lo[1]))
    # Nothing in the torsion springs' zone, and a solid driven floor under every one of the eight side wires.
    spring_zone = box(28.4, 2.0 * BOARD_HALF, 12.0, at=(0.0, -BOARD_HALF, -1.0), name="c4_spring_keepout")
    assert_true(not distance(c, spring_zone).overlap, msg="coupler reaches into the X < 28.4 mm torsion-spring zone")
    wires = 0
    for i, yc in enumerate(trap_centres(TRAPS)):
        for j, sgn in enumerate([-1.0, 1.0]):
            yw = yc + sgn * WIRE_HALF_CC
            probe = box(10.0, 0.6, 1.2, at=(X_MIN + 1.0, yw - 0.3, 0.2), name="c4_drv_%d%d" % (i, j))
            v = intersect(c, probe, kernel=kernel.mesh, name="c4_hit_%d%d" % (i, j)).volume()
            assert_true(v > 0.98 * 10.0 * 0.6 * 1.2, msg="no solid driven floor under the wire at y=%s" % yw)
            wires += 1
    # One coupler a trap wider: about a third more plastic than the three-trap one.
    v3 = build_bail_coupler(name="c3_chk").volume()
    assert_true(abs(c.volume() / v3 - 4.0 / 3.0) < 0.05, msg="four-trap coupler %s mm3 against %s for three" % (c.volume(), v3))
    return wires


test("four-trap coupler plate: one solid, printable at 0.24 mm, on the bed inside a 3 mm margin", verify_coupler_plate)
test("four-trap coupler: 8 wire seats with solid floors, spring zone clear, fits the 204 mm board", verify_four_bails)
