#!/usr/bin/env python3
"""Write docs/build_sheet.html: a printable assembly sheet for the v5.1 floor-flush launcher.

Every dimension is taken from the CAD sources named beside it, so the sheet cannot drift from the model
without this script changing. Run:

    uv run --with pillow python3 launchers/v51_cord_horn/scripts/make_build_sheet.py
"""
import base64
import io
import math
from pathlib import Path

from PIL import Image

LAUNCHER = Path(__file__).resolve().parent.parent   # launchers/v51_cord_horn
REPO = LAUNCHER.parent.parent
OUT = LAUNCHER / "docs" / "build_sheet.html"

# cad/installed_floorflush.star, cad/stanchion_trigger.star, cad/linkage.star, cad/throwing_arm.star (mm; X toward
# the front of the board, Z up from the floor).
BOARD = (-292.0, 178.0, 204.0, 18.0)          # x0, x1, width, thickness
XH, ZH = 124.0, 18.0 + 8.0 + 3.5              # trap hinge line
TRAP_L, TRAP_W, TRAP_PITCH, TRAP_T = 98.4, 46.1, 46.15, 8.0
CHEEK = [(-158, 0), (58, 0), (58, 34), (34, 34), (-24, 46), (-98, 148), (-152, 136), (-140, 56), (-158, 38)]
Y_CHEEK, CHEEK_T, FOOT_W = 10.2, 9.0, 22.0
FOOT_SCREWS_X, FOOT_SCREW_OFF = [-142.0, -56.0, 18.0], 15.5
XP, ZP = -96.0, 72.0                          # arm pivot
XR, ZR, R_ROLL_EFF = 48.0, 40.0, 6.85         # cord roller (third-version stanchions: 22 mm above the board)
XS, ZS = -116.0, 33.0                         # sear pivot
STOP_HOLES = {56: (-109.5, 136.8), 48: (-120.9, 134.1), 40: (-131.8, 129.8), 32: (-142.0, 124.1)}   # by arm stop angle; heights above the board
GUIDE = (-150.0, 23.5)                        # bolt E and its roller, height above the board
GUIDE_ROLLER_R = 3.7
PAWL = [(-54.0, -11.5), (-4.0, -11.5), (15.0, -2.5), (20.8, 0.5), (20.0, 5.94), (17.78, 2.86), (15.8, 0.6),
        (0.0, 4.8), (-10.0, 3.5), (-34.0, -2.5), (-54.0, -2.5)]
PAWL_STRING = (-28.5, -6.5)
SEAR_TAB = ((-54.0, -46.0), (7.0, 24.0))       # the tab, X from bolt C and Y (+ is left, looking from the back)
STRING_GUIDE = (-215.0, -30.0)                # red string guide on the board: centre X, Y
STRING_GUIDE_L, STRING_GUIDE_W, STRING_GUIDE_H, STRING_GUIDE_HOLE = 32.0, 12.0, 14.0, 9.0
L_BALL, HORN_R, HORN_A, R_PULL = 170.0, 108.0, 39.0, 50.8
NOTCH_6, TH_COCK, TH_FLAT = -8.2, 171.0, 173.0
W_ARM, HORN_NUT = 12.0, 3.2
ARM_SPACER_D, SEAR_SPACER_D = 12.0, 9.0         # cad/print_spacers.star: the two kinds of printed spacer
R_BALL = 21.335

FRONT = BOARD[1]
T = BOARD[3]


def rad(d):
    return d * math.pi / 180.0


def tangent(qx, qz, side):
    dx, dz = qx - XR, qz - ZR
    dist = math.hypot(dx, dz)
    ang = math.atan2(dz, dx) + side * math.acos(R_ROLL_EFF / dist)
    return math.sqrt(dist * dist - R_ROLL_EFF ** 2), ang


def cord(th, psi):
    """Length and key points of the drive cord, as cad/linkage.star computes them."""
    eye = (XH + R_PULL * math.cos(rad(th)), ZH + R_PULL * math.sin(rad(th)))
    post = (XP + HORN_R * math.cos(rad(HORN_A - psi)), ZP + HORN_R * math.sin(rad(HORN_A - psi)))
    lb, ab = tangent(*eye, -1.0)
    lh, ah = tangent(*post, 1.0)
    wrap = (ab - ah) % (2 * math.pi)
    touch = [(XR + R_ROLL_EFF * math.cos(a), ZR + R_ROLL_EFF * math.sin(a)) for a in (ab, ah)]
    return lb + lh + R_ROLL_EFF * wrap, eye, post, touch


CORD_LEN, EYE, POST, TOUCH = cord(TH_COCK, NOTCH_6)
GAP = 2 * Y_CHEEK
SIDE_PLAY = (GAP - W_ARM) / 2.0
NUT_CLEAR = SIDE_PLAY - HORN_NUT
BAIL_TIP_GAP = 44.1 * math.sin(rad(TH_FLAT - TH_COCK))
BALL = (XP + (-L_BALL - 1.3) * math.cos(rad(NOTCH_6)) + 1.3 * math.sin(rad(NOTCH_6)),
        ZP + (L_BALL + 1.3) * math.sin(rad(NOTCH_6)) + 1.3 * math.cos(rad(NOTCH_6)))


def from_front(x):
    return FRONT - x


S = 1.42   # px per mm in both drawings
PAD = 46


def top_view():
    w = (BOARD[1] - BOARD[0]) * S + 2 * PAD
    h = BOARD[2] * S + 2 * PAD + 34
    px = lambda x: PAD + (x - BOARD[0]) * S
    py = lambda y: PAD + (BOARD[2] / 2 - y) * S
    o = [f'<svg viewBox="0 0 {w:.0f} {h:.0f}" role="img" aria-label="Top view of the board with part positions">']
    o.append(f'<rect class="board" x="{px(BOARD[0]):.1f}" y="{py(BOARD[2] / 2):.1f}" width="{(BOARD[1] - BOARD[0]) * S:.1f}" height="{BOARD[2] * S:.1f}"/>')
    o.append(f'<line class="centre" x1="{px(BOARD[0]):.1f}" y1="{py(0):.1f}" x2="{px(BOARD[1]):.1f}" y2="{py(0):.1f}"/>')
    for yc in (-TRAP_PITCH, 0.0, TRAP_PITCH):
        o.append(f'<rect class="trap" x="{px(XH - TRAP_L / 2):.1f}" y="{py(yc + TRAP_W / 2):.1f}" width="{TRAP_L * S:.1f}" height="{TRAP_W * S:.1f}"/>')
    o.append(f'<line class="hinge" x1="{px(XH):.1f}" y1="{py(TRAP_PITCH + TRAP_W / 2 + 6):.1f}" x2="{px(XH):.1f}" y2="{py(-TRAP_PITCH - TRAP_W / 2 - 6):.1f}"/>')
    for sgn in (1, -1):
        y_in, y_out, y_foot = sgn * Y_CHEEK, sgn * (Y_CHEEK + CHEEK_T), sgn * (Y_CHEEK + FOOT_W)
        o.append(f'<rect class="foot" x="{px(-158):.1f}" y="{py(max(y_in, y_foot)):.1f}" width="{216 * S:.1f}" height="{FOOT_W * S:.1f}"/>')
        o.append(f'<rect class="cheek" x="{px(-158):.1f}" y="{py(max(y_in, y_out)):.1f}" width="{216 * S:.1f}" height="{CHEEK_T * S:.1f}"/>')
        for x in FOOT_SCREWS_X:
            o.append(f'<circle class="screw" cx="{px(x):.1f}" cy="{py(sgn * (Y_CHEEK + FOOT_SCREW_OFF)):.1f}" r="3.2"/>')
    # sear tab (left, behind the stanchions), trigger string and its red guide (right)
    (tx0, tx1), (ty0, ty1) = SEAR_TAB
    o.append(f'<rect class="yellow" x="{px(XS + tx0):.1f}" y="{py(ty1):.1f}" width="{(-158.0 - XS - tx0) * S:.1f}" height="{(ty1 + 7.0) * S:.1f}"/>')   # tail and tab behind the stanchions
    gx, gy = STRING_GUIDE
    ux, uy = GUIDE[0] - gx, -gy
    un = math.hypot(ux, uy)
    yaw = math.degrees(math.atan2(uy, ux))
    end = (BOARD[0] - 14, gy - uy / un * (gx - BOARD[0] + 14) / (ux / un))
    o.append(f'<polyline class="string" points="{px(GUIDE[0]):.1f},{py(0):.1f} {px(gx):.1f},{py(gy):.1f} {px(end[0]):.1f},{py(end[1]):.1f}"/>')
    o.append(f'<rect class="redpart" x="{px(gx) - STRING_GUIDE_L * S / 2:.1f}" y="{py(gy) - STRING_GUIDE_W * S / 2:.1f}" width="{STRING_GUIDE_L * S:.1f}" height="{STRING_GUIDE_W * S:.1f}" transform="rotate({-yaw:.1f} {px(gx):.1f} {py(gy):.1f})"/>')
    o.append(f'<text class="note" x="{px(XS + tx0) - 4:.1f}" y="{py(ty1) - 4:.1f}" text-anchor="end">sear tab</text>')
    o.append(f'<text class="note" x="{px(gx) + 6:.1f}" y="{py(gy) + 28:.1f}">red string guide</text>')
    # labels on the parts
    o.append(f'<text class="lbl" x="{px(XH + 26):.1f}" y="{py(0) + 4:.1f}" text-anchor="middle">3 traps</text>')
    o.append(f'<text class="lbl" x="{px(-50):.1f}" y="{py(Y_CHEEK + FOOT_W) - 6:.1f}" text-anchor="middle">stanchion, foot outward</text>')
    o.append(f'<text class="lbl" x="{px(-50):.1f}" y="{py(-Y_CHEEK - FOOT_W) + 15:.1f}" text-anchor="middle">stanchion, foot outward</text>')
    o.append(f'<text class="note" x="{px(XH) + 4:.1f}" y="{py(TRAP_PITCH + TRAP_W / 2 + 6) - 3:.1f}">spring line</text>')
    o.append(f'<text class="note" x="{px(BOARD[0]) + 6:.1f}" y="{py(0) - 5:.1f}">centre line</text>')
    o.append(f'<text class="fire" x="{px(BOARD[1]) - 6:.1f}" y="{py(BOARD[2] / 2) + 16:.1f}" text-anchor="end">FRONT: ball flies this way &#8594;</text>')
    o.append(f'<text class="note" x="{px(-50):.1f}" y="{py(0) + 4:.1f}" text-anchor="middle" style="paint-order: stroke; stroke: #ead7ad; stroke-width: 4px">{GAP:.1f} mm between the stanchions</text>')
    # distance ladder from the front edge
    base = py(-BOARD[2] / 2) + 16
    o.append(f'<line class="dim" x1="{px(BOARD[0]):.1f}" y1="{base:.1f}" x2="{px(BOARD[1]):.1f}" y2="{base:.1f}"/>')
    marks = [(BOARD[1], "0"), (XH + TRAP_L / 2, None), (XH, None), (XH - TRAP_L / 2, None), (58.0, None), (-158.0, None), (BOARD[0], None)]
    for x, text in marks:
        d = from_front(x)
        label = text if text is not None else f"{d:.0f}"
        o.append(f'<line class="dim" x1="{px(x):.1f}" y1="{base - 22:.1f}" x2="{px(x):.1f}" y2="{base + 5:.1f}"/>')
        dx = {5: -9, 103: 14, 120: -12}.get(round(d), 0)
        o.append(f'<text class="dimtxt" x="{px(x) + dx:.1f}" y="{base + 18:.1f}" text-anchor="middle">{label}</text>')
    o.append(f'<text class="note" x="{px(BOARD[0]):.1f}" y="{base + 33:.1f}">mm from the front edge: trap fronts 5, spring line 54, trap backs 103, stanchion feet 120 to 336, board end 470</text>')
    o.append("</svg>")
    return "\n".join(o)


def side_view():
    zmax = 178.0
    w = (BOARD[1] - BOARD[0]) * S + 2 * PAD
    h = zmax * S + PAD + 14
    px = lambda x: PAD + (x - BOARD[0]) * S
    pz = lambda z: 14 + (zmax - z) * S
    pts = lambda pp: " ".join(f"{px(x):.1f},{pz(z):.1f}" for x, z in pp)
    o = [f'<svg viewBox="0 0 {w:.0f} {h:.0f}" role="img" aria-label="Side view, cocked in the last notch, with the bolts lettered">']
    o.append(f'<rect class="board" x="{px(BOARD[0]):.1f}" y="{pz(T):.1f}" width="{(BOARD[1] - BOARD[0]) * S:.1f}" height="{T * S:.1f}"/>')
    o.append(f'<rect class="trap" x="{px(XH - TRAP_L / 2):.1f}" y="{pz(T + TRAP_T):.1f}" width="{TRAP_L * S:.1f}" height="{TRAP_T * S:.1f}"/>')
    o.append(f'<polygon class="cheek" points="{pts([(x, T + z) for x, z in CHEEK])}"/>')
    # arm, cocked in notch 6: cup end to the rear, horn up and forward
    o.append(f'<line class="arm" x1="{px(XP):.1f}" y1="{pz(ZP):.1f}" x2="{px(BALL[0] + 14):.1f}" y2="{pz(BALL[1] - 16):.1f}"/>')
    o.append(f'<line class="arm" x1="{px(XP):.1f}" y1="{pz(ZP):.1f}" x2="{px(POST[0]):.1f}" y2="{pz(POST[1]):.1f}"/>')
    o.append(f'<circle class="ball" cx="{px(BALL[0]):.1f}" cy="{pz(BALL[1]):.1f}" r="{R_BALL * S:.1f}"/>')
    # sear pawl and trigger string
    o.append(f'<polygon class="yellow" points="{pts([(XS + x, ZS + z) for x, z in PAWL])}"/>')
    tail = (XS + PAWL_STRING[0], ZS + PAWL_STRING[1])
    guide = (GUIDE[0], T + GUIDE[1])
    rs = GUIDE_ROLLER_R + 0.9
    gh = (STRING_GUIDE[0], T + STRING_GUIDE_HOLE)
    o.append(f'<polyline class="string" points="{pts([tail, (guide[0] + rs, guide[1]), (guide[0] + rs * 0.7, guide[1] + rs * 0.7), (guide[0], guide[1] + rs), (guide[0] - rs * 0.5, guide[1] + rs * 0.87), gh, (BOARD[0] - 26, T + STRING_GUIDE_HOLE)])}"/>')
    o.append(f'<circle class="yellow" cx="{px(guide[0]):.1f}" cy="{pz(guide[1]):.1f}" r="{GUIDE_ROLLER_R * S:.1f}"/>')
    half = STRING_GUIDE_L / 2 * math.cos(math.atan2(-STRING_GUIDE[1], GUIDE[0] - STRING_GUIDE[0]))
    o.append(f'<rect class="redpart" x="{px(STRING_GUIDE[0] - half):.1f}" y="{pz(T + STRING_GUIDE_H):.1f}" width="{2 * half * S:.1f}" height="{STRING_GUIDE_H * S:.1f}"/>')
    # roller, stop sleeve, bails + coupler, cord
    o.append(f'<circle class="yellow" cx="{px(XR):.1f}" cy="{pz(ZR):.1f}" r="{7.2 * S:.1f}"/>')
    sx, sz = STOP_HOLES[56]
    o.append(f'<circle class="sleeve" cx="{px(sx):.1f}" cy="{pz(T + sz):.1f}" r="{10 * S:.1f}"/>')
    c, s_ = math.cos(rad(TH_COCK)), math.sin(rad(TH_COCK))
    o.append(f'<line class="bail" x1="{px(XH):.1f}" y1="{pz(ZH):.1f}" x2="{px(XH + 44.1 * c):.1f}" y2="{pz(ZH + 44.1 * s_):.1f}"/>')
    o.append(f'<line class="coupler" x1="{px(XH + 28.5 * c):.1f}" y1="{pz(ZH + 28.5 * s_ + 3):.1f}" x2="{px(XH + 56.5 * c):.1f}" y2="{pz(ZH + 56.5 * s_ + 3):.1f}"/>')
    o.append(f'<polyline class="cord" points="{pts([EYE, TOUCH[0], TOUCH[1], POST])}"/>')
    # lettered bolts
    letters = [("A", XP, ZP, -15, -9), ("B", XR, ZR, 15, -12), ("C", XS, ZS, -2, 22), ("D", sx, T + sz, 10, -21),
               ("E", guide[0], guide[1], 4, -14), ("F", POST[0], POST[1], 17, -3)]
    for name, x, z, dx, dz in letters:
        o.append(f'<circle class="bolt" cx="{px(x):.1f}" cy="{pz(z):.1f}" r="3.4"/>')
        o.append(f'<text class="letter" x="{px(x) + dx:.1f}" y="{pz(z) + dz + 5:.1f}" text-anchor="middle">{name}</text>')
    for deg in (48, 40, 32):
        hx, hz = STOP_HOLES[deg]
        o.append(f'<circle class="hole" cx="{px(hx):.1f}" cy="{pz(T + hz):.1f}" r="3"/>')
    o.append(f'<text class="note" x="{px(BOARD[0]):.1f}" y="{pz(T + 142):.1f}">four top holes in a row:</text>')
    o.append(f'<text class="note" x="{px(BOARD[0]):.1f}" y="{pz(T + 142) + 15:.1f}">D goes in the front one</text>')
    o.append(f'<text class="note" x="{px(BOARD[1]):.1f}" y="{pz(EYE[1] + 30):.1f}" text-anchor="end">coupler on the bails,</text>')
    o.append(f'<text class="note" x="{px(BOARD[1]):.1f}" y="{pz(EYE[1] + 30) + 15:.1f}" text-anchor="end">folded back</text>')
    o.append(f'<text class="note" x="{px(BOARD[1]):.1f}" y="{pz(126):.1f}" text-anchor="end">drive cord: from the coupler,</text>')
    o.append(f'<text class="note" x="{px(BOARD[1]):.1f}" y="{pz(126) + 15:.1f}" text-anchor="end">under roller B, up to horn bolt F</text>')
    o.append(f'<text class="note" x="{px(BOARD[0] - 30):.1f}" y="{pz(0) + 15:.1f}">&#8592; pull string: over the roller on E, through the red guide beside the arm, out to the handle</text>')
    o.append(f'<text class="note" x="{px(BALL[0]):.1f}" y="{pz(BALL[1] + 30):.1f}" text-anchor="middle">ball in the cup</text>')
    o.append(f'<text class="fire" x="{px(BOARD[1]) - 6:.1f}" y="{pz(T) + 14:.1f}" text-anchor="end">FRONT &#8594;</text>')
    o.append("</svg>")
    return "\n".join(o)


def render_jpeg():
    img = Image.open(LAUNCHER / "docs" / "images" / "assy_cocked.png").convert("RGB")
    img = img.crop((140, 300, 1290, 950))
    img = img.resize((920, int(920 * img.height / img.width)), Image.LANCZOS)
    buf = io.BytesIO()
    img.save(buf, "JPEG", quality=82, optimize=True)
    return base64.b64encode(buf.getvalue()).decode()


CSS = """
:root { --ink:#1b1f23; --muted:#57606a; --line:#c8ccd1; --blue:#0086D6; --yellow:#e0c600; --orange:#FF671F; --green:#009639; --red:#D6001C; }
* { box-sizing: border-box; }
body { margin: 0 auto; padding: 18px 20px 30px; max-width: 860px; background: #fff; color: var(--ink);
       font: 14.5px/1.42 system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; }
h1 { font-size: 23px; margin: 0 0 2px; }
h2 { font-size: 16px; margin: 20px 0 6px; padding-top: 8px; border-top: 2px solid var(--ink); }
p { margin: 6px 0; }
.sub { color: var(--muted); margin: 0 0 10px; }
.warn { border: 2px solid var(--red); border-radius: 6px; padding: 8px 12px; margin: 10px 0; }
.warn strong { color: var(--red); }
ol, ul { margin: 6px 0; padding-left: 22px; }
li { margin: 4px 0; }
table { border-collapse: collapse; width: 100%; margin: 6px 0; }
th, td { border: 1px solid var(--line); padding: 4px 7px; text-align: left; vertical-align: top; }
th { background: #f3f4f6; }
td.k { font-weight: 700; text-align: center; width: 2.2em; }
tr.over td { color: var(--muted); }
img, svg { display: block; width: 100%; height: auto; }
figure { margin: 8px 0; }
figcaption { color: var(--muted); font-size: 12.5px; margin-top: 3px; }
.cols { display: grid; grid-template-columns: 1fr 1fr; gap: 0 22px; }
.board { fill: #ead7ad; stroke: #8a6f3c; stroke-width: 1.2; }
.trap { fill: #f6ecd4; stroke: #8a6f3c; stroke-width: 1; }
.cheek { fill: var(--blue); fill-opacity: .82; stroke: #005c94; stroke-width: 1; }
.foot { fill: var(--blue); fill-opacity: .32; stroke: #005c94; stroke-width: .8; }
.sleeve { fill: var(--blue); stroke: #1b1f23; stroke-width: 2.4; }
.yellow { fill: var(--yellow); stroke: #6b5f00; stroke-width: 1; }
.arm { stroke: var(--green); stroke-width: 9; stroke-linecap: round; }
.ball { fill: #fff; stroke: #57606a; stroke-width: 1.2; }
.bail { stroke: #a05a1c; stroke-width: 2.2; }
.coupler { stroke: var(--orange); stroke-width: 7; stroke-linecap: round; }
.cord { fill: none; stroke: #00a6a0; stroke-width: 2; }
.string { fill: none; stroke: var(--red); stroke-width: 1.6; }
.redpart { fill: var(--red); stroke: #7a0010; stroke-width: 1; }
.bolt { fill: #1b1f23; stroke: #fff; stroke-width: 1; }
.hole { fill: #fff; stroke: #1b1f23; stroke-width: 1; }
.screw { fill: #1b1f23; }
.centre, .hinge { stroke: #57606a; stroke-width: 1; stroke-dasharray: 6 4; }
.dim { stroke: #1b1f23; stroke-width: .9; }
.dimtxt { font: 700 12.5px system-ui, sans-serif; fill: #1b1f23; }
.lbl { font: 600 12.5px system-ui, sans-serif; fill: #1b1f23; }
.note { font: 12px system-ui, sans-serif; fill: #1b1f23; }
.fire { font: 700 12.5px system-ui, sans-serif; fill: var(--red); }
.letter { font: 800 15px system-ui, sans-serif; fill: #1b1f23; paint-order: stroke; stroke: #fff; stroke-width: 3.5px; }
@media (max-width: 640px) { .cols { grid-template-columns: 1fr; } body { padding: 14px 16px 24px; } }
@media print { body { font-size: 11px; padding: 0; max-width: none; } h1 { font-size: 19px; } h2 { font-size: 13.5px; margin-top: 10px; padding-top: 5px; }
  figure.photo img { width: 44%; margin: 0 auto; } figure.plan svg { width: 76%; margin: 0 auto; } figure { margin: 4px 0; }
  li { margin: 2px 0; } th, td { padding: 2px 6px; }
  figure, table, .warn, li, h2 { break-inside: avoid; } h2 { break-after: avoid; } }
"""


def main():
    d = from_front
    html = f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>MTC-180 build sheet</title><style>{CSS}</style></head><body>
<h1>MTC-180 build sheet</h1>
<p class="sub">Floor-flush mousetrap launcher, cord-and-horn version (v5.1). Every number here comes from the CAD model. The first build threw the ball about 4.2 m; this sheet has the changes made after those shots (2 December 2026): the third-version stanchions, a sear with a deeper nose and a push-down tab, a small roller on bolt E, a red string guide, and a doubled drive cord.</p>

<div class="warn"><strong>Three traps pull together and hit hard.</strong> Once the arm is latched, keep hands out of the arm's swing and away from the bails, and keep faces out of the line of fire. Fire only with everyone behind the launcher.</div>

<figure class="photo"><img alt="The finished launcher, cocked: three traps at the front of the board, orange coupler across their bails, cord running under the yellow roller and up to the green arm's horn, blue stanchions either side of the arm, ball in the cup at the back" src="data:image/jpeg;base64,{render_jpeg()}">
<figcaption>Finished and cocked. Front of the board is at the right.</figcaption></figure>

<h2>Have this before you start</h2>
<div class="cols"><ul>
<li>Board: {BOARD[1] - BOARD[0]:.0f} &#215; {BOARD[2]:.0f} mm, {T:.0f} mm thick (18&#189; &#215; 8 in, &#190; in plywood)</li>
<li>3 Victor mousetraps, or 4 on the four-trap coupler</li>
<li><b>4</b> M4 &#215; 45 mm bolts with nuts: A, B, C and E (E goes through its small roller). 50 mm bolts work too</li>
<li>The stop pin, D: a 5/32 in (4 mm) steel clevis pin 2 in long, with an R-clip (hitch-pin clip) to suit. It spans both stanchions (38.4 mm) and comes out in seconds to move the stop to another hole. A fifth M4 &#215; 45 bolt and nut also works, but is slower to move</li>
<li>1 M4 &#215; 16 mm bolt and a plain nut (cord post). A lock nut is too tall there</li>
<li>6 M4 &#215; 6 mm screws and 6 ordinary M4 washers, 9 mm across (coupler; 8 of each for the four-trap coupler). Wider washers do not sit in the coupler's seats</li>
</ul><ul>
<li>4 printed spacers: two {ARM_SPACER_D:.0f} mm ones for bolt A, two {SEAR_SPACER_D:.0f} mm ones for bolt C. With none, stack #8 washers instead: three or four a side on A, two a side on C</li>
<li>About 15 #8 washers, 11 mm across: one on the cord post, the rest under bolt heads, nuts and foot screws</li>
<li>6 pan-head screws, #6 &#215; &#190; in, with washers, for the stanchion feet. 6 flat-head wood screws, #6 &#215; &#190; in, for the traps. 2 more #6 &#215; &#190; in screws for the red string guide. Longer screws come out under the board</li>
<li>Cord that does not stretch and breaks at 100 lb or more: braided fishing line (80 lb at least), Dacron or Kevlar. About 800 mm for the drive cord, which is used doubled (the extra is for the hitches), and 400 mm for the pull string</li>
<li>The red printed toggle that holds the drive cord in the coupler (the red toggle plate). A stub of nail, bolt or rod 20 to 25 mm long and 3 to 4 mm thick also works</li>
<li>Rubber about 3 mm thick for the stop sleeve. Rubber splicing tape &#190; in wide, wound on, is the easy way</li>
</ul></div>

<h2>Where things go on the board</h2>
<figure class="plan">{top_view()}
<figcaption>Top view. The spring line of the traps must be {XH - 58:.0f} mm in front of the stanchion feet. That distance sets the cord geometry, so measure it, not only the wood edges.</figcaption></figure>

<h2>Which bolt goes where</h2>
<figure class="plan">{side_view()}
<figcaption>Side view, cocked in the last notch. The near stanchion is drawn solid; the arm, sear, roller and sleeve sit between the two.</figcaption></figure>
<table>
<tr><th></th><th>Bolt</th><th>Hole</th><th>What rides on it</th></tr>
<tr><td class="k">A</td><td>M4 &#215; 45</td><td>{ZP - T:.0f} mm above the board, {d(XP):.0f} mm from the front edge</td><td>Green arm, cup to the back. Spacers each side.</td></tr>
<tr><td class="k">B</td><td>M4 &#215; 45</td><td>{ZR - T:.0f} mm above the board, front hole</td><td>Yellow roller. It must spin freely.</td></tr>
<tr><td class="k">C</td><td>M4 &#215; 45</td><td>{ZS - T:.0f} mm above the board, behind A</td><td>Yellow sear. Pointed nose forward, tail back, its tab out to the left behind the stanchions. It must swing freely.</td></tr>
<tr><td class="k">D</td><td>M4 &#215; 45</td><td>The front one of the four top holes</td><td>Blue stop sleeve, wrapped in rubber. Front hole throws farthest.</td></tr>
<tr><td class="k">E</td><td>M4 &#215; 45</td><td>Small rear hole, {GUIDE[1]:.1f} mm above the board</td><td>Small yellow roller. The pull string runs over it.</td></tr>
<tr><td class="k">F</td><td>M4 &#215; 16</td><td>Tip of the arm's horn</td><td>Round turn of the drive cord, pinched under the washer.</td></tr>
</table>

<h2>Steps</h2>
<ol>
<li><b>Strip the traps.</b> Take off the bait pedal and the loose hold-down wire. Leave the springs and their staples alone.</li>
<li><b>Mark the board.</b> Draw the centre line. Draw lines 5 mm and {d(58.0):.0f} mm from the front edge.</li>
<li><b>Screw down the traps.</b> Side by side and touching, centred on the board, fronts on the 5 mm line. <b>The end where the bait pedal was faces the front edge</b>, so the snapped bails lie toward the front. Two flat-head screws per trap on its centre line, about 15 mm from each end, driven flush. Drill a 2 mm pilot hole first: the trap wood splits.</li>
<li><b>Pad the landing.</b> Stick a strip of the rubber across all three traps where the snapped bails touch down. The bails only land there if the cord slips or breaks.</li>
<li><b>Fit the orange coupler, with the drive cord on it.</b> Fold the cord in half: the two strands are used as one cord everywhere, because its peak pull is more than one knotted strand holds. From the slotted face, push the folded end through the coupler's centre hole. On the smooth face, slip the toggle through the loop and lay it along the coupler across the hole, flat face down, with the loop in the groove in its middle. Pull the cord back until the toggle sits flat. Do not use a knot here: a knot in braid is small and slick enough to pull through the hole. Then, with the bails snapped forward, lift their tips and slide the coupler under all three from the front, smooth printed face down, cord hole at the front. Press each wire into its slot. Fix it with the six short M4 screws and washers from the top, each washer in its square seat beside a wire. The screws cut their own thread in the plastic: stop when the washer is down.</li>
<li><b>Try a bolt in every hole.</b> An M4 bolt should slide through the holes in the stanchions, the arm's pivot and horn tip, the roller, the small roller for bolt E, the sear's pivot hole (the one nearer its nose) and the stop sleeve. Parts from the first print all bind (their stanchions have three stop holes, not four). Open any hole that binds with an 11/64 in (4.4 mm) drill bit: slow drill, light push, the part held flat on scrap wood. Never drill the coupler's six small holes: those screws cut their own thread.</li>
<li><b>Build the tower off the board.</b> Stand the two blue stanchions with their feet pointing outward. Put bolt B through with the roller between them and the stop pin, D, through the front top hole with the sleeve between them, and clip it. Snug bolt B's nut. The roller and sleeve now hold the two sides {GAP:.1f} mm apart.</li>
<li><b>Screw the tower down.</b> Centred on the board, front of the feet on the {d(58.0):.0f} mm line. Check {XH - 58:.0f} mm from the feet to the traps' spring line. A few millimetres either way makes no difference to the throw, but about 10 mm closer the cocked coupler runs into the stanchions. Six pan-head screws through the feet, a washer under each head. Countersunk screws would wedge the printed feet apart.</li>
<li><b>Hang the arm on bolt A</b>, cup to the back, horn up and forward. Fit the M4 &#215; 16 bolt loosely through the horn tip: head and one of the wide washers on the stepped side, nut on the flat side. Put a {ARM_SPACER_D:.0f} mm printed spacer on bolt A each side of the arm to fill the {SIDE_PLAY:.1f} mm gaps: the arm must not slide sideways but must still swing freely. Leave the nuts on bolts A, B and C just short of tight, so the arm, roller and sear turn freely.</li>
<li><b>Hang the sear on bolt C</b> with a {SEAR_SPACER_D:.0f} mm printed spacer each side of it, so it sits in the middle, under the arm. It goes in one way round only: nose forward, and its tab out to the <b>left</b> behind the left stanchion (left looking from the back toward the traps). Let go of it: the tail must drop and the nose rise by its own weight. If it sticks, leave one spacer out. Push the cup down and listen for it clicking into the arm's notches.</li>
<li><b>Fit bolt E and the pull string.</b> Put bolt E through the stanchions with the small yellow roller between them. Screw the red string guide to the board right of the arm, its centre {d(STRING_GUIDE[0]):.0f} mm from the front edge and {-STRING_GUIDE[1]:.0f} mm right of the centre line, turned so its hole points at bolt E. Tie the string to the hole in the sear's tail with a uni knot of seven turns. Lead it up the front of the roller and over it, back through the red guide, and back to the red T-handle. Stiffen the string's end with a drop of thin superglue, push it into the hole at the tip of the handle's stem and out of the pocket in the back of the crossbar, tie a figure-eight knot near the end, add a drop of glue and pull the knot back into the pocket. If the knot pulls into the hole, tie a second overhand over it. The handle rests on the board behind the guide, stem toward it. Leave the string slack, so it does not lift the sear.</li>
<li><b>Wrap the stop sleeve</b> with the rubber strip until it is about 20 mm across.</li>
<li><b>Tie the drive cord to the horn.</b> Latch the arm in the <b>last</b> notch (six clicks). Fold the bails back toward the tower as far as they go and hold them there with a clamp or a strap round the board, or have a helper press on the coupler with a block of wood. Keep fingers off the bails. Lead both strands together from the coupler under the roller. Take two full turns round the collar under the horn bolt's washer and pull them snug. Finish with three half hitches round the cord's own standing part: a round turn and two half hitches, plus one more because braid slips. Tighten the nut so the washer pinches the turns. A drop of thin superglue on the hitches keeps them from slipping. Wet each knot before you pull it tight, and leave 5 mm of tail. Let the bails up slowly until the cord takes the load. The working length is about {CORD_LEN:.0f} mm from the coupler hole to the horn bolt. <b>The launcher is now loaded.</b></li>
</ol>

<h2>Check before the first shot</h2>
<ul>
<li><b>Cord length.</b> Latched in the last notch, the bails should stop 1 to 2 mm short of lying flat at the back. If they go flat before the sixth click, the cord is too short: re-tie it longer. If the gap is more than 5 mm, shorten it. Then fire with no ball and look at the bails once the arm has settled: the cord should hold them about 15° up off the rubber strip (12° to 18°). If they lie on the strip, the cord is too long and the throw drops by more than a metre: re-tie it shorter at the horn. Knots in braid settle under load, most in the first shots: after tying, fire five times with no ball and look again, and re-tie shorter if the bails have dropped toward the strip. Then look again every few shots.</li>
<li><b>Sixth click.</b> Press the sear's tab and push the cup down until the sear clicks into the last notch. The cup end may touch the board just past the click. The arm must not touch the roller on bolt E: it sits more than 2 mm below the arm.</li>
<li><b>Horn nut.</b> Swing the arm by hand through its whole travel. The nut on the horn bolt passes a stanchion with only {NUT_CLEAR:.0f} mm to spare. If it rubs, move a spacer to that side.</li>
<li><b>Coupler fit.</b> Its slots were sized from a photo of the traps and have not been tried on real ones. If a wire will not seat, open the slot with a knife or file. The screws and washers do the holding.</li>
<li><b>Dry run.</b> Latch with no ball and pull the string. The arm should swing up, tap the rubber sleeve and come to rest just short of it, held there by the cord. The cord should stay in the roller's groove.</li>
</ul>

<h2>Shooting</h2>
<p>Press the sear's tab down and push the cup down until the sear clicks, drop the ball in the cup, stand behind, pull the string. More clicks throw farther. The rules need the ball within 3 in of the ground at the start, which means <b>four, five or six clicks</b>. To move the stop, pull the R-clip and the stop pin, move the sleeve to the other hole, push the pin back through and clip it.</p>
<table>
<tr><th>Clicks</th><th>Front top hole</th><th>Second</th><th>Third</th><th>Rear</th></tr>
<tr><th colspan="5">Four traps, on the four-trap coupler</th></tr>
<tr><td>6 (most)</td><td><b>5.4 m</b> (measured)</td><td>4.4 m</td><td>3.3 m</td><td>2.5 m</td></tr>
<tr><td>5</td><td><b>4.2 m</b> (measured)</td><td>3.3 m</td><td>2.5 m</td><td>1.7 m</td></tr>
<tr><td>4</td><td><b>3.6 m</b> (measured)</td><td>2.7 m</td><td>1.9 m</td><td>1.2 m</td></tr>
<tr class="over"><td>3 (over 3 in)</td><td><b>2.6 m</b> (measured)</td><td>1.9 m</td><td>1.2 m</td><td>0.6 m</td></tr>
<tr class="over"><td>2 (over 3 in)</td><td><b>1.7 m</b> (measured)</td><td>1.2 m</td><td>0.6 m</td><td>0.0 m</td></tr>
<tr class="over"><td>1 (over 3 in)</td><td><b>0.9 m</b> (measured)</td><td>0.6 m</td><td>0.0 m</td><td>&#8212;</td></tr>
<tr><th colspan="5">Three traps</th></tr>
<tr><td>6 (most)</td><td>4.0 m</td><td>3.3 m</td><td>2.5 m</td><td>1.9 m</td></tr>
<tr><td>5</td><td>3.1 m</td><td>2.5 m</td><td>1.9 m</td><td>1.3 m</td></tr>
<tr><td>4</td><td>2.6 m</td><td>2.1 m</td><td>1.4 m</td><td>0.9 m</td></tr>
<tr class="over"><td>3 (over 3 in)</td><td>1.9 m</td><td>1.4 m</td><td>0.9 m</td><td>0.4 m</td></tr>
<tr class="over"><td>2 (over 3 in)</td><td>1.2 m</td><td>0.9 m</td><td>0.4 m</td><td>0.0 m</td></tr>
<tr class="over"><td>1 (over 3 in)</td><td>0.6 m</td><td>0.4 m</td><td>0.0 m</td><td>&#8212;</td></tr>
</table>
<p>These distances run from the board's front edge to where the ball first lands; add 0.44 m for the distance from where the ball sits in the cocked cup. Clicks 1 to 3 start the ball more than 3 in up, which the rules do not allow, so they are for practice only; at 0.0 m the ball lands on or just short of the board's front edge, and a dash means the stop is behind the cocked arm. The front hole's column is our test shots: four traps, the cord at its length, one shot at each click on 3 December, and 5.4 m every time at six clicks. The other holes are the model's, scaled to those shots: 76% of the model's spring energy at four to six clicks, and 71%, 67% and 63% at three, two and one, where the springs are wound less and lose a larger share. That is for springs as strong as the ones we measured: three traps pull 1.36 kg at the coupler's cord hole with the bails standing straight up. Three traps take the same shares, untried. Only the front hole has been tried, so fire a few shots at each other setting you plan to use and write down where the ball lands. If a shot at six clicks falls short of 5.4 m, look at the drive cord's knots: a knot that has slipped makes the cord longer. The distances are for the arm printed after 2 December, whose cup has a 3 mm taller outer lip. On the first arm the ball rolls over the low lip late in the swing and flies up too steeply, and a shot can land metres short. If the fired bails rest on the rubber strip, the cord is too long and shots fall more than a metre short. Four traps in the front hole pull the drive cord to about 360 N, under the 445 N that a doubled 100 lb braid holds knotted. Make the first shot with four clicks. On first-print stanchions, with three top holes, the front hole is the column headed Second.</p>
</body></html>
"""
    OUT.write_text(html, encoding="utf-8")
    print(f"wrote {OUT.relative_to(REPO)} ({len(html) // 1024} KB): cord {CORD_LEN:.1f} mm, side play {SIDE_PLAY:.1f} mm, "
          f"horn nut clearance {NUT_CLEAR:.1f} mm, bail gap at full cock {BAIL_TIP_GAP:.1f} mm")


if __name__ == "__main__":
    main()
