# Standalone Bambu Lab H2S Print & Multi-Nozzle Test for MTC-180 v5 Monolithic Throwing Arm + Cord Horn + 6-Notch Quadrant
load("throwing_arm.star", "build_throwing_arm")

# The 3MF is a ready-to-slice plate: the arm lies flat in the middle of the bed in its design colour, green PETG
# Basic, as the project's filament 1, with the printer, process and filament settings of
# assets/h2s_hf_petg_basic_4color.3mf (scripts/make_plate_template.py). The project takes the filament colour from
# the part, so filament 1 is green here although the template's is red.
SLOT_GREEN = 1
BED_X = 340.0
BED_Y = 320.0

arm = build_throwing_arm(name="mtc180_throwing_arm")
_lo, _hi = arm.bbox()
arm_on_bed = build_throwing_arm(name="arm_bed_raw").translate((BED_X / 2.0 - (_lo[0] + _hi[0]) / 2.0, BED_Y / 2.0 - (_lo[1] + _hi[1]) / 2.0, -_lo[2]), name="mtc180_throwing_arm_on_bed")
arm_on_bed.material(preset=preset.petg_glossy, color="#009639", roughness=0.32)   # the plate takes its filament colour from this

export(arm, "mtc180_throwing_arm.stl", tolerance=0.01)
export(arm_on_bed, "mtc180_throwing_arm_h2s.3mf", flavor=flavor.bambu, plate="MTC-180 v5 Throwing Arm + Cord Horn + 6-Notch Quadrant (H2S)", name="green_throwing_arm",
       extruder=SLOT_GREEN, template=asset("h2s_hf_petg_basic_4color.3mf"), tolerance=0.01)
plate_images("mtc180_throwing_arm_h2s.3mf", background="studio")

dwg = drawing(
    arm, view="three-view", sheet="A3", hidden="dashed", units="mm",
    title="MTC-180 v5 Monolithic Throwing Arm (Cord Horn + 6-Notch Sear Quadrant + Self-Centering Open V-Cup)",
    name="throwing_arm_sheet",
)
export_pdf(dwg, "mtc180_throwing_arm_drawing.pdf")
export_svg(dwg, "mtc180_throwing_arm_drawing.svg")


def verify_throwing_arm_h2s():
    assert_solid(arm)
    assert_printable(arm, printer="bambu_h2s", nozzle=0.4, layer_height=0.28, max_overhang=46)
    assert_printable(arm, printer="bambu_h2s", nozzle=0.6, layer_height=0.40, max_overhang=46)
    assert_printable(arm, printer="bambu_h2s", nozzle=0.8, layer_height=0.44, max_overhang=46)
    assert_printable(arm_on_bed, printer="bambu_h2s", nozzle=0.4, layer_height=0.24, max_overhang=46)
    lo, hi = arm_on_bed.bbox()
    assert_true(lo[0] >= 3.0 and lo[1] >= 3.0 and hi[0] <= BED_X - 3.0 and hi[1] <= BED_Y - 3.0 and abs(lo[2]) < 0.01,
                msg="the arm leaves the 3 mm bed margin or is off the bed: %s .. %s" % (lo, hi))
    return arm.volume()


test("monolithic throwing arm passes H2S 0.4, 0.6 TC, and 0.8 TC printability with zero supports", verify_throwing_arm_h2s)
