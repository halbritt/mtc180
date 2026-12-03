# The drive cord's toggle at the coupler (2026-12-02): a printed red PETG one in place of the nail stub. The folded
# end of the doubled drive cord comes through the coupler's cord eye from the slotted face; the toggle goes through
# that loop and lies along the coupler on its smooth face, across the hole, flat face down.
#
# A faceted horn toggle, bowed a little in plan: thickest either side of a groove that holds the loop in the
# middle, over the hole, and tapering to both ends. It prints lying on its flat face: every section has a flat
# bottom with 45-degree chamfers, straight sides and a faceted arched top, and one smooth skin runs through all of
# them.
#
# Load: the coupler face carries the toggle outside the eye's 6.6 mm chamfer mouth and the loop pulls it down in the
# middle. At the 440 N full-energy cord peak the groove sees about 13 MPa in tension on its flat face and 16 MPa in
# compression on its arch (verify_toggle_strength), well under what PETG takes along its printed lines. Print it solid.

TOGGLE_LEN = 32.0
# (x along the toggle, width, height) of each section, one end to the other: a duffle-coat horn toggle, thickest
# beside the groove in the middle and tapering to both ends. The groove floor is the narrowest section.
GROOVE_W = 8.0
GROOVE_H = 7.8
_HALF = [
    (0.0, GROOVE_W, GROOVE_H),
    (1.4, GROOVE_W, GROOVE_H),
    (3.0, 9.8, 9.4),
    (7.0, 9.4, 9.0),
    (11.0, 8.2, 7.8),
    (14.4, 6.6, 6.2),
    (16.0, 4.8, 4.4),
]
TOGGLE_STATIONS = [(-x, w, h) for x, w, h in reversed(_HALF[1:])] + _HALF
BOW = 1.2                   # the ends sweep back this far from the middle, in plan, like a horn
TOGGLE_W = 9.8
TOGGLE_H = 9.7              # how far it stands off the coupler face: the smooth skin rises 0.3 mm over the shoulders
EYE_MOUTH_R = 3.3           # the coupler's cord eye opens to 6.6 mm at the smooth face (bail_coupler.star)
TOP_FACETS = 6


def _outline(w, h, dy=0.0):
    # Flat bottom (z = 0) with 45-degree chamfers, vertical sides to 40% of the height, then an arch of TOP_FACETS
    # facets over the top. Every section has the same 11 corners so the loft pairs them one to one.
    c = 0.2 * w
    zs = 0.4 * h
    pts = [(-w / 2.0 + c, 0.0), (w / 2.0 - c, 0.0), (w / 2.0, c)]
    for i in range(TOP_FACETS + 1):
        a = 180.0 * i / TOP_FACETS
        pts.append((w / 2.0 * math.cos(a), zs + (h - zs) * math.sin(a)))
    pts.append((-w / 2.0, c))
    return [(y + dy, z) for y, z in pts]


def build_cord_toggle(name="mtc180_cord_toggle"):
    # Local frame: X along the toggle, the groove centred on X = 0, Y = 0; flat face on Z = 0, the arch up; the
    # ends bow toward -Y.
    sections = [sketch(YZ.offset(x), name=name + "_s%d" % i).polygon(_outline(w, h, -BOW * (x / (TOGGLE_LEN / 2.0)) * (x / (TOGGLE_LEN / 2.0))))
                for i, (x, w, h) in enumerate(TOGGLE_STATIONS)]
    toggle = loft(sections, ruled=False, name=name)
    toggle.material(preset=preset.petg_glossy, color="#D6001C", roughness=0.34)
    return toggle


def _slice(toggle, x, name):
    # Width, height and area of the solid's section at x: a 0.2 mm slice.
    sl = intersect(toggle, box(0.2, 40.0, 40.0, at=(x - 0.1, -20.0, -10.0), name=name + "_slab"), kernel=kernel.mesh, name=name)
    a, b = sl.bbox()
    return b[1] - a[1], b[2] - a[2], sl.volume() / 0.2


def section_properties(pts):
    # Area, centroid height and second moment of area about the centroid (bending about the horizontal axis).
    A, Sz, Izz = 0.0, 0.0, 0.0
    for i in range(len(pts)):
        y0, z0 = pts[i]
        y1, z1 = pts[(i + 1) % len(pts)]
        cr = y0 * z1 - y1 * z0
        A += cr / 2.0
        Sz += (z0 + z1) * cr / 6.0
        Izz += (z0 * z0 + z0 * z1 + z1 * z1) * cr / 12.0
    zc = Sz / A
    return A, zc, Izz - A * zc * zc


def verify_toggle_strength():
    t = build_cord_toggle(name="tchk")
    # The groove floor as built: the smooth skin dips a little between the drawn sections, so take the smallest
    # section along the floor and check that the drawn outline at those sizes matches the solid's.
    cuts = [_slice(t, x, "tchk_sl%d" % i) for i, x in enumerate([-1.4, -0.7, 0.0, 0.7, 1.4])]
    w = min([c[0] for c in cuts])
    h = min([c[1] for c in cuts])
    A, zc, I = section_properties(_outline(w, h))
    assert_true(w > GROOVE_W - 0.1 and h > GROOVE_H - 0.1, msg="groove floor down to %s wide, %s high" % (w, h))
    assert_true(abs(A - min([c[2] for c in cuts])) / A < 0.02, msg="groove section %s mm2 drawn, %s built" % (A, [c[2] for c in cuts]))
    # Bending at the groove: the whole cord pull in the middle, the coupler face carrying the toggle outside the
    # eye's mouth, M = F/2 * mouth radius (conservative: the loop spreads over the groove floor).
    m = 440.0 / 2.0 * EYE_MOUTH_R
    tension, compression = m * zc / I, m * (h - zc) / I
    assert_true(tension < 15.0 and compression < 18.0, msg="groove stress at 440 N: %s MPa tension, %s compression" % (tension, compression))
    return tension, compression


def verify_toggle_print():
    t = build_cord_toggle(name="tpr")
    assert_solid(t)
    assert_printable(t, printer="bambu_h2s", nozzle=0.4, layer_height=0.24, max_overhang=46)
    lo, hi = t.bbox()
    assert_true(abs(lo[2]) < 0.01 and abs(hi[2] - TOGGLE_H) < 0.05, msg="toggle stands %s .. %s" % (lo[2], hi[2]))
    assert_true(abs(hi[0] - lo[0] - TOGGLE_LEN) < 0.01 and abs(hi[1] - lo[1] - TOGGLE_W - BOW * 0.4) < 0.4, msg="toggle is %s x %s" % (hi[0] - lo[0], hi[1] - lo[1]))
    # It cannot follow the loop through the eye: even its ends are wider than the 4.4 mm hole.
    assert_true(TOGGLE_STATIONS[0][1] > 4.4 and TOGGLE_STATIONS[0][2] > 4.0, msg="toggle ends fit through the eye")
    return t.volume()
