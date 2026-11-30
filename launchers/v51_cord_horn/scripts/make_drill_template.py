#!/usr/bin/env python3
"""Write docs/drill_template.pdf: a full-size paper template for the screw holes in the base board.

Two US Letter pages at 1:1. Page 1 runs from the board's front edge to a join line 250 mm back; page 2 carries on
from there. Tape them together, lay them on the board (front edge and centre line), punch the twelve targets
through the paper and drill. Dimensions are the CAD's, as in scripts/make_build_sheet.py. Run:

    uv run --with reportlab python3 launchers/v51_cord_horn/scripts/make_drill_template.py
"""
from pathlib import Path

from reportlab.lib.pagesizes import letter
from reportlab.lib.units import mm
from reportlab.lib.utils import simpleSplit
from reportlab.pdfgen import canvas

LAUNCHER = Path(__file__).resolve().parent.parent   # launchers/v51_cord_horn
REPO = LAUNCHER.parent.parent
OUT = LAUNCHER / "docs" / "drill_template.pdf"

# cad/installed_floorflush.star and cad/stanchion_trigger.star (mm; X toward the front of the board).
BOARD_X0, BOARD_X1, BOARD_W = -292.0, 178.0, 204.0
XH = 124.0                                     # trap hinge line
TRAP_L, TRAP_W, TRAP_PITCH = 98.4, 46.1, 46.15
FOOT_X0, FOOT_X1 = -158.0, 58.0                # stanchion feet, rear and front
Y_CHEEK, CHEEK_T, FOOT_W = 10.2, 9.0, 22.0     # inner face, upright thickness, foot width
FOOT_SCREWS_X, FOOT_SCREW_OFF = [-142.0, -56.0, 18.0], 15.5
TRAP_SCREW_INSET = 15.0                        # build sheet, step 3: on the trap's centre line, from each end

PAGE_W, PAGE_H = letter[0] / mm, letter[1] / mm
MID = PAGE_W / 2.0
JOIN_D = 250.0                                 # distance from the front edge where page 2 takes over
P1_FRONT = 18.0                                # page 1: height of the front-edge line above the paper's bottom
P2_JOIN = 30.0                                 # page 2: height of the join line above the paper's bottom
GREY = 0.45


def from_front(x):
    return BOARD_X1 - x


BOARD_L = from_front(BOARD_X0)
TRAP_D0, TRAP_D1 = from_front(XH + TRAP_L / 2.0), from_front(XH - TRAP_L / 2.0)
SPRING_D = from_front(XH)
FOOT_D0, FOOT_D1 = from_front(FOOT_X1), from_front(FOOT_X0)
FOOT_SCREW_D = sorted(from_front(x) for x in FOOT_SCREWS_X)
FOOT_SCREW_Y = Y_CHEEK + FOOT_SCREW_OFF
TRAP_SCREW_D = [TRAP_D0 + TRAP_SCREW_INSET, TRAP_D1 - TRAP_SCREW_INSET]
TRAP_Y = [-TRAP_PITCH, 0.0, TRAP_PITCH]
GANG_HALF = TRAP_PITCH + TRAP_W / 2.0


class Sheet:
    """One page. Board coordinates are (y across from the centre line, d back from the front edge), in mm."""

    def __init__(self, c, d_at, height_at):
        self.c, self.d_at, self.height_at = c, d_at, height_at

    def pt(self, y, d):
        return (MID + y) * mm, (self.height_at + d - self.d_at) * mm

    def line(self, y1, d1, y2, d2, width=0.3, dash=None, grey=0.0):
        c = self.c
        c.saveState()
        c.setLineWidth(width * mm)
        c.setStrokeGray(grey)
        if dash:
            c.setDash([v * mm for v in dash])
        c.line(*self.pt(y1, d1), *self.pt(y2, d2))
        c.restoreState()

    def box(self, y1, d1, y2, d2, **kw):
        for a, b in [((y1, d1), (y2, d1)), ((y2, d1), (y2, d2)), ((y2, d2), (y1, d2)), ((y1, d2), (y1, d1))]:
            self.line(*a, *b, **kw)

    def target(self, y, d, tag):
        """A drill mark: hairline cross, ring, and a letter."""
        c = self.c
        x, h = self.pt(y, d)
        self.line(y - 5.5, d, y + 5.5, d, width=0.18)
        self.line(y, d - 5.5, y, d + 5.5, width=0.18)
        c.saveState()
        c.setLineWidth(0.5 * mm)
        c.circle(x, h, 2.6 * mm, stroke=1, fill=0)
        c.setFont("Helvetica-Bold", 7)
        c.drawString(x + 3.4 * mm, h + 2.2 * mm, tag)
        c.restoreState()

    def dot(self, y, d):
        """A corner mark to prick through, for pencilling an outline on the wood."""
        x, h = self.pt(y, d)
        self.c.saveState()
        self.c.setLineWidth(0.25 * mm)
        self.c.circle(x, h, 1.3 * mm, stroke=1, fill=0)
        self.c.circle(x, h, 0.25 * mm, stroke=0, fill=1)
        self.c.restoreState()

    def window(self, d, size=4.5):
        """A diamond on the centre line to cut out: the pencil centre line on the board shows through it."""
        for a, b in [((0, d - size), (size, d)), ((size, d), (0, d + size)), ((0, d + size), (-size, d)), ((-size, d), (0, d - size))]:
            self.line(*a, *b, width=0.3)
        self.text(size + 1.5, d - 1.0, "cut out", size=6, grey=GREY)

    def text(self, y, d, s, size=7.5, bold=False, grey=0.0, rotate=0, centre=False):
        c = self.c
        x, h = self.pt(y, d)
        c.saveState()
        c.setFillGray(grey)
        c.setFont("Helvetica-Bold" if bold else "Helvetica", size)
        c.translate(x, h)
        if rotate:
            c.rotate(rotate)
        (c.drawCentredString if centre else c.drawString)(0, 0, s)
        c.restoreState()

    def column(self, left, top, width, blocks, size=7.4, lead=3.25):
        """Wrapped text. left and top are paper positions in mm; blocks are (bold, text) pairs."""
        c = self.c
        h = top
        for bold, s in blocks:
            font = "Helvetica-Bold" if bold else "Helvetica"
            for ln in simpleSplit(s, font, size, width * mm):
                c.setFont(font, size)
                c.drawString(left * mm, h * mm, ln)
                h -= lead
            h -= lead * 0.45
        return h

    def scale_bar(self, left, bottom, length, label, vertical=False):
        """A bar of a stated length with 10 mm ticks, positioned on the paper in mm."""
        c = self.c
        c.saveState()
        c.setLineWidth(0.3 * mm)
        n = int(length // 10)
        if vertical:
            c.line(left * mm, bottom * mm, left * mm, (bottom + length) * mm)
            for i in range(n + 1):
                c.line((left - 2.0) * mm, (bottom + 10 * i) * mm, (left + 2.0) * mm, (bottom + 10 * i) * mm)
            c.line((left - 2.0) * mm, (bottom + length) * mm, (left + 2.0) * mm, (bottom + length) * mm)
            c.setFont("Helvetica-Bold", 7)
            c.translate((left + 4.6) * mm, (bottom + 2.0) * mm)
            c.rotate(90)
            c.drawString(0, 0, label)
        else:
            c.line(left * mm, bottom * mm, (left + length) * mm, bottom * mm)
            for i in range(n + 1):
                c.line((left + 10 * i) * mm, (bottom - 2.0) * mm, (left + 10 * i) * mm, (bottom + 2.0) * mm)
            c.line((left + length) * mm, (bottom - 2.0) * mm, (left + length) * mm, (bottom + 2.0) * mm)
            c.setFont("Helvetica-Bold", 7)
            c.drawString(left * mm, (bottom + 3.2) * mm, label)
        c.restoreState()


def feet(sheet, d_lo, d_hi, close_front, close_rear):
    """The two stanchion feet between d_lo and d_hi, with the upright's footprint marked inside each."""
    for s in (-1.0, 1.0):
        inner, upright, outer = s * Y_CHEEK, s * (Y_CHEEK + CHEEK_T), s * (Y_CHEEK + FOOT_W)
        sheet.line(inner, d_lo, inner, d_hi, width=0.4)
        sheet.line(outer, d_lo, outer, d_hi, width=0.4)
        sheet.line(upright, d_lo, upright, d_hi, width=0.2, dash=[1.5, 1.2], grey=GREY)
        if close_front:
            sheet.line(inner, d_lo, outer, d_lo, width=0.4)
            sheet.dot(inner, d_lo)
            sheet.dot(outer, d_lo)
        if close_rear:
            sheet.line(inner, d_hi, outer, d_hi, width=0.4)
            sheet.dot(inner, d_hi)
            sheet.dot(outer, d_hi)


def page_one(c):
    s = Sheet(c, 0.0, P1_FRONT)
    half = MID - 7.0

    # Front edge: the paper is cut here.
    s.line(-half, 0.0, half, 0.0, width=0.5)
    s.line(-3.0, 0.0, 0.0, 3.0, width=0.3)
    s.line(3.0, 0.0, 0.0, 3.0, width=0.3)
    s.text(-half, -4.2, "CUT ALONG THIS LINE. It is the FRONT EDGE of the board. Cut out the small notch on the centre line too.", size=7, bold=True)
    s.text(-half, -7.6, "MTC-180 v5.1 drill template, page 1 of 2. FULL SIZE: print at 100% (\"Actual size\"), never \"Fit to page\".", size=7)

    # Centre line.
    s.line(0.0, 0.0, 0.0, JOIN_D + 2.0, width=0.2, dash=[6.0, 1.5, 1.0, 1.5], grey=GREY)
    s.window(114.0, size=4.0)

    # Traps.
    for yc in TRAP_Y:
        s.box(yc - TRAP_W / 2.0, TRAP_D0, yc + TRAP_W / 2.0, TRAP_D1, width=0.4)
        for d in TRAP_SCREW_D:
            s.target(yc, d, "T")
        s.text(yc - 20.5, TRAP_D0 + 28.0, "TRAP", size=9, bold=True, grey=GREY)
        s.text(yc - 20.5, TRAP_D0 + 3.0, "bait-pedal end", size=6.5, grey=GREY)
        s.text(yc - 20.5, TRAP_D1 - 5.0, "VICTOR logo end", size=6.5, grey=GREY)
        s.text(yc - 20.5, SPRING_D + 1.4, "hinge wire here", size=6.5, grey=GREY)
    s.line(-GANG_HALF - 6.0, SPRING_D, GANG_HALF + 6.0, SPRING_D, width=0.5, dash=[3.0, 1.5])
    s.text(GANG_HALF + 2.5, SPRING_D + 8.2, "SPRING LINE", size=6.8, bold=True)
    s.text(GANG_HALF + 2.5, SPRING_D + 5.2, "%.0f mm from the" % SPRING_D, size=6.5)
    s.text(GANG_HALF + 2.5, SPRING_D + 2.4, "front edge", size=6.5)
    for d in (TRAP_D0, SPRING_D, TRAP_D1):
        s.dot(-GANG_HALF, d)
        s.dot(GANG_HALF, d)

    # Horizontal scale check, in the gap between the traps and the feet.
    s.line(-50.0, 107.0, 50.0, 107.0, width=0.3)
    for y in (-50.0, 50.0):
        s.line(y, 105.0, y, 109.0, width=0.3)
    s.text(-48.5, 107.7, "CHECK: 100 mm (3 15/16 in) tick to tick", size=6.3, bold=True)

    # Stanchion feet, as far as the join.
    feet(s, FOOT_D0, JOIN_D, True, False)
    for d in FOOT_SCREW_D:
        if d < JOIN_D:
            s.target(-FOOT_SCREW_Y, d, "F")
            s.target(FOOT_SCREW_Y, d, "F")
    s.line(-half, FOOT_D0, -(Y_CHEEK + FOOT_W) - 2.0, FOOT_D0, width=0.2, dash=[1.0, 1.5], grey=GREY)
    s.text(-half, FOOT_D0 + 1.0, "front of the feet: %.0f mm from the front edge" % FOOT_D0, size=6.5, grey=GREY)
    s.text(FOOT_SCREW_Y + 1.1, FOOT_SCREW_D[0] + 12.0, "STANCHION FOOT (low end forward)", size=6.5, bold=True, grey=GREY, rotate=90)
    s.text(-FOOT_SCREW_Y + 1.1, FOOT_SCREW_D[0] + 12.0, "STANCHION FOOT (low end forward)", size=6.5, bold=True, grey=GREY, rotate=90)
    s.text(-2.4, FOOT_D0 + 62.0, "arm swings in this gap", size=6.5, grey=GREY, rotate=90)

    # Join.
    s.line(-half, JOIN_D, half, JOIN_D, width=0.4, dash=[2.0, 1.2])
    s.text(-half, JOIN_D - 3.2, "JOIN: the cut edge of page 2 goes on this line", size=7, bold=True)
    s.text(half - 52.0, JOIN_D - 3.2, "then tape across the join", size=7)

    # Left column: how to use it.
    s.column(9.0, P1_FRONT + JOIN_D - 9.0, 56.0, [
        (True, "How to use"),
        (False, "1. Print both pages at 100%. Measure the 100 mm checks on both pages, across and up the page. If one is off by more than 0.5 mm, fix the print scale first."),
        (False, "2. Cut page 1 along the front-edge line. Cut page 2 along its join line. Cut out the notch and the three diamonds."),
        (False, "3. Tape page 2 onto page 1: cut edge on the JOIN line, centre lines and foot outlines in line. The F marks either side of the join must be %.0f mm apart." % (FOOT_SCREW_D[2] - FOOT_SCREW_D[1])),
        (False, "4. Pencil a centre line down the board, %.0f mm from each side. Lay the template on it: cut edge flush with the board's front edge, pencil line showing in the notch and in every diamond. Tape it down." % (BOARD_W / 2.0)),
        (False, "5. Punch all 12 targets through the paper with a nail or an awl. Prick the small corner dots too if you want the outlines on the wood."),
        (False, "6. Lift the paper. Drill the 12 punched marks 5/64 in (2 mm), 12 mm deep. Do not go through the board: wrap tape round the bit 12 mm from its tip."),
    ])

    # Right column: scale and legend.
    s.scale_bar(150.0, P1_FRONT + 138.0, 100.0, "CHECK: this bar is 100 mm (3 15/16 in) long", vertical=True)
    s.column(160.0, P1_FRONT + JOIN_D - 9.0, 46.0, [
        (True, "The marks"),
        (False, "F (6): stanchion feet. #6 x 3/4 in pan-head screw with a washer."),
        (False, "T (6): traps. #6 x 3/4 in flat-head wood screw, driven flush."),
        (False, "Small rings: outline corners. Prick them, do not drill."),
        (True, "Traps"),
        (False, "Drill each trap 9/64 in (11/64 also works) on its centre line, %.0f mm in from each end. The gauge on page 2 marks them." % TRAP_SCREW_INSET),
        (False, "Bait-pedal end toward the front edge. Line the hinge wires up on the SPRING LINE, not the wood ends: the wood varies."),
        (True, "Stanchions"),
        (False, "Low end forward, feet pointing outward, the two uprights %.1f mm apart." % (2.0 * Y_CHEEK)),
    ])


def page_two(c):
    s = Sheet(c, JOIN_D, P2_JOIN)
    half = MID - 7.0

    s.line(-half, JOIN_D, half, JOIN_D, width=0.5)
    s.text(-half, JOIN_D - 4.2, "CUT ALONG THIS LINE, then lay this cut edge on the JOIN line of page 1 and tape.", size=7, bold=True)
    s.text(-half, JOIN_D - 7.6, "MTC-180 v5.1 drill template, page 2 of 2. FULL SIZE: print at 100% (\"Actual size\"), never \"Fit to page\".", size=7)

    s.line(0.0, JOIN_D, 0.0, BOARD_L, width=0.2, dash=[6.0, 1.5, 1.0, 1.5], grey=GREY)
    s.window(348.0, size=4.0)
    s.window(BOARD_L - 14.0, size=4.0)

    feet(s, JOIN_D, FOOT_D1, False, True)
    for d in FOOT_SCREW_D:
        if d > JOIN_D:
            s.target(-FOOT_SCREW_Y, d, "F")
            s.target(FOOT_SCREW_Y, d, "F")
    s.line(-half, FOOT_D1, -(Y_CHEEK + FOOT_W) - 2.0, FOOT_D1, width=0.2, dash=[1.0, 1.5], grey=GREY)
    s.text(-half, FOOT_D1 + 1.0, "rear of the feet: %.0f mm from the front edge" % FOOT_D1, size=6.5, grey=GREY)
    s.text(FOOT_SCREW_Y + 1.1, JOIN_D + 8.0, "STANCHION FOOT (tall end back)", size=6.5, bold=True, grey=GREY, rotate=90)
    s.text(-FOOT_SCREW_Y + 1.1, JOIN_D + 8.0, "STANCHION FOOT (tall end back)", size=6.5, bold=True, grey=GREY, rotate=90)

    # Rear edge of the board, as a third check on the position.
    s.line(-half, BOARD_L, half, BOARD_L, width=0.3, dash=[1.0, 1.5], grey=GREY)
    s.text(-half, BOARD_L + 1.5, "rear edge of a %.0f mm (18 1/2 in) board is about here" % BOARD_L, size=6.5, grey=GREY)

    # Scale checks.
    s.scale_bar(150.0, P2_JOIN + 6.0, 100.0, "CHECK: this bar is 100 mm (3 15/16 in) long", vertical=True)
    s.scale_bar(12.0, P2_JOIN + 122.0, 80.0, "CHECK: this bar is 80 mm (3 5/32 in) long")

    s.column(9.0, P2_JOIN + 80.0, 58.0, [
        (True, "After drilling"),
        (False, "Screw the traps down first, hinge wires on the spring line. Then bolt the two stanchions together with the roller and the stop sleeve between them, stand them on the F holes and screw them down."),
        (False, "Check with a ruler: %.0f mm from the front of the feet to the spring line." % (FOOT_D0 - SPRING_D)),
    ])

    # Trap gauge: two holes on the centre line of one trap.
    gx, gy = 158.0, P2_JOIN + 118.0            # lower left corner on the paper, mm
    c.saveState()
    c.setLineWidth(0.4 * mm)
    c.rect(gx * mm, gy * mm, TRAP_W * mm, TRAP_L * mm, stroke=1, fill=0)
    c.setLineWidth(0.18 * mm)
    c.setDash([4.0 * mm, 1.5 * mm])
    c.line((gx + TRAP_W / 2.0) * mm, gy * mm, (gx + TRAP_W / 2.0) * mm, (gy + TRAP_L) * mm)
    c.setDash([])
    for off in (TRAP_SCREW_INSET, TRAP_L - TRAP_SCREW_INSET):
        cx, cy = (gx + TRAP_W / 2.0) * mm, (gy + off) * mm
        c.line(cx - 5.5 * mm, cy, cx + 5.5 * mm, cy)
        c.setLineWidth(0.5 * mm)
        c.circle(cx, cy, 2.6 * mm, stroke=1, fill=0)
        c.setLineWidth(0.18 * mm)
    c.restoreState()
    s.column(gx - 40.0, gy + 62.0, 36.0, [
        (True, "TRAP GAUGE"),
        (False, "Cut out on the outline. Lay it on the flat underside of each trap, edges flush, and prick both marks. Drill 9/64 in."),
    ], size=6.8, lead=3.0)


def main():
    OUT.parent.mkdir(parents=True, exist_ok=True)
    c = canvas.Canvas(str(OUT), pagesize=letter, invariant=1)
    c.setTitle("MTC-180 v5.1 drill template (full size)")
    c.setAuthor("mtc180")
    page_one(c)
    c.showPage()
    page_two(c)
    c.showPage()
    c.save()
    print(f"wrote {OUT.relative_to(REPO)}: 2 Letter pages at 1:1")
    print("  F marks, mm from the front edge:", ", ".join("%.0f" % d for d in FOOT_SCREW_D), "at +/-%.1f from the centre line" % FOOT_SCREW_Y)
    print("  T marks, mm from the front edge:", ", ".join("%.1f" % d for d in TRAP_SCREW_D), "at 0 and +/-%.2f" % TRAP_PITCH)


if __name__ == "__main__":
    main()
