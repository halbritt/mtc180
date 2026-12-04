"""Launch model of the v5.1 cord-and-horn catapult with the ball free to move in its cup.

`cam_launch_sim.py` treats the ball as fixed to the arm until the arm meets its stop. This model drops that
assumption. The ball is a rigid sphere that rests in the arm's cup and touches it only through contact forces:
the floor that pushes it, the inner wall on the pivot side, and the lip on the outer side. The ball can slide,
roll, climb the lip and leave the cup at any time. The cord, horn and bails are the same linkage as in
`cam_launch_sim.py`, here followed past the horn's dead centre, where the cord starts to brake the arm instead of
driving it.

The lip decides the launch angle. Late in the swing the ball is flung outward along the arm, climbs the lip and
leaves with that outward speed added, which tips its flight upward. A little climbing helps; too much sends the
ball up steeply and short. Slow-motion videos of four-trap shots at notch 6 behind the front hole (2026-12-02)
give the check. From the side (IMG_4541) the ball stays seated to about 29 degrees of arm, rolls over the first
arm's 6.3 mm lip and leaves at 56 degrees up. That clip's frame steps are uneven, so its speed is not used.
Two other clips (IMG_4540 at 240 frames a second, IMG_4538 at 120 with its sound) time the flight at 1.27-1.28 s,
so the ball left at about 6.1 m/s upward and 7.3 m/s in all. With the lip as drawn and the full spring energy
the model says 8.9 m/s at 43 degrees. A 3-D fit of the downrange clip's flight puts that throw's first landing
4.5 m from the rest spot, 4.0 m past the board's front edge, after leaving at 6.7-7.1 m/s and 58-60 degrees up.
The filmed throws fit the lip about 1.5 mm lower and about 70% (65-75%) of the energy. LIP_DROP carries the 1.5 mm into
every run; the energy share is --energy, 1.0 unless given. Part of the missing energy may be the cock: in the
side clip the latched arm sits about 4 degrees above notch 6, which leaves about 12% of the spring work unwound.
Between 4 and 6.5 mm of lip the launch angle falls from 70 to 43 degrees: on that cliff, small differences in
how the ball sits move a shot by metres. The arm now has 3 mm more lip (cad/throwing_arm.star), which keeps the
ball off the cliff.

The cord's length has a cliff too (owner's tests with the new arm, four traps, notch 6, hole 56, 2026-12-02). Tied
on a nail stub, the cord let the bails come to rest on their pad after a shot, and the ball fell short of 5 m past
the board's front edge. The printed toggle is fatter and takes up more of the loop; with it the fired bails rest
about 15 degrees off the pad and the ball carried 5.2 m. Most of the spring's work first goes into the bails' own
swing. As the horn nears dead centre the bails slow down, and the cord hands their momentum to the arm. A cord 2.6 mm
or more longer than the design length (--cord) lets the bails reach the pad before dead centre; the cord goes slack,
their momentum goes into the pad, and the throw drops by more than a metre. Inside that, a shorter cord adds nothing
and the arm cannot latch at notch 6 once it is 0.5 mm short, but the cord's peak load rises steeply as it lengthens
toward the cliff. The 5.2 m shot, with the cord at its design length, fits 74% of the energy, inside the band above.
With six clicks confirmed the owner then threw 5.4 m past the front edge every shot (2026-12-03): 76%, the share
to use for range tables (--energy 0.76). The short latch read from the side clip was not the missing energy.
One shot at each click, hole 56, four traps (2026-12-03), landed 0.94, 1.72, 2.60, 3.60, 4.20 and 5.20 m past the
front edge for clicks 1 to 6 (the last with the drive cord's knot slipped; 5.4 m before). At 76% the model gives
1.19, 1.98, 2.80, 3.48, 4.14 and 5.42 m: clicks 4 to 6 within 0.12 m, clicks 1 to 3 0.2-0.26 m long. Fitted one by
one, clicks 1 to 3 take 63, 67 and 71% and clicks 4 to 6 76-78%: the less the springs are wound, the larger the
share lost. A steeper spring curve (torque at rest 30% of full cock, not 50%) or a friction torque in the hinges
would do that; weighing the pull at the cord eye at two more bail angles would tell. For range tables use the
per-click shares, --energy 0.63,0.67,0.71,0.76,0.76,0.76 (notch 1 to 6).

Side view, X forward, Z up, SI units inside. The arm angle psi is the elevation of the ball end behind the
pivot, so an arm stopped at psi releases a seated ball at about 90 - psi degrees above the horizontal.

Distances are measured as the competition measures them (2026-12-02): from where the ball sits at rest in the
cocked cup to where it first lands. At notch 6 the cocked ball sits 0.45 m behind the board's front edge.

What the model leaves out: air drag (see --drag), the arm's stop taking a finite distance, the ball touching
anything but the cup, and the spring uncertainty that `cam_launch_sim.py` describes. The spring energy (2.12 J
for three traps) agrees with one measurement, three traps pulling 1.36 kg at the cord eye with the bails upright
(2026-12-01); how the torque rises toward full cock is still assumed. The video above bears the energy out.

    mise run hornsim                  # stop-angle sweep at full cock, with the sensitivity cases
    mise run hornsim -- --retain      # check: a cup the ball cannot leave reproduces cam_launch_sim.py
    mise run hornsim -- --notch 5     # another notch
    mise run hornsim -- --traps 4     # four traps side by side on the four-trap coupler
    mise run hornsim -- --first-arm   # the first arm, with the 6.3 mm lip
    mise run hornsim -- --lip-drop 0  # the lip exactly as drawn
    mise run hornsim -- --cord 2      # the cord 2 mm longer than the design length
    mise run hornsim -- --traps 4 --energy 0.63,0.67,0.71,0.76,0.76,0.76   # the measured per-click range table
"""
FITTED_SHARES_4TRAP = (0.63, 0.67, 0.71, 0.76, 0.76, 0.76)    # notch 1 to 6: the owner's shots, 2026-12-03
import argparse
import ast
import math
import pathlib
import re
import sys

import numpy as np

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import cam_launch_sim as base  # noqa: E402

MM = 1e-3
G = base.G
R_BALL = 21.335 * MM
M_BALL = base.M_BALL
I_BALL = 0.4 * M_BALL * R_BALL ** 2          # solid sphere
PX, PZ = base.XP * MM, base.ZP * MM          # arm pivot
L_BALL = base.L_BALL                         # mm, pivot to the cup's origin
FRONT_EDGE_X = 178.0 * MM                    # cad/installed_floorflush.star: the board spans X -292 .. 178
T_BOARD = base.T_BOARD * MM
M_ARM, I_ARM, CG_ARM = base.ARM_HORN         # arm without the ball: kg, kg m^2 about the pivot, c.g. in mm
I_BAIL = base.I_BAIL

# The cup, from cad/throwing_arm.star, in mm relative to the cup's origin (-L_BALL, 0) in the arm frame
# (x along the arm toward the pivot, y toward the side the ball leaves from).
# The floor and the inner wall carry a 45 degree V groove 5.2 mm wide; the ball rides on the groove's two edges,
# 2.6 mm either side of the arm's mid-plane, so the surface the ball's centre "sees" sits a little below them.
GROOVE_HALF = 2.6
SEAT = math.sqrt(21.335 ** 2 - GROOVE_HALF ** 2) - 20.3      # ball centre is this far off the origin on x and y
EFF = 21.335 - SEAT                                          # effective floor depth / wall distance
WALL_TOP, LIP_FOOT_X, ARM_END_X, ARM_BOTTOM = 17.0, -16.5, -21.0, -23.8
LIP_RAISED = (-base._const("cad/throwing_arm.star", "LIP_TOP_X"), base._const("cad/throwing_arm.star", "LIP_TOP_Y"))
LIP_FIRST = (-18.8, -14.0)     # the first arm's lip top, 6.3 mm above the floor
LIP_DROP = 1.5                 # mm the printed lip acts lower than drawn: fitted to the IMG_4541 shot (see above)


def cup_outline(retain=False, lip=LIP_RAISED, drop=LIP_DROP):
    """Polyline of the cup surfaces the ball can touch, in mm in the arm frame.

    `lip` is the top of the lip's face as drawn; `drop` lowers it along that face."""
    pts = [(24.8, 4.0), (24.8, WALL_TOP), (EFF, WALL_TOP), (EFF, -EFF)]
    if retain:      # check case: an outer wall as tall as the inner one, touching the seated ball
        pts += [(-SEAT - 21.335, -EFF), (-SEAT - 21.335, WALL_TOP)]
    else:
        f = (lip[1] - drop + EFF) / (lip[1] + EFF)
        top = (LIP_FOOT_X + (lip[0] - LIP_FOOT_X) * f, lip[1] - drop)
        pts += [(LIP_FOOT_X, -EFF), top, (ARM_END_X, top[1]), (ARM_END_X, ARM_BOTTOM)]
    return [((x - L_BALL) * MM, y * MM) for x, y in pts]


class Kinematics:
    """Bail angle against arm angle for a taut cord, through and past the horn's dead centre."""

    D_PSI = 0.02

    def __init__(self, psi_cock, th_cock=base.TH_COCK_FULL, cord=None, psi_hi=64.0):
        self.cord = cord if cord is not None else base.cord_len(th_cock, base.NOTCH_PSIS[5])
        ths = np.arange(base.TH_REST, base.TH_MAX + 1e-9, 0.02)
        lb = np.array([base.cord_len(t, 0.0) for t in ths])                    # falls as th rises
        assert np.all(np.diff(lb) < 0), "bail-side cord length is not monotone"
        self.psi0 = psi_cock
        self.psis = np.arange(psi_cock, psi_hi + 1e-9, self.D_PSI)
        need = self.cord - (np.array([base.cord_len(base.TH_REST, p) for p in self.psis]) - lb[0])
        self.reachable = need[0] >= lb[-1] - 1e-9
        th = np.interp(need, lb[::-1], ths[::-1])
        self.loose = need > lb[0]            # bails on their pad and the cord still slack
        self.jam = need < lb[-1]             # the cord is too short for the arm to be here
        lev_h = np.array([base.horn_side(p)[2] for p in self.psis])
        lev_b = np.array([base.bail_side(t)[2] for t in th])
        self.th = th
        self.lev_b = lev_b * MM
        self.h1 = -lev_h / lev_b                                          # d th / d psi
        self.h2 = np.gradient(self.h1, np.radians(self.psis))
        sign = np.where(np.diff(np.sign(lev_h)) != 0)[0]
        self.psi_dead = float(self.psis[sign[0]]) if len(sign) else float("nan")
        self._tab = [x.tolist() for x in (self.th, self.h1, self.h2, self.lev_b)]
        self._loose = self.loose.tolist()
        self.n = len(self.psis)

    def at(self, psi_deg):
        """(th, h1, h2, lev_b, loose) at an arm angle in degrees, by linear interpolation."""
        f = (psi_deg - self.psi0) / self.D_PSI
        i = int(f)
        if i < 0:
            i, f = 0, 0.0
        elif i >= self.n - 1:
            i, f = self.n - 2, float(self.n - 1)
        u = f - i
        t = self._tab
        return (t[0][i] + u * (t[0][i + 1] - t[0][i]), t[1][i] + u * (t[1][i + 1] - t[1][i]),
                t[2][i] + u * (t[2][i + 1] - t[2][i]), t[3][i] + u * (t[3][i + 1] - t[3][i]), self._loose[i])


class Model:
    def __init__(self, notch=6, mu=0.3, e=None, ratio=base.RATIO, retain=False, k=1.0e6, zeta=0.3,
                 cord_extra=0.0, traps=3, lip=LIP_RAISED, lip_drop=LIP_DROP):
        # Each trap adds its spring and its share of the bail side (bail wires, coupler, screws) alike.
        e = base.E_SPRING * traps / 3.0 if e is None else e
        self.i_bail = I_BAIL * traps / 3.0
        self.traps = traps
        self.psi_cock = base.NOTCH_PSIS[notch - 1]
        cord = base.cord_len(base.TH_COCK_FULL, base.NOTCH_PSIS[5]) + cord_extra
        self.kin = Kinematics(self.psi_cock, cord=cord)
        self.mu, self.e, self.ratio = mu, e, ratio
        self.k, self.c = k, 2.0 * zeta * math.sqrt(k * M_BALL)
        self.cup = cup_outline(retain, lip, lip_drop)
        self.lip_h = lip[1] - lip_drop + EFF                   # mm of lip above the floor the ball sees
        # The horn tip (8.8 mm radius about the cord post) meets the board here: the last possible stop.
        self.psi_board = base.HORN_A + math.degrees(math.asin((base.ZP - base.T_BOARD - 8.8) / base.HORN_R))

    # -- pieces of the equations of motion ---------------------------------------------------------------
    def spring(self, th_deg):
        return base.spring_torque(th_deg, self.e, self.ratio) if th_deg > base.TH_REST else 0.0

    @staticmethod
    def arm_gravity(psi):
        """Torque of the bare arm's weight about the pivot; positive raises the ball end."""
        return M_ARM * G * (CG_ARM[0] * math.cos(psi) + CG_ARM[1] * math.sin(psi)) * MM

    def contact(self, psi, w, bx, bz, bvx, bvz, spin):
        """Force on the ball, torque on its spin, torque on the arm and the largest normal force, from the cup."""
        c, s = math.cos(psi), math.sin(psi)
        pts = [(PX + x * c + y * s, PZ - x * s + y * c) for x, y in self.cup]
        fx = fz = t_spin = t_arm = n_max = 0.0
        seen = None
        r2 = R_BALL * R_BALL
        for i in range(len(pts) - 1):
            ax, az = pts[i]
            ex, ez = pts[i + 1][0] - ax, pts[i + 1][1] - az
            u = ((bx - ax) * ex + (bz - az) * ez) / (ex * ex + ez * ez)
            key = None
            if u <= 0.0:
                u, key = 0.0, i
            elif u >= 1.0:
                u, key = 1.0, i + 1
            qx, qz = ax + u * ex, az + u * ez
            dx, dz = bx - qx, bz - qz
            d2 = dx * dx + dz * dz
            if d2 >= r2:
                continue
            if key is not None:                  # a corner belongs to two segments: count it once
                if seen is None:
                    seen = set()
                if key in seen:
                    continue
                seen.add(key)
            d = math.sqrt(d2)
            nx, nz = dx / d, dz / d
            ox, oz = -R_BALL * nx, -R_BALL * nz              # contact point from the ball's centre
            rx, rz = qx - PX, qz - PZ                        # contact point from the pivot
            rvx = bvx + oz * spin - rz * w                   # ball surface relative to the cup surface
            rvz = bvz - ox * spin + rx * w
            vn = rvx * nx + rvz * nz
            n = self.k * (R_BALL - d) - self.c * vn
            if n <= 0.0:
                continue
            vt = -rvx * nz + rvz * nx
            ft = -self.mu * n * math.tanh(vt / 0.02)
            px, pz = n * nx - ft * nz, n * nz + ft * nx
            fx += px
            fz += pz
            t_spin += px * oz - pz * ox
            t_arm -= px * rz - pz * rx
            n_max = max(n_max, n)
        return fx, fz, t_spin, t_arm, n_max

    def seat(self):
        """Ball at rest in the cup with the arm latched at its notch: (x, z) of its centre."""
        psi = math.radians(self.psi_cock)
        x, y = (-L_BALL - SEAT) * MM, SEAT * MM
        bx = PX + x * math.cos(psi) + y * math.sin(psi)
        bz = PZ - x * math.sin(psi) + y * math.cos(psi)
        bvx = bvz = spin = 0.0
        dt = 2e-6
        for step in range(100000):
            fx, fz, ts, _, _ = self.contact(psi, 0.0, bx, bz, bvx, bvz, spin)
            bvx = (bvx + fx / M_BALL * dt) * 0.9998           # extra damping: only the rest position matters
            bvz = (bvz + (fz / M_BALL - G) * dt) * 0.9998
            spin = (spin + ts / I_BALL * dt) * 0.9998
            bx += bvx * dt
            bz += bvz * dt
        return bx, bz

    def arm_step(self, s, t_arm, dt):
        """Advance the arm, cord and bails by dt. `s` is [psi, w, th, wb, taut]; returns the cord tension."""
        psi, w, th, wb, taut = s
        kin = self.kin
        th_c, h1, h2, lev_b, loose = kin.at(math.degrees(psi))
        tension = 0.0
        if taut:
            tq = self.spring(th_c)
            i_bail = self.i_bail
            acc = (-h1 * tq + self.arm_gravity(psi) - i_bail * h1 * h2 * w * w + t_arm) / (I_ARM + i_bail * h1 * h1)
            tension = (tq + i_bail * (h1 * acc + h2 * w * w)) / lev_b
            if tension < 0.0 or loose:
                taut, th, wb, tension = False, th_c, h1 * w, 0.0
            else:
                w += acc * dt
                psi += w * dt
                th, wb = th_c, h1 * w
        if not taut:
            w += (self.arm_gravity(psi) + t_arm) / I_ARM * dt
            psi += w * dt
            if th > base.TH_REST:
                wb -= self.spring(th) / self.i_bail * dt
                th += math.degrees(wb * dt)
                if th <= base.TH_REST:
                    th, wb = base.TH_REST, 0.0
            th_c, h1, h2, lev_b, loose = kin.at(math.degrees(psi))
            if not loose and th <= th_c:               # the bails take up the slack: the cord snaps taut
                w = (I_ARM * w + self.i_bail * h1 * wb) / (I_ARM + self.i_bail * h1 * h1)
                th, wb, taut = th_c, h1 * w, True
        s[0], s[1], s[2], s[3], s[4] = psi, w, th, wb, taut
        return tension

    def run(self, stop=None, marks=(), start=None, dt=1e-6, t_max=0.5):
        """Integrate from the cocked rest (or from a state saved at one of `marks`) until the ball is clear.

        `stop` is the arm angle in degrees at which the arm halts dead. `marks` are arm angles at which the full
        state is saved (returned under "marks"), so one unstopped run can be continued with a stop at each.
        After the ball has gone the bare arm is followed on to its stop, to the board, or to where the cord
        turns it back.
        """
        if start is None:
            bx, bz = self.seat()
            st = dict(t=0.0, arm=[math.radians(self.psi_cock), 0.0, self.kin.at(self.psi_cock)[0], 0.0, True],
                      bx=bx, bz=bz, bvx=0.0, bvz=0.0, spin=0.0, t_last=0.0, n_peak=0.0, cord_peak=0.0, x0=bx)
        else:
            st = dict(start)
        t, s = st["t"], list(st["arm"])
        bx, bz, bvx, bvz, spin = st["bx"], st["bz"], st["bvx"], st["bvz"], st["spin"]
        t_last, n_peak, cord_peak = st["t_last"], st["n_peak"], st["cord_peak"]
        x0 = st["x0"]                                      # the ball at rest in the cocked cup: distances start here
        last = dict(psi=math.degrees(s[0]), w=s[1])
        saved = {}
        todo = sorted(m for m in marks if m > math.degrees(s[0]))
        stop_rad = math.radians(stop) if stop is not None else None
        board_rad = math.radians(self.psi_board)
        hit = None                                         # (what the arm met, its kinetic energy then)

        def arm(t_arm):
            nonlocal cord_peak, hit
            cord_peak = max(cord_peak, self.arm_step(s, t_arm, dt))
            for limit, what in ((stop_rad, "stop"), (board_rad, "board")):
                if limit is not None and s[0] >= limit:
                    hit = (what, 0.5 * (I_ARM + self.i_bail * self.kin.at(math.degrees(limit))[1] ** 2) * s[1] ** 2)
                    s[0], s[1], s[3] = limit, 0.0, 0.0
                    return

        while t < t_max:
            fx, fz, ts, t_arm, n_now = self.contact(s[0], s[1], bx, bz, bvx, bvz, spin)
            if n_now > 0.0:
                t_last = t
                last = dict(psi=math.degrees(s[0]), w=s[1])
                n_peak = max(n_peak, n_now)
            if hit is None:
                arm(t_arm)
                if todo and math.degrees(s[0]) >= todo[0]:
                    saved[todo.pop(0)] = dict(t=t, arm=list(s), bx=bx, bz=bz, bvx=bvx, bvz=bvz, spin=spin,
                                              t_last=t_last, n_peak=n_peak, cord_peak=cord_peak, x0=x0)
            bvx += fx / M_BALL * dt
            bvz += (fz / M_BALL - G) * dt
            spin += ts / I_BALL * dt
            bx += bvx * dt
            bz += bvz * dt
            t += dt
            if t - t_last > 3e-3 and not todo:             # out of contact for 3 ms: the ball is on its own
                break
            if bz < R_BALL:                                # on the floor without ever leaving cleanly
                break
        free = t - t_last > 3e-3
        cord_peak_ball = cord_peak
        psi_max = math.degrees(s[0])
        t_arm_end = t
        while hit is None and t_arm_end < t + 0.3:         # the bare arm, until something turns or stops it
            arm(0.0)
            psi_max = max(psi_max, math.degrees(s[0]))
            t_arm_end += dt
            if s[1] <= 0.0:
                break
        out = dict(marks=saved, stop=stop, psi_last=last["psi"], t_last=t_last * 1e3, arm_rate=last["w"],
                   speed=math.hypot(bvx, bvz), elev=math.degrees(math.atan2(bvz, bvx)), spin=spin, x=bx, z=bz,
                   vx=bvx, vz=bvz, n_peak=n_peak, cord_peak=cord_peak, cord_peak_ball=cord_peak_ball, free=free,
                   arm_end=hit[0] if hit else "cord", arm_hit_j=hit[1] if hit else 0.0, psi_max=psi_max, x0=x0)
        out.update(flight(bx, bz, bvx, bvz))
        out["shot"] = out["land_x"] - x0                  # from the ball's rest spot to its first landing
        return out


def shot_with_air(r, cd):
    """A run's shot (from the ball's rest spot to the first landing) with air drag."""
    return flight(r["x"], r["z"], r["vx"], r["vz"], cd=cd)["land_x"] - r["x0"]


def flight(x, z, vx, vz, cd=0.0):
    """Landing of a ball thrown from (x, z) at (vx, vz): where its centre comes down to one ball radius."""
    if cd <= 0.0:
        disc = vz * vz + 2.0 * G * (z - R_BALL)
        if disc < 0.0:
            return dict(land_x=float("nan"), carry=float("nan"), beyond=float("nan"), apex=float("nan"))
        t = (vz + math.sqrt(disc)) / G
        land = x + vx * t
        apex = z + max(vz, 0.0) ** 2 / (2.0 * G)
    else:
        kq = 0.5 * 1.20 * cd * math.pi * R_BALL ** 2 / M_BALL
        x0, dt, apex = x, 1e-4, z
        while z > R_BALL:
            v = math.hypot(vx, vz)
            vx -= kq * v * vx * dt
            vz -= (G + kq * v * vz) * dt
            x += vx * dt
            z += vz * dt
            apex = max(apex, z)
        land, x = x, x0
    return dict(land_x=land, carry=land - x, beyond=land - FRONT_EDGE_X, apex=apex)


# The stop: a sleeve on bolt D that the arm's top edge runs into. The stanchions' stop holes are read from
# cad/stanchion_trigger.star as {name: (X, height above the board)} in mm, front hole first; the name is the arm
# angle the hole is meant to stop the arm at. The first stanchions had only 48, 40 and 32.
# From cad/throwing_arm.star: the arm edge that meets the sleeve (arm frame). The sleeve is 14.4 mm across bare
# and 20 mm with its rubber.
def _stop_holes():
    src = (base.LAUNCHER / "cad/stanchion_trigger.star").read_text()
    return ast.literal_eval(re.search(r"^STOP_HOLES\s*=\s*(\{[^}]*\})", src, re.M).group(1))


STOP_HOLES = _stop_holes()
STOP_CIRCLE_R = base._const("cad/stanchion_trigger.star", "STOP_CIRCLE_R")
ARM_TOP_EDGE = ((-118.0, 4.0), (-52.0, 35.0))
SLEEVE_R, SLEEVE_BARE_R = 10.0, 7.2


def _edge_gap(hole, psi_deg):
    """Distance from a stop hole's centre to the arm's top edge with the arm at psi, in mm."""
    c, s = math.cos(math.radians(psi_deg)), math.sin(math.radians(psi_deg))
    dx, dz = hole[0] - base.XP, hole[1] + base.T_BOARD - base.ZP
    x, y = dx * c - dz * s, dx * s + dz * c                 # the hole in the arm's frame
    (x0, y0), (x1, y1) = ARM_TOP_EDGE
    ex, ey = x1 - x0, y1 - y0
    length = math.hypot(ex, ey)
    return ((x - x0) * -ey + (y - y0) * ex) / length


def stop_angle(hole, radius=SLEEVE_R):
    """Arm angle at which the arm's top edge meets a stop of this radius in this hole."""
    lo, hi = 0.0, 80.0
    for _ in range(60):
        mid = 0.5 * (lo + hi)
        if _edge_gap(hole, mid) > radius:
            lo = mid
        else:
            hi = mid
    return 0.5 * (lo + hi)


def stop_hole(psi_stop, radius=SLEEVE_R):
    """Hole on the printed holes' circle that stops the arm at psi_stop: (X, height above the board) in mm."""
    lo, hi = 60.0, 160.0                                    # polar angle of the hole about the arm pivot
    for _ in range(60):
        mid = 0.5 * (lo + hi)
        hole = (base.XP + STOP_CIRCLE_R * math.cos(math.radians(mid)),
                base.ZP - base.T_BOARD + STOP_CIRCLE_R * math.sin(math.radians(mid)))
        if stop_angle(hole, radius) > psi_stop:
            lo = mid
        else:
            hi = mid
    return hole


def sweep(model, stops):
    free = model.run(marks=stops)
    rows = []
    for s in stops:
        if s in free["marks"]:
            rows.append(model.run(stop=s, start=free["marks"][s]))
        else:                       # the arm never gets this far
            rows.append(None)
    return free, rows


def describe(r):
    return "ball leaves at arm %5.1f deg, %5.1f ms: %5.2f m/s at %5.1f deg up, lands %5.2f m from its rest spot (%5.2f m past the front edge)" % (
        r["psi_last"], r["t_last"], r["speed"], r["elev"], r["shot"], r["beyond"])


def at_stops(model, angles):
    """Results for a list of stop angles (any order, need not be whole degrees), from one unstopped run."""
    free = model.run(marks=sorted(set(angles)))
    return [model.run(stop=s, start=free["marks"][s]) if s in free["marks"] else None for s in angles]


def _shares(text):
    """One energy share for every notch, or six (notch 1 to 6), comma-separated."""
    vals = [float(x) for x in text.split(",")]
    if len(vals) == 1:
        vals *= 6
    if len(vals) != 6 or not all(0.0 < v <= 1.5 for v in vals):
        raise argparse.ArgumentTypeError("give one share, or six (notch 1 to 6), each above 0")
    return vals


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--notch", type=int, default=6)
    ap.add_argument("--mu", type=float, default=0.3, help="friction between ball and cup")
    ap.add_argument("--retain", action="store_true", help="check case: give the cup an outer wall the ball cannot climb")
    ap.add_argument("--drag", type=float, default=0.45, help="drag coefficient used for the with-air figures")
    ap.add_argument("--quick", action="store_true", help="only the stop-angle sweep")
    ap.add_argument("--traps", type=int, default=3, help="mousetraps on the coupler (3, or 4 on the four-trap coupler)")
    ap.add_argument("--first-arm", action="store_true", help="the first arm's 6.3 mm lip instead of the raised one")
    ap.add_argument("--lip-drop", type=float, default=LIP_DROP, help="mm the printed lip acts lower than drawn (fitted: %.1f)" % LIP_DROP)
    ap.add_argument("--energy", type=_shares, default=[1.0] * 6,
                    help="share of the modelled spring energy that drives the shot: one for every notch, or six for "
                         "notch 1 to 6 (the owner's four-trap shots fit %s)" % ",".join("%.2f" % v for v in FITTED_SHARES_4TRAP))
    ap.add_argument("--cord", type=float, default=0.0,
                    help="mm the cord is longer than the design length, which holds the bails at %.0f deg at notch 6" % base.TH_COCK_FULL)
    a = ap.parse_args()

    def e_at(notch):
        return base.E_SPRING * a.traps / 3.0 * a.energy[notch - 1]

    cup = dict(mu=a.mu, traps=a.traps, lip=LIP_FIRST if a.first_arm else LIP_RAISED, lip_drop=a.lip_drop,
               e=e_at(a.notch), cord_extra=a.cord)
    m = Model(notch=a.notch, retain=a.retain, **cup)
    if not m.kin.reachable:
        sys.exit("a cord %.1f mm long folds the bails flat back before the arm reaches notch %d" % (a.cord, a.notch))
    th_dead = m.kin.at(m.kin.psi_dead)[0]
    print("cord %+.1f mm against the design length: fired, the arm settles near the horn's dead centre with the bails %s" % (
        a.cord, "on their pad (the cord is slack before dead centre)" if th_dead <= base.TH_REST + 1e-6
        else "%.1f deg off their pad" % (th_dead - base.TH_REST)))
    lo = int(math.ceil(max(m.psi_cock + 6.0, 10.0)))
    stops = [float(s) for s in range(lo, int(m.psi_board) + 1)]
    free, rows = sweep(m, stops)
    print("notch %d: arm latched at %+.1f deg, bails at %.1f deg; horn dead centre at arm %.1f deg; horn tip on the board at %.1f deg" % (
        a.notch, m.psi_cock, m.kin.at(m.psi_cock)[0], m.kin.psi_dead, m.psi_board))
    lip = "%s arm's lip, %.1f mm above the floor the ball sees (%.1f mm lower than drawn)" % (
        "first" if a.first_arm else "raised", m.lip_h, a.lip_drop)
    print("cup: %s; friction %.2f; %d traps, spring energy %.2f J (three traps measured 1.36 kg at the eye at 90 deg, about 2.13 J)" % ("outer wall added, ball cannot leave (check case)" if a.retain else lip, a.mu, a.traps, m.e))
    print("no stop: " + describe(free))
    print("         the bare arm then runs on to %.1f deg and is turned back by the %s%s" % (
        free["psi_max"], free["arm_end"], " with %.2f J left" % free["arm_hit_j"] if free["arm_end"] != "cord" else ""))
    print()
    print("distances from the ball's rest spot in the cocked cup to its first landing (it sits %.2f m behind the board's front edge)" % (FRONT_EDGE_X - free["x0"]))
    print("  arm stop   ball leaves at         speed   angle up    shot     past the    with air    arm hits   peak cord")
    print("     deg     arm deg   ms            m/s      deg        m     front edge m (Cd %.2f) m  stop, J       N" % a.drag)
    best = None
    for s, r in zip(stops, rows):
        if r is None:
            continue
        air = shot_with_air(r, a.drag)
        early = "" if r["psi_last"] > s - 0.3 else "   ball gone before the stop"
        print("   %5.1f     %6.1f  %6.1f        %6.2f   %6.1f    %6.2f      %6.2f     %6.2f       %5.2f      %4.0f%s" % (
            s, r["psi_last"], r["t_last"], r["speed"], r["elev"], r["shot"], r["beyond"], air,
            r["arm_hit_j"] if r["arm_end"] == "stop" else float("nan"), r["cord_peak"], early))
        if best is None or r["shot"] > best[1]["shot"] + 0.005:      # the earliest stop within 5 mm of the best
            best = (s, r)
    s, r = best
    print()
    print("best stop: arm %.0f deg or later. %s" % (s, describe(r)))
    if a.retain:
        return

    print()
    print("stops you can build (sleeve on bolt D; the arm's top edge runs into it):")
    print("  hole and sleeve                                  arm stops   shot, from the rest spot   arm hits stop   peak cord")
    names = sorted(STOP_HOLES, reverse=True)
    builds = [("hole %d, rubber to 20 mm" % n, STOP_HOLES[n], SLEEVE_R) for n in names]
    if 48 in STOP_HOLES:        # ways to stop the arm later without the front hole, for the first stanchions
        builds += [("hole 48, one turn of tape, 16 mm", STOP_HOLES[48], 8.0), ("hole 48, bare sleeve, 14.4 mm", STOP_HOLES[48], SLEEVE_BARE_R)]
    angles = [stop_angle(hole, rad) for _, hole, rad in builds]
    for (label, hole, rad), ang, r in zip(builds, angles, at_stops(m, angles)):
        if r is None:
            print("  %-46s  %5.1f deg   the arm does not get that far from this notch" % (label, ang))
            continue
        print("  %-46s  %5.1f deg        %5.2f m                 %4.2f J        %3.0f N" % (label, ang, r["shot"], r["arm_hit_j"], r["cord_peak"]))
    for n in names:
        hole = STOP_HOLES[n]
        print("  hole %d: X %.1f mm, %.1f mm above the board, %.2f mm from the arm pivot" % (
            n, hole[0], hole[1], math.hypot(hole[0] - base.XP, hole[1] + base.T_BOARD - base.ZP)))
    if a.quick:
        return

    hole_angles = [stop_angle(STOP_HOLES[n]) for n in names]
    print()
    print("every notch, metres from the ball's rest spot to its first landing (speed m/s, angle up):")
    print("  notch  share  " + "".join("hole %-19d" % n for n in names))
    every = {}
    for notch in range(6, 0, -1):
        got = every[notch] = at_stops(Model(notch=notch, **dict(cup, e=e_at(notch))), hole_angles)
        print("    %d    %4.2f   %s" % (notch, a.energy[notch - 1], "    ".join(
            "%5.2f (%4.2f, %4.1f)" % (g["shot"], g["speed"], g["elev"]) if g else "      not reached  " for g in got)))
    print()
    print("every notch, metres past the board's front edge to the first landing, with air (Cd %.2f): the range table" % a.drag)
    print("  notch  " + "".join("hole %-5d" % n for n in names))
    for notch in range(6, 0, -1):
        print("    %d    %s" % (notch, "".join(
            "%6.2f    " % (shot_with_air(g, a.drag) + g["x0"] - FRONT_EDGE_X) if g else "    --    " for g in every[notch])))

    print()
    print("sensitivity: earliest best stop, and what each hole gives (metres from the ball's rest spot)")
    print("  case                      best stop    there   " + "".join("hole %-5d" % n for n in names))
    cases = [("as above", {}), ("no friction", dict(mu=0.0)), ("friction 0.6", dict(mu=0.6)),
             ("springs -20%", dict(e=cup["e"] * 0.8)), ("springs +20%", dict(e=cup["e"] * 1.2)),
             ("rest/cocked torque 0.3", dict(ratio=0.3)), ("rest/cocked torque 0.7", dict(ratio=0.7)),
             ("softer contact (k/5)", dict(k=2.0e5)), ("bouncier contact", dict(zeta=0.1)),
             ("cord 2 mm longer", dict(cord_extra=a.cord + 2.0)), ("cord 3 mm longer", dict(cord_extra=a.cord + 3.0)),
             ("lip 1 mm lower", dict(lip_drop=a.lip_drop + 1.0)), ("lip 1 mm higher", dict(lip_drop=a.lip_drop - 1.0)),
             ("lip as drawn", dict(lip_drop=0.0))]
    for label, kw in cases:
        mm_ = Model(notch=a.notch, **dict(cup, **kw))
        _, rr = sweep(mm_, stops)
        got = {s_: r_ for s_, r_ in zip(stops, rr) if r_ is not None}
        top = max(r_["shot"] for r_ in got.values())
        bs = min(q for q in got if got[q]["shot"] > top - 0.005)
        f = [g["shot"] if g else float("nan") for g in at_stops(mm_, hole_angles)]
        print("  %-24s   %5.0f     %6.2f    %s" % (label, bs, got[bs]["shot"], "".join("%6.2f    " % x for x in f)))


if __name__ == "__main__":
    main()
