# One-piece spacers that centre the throwing arm and the gravity sear between the stanchions.
#
# The stanchions stand 2 * Y_CHEEK = 20.4 mm apart at the board, and the 19.8 mm stop sleeve pulls their tops in
# to its own length when its nut is tightened. The 12 mm arm and the 14 mm sear are narrower than that, so each
# takes one spacer per side on its bolt:
#   arm,  bolt A: 12 mm across, 3.8 mm thick
#   sear, bolt C:  9 mm across, 2.6 mm thick
# The two kinds differ in diameter so they cannot be mixed up. A plate carries three of each: two to fit and
# one spare. Both thicknesses are a whole number of layers (0.2 mm first layer, then 0.24 mm).
# The bore is 4.8 mm, not the 4.2 mm of the earlier parts: those printed too tight for an M4 bolt.
# Printed by print_spacers.star (spacers alone) and print_colour_plates.star (with the other blue parts).

FIRST_LAYER = 0.20
LAYER = 0.24

BORE_D = 4.8
ARM_SPACER_D = 12.0
ARM_SPACER_T = 3.80
SEAR_SPACER_D = 9.0
SEAR_SPACER_T = 2.60
COUNT_EACH = 3           # two to fit, one spare


def build_spacer(d, t, name):
    ring = subtract([
        cylinder(d / 2.0, t, name=name + "_body"),
        cylinder(BORE_D / 2.0, t + 0.4, at=(0.0, 0.0, -0.2), name=name + "_bore"),
    ], kernel=kernel.mesh, name=name)
    ring.material(preset=preset.petg_glossy, color="#0086D6", roughness=0.34)
    return ring
