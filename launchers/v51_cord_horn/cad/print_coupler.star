# Bambu Lab H2S plate of the 3-bail coupler alone, for printing it ahead of the rest to test its fit on the traps.
#
# Orange PETG Basic from AMS slot 4, with the printer, process and filament settings of every other plate
# (assets/h2s_hf_petg_basic_4color.3mf, scripts/make_plate_template.py). The coupler is the same one the plate of
# everything but the arm carries; launchers/shared/cad/print_bail_coupler.star exports the model and its drawing.
load("../../shared/cad/bail_coupler.star", "build_bail_coupler")

SLOT_ORANGE = 4          # AMS slot 4, Bambu PETG Basic orange, as loaded on 2026-11-30
BED_X = 340.0
BED_Y = 320.0

coupler = build_bail_coupler(name="mtc180_coupler_ref")
_lo, _hi = coupler.bbox()
coupler_on_bed = build_bail_coupler(name="coupler_bed_raw").translate(
    (BED_X / 2.0 - (_lo[0] + _hi[0]) / 2.0, BED_Y / 2.0 - (_lo[1] + _hi[1]) / 2.0, -_lo[2]), name="mtc180_coupler_on_bed")
coupler_on_bed.material(preset=preset.petg_glossy, color="#FF671F", roughness=0.32)   # the plate takes its filament colour from this

PROJECT = "mtc180_coupler_h2s.3mf"
export(coupler_on_bed, PROJECT, flavor=flavor.bambu, plate="MTC-180 v5.1 Bail Coupler (H2S)", name="orange_bail_coupler",
       extruder=SLOT_ORANGE, template=asset("h2s_hf_petg_basic_4color.3mf"), tolerance=0.01)
plate_images(PROJECT, background="studio")


def verify_coupler_plate():
    assert_solid(coupler_on_bed)
    assert_printable(coupler_on_bed, printer="bambu_h2s", nozzle=0.4, layer_height=0.24, max_overhang=46)
    lo, hi = coupler_on_bed.bbox()
    assert_true(lo[0] >= 3.0 and lo[1] >= 3.0 and hi[0] <= BED_X - 3.0 and hi[1] <= BED_Y - 3.0 and abs(lo[2]) < 0.01,
                msg="the coupler leaves the 3 mm bed margin or is off the bed: %s .. %s" % (lo, hi))
    return coupler_on_bed.volume()


test("coupler plate: one solid, printable at 0.24 mm, on the bed inside a 3 mm margin", verify_coupler_plate)
