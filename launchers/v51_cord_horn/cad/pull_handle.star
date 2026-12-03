# The rear pull handle on the end of the trigger string, red PETG: since 2026-12-03 a T-handle (build_t_handle),
# printed by print_t_handle.star (alone) and print_colour_plates.star (with the string guide). The first build's
# 32 x 8.4 mm toggle bar (build_pull_handle) stays on the plates that printed it, print_remaining_plate.star and
# print_blue_yellow_red_plate.star.

HANDLE_LEN = 32.0
HANDLE_W = 8.4
HANDLE_CHAMFER = 1.8
HANDLE_CORD_D = 3.4


def build_pull_handle(name="mtc180_pull_handle"):
    # The assembly's rear pull handle (a 32 x 8.4 mm toggle) as a part that prints lying down: a square bar with
    # every long edge chamfered 45 degrees (no overhang past 45) and a vertical hole for the trigger string.
    w, c = HANDLE_W, HANDLE_CHAMFER
    section = sketch(YZ, name=name + "_sk").polygon([
        (c, 0.0), (w - c, 0.0), (w, c), (w, w - c), (w - c, w), (c, w), (0.0, w - c), (0.0, c),
    ])
    bar = extrude(section, HANDLE_LEN, name=name + "_bar")
    hole = cylinder(HANDLE_CORD_D / 2.0, w + 0.4, at=(HANDLE_LEN / 2.0, w / 2.0, -0.2), name=name + "_cord_hole")
    handle = subtract([bar, hole], kernel=kernel.mesh, name=name)
    handle.material(preset=preset.petg_glossy, color="#D6001C", roughness=0.34)
    return handle


# The T-handle (2026-12-03). Hold it like a starter-cord handle: the stem between two fingers, the crossbar across
# them. The crossbar is bowed, its ends swept 3 mm toward the stem, so its front face cups the fingers; the stem
# tapers from 13 to 10 mm and meets the crossbar in 6 mm fillets. Every section has a 45-degree chamfer at the bed,
# straight sides and a 4.5 mm round over the top, so it prints lying flat with no support and the stem's pull runs
# along the printed lines.
#
# The string goes in at the stem's tip, along a 2.8 mm channel and out into a pocket in the back of the crossbar,
# 7 mm wide and 4.8 mm tall, where a figure-eight stopper knot sits out of sight. Both are horizontal holes, so they
# have 45-degree roofs: the channel's comes to a point, the pocket's rises to a 4.2 mm flat bridge. The pocket fills
# the straight-sided band of the back face, between the chamfer and the round over the top, with 0.85 mm to spare
# above and below.
#
# Load: a hard 200 N yank on two fingers bends the crossbar at the end of a root fillet with about 100 N x 10 mm a
# side. The straight-sided band alone (15 x 6.5 mm) has a section modulus of 244 mm3 there, so the bending stress
# stays under 4.1 MPa, along the printed lines.
T_BAR_LEN = 64.0            # crossbar, tip to tip
T_BAR_W = 15.0              # crossbar, back face to front face
T_BAR_SAG = 3.0             # the crossbar's ends sweep this far toward the stem
T_STEM_LEN = 26.0           # from the crossbar's front face to the stem's tip, on the centre line
T_STEM_ROOT_W = 13.0
T_STEM_TIP_W = 10.0
T_ROOT_R = 6.0              # plan fillets where the stem meets the crossbar
T_H = 13.0                  # thickness, as it lies on the bed
T_TOP_R = 4.5               # round over the top edge
T_BASE_C = 2.0              # 45-degree chamfer at the bed
T_TOP_STEPS = 6             # the round over the top in 15-degree steps (0.04 mm off a true arc)
T_CORD_D = 2.8              # the string channel
T_CORD_Z = 5.25             # channel and pocket centre above the bed: the middle of the straight sides
T_MOUTH_D = 4.6             # the channel flares to this at the stem's tip, so the string never runs on an edge
T_MOUTH_LEN = 1.5
T_POCKET_W = 7.0            # the knot pocket in the back of the crossbar
T_POCKET_H = 4.8
T_POCKET_DEPTH = 6.0


def _tear_pts(cy, cz, r, n=18):
    # Outline of a horizontal hole: a circle with a 45-degree roof that comes to a point.
    pts = []
    for i in range(n + 1):
        a = 45.0 - 270.0 * i / n
        pts.append((cy + r * math.cos(a), cz + r * math.sin(a)))
    return pts + [(cy, cz + r * math.sqrt(2.0))]


def _slot_pts(cy, cz, w, h, n=6):
    # Outline of a horizontal slot w wide and h tall: round ends of radius h/2 under a flat roof, each end's upper
    # quarter replaced by a 45-degree line up to the roof.
    r = h / 2.0
    e = w / 2.0 - r
    pts = []
    for i in range(n + 1):                     # right end, 45 deg down to -90
        a = 45.0 - 135.0 * i / n
        pts.append((cy + e + r * math.cos(a), cz + r * math.sin(a)))
    for i in range(n + 1):                     # left end, -90 round to 135
        a = -90.0 - 135.0 * i / n
        pts.append((cy - e + r * math.cos(a), cz + r * math.sin(a)))
    k = e + r * (math.sqrt(2.0) - 1.0)         # where the 45-degree lines meet the roof
    return pts + [(cy - k, cz + r), (cy + k, cz + r)]


def _t_plan(name, pl):
    # The T in plan on the plane pl: the crossbar along Y, centred on Y = 0, its back face through the origin; the
    # stem along +X. The crossbar is a band between two concentric arcs with round ends; the stem is joined to it
    # with T_ROOT_R fillets.
    w = T_BAR_W
    hc = T_BAR_LEN / 2.0 - w / 2.0                  # half-chord between the centres of the round ends
    rc = (hc * hc + T_BAR_SAG * T_BAR_SAG) / (2.0 * T_BAR_SAG)
    xcc = w / 2.0 + rc                              # centre of the arcs, out on the stem side
    phi = math.asin(hc / rc)
    ro, ri = rc + w / 2.0, rc - w / 2.0
    c, s = math.cos(phi), math.sin(phi)
    bm, bp = (xcc - ro * c, -ro * s), (xcc - ro * c, ro * s)
    fp, fm = (xcc - ri * c, ri * s), (xcc - ri * c, -ri * s)
    ep, em = (xcc - rc * c, rc * s), (xcc - rc * c, -rc * s)
    bar = sketch(pl, name=name + "_bar").add(
        path(bm).arc(bp, via=(0.0, 0.0))
        .arc(fp, via=(ep[0] + w / 2.0 * s, ep[1] + w / 2.0 * c))
        .arc(fm, via=(w, 0.0))
        .arc(bm, via=(em[0] + w / 2.0 * s, em[1] - w / 2.0 * c)))
    xt = w + T_STEM_LEN - T_STEM_TIP_W / 2.0
    stem = sketch(pl, name=name + "_stem").add(
        path((w / 2.0, -T_STEM_ROOT_W / 2.0)).line((xt, -T_STEM_TIP_W / 2.0))
        .tangent_arc((xt, T_STEM_TIP_W / 2.0)).line((w / 2.0, T_STEM_ROOT_W / 2.0)))
    return union2d(bar, stem, name=name + "_u").fillet2d(T_ROOT_R, name=name + "_plan")


def t_handle_tip_x():
    # Where the stem's tip ends, in the handle's own frame: the string leaves the handle here. The tip is the arc
    # tangent to both tapered sides, so its centre sits a little behind the sides' ends.
    xt = T_BAR_W + T_STEM_LEN - T_STEM_TIP_W / 2.0
    taper = math.atan((T_STEM_ROOT_W - T_STEM_TIP_W) / 2.0 / (xt - T_BAR_W / 2.0))
    r = T_STEM_TIP_W / 2.0 / math.cos(taper)
    return xt - r * math.sin(taper) + r


def build_t_handle(name="mtc180_t_handle"):
    # Local frame: lying on the bed (Z = 0), crossbar along Y centred on Y = 0 with its back face through the
    # origin, stem along +X. The string leaves along +X at the stem's tip, T_CORD_Z above the bed.
    secs = [(0.0, -T_BASE_C), (T_BASE_C, 0.0), (T_H - T_TOP_R, 0.0)]
    for i in range(1, T_TOP_STEPS + 1):
        a = 90.0 * i / T_TOP_STEPS
        secs.append((T_H - T_TOP_R + T_TOP_R * math.sin(a), -T_TOP_R * (1.0 - math.cos(a))))
    sections = []
    for i, (z, d) in enumerate(secs):
        o = _t_plan(name + "_p%d" % i, XY.offset(z))
        sections.append(o if d == 0.0 else o.offset(d, name=name + "_o%d" % i))
    body = loft(sections, name=name + "_body")
    tip = t_handle_tip_x()
    rc, rm = T_CORD_D / 2.0, T_MOUTH_D / 2.0
    chan = extrude(sketch(YZ.offset(T_POCKET_DEPTH - 0.5), name=name + "_ch_sk").polygon(_tear_pts(0.0, T_CORD_Z, rc)),
                   tip - T_POCKET_DEPTH + 1.5, name=name + "_channel")
    mouth = loft([sketch(YZ.offset(tip - T_MOUTH_LEN), name=name + "_m0").polygon(_tear_pts(0.0, T_CORD_Z, rc)),
                  sketch(YZ.offset(tip + 0.3), name=name + "_m1").polygon(_tear_pts(0.0, T_CORD_Z, rm + 0.3))],
                 name=name + "_mouth")
    pocket = extrude(sketch(YZ.offset(-1.0), name=name + "_pk_sk").polygon(_slot_pts(0.0, T_CORD_Z, T_POCKET_W, T_POCKET_H)),
                     T_POCKET_DEPTH + 1.0, name=name + "_pocket")
    handle = subtract([body, chan, mouth, pocket], kernel=kernel.mesh, name=name)
    handle.material(preset=preset.petg_glossy, color="#D6001C", roughness=0.34)
    return handle


def verify_t_handle_print():
    h = build_t_handle(name="tpr")
    assert_solid(h)
    assert_printable(h, printer="bambu_h2s", nozzle=0.4, layer_height=0.24, max_overhang=46)
    lo, hi = h.bbox()
    assert_true(abs(lo[2]) < 0.01 and abs(hi[2] - T_H) < 0.01, msg="T-handle stands %s .. %s" % (lo[2], hi[2]))
    assert_true(abs(hi[1] - lo[1] - T_BAR_LEN) < 0.1, msg="crossbar is %s long" % (hi[1] - lo[1]))
    assert_true(abs(lo[0]) < 0.05 and abs(hi[0] - t_handle_tip_x()) < 0.1 and abs(hi[0] - T_BAR_W - T_STEM_LEN) < 0.5,
                msg="T-handle runs %s .. %s along the stem" % (lo[0], hi[0]))
    return h.volume()


def verify_t_handle_string_path():
    # A 1.5 mm string runs straight from the knot pocket out past the stem's tip without touching the handle, and a
    # 4.4 mm knot fits the pocket, which the 2.8 mm channel will not let it into.
    h = build_t_handle(name="tsp")
    tip = t_handle_tip_x()
    string = cylinder(0.75, tip + 1.0 - T_POCKET_DEPTH / 2.0, name="tsp_string").rotate(90.0, axis=(0.0, 1.0, 0.0)).translate(
        (T_POCKET_DEPTH / 2.0, 0.0, T_CORD_Z), name="tsp_string_at")
    c = distance(h, string)
    assert_true(not c.overlap and c.distance > 0.3, msg="the string path comes %s mm from the handle (overlap %s)" % (c.distance, c.overlap))
    knot = sphere(2.2, center=(T_POCKET_DEPTH / 2.0, 0.0, T_CORD_Z), name="tsp_knot")
    k = distance(h, knot)
    assert_true(not k.overlap and 4.4 > T_CORD_D + 1.0, msg="a 4.4 mm knot does not fit the pocket: %s mm clear (overlap %s)" % (k.distance, k.overlap))
    return c.distance


# The trigger-string guide: a red fairlead screwed to the board behind the stanchions, right of the arm, so the
# string from the roller on bolt E to the handle runs clear of the cocked arm and the ball. Two #6 screws.
GUIDE_BASE_L = 32.0
GUIDE_W = 12.0
GUIDE_BASE_T = 4.0
GUIDE_POST_L = 10.0
GUIDE_H = 14.0
GUIDE_HOLE_Z = 9.0         # string height above the board
GUIDE_HOLE_D = 3.0
GUIDE_FLARE_D = 5.6        # the hole opens out to this at both faces, so the string never runs on a sharp edge
GUIDE_FLARE_LEN = 2.0
GUIDE_SCREW_D = 3.8        # #6 screw clearance
GUIDE_SCREW_X = 11.0


def _teardrop(sk, cy, cz, r):
    # Hole outline for a horizontal hole: a circle with a 45-degree point on top, so it prints without support.
    s = r * 0.7071
    return sk.polygon([
        (cy, cz + r * 1.414), (cy + s, cz + s), (cy + r, cz), (cy + s, cz - s),
        (cy, cz - r), (cy - s, cz - s), (cy - r, cz), (cy - s, cz + s),
    ])


def build_string_guide(name="mtc180_string_guide"):
    # Prints standing on its base. Local frame: X along the string, Z up from the board, centred on the post.
    base = box(GUIDE_BASE_L, GUIDE_W, GUIDE_BASE_T, at=(-GUIDE_BASE_L / 2.0, -GUIDE_W / 2.0, 0.0), name=name + "_base")
    post = box(GUIDE_POST_L, GUIDE_W, GUIDE_H, at=(-GUIDE_POST_L / 2.0, -GUIDE_W / 2.0, 0.0), name=name + "_post")
    h0, h1 = -GUIDE_POST_L / 2.0 - 0.2, GUIDE_POST_L / 2.0 + 0.2
    f0, f1 = -GUIDE_POST_L / 2.0 + GUIDE_FLARE_LEN, GUIDE_POST_L / 2.0 - GUIDE_FLARE_LEN
    rh, rf = GUIDE_HOLE_D / 2.0, GUIDE_FLARE_D / 2.0
    bore = extrude(_teardrop(sketch(YZ.offset(h0), name=name + "_bore_sk"), 0.0, GUIDE_HOLE_Z, rh), h1 - h0, name=name + "_bore")
    flare_a = loft([_teardrop(sketch(YZ.offset(h0), name=name + "_fa0"), 0.0, GUIDE_HOLE_Z, rf + 0.2),
                    _teardrop(sketch(YZ.offset(f0), name=name + "_fa1"), 0.0, GUIDE_HOLE_Z, rh)], ruled=True, name=name + "_flare_a")
    flare_b = loft([_teardrop(sketch(YZ.offset(f1), name=name + "_fb0"), 0.0, GUIDE_HOLE_Z, rh),
                    _teardrop(sketch(YZ.offset(h1), name=name + "_fb1"), 0.0, GUIDE_HOLE_Z, rf + 0.2)], ruled=True, name=name + "_flare_b")
    screws = [cylinder(GUIDE_SCREW_D / 2.0, GUIDE_BASE_T + 0.4, at=(sx, 0.0, -0.2), name=name + "_screw_%d" % i)
              for i, sx in enumerate([-GUIDE_SCREW_X, GUIDE_SCREW_X])]
    guide = subtract([union([base, post], kernel=kernel.mesh, name=name + "_u"), bore, flare_a, flare_b] + screws,
                     kernel=kernel.mesh, name=name)
    guide.material(preset=preset.petg_glossy, color="#D6001C", roughness=0.34)
    return guide
