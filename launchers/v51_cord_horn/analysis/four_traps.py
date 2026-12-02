"""What a fourth trap adds, scaled to a measured three-trap shot.

The third-version build fell short of 5 m at notch 6 behind the front stop hole (2026-12-02). This script
was written on the guess that energy leaked out between the springs and the ball: friction at the roller and
pivots, the cord stretching, the arm flexing, the bails slapping the board. It lumps all of that into one factor
k, the share of the modelled spring energy that reaches the shot, and finds k from a measured three-trap
distance. It then runs four traps side by side with the same k. A fourth trap adds its spring and its share of
the bail side (bail wires, coupler, screws) alike.

A slow-motion video of a four-trap shot later showed the guess was wrong. The arm kept to the model's timing, so
the springs deliver their energy; the ball rolled over the cup's low lip and left too steeply (`horn_ball_sim.py`).
With that fitted into the model, k near 1 is the expected case. The factor still shows what a shortfall of
energy would cost.

    mise run four-traps                       # the table, for k from 1.0 down to 0.6
    mise run four-traps -- --shot 4.6         # a three-trap shot of 4.6 m, from the ball's rest spot to its first landing
"""
import argparse
import math
import pathlib
import sys
from multiprocessing import Pool

import numpy as np

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import horn_ball_sim as hb  # noqa: E402

base = hb.base
HOLES = (56, 48, 40, 32)
KS = (1.0, 0.9, 0.85, 0.8, 0.75, 0.7, 0.65, 0.6, 0.55, 0.5)


def shot(args):
    """One shot: (traps, k, notch, hole) -> results at that stop hole."""
    traps, k, notch, hole = args
    m = hb.Model(notch=notch, traps=traps, e=base.E_SPRING * traps / 3.0 * k)
    r = hb.at_stops(m, [hb.stop_angle(hb.STOP_HOLES[hole])])[0]
    th0, _, _, lev_b, _ = m.kin.at(m.psi_cock)
    if r is None:
        return dict(shot=float("nan"), air=float("nan"), speed=float("nan"), cord=float("nan"), hit=float("nan"),
                    hold=m.spring(th0) / lev_b)
    return dict(shot=r["shot"], air=hb.shot_with_air(r, 0.45),
                speed=r["speed"], cord=r["cord_peak"], hit=r["arm_hit_j"], hold=m.spring(th0) / lev_b)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--shot", type=float, help="a measured three-trap shot at notch 6, front hole: metres from the ball's rest spot to its first landing")
    a = ap.parse_args()

    jobs = [(t, k, 6, 56) for t in (3, 4) for k in KS]
    with Pool() as pool:
        res = dict(zip(jobs, pool.map(shot, jobs)))
    print("notch 6, front hole (56), metres from the ball's rest spot in the cocked cup to its first landing; 'air' with drag (Cd 0.45)")
    print("    k    3 traps  (air)   m/s  peak cord N  cocked N  |  4 traps  (air)   m/s  peak cord N  cocked N  stop J")
    for k in KS:
        p, q = res[(3, k, 6, 56)], res[(4, k, 6, 56)]
        print("  %.2f    %5.2f  (%5.2f)  %4.2f     %4.0f       %4.0f    |   %5.2f  (%5.2f)  %4.2f     %4.0f       %4.0f     %4.2f" % (
            k, p["shot"], p["air"], p["speed"], p["cord"], p["hold"], q["shot"], q["air"], q["speed"], q["cord"], q["hold"], q["hit"]))
    d3 = np.array([res[(3, k, 6, 56)]["shot"] for k in KS])
    d4 = np.array([res[(4, k, 6, 56)]["shot"] for k in KS])
    need = float(np.interp(5.0, d4[::-1], d3[::-1]))
    print()
    print("four traps reach 5 m if three traps reach %.2f m (same k)" % need)

    if a.shot is None:
        return
    k = float(np.interp(a.shot, d3[::-1], np.array(KS)[::-1]))
    print()
    print("a three-trap shot of %.2f m is k = %.2f; four traps at that k:" % (a.shot, k))
    jobs = [(4, k, n, h) for n in (6, 5, 4) for h in HOLES]
    with Pool() as pool:
        got = dict(zip(jobs, pool.map(shot, jobs)))
    print("  notch   " + "".join("hole %-6d" % h for h in HOLES))
    for n in (6, 5, 4):
        print("    %d    " % n + "".join("%6.2f     " % got[(4, k, n, h)]["shot"] for h in HOLES))
    g = got[(4, k, 6, 56)]
    print("  notch 6, hole 56: %.2f m/s, peak cord %.0f N, cord %.0f N while cocked, arm meets the stop with %.2f J" % (
        g["speed"], g["cord"], g["hold"], g["hit"]))


if __name__ == "__main__":
    main()
