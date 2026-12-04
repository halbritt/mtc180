# MTC-180 (`v5.1` Floor-Flush) — Rubric-Compliant 3-Mousetrap Cord-Driven Golf-Ball Catapult

**Live Simulator & Rubric Evaluator:** [https://mtc180.harm.org/](https://mtc180.harm.org/)

![Complete Floor-Flush Launch Sequence: Rear Pull-String -> Gravity Sear -> Bail Stroke -> 42° CoP Stop & Golf Ball Trajectory](launchers/v51_cord_horn/docs/images/mtc180_floorflush_launch.gif)

Parametric [Cadpole](https://github.com/halbritt/cadpole) CAD and [CalculiX 2.23](http://www.dhondt.de/) `C3D8I` two-phase FDM PETG finite-element model engineered for strict compliance with *The Mousetrap Catapult* rubric (`Design #1–#7`, `Materials #1–#2`) and verified against `IMG_4479.jpg` physical spring-clearance photometry:

1. **100% Floor-Flush Flat Base (`Design #4` & `#5`):** Single `470 × 204 × 18.0 mm` (`18.5" × 8.0" × 0.71"`, **`≤ 1"`**) plywood board sitting dead flush on the floor inside the **`2' × 2'`** launch box (`20.2"` diagonal << `3 ft` max diameter). All three stripped Victor mousetraps screw **right-side up and dead flat (`0.00°`)** onto the base (`springs 100% unaltered`).
2. **Photometry-Verified Torsion-Spring Clearance (`IMG_4479.jpg`):** Calibrated at `21.64 px/mm`, each Victor trap's black torsion-spring moving leg crosses over the left copper bail wire (`Y = yc - 19.35 mm`) and terminates at **`X = 25.7 mm, Y = yc - 21.2 mm`**. Starting `launchers/shared/cad/bail_coupler.star` at **`X_MIN = 28.50 mm`** provides **`> 2.8 mm` axial clearance** on all three traps (`assert_true(ds.distance > 2.0)` across all poses) while keeping solid `1.52 mm` driven-side PETG floors under all six `38.70 mm` C-to-C wires.
3. **Through-Bolted Cord-and-Horn Linkage (`6.0 m` Model Throw, Front Stop Past Dead Centre) + `< 3"` Ball Height:** A braided non-stretch cord runs from the `16.3 cm³` 3-bail coupler (`R_PULL = 50.8 mm`, `XH = 124.0 mm`) under a free-spinning `M4` V-roller (`(48, 40) mm`) to a **through-bolted `M4 × 16` cord post** (`washer + hex nut` on a `Ø8.0 mm` collar centered on `Y = 0`) on the `12 mm`-wide throwing arm's horn (`108 mm` at `39.0°` from pivot `(-96, 72) mm`, `L_BALL = 170.0 mm`). The horn reaches dead centre at `54.2°`. **The front stop hole (`56°`) lets the arm cross it**: the cord then brakes the arm and the ball leaves on its own at `7.6 m/s` and `38°` up, landing **`6.03 m` from where it sat in the cocked cup** in the model, with a `255 N` peak cord load. The first stanchions' front hole (`48°`, now the second hole) stopped the arm `5°` before dead centre: `83 N` peak cord and `5.13 m` ([why](#why-the-front-stop-hole-is-past-dead-centre)).
   - **Why not a cam:** the earlier `R = 98 mm` circular cam needed constant cord payout while the bail lever arm collapsed late in the stroke, going slack at `53°` (`5.2 m/s`, `2.9 m`).
   - **Cocked ball bottom height (`< 3.00"` across Notches 6, 5, and 4):** **`27.6 mm` (`1.09"`)** at Notch 6, **`51.4 mm` (`2.02"`)** at Notch 5, and **`75.1 mm` (`2.96"`)** at Notch 4 in an open top-loading `45°` V-cradle (`~0.5 s` drop-in reload for `6–8 balls` in `< 90 s`).
   - **Center-of-Percussion Stop Sleeve (four quick-pin holes, named by the arm angle they stop the arm at: `56° / 48° / 40° / 32°`):** `Ø14.4 mm` PETG core wrapped with `2.8 mm` rubber (`Ø20.0 mm` OD) catches the upper truss chord near its center of percussion; combining Notches `6/5/4` with the four stop holes covers `1.3–5.6 m` while keeping ball start height `< 3.0"` on every shot.
4. **Zero Rubber Bands — 6-Notch Range Quadrant + Gravity Ratchet Sear (`Design #6`, Day 2 Accuracy):** A counterweighted 1-piece PETG sear pawl (`launchers/v51_cord_horn/cad/stanchion_trigger.star`) pivots on an `M4` bolt (`(-116, 33) mm`) with **gravity alone** tipping its tooth into **6 CAD-verified range notches** (`a_lock = -89.25° + ψ_cock`, verified `< 0.85 mm` engagement across all 6 notches in `cadpole test`), tripped from behind by a braided pull-string (`~84 N` tooth compression in self-locking geometry).
5. **100% `M4` Hardware (`Zero M3 Needed`):** Uses `6×` `M4 × 6–8 mm` screws + `M4` washers on the 3-bail coupler, `1×` `M4 × 16 mm` bolt + `M4` washer + `M4` hex nut through the horn's cord post, `4×` `M4 × 45 mm` bolts/pins through the stanchion bores (`20.4 mm` inner gap), and `#6` / `M4` wood screws into the `3/4"` plywood board.

## Alternative: Direct-Drive Rail Arm (arm bolted straight to the three traps)

![Direct-drive launch: hook sear released, ball rolls out along the rails and leaves the tip, bare arm lands on the foam stop](launchers/direct_arm_rail/docs/images/mtc180_direct_launch.gif)

A second, simpler build that shares the same base, flat traps and `mtc180_bail_coupler`: instead of the cord, horn arm, pivot and stanchions, a 32 g rail arm (`launchers/direct_arm_rail/cad/direct_arm.star`) bolts directly onto the coupler's flat driven face with the same six `M4` screws (use `M4 × 10` instead of `× 6–8`).

**Why it is not a cup.** With the traps flat on a floor-flush base the arm can only swing in the half-plane above the floor. A ball held rigidly on such an arm is moving *upward* only while the arm is behind vertical, so it must be released in roughly the first 60° of the 166° stroke; in the model that tops out near 2.3 m. This arm instead lets the ball **roll outward along two rails** while the bails swing. The outward speed adds to the tangential speed, so the ball leaves the tip heading about 34° upward when the arm is vertical, after about 85° of stroke. In the models the ball gets about 0.8 J here against about 1.1 J from the cord-and-horn arm, so expect roughly 70% of that design's `~5.1 m` carry.

| Backstop hole | Ball start radius | Release (arm angle / elevation / speed) | Model carry (rolling) | Carry if the ball slides | Carry at −20% / +20% spring energy |
| --- | --- | --- | --- | --- | --- |
| **1A (max — Day 1)** | `80 mm` | `88° / 34° / 5.9 m/s` | **`3.6 m`** | `3.4 m` | `2.9 m` / `4.3 m` |
| 2A | `91 mm` | `94° / 38° / 5.7 m/s` | `3.5 m` | `3.0 m` | `2.8 m` / `4.1 m` |
| 3A | `102 mm` | `100° / 42° / 5.5 m/s` | `3.2 m` | `2.6 m` | `2.6 m` / `3.9 m` |
| 5A | `122 mm` | `112° / 49° / 5.0 m/s` | `2.7 m` | `1.8 m` | `2.1 m` / `3.2 m` |
| 7A | `143 mm` | `124° / 56° / 4.5 m/s` | `1.9 m` | `1.1 m` | `1.6 m` / `2.3 m` |
| 9A | `164 mm` | `138° / 64° / 3.8 m/s` | `1.1 m` | `0.6 m` | `0.9 m` / `1.4 m` |

*(`mise run sim` prints all 20 positions. These are model numbers: the spring energy (`2.12 J` for three traps) matches one measurement, three traps pulling `1.36 kg` at the coupler's cord hole with the bails upright, but the torque curve is assumed and nothing here has been printed or fired. Calibrate the table on the real machine before Day 2.)*

- **Rail faces:** the ball rides on a 3 mm wide flat face on top of each rail, tilted 20° to lie tangent to the ball, with the contact lines 14.9 mm apart. A dimple at the contact point bears on the face, where a sharp edge would drop into it. The faces do not raise friction; they add 2.4 g to the arm, which costs about 2% of carry in the model.
- **Day 2 adjustment:** the ball rests against a small backstop block between the rails. Ten holes at 10 mm pitch, and the block's off-centre screw gives 5 mm half-steps when turned round ("A"/"B"), so each step moves the landing point by about 0.1–0.2 m. Moving the ball outward shortens and steepens the throw.
- **Loading:** cock the arm back flat (173°), swing the hook sear over the tongue ridge, then drop the ball on the rails; they slope 3° toward the hinge when cocked, so the ball seats itself against the backstop. Cocked ball bottom is about 55 mm (2.2") off the floor, inside the 3" rule.
- **Trigger (`launchers/direct_arm_rail/cad/direct_trigger.star`):** a C-hook on an `M4` bolt in a clevis bracket screwed to the base under the arm tip. Latch load is about 4.5 N and passes almost through the pivot; pull the string rearward to fire.
- **Stop:** after the ball leaves, the bare arm keeps accelerating and reaches the stop with about 0.9 J (tip speed around 14 m/s). It lands at 14° on a printed wedge carrying a **10 mm soft foam pad** near the arm's centre of percussion. Keep fingers out of the arc.
- **Parts:** `launchers/direct_arm_rail/exports/mtc180_direct_arm_h2s.3mf` (arm, 25.5 cm³) and `launchers/direct_arm_rail/exports/mtc180_direct_kit_h2s.3mf` (backstop, hook, bracket, stop wedge, 26.7 cm³), plus the existing bail coupler. Extra hardware: `6× M4 × 10` (coupler + arm), `1× M4 × 10` (backstop), `1× M4 × 25` bolt + nut (sear pivot), `6×` wood screws.
- **Checks:** `launchers/direct_arm_rail/cad/print_direct_arm.star`, `launchers/direct_arm_rail/cad/print_direct_kit.star` and `launchers/direct_arm_rail/cad/installed_direct.star` (10-pose rubric, spring-clearance, sear, stop and ball-path sweep) run under `mise run test`.

## Repository Layout & Verification Commands

Each launcher has its own tree under `launchers/`, laid out the same way inside: `cad/` (with `assets/`), `analysis/`, `fea/`, `scripts/`, `docs/` (with `images/`) and `exports/`. Parts both launchers use live once in `launchers/shared/`. Paths written inside a launcher's files are relative to that launcher's directory; `mise` tasks run from the repository root.

| Tree | What is in it |
| --- | --- |
| `launchers/v51_cord_horn/` | The `v5.1` floor-flush cord-and-horn launcher: CAD, launch models, FEA, build sheet, shopping list, drill template, H2S plates and the plate tooling |
| `launchers/direct_arm_rail/` | The direct-drive rail-arm alternative: CAD, launch model, H2S plates |
| `launchers/shared/` | Used by both launchers: the 3-bail coupler and its plate, and the GIF cropper for the launch animations |
| `launchers/sim_parts.star` | The browser simulator's meshes of both launchers (`public/models/mtc180_parts.glb`) |
| `docs/design_notes.md` | Design provenance: the `v5.1` launcher and the earlier `v2–v4.1` carriers |
| `src/`, `public/`, `tests/`, `index.html`, `package.json` | The browser simulator |

**`launchers/shared/`**

- `cad/bail_coupler.star` & `cad/print_bail_coupler.star` — Spring-cleared (`X >= 28.5 mm`) driven-side 3-bail coupler (`16.28 cm³` CAD, `6× M4` washer locks).
- `scripts/crop_gif.py` — Tight-crops the launch GIFs that `mise run animate` renders.

**`launchers/v51_cord_horn/`**

- `cad/throwing_arm.star` & `cad/print_throwing_arm.star` — `12 mm` monolithic throwing arm (through-bolted `M4 × 16` cord horn + `6-notch` sear quadrant + self-centering `45°` V-cup + centrifugal backstop).
- `cad/stanchion_trigger.star`, `cad/print_stanchion_kit.star` & `cad/print_stanchions.star` — Left/right mirrored A-frame stanchions (second version: `4.6 mm` bolt holes, stop holes at arm `56°/48°/40°/32°`), stop sleeve, `M4` V-roller, and counterweighted gravity sear pawl; the last file is a plate of the two stanchions alone.
- `cad/print_remaining_plate.star` — One H2S plate for every printed part except the arm, in four AMS colours, laid out to print one colour at a time (see [below](#one-plate-for-everything-but-the-arm-4-ams-colours)).
- `cad/print_blue_yellow_red_plate.star` — One H2S plate of every blue, yellow and red part, printed one colour at a time (see [below](#blue-yellow-and-red-on-one-plate-by-object)).
- `cad/print_spacers.star` — One-piece spacers that centre the arm and the sear between the stanchions (see [below](#spacers-for-the-arm-and-the-sear)).
- `cad/cord_toggle.star` & `cad/print_toggle_guides.star` — The printed toggle that holds the drive cord in the coupler, and a red plate of it with two trigger-string guides (see [below](#the-new-arm-reaches-5-m-and-a-printed-cord-toggle-2026-12-02)).
- `cad/pull_handle.star` & `cad/print_t_handle.star` — The red T-handle on the trigger string and the string guide, and a plate of the T-handle alone (see [below](#a-red-t-handle-for-the-trigger-2026-12-03)).
- `cad/linkage.star` — Exact drive-cord kinematics (eye → roller → horn post) shared by the assembly.
- `cad/installed_floorflush.star` — Full 8-pose launch + 6-notch sear, `< 3"` rubric, cord-path & `IMG_4479` spring-clearance test suite + 64-frame launch animation.
- `analysis/cam_launch_sim.py` — Launch model for the cord linkage (taut/slack cord, bail and arm inertia); prints the range table.
- `analysis/horn_ball_sim.py` — The same linkage with the ball free in its cup and the cord followed past dead centre; finds the best stop angle (see [below](#why-the-front-stop-hole-is-past-dead-centre)).
- `fea/run_floorflush_fea.py` — CalculiX 2.23 `C3D8I` two-phase FDM (`PETG_SHELL` + `PETG_GYROID15`) solver.
- `scripts/` — The H2S plate tooling (`build_remaining_plate.sh`, `make_plate_template.py`, `check_sliced_plate.py`) and the writers of the build sheet and drill template (`make_build_sheet.py`, `make_drill_template.py`).

**`launchers/direct_arm_rail/`**

- `cad/direct_arm.star`, `cad/direct_trigger.star`, `cad/installed_direct.star`, `analysis/direct_arm_sim.py` — Direct-drive rail-arm alternative (arm bolted to the coupler) and its launch model.

```sh
mise run test       # Run all 45 Cadpole H2S 3-nozzle printability, 6-notch sear, spring-clearance (>2mm), plate-layout and rubric checks
mise run export     # Rebuild launchers/*/exports/*.stl, *.3mf, *.pdf, *.svg
mise run animate    # Rebuild both 64-frame floor-flush and direct-drive animated launch GIFs
mise run fea        # Run CalculiX 2.23 C3D8I two-phase FDM stress & inertia study
mise run camsim     # Cord-linkage launch model: range table and sensitivities (--cam 96.5 --th-cock 156 = the old cam)
mise run hornsim    # The same linkage with the ball free in its cup: best stop angle, buildable stops, every notch
mise run sim        # Direct-drive 2-DOF rolling/sliding rail launch model across all 20 backstop positions
```

## CalculiX 2.23 `C3D8I` FEA (`v5.1`, `20,821` Coupler + `16,197` Arm Bricks)

| Component / Load Case (`mise run fea`) | Verified Result (`Two-Phase FDM PETG`: `1.8 mm` Shell + `15%` Gyroid) |
| --- | --- |
| **3-Bail Coupler (`16.28 cm³`, `85 N` peak dynamic cord pull)** | $I_{\text{coupler}} = 0.319\text{ kg·cm}^2$, $U_{\max} = 0.13\text{ mm}$, $\sigma_{\text{VM},99.8\%} = 3.88\text{ MPa}$ |
| **12 mm Throwing Arm (`84.82 cm³`, `55.4 g` PETG + `4.0 g` M4×16 post bolt/nut)** | $I_{\text{arm}} = 3.980\text{ kg·cm}^2$, $v_0 = 6.93\text{ m/s}$ (**`5.08 m` carry at `42°`**, `84 N` peak cord) |
| **Arm LC1: Peak Dynamic Cord Pull (`85 N` at `+21°` on through-bolted collar)** | $\sigma_{\text{VM},99.8\%} = 2.72\text{ MPa}$ |
| **Arm LC2: CoP Padded Stop Sleeve (`Ø20.0 mm` OD, `380 N/mm` rubber, `416 N`)** | $\sigma_{\text{VM},99.8\%} = 11.87\text{ MPa}$ (`4.2×` safety factor to `50 MPa` PETG yield) |
| **Arm LC3: Full-Cock Ratchet Tooth #6 Standby (`31 N` static cord)** | $\sigma_{\text{VM},99.8\%} = 1.64\text{ MPa}$ (`83.5 N` tooth compression into gravity sear) |

## Day 1 Max Distance & Day 2 Accuracy Range Table (model, `mise run hornsim`)

Metres from where the ball sits at rest in the cocked cup to where it first lands, and the ball's speed as it leaves. The cocked ball sits `0.41–0.45 m` behind the board's front edge, depending on the notch. A stop hole is named by the arm angle at which its rubber-wrapped sleeve stops the arm; hole `56` is the front one.

| Ratchet Sear Notch | Arm Cock (`ψ_cock`) & Ball Start Height | Bail Windup (`θ_bail`) | Hole `56` | Hole `48` | Hole `40` | Hole `32` |
| --- | --- | --- | --- | --- | --- | --- |
| **Notch #6 (`MAX` — Day 1)** | `-8.2°` (**`1.08"` `< 3"`**) | `171°` | **`6.03 m`** / `7.6 m/s` | **`5.13 m`** / `6.9 m/s` | **`4.05 m`** / `6.2 m/s` | **`3.15 m`** / `5.7 m/s` |
| **Notch #5** | `-0.2°` (**`2.02"` `< 3"`**) | `148°` | **`4.65 m`** / `6.7 m/s` | **`3.98 m`** / `6.1 m/s` | **`3.10 m`** / `5.4 m/s` | **`2.32 m`** / `4.8 m/s` |
| **Notch #4** | `+7.8°` (**`2.96"` `< 3"`**) | `131°` | **`3.96 m`** / `6.1 m/s` | **`3.32 m`** / `5.5 m/s` | **`2.49 m`** / `4.8 m/s` | **`1.76 m`** / `4.2 m/s` |
| **Notch #3** | `+16.5°` (`3.96"`) | `112°` | **`3.26 m`** / `5.5 m/s` | **`2.61 m`** / `4.8 m/s` | `1.88 m` / `4.1 m/s` | `1.20 m` / `3.4 m/s` |
| **Notch #2** | `+25.5°` (`4.94"`) | `91°` | **`2.41 m`** / `4.7 m/s` | `1.98 m` / `4.1 m/s` | `1.21 m` / `3.2 m/s` | `0.51 m` / `2.2 m/s` |
| **Notch #1 (Short)** | `+34.5°` (`5.86"`) | `68°` | `1.60 m` / `3.7 m/s` | `1.22 m` / `3.2 m/s` | `0.53 m` / `2.0 m/s` | — |

*With the third-version stanchions and the arm with the taller lip (2026-12-02), three traps, the lip `1.5 mm` lower than drawn as [fitted to a filmed shot](#the-ball-rolls-out-over-the-lip-2026-12-02). Four traps: [below](#the-ball-rolls-out-over-the-lip-2026-12-02). On the first arm the model gives `5.50 m` at notch 6, hole `56`, with the ball leaving `56°` up. Cord roller at `22 mm` above the board. The second version's roller, `3 mm` higher, gave `6.08 m` at notch 6, hole 56, and `4.78 m` at notch 5. The first test shots went `4.2 m`, with the arm meeting bolt E at notch 6 (see [Changes after the first shots](#changes-after-the-first-shots-2026-12-02)). The third-version build fell short of `5 m` at notch 6, hole 56 (see [Four traps](#four-traps-2026-12-02)), and so did four traps: the ball rolled out over the first arm's low lip ([why](#the-ball-rolls-out-over-the-lip-2026-12-02)).*

- These are model numbers. The spring energy, `2.12 J` for three traps over `180°`, matches the first measurement (2026-12-01): three traps pull `1.36 kg` at the coupler's cord hole with the bails upright, and the model says `1.35 kg`. How fast the torque rises toward full cock is still assumed. Real shots came up short: slow-motion video shows the ball rolling out over the first arm's low lip and leaving too steeply, and its flight says about `70%` of the modelled energy reaches it ([details](#the-ball-rolls-out-over-the-lip-2026-12-02)). With the new arm, the cord at its length and six clicks confirmed, four traps throw `5.4 m` past the front edge every shot, which fits `76%` ([calibrated range table](#six-clicks-54-m-every-shot-the-calibrated-range-table-2026-12-03)). One shot at each click bears that out at clicks 4 to 6, and clicks 1 to 3 fit `63–71%` ([measured range table](#one-shot-at-each-click-the-measured-range-table-2026-12-03)). The one-page [spring physics notes](launchers/v51_cord_horn/docs/spring_physics.pdf) explain the model, the method and the result at high-school level. With springs `20%` weaker, full cock at hole `56` lands at `4.8 m`; `20%` stronger, `7.3 m`. Air drag takes off about `4%`. Calibrate on the real machine before Day 2.
- **Strict `< 3"` Day 2 mode:** Notches **#6, #5, and #4** all hold the cocked golf ball strictly within `3.00"` of the floor (`1.08"`, `2.02"`, `2.96"`). Combining Notches `#6/#5/#4` with the four stop holes covers **`1.8 m` to `6.0 m`** in the model without ever exceeding `3.00"` ball height.
- **Tying the cord:** push the arm down into Notch #6 (`-8.2°`) and tie the non-stretch loop onto the `Ø8.0 mm` horn collar so the bails sit `~2°` off flat back (`171°`); tighten the `M4 × 16` bolt + washer + rear hex nut. Tie it **doubled**: the cord's peak pull is `255 N` in the model, more than one knotted strand of `100 lb` braid holds. At the coupler, a toggle holds the folded end with no knot: the [printed red toggle](#the-new-arm-reaches-5-m-and-a-printed-cord-toggle-2026-12-02), or a `20–25 mm` stub of nail or rod, `3–4 mm` thick, through the loop on the smooth face. A knot in braid is small and slick enough to pull through the `4.4 mm` hole. At the horn, take a round turn on the collar and finish with three half hitches round the standing part, pinched under the washer, with a drop of thin superglue on the hitches. The pull string takes a uni knot of seven turns at the sear and a figure-eight stopper knot in the pocket of the [red T-handle](#a-red-t-handle-for-the-trigger-2026-12-03). In the model a cord up to `2.4 mm` too long costs nothing at hole `56`, though it raises the cord's peak pull, and `0.4 m` at hole `48`. From `2.6 mm` the bails reach their pad before the horn's dead centre, and four traps lose more than a metre at hole `56`: [keep the fired bails off the pad](#the-cords-length-keep-the-fired-bails-off-the-pad-2026-12-02).
- Distances are measured from where the ball sits at rest in the cocked cup, `0.45 m` behind the board's front edge at notch 6, to where it first lands. Before 2026-12-02 this README measured from the board's front edge, which made every distance `0.41–0.45 m` shorter. `mise run camsim` is the earlier model, with the ball fixed to the arm until the stop and carry measured from the release point.

### Why the front stop hole is past dead centre

`launchers/v51_cord_horn/analysis/horn_ball_sim.py` drops the earlier model's assumption that the ball is fixed to the arm until the stop. The ball is free in the cup and held only by contact; the linkage is followed past the horn's dead centre, where the cord brakes the arm instead of driving it. With an outer wall added to the cup it reproduces `camsim` (`6.91` against `6.93 m/s` at hole `48`, same `84 N` cord peak).

- **The ball stays in the cup, but not seated.** Late in the swing it rides up the cup's outer lip and leaves moving outward as well as forward, steeper than `90° − stop angle`. How much steeper depends sharply on the lip's height: on the first arm's `6.3 mm` lip a filmed ball left at `56°` ([details](#the-ball-rolls-out-over-the-lip-2026-12-02)). With the taller lip it leaves about `2°` to `8°` steeper than `90° − stop angle`.
- **Distance rises until the horn's dead centre at arm `54.2°`** (`53°` with the second version's higher roller). There the cord starts to brake the arm and the ball leaves by itself (`54.6°`, `7.6 m/s`, `38°` up). A stop anywhere from `55°` to the `63.7°` at which the horn tip reaches the board gives the same throw; without a stop the horn hits the board with `0.25 J`.
- **The first stanchions' front hole stopped the arm at `48.4°`**, `5°` early, on purpose: to keep the arm from crossing dead centre. In the model that costs `1.0 m` at full cock. The stanchions now have a fourth hole in front of it, which stops the arm at `56.4°`. The model finds no harm in crossing dead centre; no real shot has tested it.

| Stop at full cock (notch 6) | Arm stops at | Lands, from the ball's rest spot | Arm meets the stop with | Peak cord load |
| --- | --- | --- | --- | --- |
| Hole `56`, rubber to `20 mm` | `56.4°` | `6.03 m` | `0.36 J` | `255 N` |
| Hole `48`, rubber to `20 mm` | `48.4°` | `5.13 m` | `0.54 J` | `83 N` |
| Hole `40`, rubber to `20 mm` | `40.3°` | `4.05 m` | `0.54 J` | `30 N` |
| Hole `32`, rubber to `20 mm` | `32.4°` | `3.15 m` | `0.45 J` | `30 N` |
| Hole `48`, one turn of rubber tape (`16 mm`) | `50.4°` | `5.53 m` | `0.48 J` | `146 N` |
| Hole `48`, bare sleeve (`14.4 mm`) | `51.3°` | `5.68 m` | `0.45 J` | `180 N` |

**Stanchions printed from the first version** have holes `48`, `40` and `32` only. Hole `56` can be drilled into them: `11/64 in`, `11.7 mm` in front of hole `48`'s centre on the same arc, `83.85 mm` from the arm pivot hole (`X = −109.5 mm`, `136.8 mm` above the board), which leaves `6 mm` of plate to the top edge. The last two rows of the table are the ways to stop the arm later without drilling.

The best stop is `55°` or later in every case tried (friction `0` to `0.6`, springs `±20%`, a softer or bouncier contact, a cord `2` or `3 mm` longer, the lip `1 mm` higher or lower). The model treats the stop as instant and is two-dimensional: once the ball is up on the lip nothing centres it sideways. Real shots came up short of it until the ball's exit was filmed ([details](#the-ball-rolls-out-over-the-lip-2026-12-02)).

## Bambu Lab H2S Print Plates (PETG, Supports OFF, Arachne ON, 15% Cubic)

- **Download Bundle (`3nj6r5`):** [`bundle.zip`](https://artifact.harm.org/3nj6r5/_artifact/bundle.zip) · [Browse All Exports](https://artifact.harm.org/3nj6r5/_artifact/) · [Floor-Flush Launch GIF](https://artifact.harm.org/3nj6r5/mtc180_floorflush_launch.gif) · [Direct-Drive Launch GIF](https://artifact.harm.org/3nj6r5/direct/mtc180_direct_launch.gif)
- **Interactive 3D Viewer (`v5.1`):** [Full Assembly](https://3dviewer.harm.org/#model=https://3dviewer.harm.org/models/zbhr5x/mtc180_floorflush_assembly_v5_1.glb) · [3-Bail Coupler](https://3dviewer.harm.org/#model=https://3dviewer.harm.org/models/wvysq5/mtc180_bail_coupler_v5_1.glb) · [`12 mm` Cord-Horn Arm](https://3dviewer.harm.org/#model=https://3dviewer.harm.org/models/ru6n18/mtc180_throwing_arm_v5_1.glb) · [Stanchions + Sear Kit](https://3dviewer.harm.org/#model=https://3dviewer.harm.org/models/9dvtq1/mtc180_stanchion_kit_v5_1.glb)

Every file below is sliced for Bambu PETG Basic, the filament in the printer's AMS: slot 1 green, 2 blue, 3 yellow, 4 orange (red goes in slot 1 for the pull handle). The older coupler and stanchion-kit projects in `launchers/shared/exports/` and `launchers/v51_cord_horn/exports/mtc180_stanchion_kit_h2s.3mf` are set for PLA Basic, and the printer will not take them with PETG loaded.

One plate per colour, each printed from one AMS slot with no filament change:

| Plate | Parts | Filament | Time |
| --- | --- | --- | --- |
| [Orange](https://artifact.harm.org/6vact4/mtc180_coupler_h2s.gcode.3mf?download=1) ([project](https://artifact.harm.org/6vact4/mtc180_coupler_h2s.3mf?download=1)) | Bail coupler, printed first to test its fit | Slot 4, `15 g` | 31 min |
| [Green](#throwing-arm) | Throwing arm | Slot 1, `53 g` | 1 h 13 min |
| [Blue](https://artifact.harm.org/0nt6fe/mtc180_blue_parts_h2s.gcode.3mf?download=1) ([project](https://artifact.harm.org/0nt6fe/mtc180_blue_parts_h2s.3mf?download=1)) | Both stanchions (third version), the stop sleeve, three arm and three sear spacers | Slot 2, `170 g` | 3 h 29 min |
| [Yellow](https://artifact.harm.org/0nt6fe/mtc180_yellow_parts_h2s.gcode.3mf?download=1) ([project](https://artifact.harm.org/0nt6fe/mtc180_yellow_parts_h2s.3mf?download=1)) | Cord roller, gravity sear with its tab, bolt E's roller | Slot 3, `11.7 g` | 40 min |
| [Red](https://artifact.harm.org/hy2r8c/mtc180_red_handle_h2s.gcode.3mf?download=1) ([project](https://artifact.harm.org/hy2r8c/mtc180_red_handle_h2s.3mf?download=1)) | [T-handle](#a-red-t-handle-for-the-trigger-2026-12-03) and trigger-string guide | Slot 1, `11.5 g` | 27 min |
| [Red toggle](https://artifact.harm.org/1adr8n/mtc180_toggle_guides_h2s.gcode.3mf?download=1) ([project](https://artifact.harm.org/1adr8n/mtc180_toggle_guides_h2s.3mf?download=1)) | The drive cord's toggle for the coupler and two trigger-string guides, printed solid | Slot 1, `8.1 g` | 27 min |

The red plate needs red PETG Basic in slot 1, where the green for the arm sits. The same parts also come as [one plate of the blue, yellow and red parts](#blue-yellow-and-red-on-one-plate-by-object), [one four-colour plate](#one-plate-for-everything-but-the-arm-4-ams-colours) of everything but the arm, the [stanchions alone](#stanchions-alone-third-version) and the [spacers alone](#spacers-for-the-arm-and-the-sear). `mise run coupler-plate` rebuilds the orange plate, and `mise run colour-plates` the blue, yellow and red ones (`launchers/v51_cord_horn/cad/print_colour_plates.star`).

### Changes after the first shots (2026-12-02)

The first build threw the ball about `4.2 m`. Four things changed, from what the owner found on the test unit:

- **The sear held only `1.4 mm` of each tooth.** Its nose now follows the ramp of the tooth behind it, `0.4 mm` clear, and catches `2.94 mm` of the locking step at every notch. Its tail runs back out behind the stanchions to a **tab on the left** (looking from the back toward the traps). Press the tab down while pushing the cup down, and the nose goes all the way into each notch.
- **The arm hit bolt E before the sear could click into notch 6.** Bolt E sat `0.7 mm` under the arm there, so the arm met it at the push past the notch that lets the sear drop in. Bolt E is now `23.5 mm` above the board (was `27`) and carries a small yellow roller (`7.4 mm` across) for the trigger string. The roller sits more than `2 mm` under the arm at notch 6. The cup end meets the board about `1°` past the notch, which is enough for the sear. In the model, notch 5 at the front hole threw `4.8 m` with the second version's roller; the test shots went `4.2 m`.
- **The cord pulled the cocked bails almost end-on.** The cord roller (bolt B) is `3 mm` lower, `22 mm` above the board. At full cock the cord now carries `54 N` instead of `84 N`, which also eases the load on the sear. The model gives `6.27 m` at the front hole (was `6.08 m`). The cord's peak pull rises to `238 N`, more than one knotted strand of `100 lb` braid holds, so **tie the drive cord doubled**. Lowering the roller further does not pay: below about `19 mm` the bails reach their pad before the horn's dead centre and the throw falls to about `4.7 m`.
- **The trigger string needs a guide.** A red fairlead screws to the board with two `#6 × ¾ in` screws, `393 mm` from the front edge and `30 mm` right of the centre line, its hole pointing at bolt E. The string runs from the sear's tail up the front of bolt E's roller, over it, back through the guide and out to the handle, clear of the cocked arm and the ball.

[Sliced plate of just the changed parts, ready to print](https://artifact.harm.org/936rk2/mtc180_changed_parts_h2s.gcode.3mf?download=1) (`launchers/v51_cord_horn/exports/mtc180_changed_parts_h2s.gcode.3mf`) · [Editable Bambu Studio project](https://artifact.harm.org/936rk2/mtc180_changed_parts_h2s.3mf?download=1)

![The plate: both blue stanchions on the left, the yellow sear with its tab standing up and bolt E's roller at the back right, the red string guide at the front right](launchers/v51_cord_horn/exports/mtc180_changed_parts_h2s_plate_1_MTC_180_v5_1_Changed_Parts_after_the_First_Shots_By_Object_H2S.png)

**4 h 5 min, 178 g** (blue 165.7 g, yellow 9.4 g, red 2.5 g), **printed by object**: blue (slot 2), yellow (slot 3), then red (slot 1), **2 filament changes**. Red PETG Basic must be in slot 1 before the red object starts. Do not move the parts in Bambu Studio: the layout keeps the 81 mm by-object clearance. `mise run changed-parts-plate` rebuilds it (`launchers/v51_cord_horn/cad/print_changed_parts_plate.star`). Everything else from the first build stays: the arm, the coupler, the stop sleeve, the cord roller, the spacers and the pull handle. The new stanchions fit the same foot screw holes, so the board does not need redrilling. The sear prints with its tab standing up, `31 mm` tall, so it is the tallest part on the plate.

### Four traps (2026-12-02)

With the third-version parts, the launcher still fell short of `5 m` at notch 6 behind the front hole, where the model then said `6.27 m`. The spring energy was measured, so the loss was taken to lie between the springs and the ball: friction, cord stretch, flex. `launchers/v51_cord_horn/analysis/four_traps.py` lumps it into one factor, the share of the modelled energy that reaches the shot, and finds that factor from a measured three-trap shot. A fourth trap adds its spring and its share of the bails and coupler alike. In the model, distance then rises about in step with the spring energy, so a fourth trap adds about a third:

| Three traps, notch 6, hole `56` | Four traps, same losses | Peak cord pull | Cord while cocked | Arm meets the stop with |
| --- | --- | --- | --- | --- |
| `3.70 m` | `4.97 m` | `245 N` | `43 N` | `0.27 J` |
| `4.03 m` | `5.40 m` | `266 N` | `47 N` | `0.29 J` |
| `4.35 m` | `5.82 m` | `286 N` | `50 N` | `0.31 J` |
| `4.67 m` | `6.25 m` | `307 N` | `54 N` | `0.34 J` |
| `4.99 m` | `6.67 m` | `327 N` | `58 N` | `0.36 J` |
| `6.27 m` (the model, no losses) | `8.37 m` | `410 N` | `72 N` | `0.45 J` |

Distances run from where the ball sits in the cocked cup to its first landing. Four traps reach `5 m` if three reached `3.7 m` or more. `mise run four-traps -- --shot 4.6` runs it for a measured shot (metres from the ball's rest spot to the first bounce) and gives four traps' range table. `mise run hornsim -- --traps 4` is the full model with four traps.

- **The traps:** four Victor traps butted side by side, the joint between the middle two on the board's centre line. Each trap's centre line is `23.1 mm` or `69.2 mm` from the board's centre line, and the outer traps' sides are `9.8 mm` from the board's edges. The hinge line stays where it is, so the trap screws go `19.8 mm` and `88.2 mm` from the front edge on each trap's centre line. What sets the cord's geometry is the distance from the stanchions' front face to the traps' hinge wire, `66 mm`, not the gap to the wood. The model drawing puts the hinge in the middle of the wood, which leaves `16.8 mm` between the stanchions and the wood. From `58` to `78 mm` to the hinge wire, the model's throw changes by less than `0.1 m` (owner's question, 2026-12-03: the wood `13 mm` from the stanchions costs about `3 cm`). Flush traps would not help: cocked, the coupler clears the stanchions by `10.2 mm` as designed, and about `10 mm` closer it runs into them. The three traps already there move `23.1 mm` sideways, so drill new pilot holes. Strip the new trap the same way: off with the bait pedal and the loose trigger wire, springs untouched.
- **The coupler:** the [four-trap coupler](https://artifact.harm.org/g3s6d7/mtc180_coupler_4trap_h2s.gcode.3mf?download=1) ([project](https://artifact.harm.org/g3s6d7/mtc180_coupler_4trap_h2s.3mf?download=1)) is the three-trap one a trap wider: `193 mm` long, `8` `M4 × 6` screws with washers, the cord eye on the centre line at the same radius. **39 min, 20 g** of orange PETG Basic from slot 4. The drive cord, the arm and the stanchions stay as they are. `mise run four-trap-coupler-plate` rebuilds it (`launchers/v51_cord_horn/cad/print_coupler_4trap.star`). The assembly's tests run its eight poses with four traps too (`cadpole test -p traps=4`): the coupler clears every spring and bail and stays on the board.
- **The rubber landing strip** runs across all four traps, about `190 mm`.
- **Loads:** keep the drive cord doubled. Two knotted strands of `100 lb` braid hold about `445 N`; the peak is about `300 N` at the losses of a `4.5 m` three-trap shot, `410 N` with none. Carry a spare cord tied to length. The cord holds less while cocked than the first build's `84 N`, so the sear is fine, but cocking and the trigger pull get about a third heavier than with three traps. The arm meets the stop more gently than at holes `48` and `40` with three traps.
- **Day 2:** the four traps can stay on. Notch 4 behind hole `32`, the shortest throw within the 3-inch rule, goes about `1.6 m` with four traps at the losses of a `4.5 m` three-trap shot.

The loss factor above was only part of the story. The slow-motion videos below show the ball leaving the cup too steeply as well, and fit about `70%` of the modelled energy.

### The ball rolls out over the lip (2026-12-02)

Four traps also fell short of `5 m` from the board's front edge. Three slow-motion clips of four-trap shots at notch 6 behind hole `56` show why. Two other agents read them independently. `IMG_4541` is from the side, re-timed to 30 frames a second with uneven frame steps. `IMG_4538` is from behind, at 120 frames a second with sound. `IMG_4540` is downrange, at 240 frames a second.

- **The ball leaves too steeply.** It stays seated until the arm reaches about `29°`. Then it rolls up over the `6.3 mm` outer lip and off the end of the arm, moving outward along the arm as well as forward. It leaves at `56°` up (`55–58°` across the clips); the model expected `43°`.
- **It also leaves slower than the model says.** Both timed clips put the flight at `1.27–1.28 s`: `IMG_4540`'s frames, and `IMG_4538`'s frames and sound. That needs about `6.1 m/s` upward, so about `7.3 m/s` in all at `56°`. The model gives `8.9 m/s` with the full spring energy. The side clip's frames read faster, but its frame steps are uneven, so its speed is not used.
- **The cocked arm sits about `4°` above notch 6.** In the side clip the latched ball's centre is `3.8°` below the line through the arm's pivot bolt; notch 6 puts it `7.9°` below. So the arm is at about `−4°`, not `−8.2°`. If the sear is not reaching the last notch, about `12%` of the spring work is never wound in. **Check this on the launcher first:** latched at six clicks, the cup end should almost touch the board. With the cord at its length (fired bails resting about `15°` off the pad), the cocked bails' tips should stop `2–3 mm` short of lying flat back; about `12 mm` means the arm is `4°` short. In that case the owner's `5.2 m` shot fits `85%` of the energy, not `74%`, and the arm in notch 6 should reach about `6 m` past the front edge (model, four traps, hole `56`, with air). The owner has since confirmed six clicks, with [`5.4 m` every shot](#six-clicks-54-m-every-shot-the-calibrated-range-table-2026-12-03), so the arm was not latching short.
- **How far that throw went.** A 3-D fit of the ball's flight in the downrange clip puts its first landing about `4.5 m` from the ball's rest spot (`4.3–4.7 m` across camera assumptions), so about `4.0 m` past the front edge. It left at about `6.7–7.1 m/s` and `58–60°` up. The fit takes its scale from gravity and the clip's true timestamps; agent-3501 made it and agent-3500 reproduced it (`4.48 m`). Nothing on the ground was surveyed.
- **The model fits the filmed throws with the lip about `1.5 mm` lower than drawn and about `70%` of the spring energy** (`65–75%`). The `1.5 mm` is the model's default (`LIP_DROP` in `horn_ball_sim.py`; `--lip-drop 0` runs the lip as drawn). The energy share is `--energy`, `1.0` unless given. Where the rest goes is still open: the cock above, friction at the cord roller, or cord stretch. Near that lip height the launch angle sits on a cliff. Four traps, notch 6, hole `56`, full spring energy:

| Lip height the ball meets | Leaves at | Lands past the front edge, with air |
| --- | --- | --- |
| `4.0 mm` | `7.0 m/s`, `70°` up | `2.8 m` |
| `5.0 mm`: the first arm as printed (fitted) | `8.7 m/s`, `56°` up | `6.4 m` |
| `6.5 mm`: the first arm as drawn | `8.9 m/s`, `43°` up | `7.5 m` |
| `8.0 mm`: the new arm as printed (fitted) | `8.8 m/s`, `38°` up | `7.2 m` |
| `9.5 mm`: the new arm as drawn | `8.7 m/s`, `35°` up | `6.8 m` |

- **The new arm has `3 mm` more lip** (`9.3 mm` drawn), and nothing else changes. Its lip top moves from (`−18.8`, `−14.0`) to (`−19.4`, `−11.0`) mm about the cup's origin (`LIP_TOP_X`, `LIP_TOP_Y` in `cad/throwing_arm.star`). If it also prints `1.5 mm` short, the ball meets `8 mm` of lip, `2.5 mm` above the cliff. Another agent's calibrated sweep puts the best lip at about `7.5 mm` drawn: `6.0 m` from the rest spot, against `5.7 m` at `9.5 mm`. So `9.3 mm` gives up about `0.2–0.3 m` to stay clear of the cliff. The [sliced arm](#throwing-arm) is below.
- **What the new arm should throw** at notch 6, past the front edge, with air drag. The first figure uses the fitted `68–75%` of the spring energy; the bracketed one uses full energy and is an upper limit.
  - **Four traps:** hole `56`: `4.8–5.3 m` (`7.2 m`), `37°` up, cord peak `300–330 N` (`440 N`). That is only just `5 m`. Hole `48`: about `4 m` (`5.9 m`).
  - **Three traps:** hole `56`: `3.9 m` (`5.4 m`). Three traps cannot reach `5 m` at the fitted energy.
  - If the missing energy is the cock, getting the arm into notch 6 should bring four traps at hole `56` to about `5.7 m` (`80%` of the energy).
- **The cord, with four traps at hole `56`:** the peak is `300–330 N` at the fitted energy and `440 N` at full energy. The doubled `100 lb` braid holds about `445 N` knotted. Keep it doubled, and add a third strand once the arm gets its full energy.
- **Swapping the arm:** the drive cord is glued to the horn, so cut it off and tie the spare `800 mm` cord the same way.
- **A test before the new arm prints:** build the old lip up `3 mm` with epoxy putty, or superglue and baking soda.
- **What to look for in slow motion:** the ball should leave climbing at about `40°`, a little flatter than `45°`, not steeper.

### The new arm reaches 5 m, and a printed cord toggle (2026-12-02)

**With the new arm, four traps at notch 6 behind hole `56` carried the ball just over `5 m` from the board's front edge** (the owner's test). The forecast above was `4.8–5.3 m` at the fitted `68–75%` of the spring energy, so the shot agrees with the lip fix and the energy fit.

[Red plate, ready to print](https://artifact.harm.org/1adr8n/mtc180_toggle_guides_h2s.gcode.3mf?download=1) (`launchers/v51_cord_horn/exports/mtc180_toggle_guides_h2s.gcode.3mf`) · [Editable Bambu Studio project](https://artifact.harm.org/1adr8n/mtc180_toggle_guides_h2s.3mf?download=1) · [Toggle STL](https://artifact.harm.org/1adr8n/mtc180_cord_toggle.stl?download=1)

![The red plate: the bowed cord toggle in the middle, a string guide either side](launchers/v51_cord_horn/exports/mtc180_toggle_guides_h2s_plate_1_MTC_180_v5_1_Red_Cord_Toggle_and_Two_String_Guides_H2S.png)

**27 min, 8.1 g** of red PETG Basic from slot 1, one object, no filament change. The plate is set to `100%` infill so the toggle prints solid. `mise run toggle-plate` rebuilds it (`launchers/v51_cord_horn/cad/print_toggle_guides.star`).

- **The toggle** takes the place of the nail stub: a duffle-coat toggle `32 mm` long, `9.8 mm` wide and `9.7 mm` tall, bowed `1.2 mm` in plan. It is thickest either side of a groove in the middle (`8.0 × 7.8 mm`) that keeps the cord's loop centred over the hole. It prints lying on its flat face, which then sits on the coupler's smooth face.
- **Strength:** the coupler face carries it outside the eye's `6.6 mm` mouth. At the `440 N` full-energy cord peak the groove sees about `13 MPa` in tension and `16 MPa` in compression, with a conservative span; at the fitted `300–330 N`, about `10` and `12 MPa`. The braid bends round the toggle's `8–10 mm` body instead of a `3–4 mm` nail, which costs it less strength.
- **Clearance:** the assembly's tests carry it on the coupler through every pose, all six notches, all four stop holes and four traps. On the front stop the cord holds the bails at `24°`, and the toggle stays `9.8 mm` above the rubber strip. Cocked, it is `14 mm` off the traps.
- **Fitting it:** rock the bails back a little by hand to slacken the cord, and pull the loop out through the hole on the smooth face. Swap the nail for the toggle, flat face to the coupler and the loop in its groove. Then let the bails go forward until the cord pulls the toggle flat across the hole.
- **The string guides** are the same as the first one: spares, or a second guide further back on the string.

### The cord's length: keep the fired bails off the pad (2026-12-02)

**The owner's tests, four traps at notch 6 behind hole `56` with the new arm.** With the cord on the nail stub, the bails came to rest on their pad after a shot, and the ball fell short of `5 m` past the board's front edge. With the toggle, the fired bails rest about `15°` off the pad and the ball carried about `5.2 m`.

The toggle's groove stands `7.8 mm` off the coupler, against the nail's `3–4 mm`, and the nail can sink into the eye's chamfer. So the loop round the toggle takes up a few millimetres more cord, enough to bring the cord back to its design length. The model (`mise run hornsim -- --traps 4 --energy 0.74 --cord MM`) shows why that matters:

- **A large part of the spring's work first goes into swinging the bails.** As the horn nears dead centre at arm `54.2°`, the bails slow down and the cord hands their momentum to the arm. That is where the cord's peak pull comes from. Fired, the arm settles near dead centre, so the bails' resting angle shows the cord's length.
- **A cord `2.6 mm` or more too long lets the bails reach the pad before dead centre.** The cord goes slack, the bails' momentum goes into the pad, and the arm coasts through the last few degrees. The throw falls by more than a metre.
- **Inside that, the cord's length hardly changes the throw.** A shorter cord adds nothing, and `0.5 mm` short of the design length the bails fold flat back before the arm reaches notch 6.
- **The peak pull rises steeply as the cord lengthens toward the cliff.** Near the pad the cord has little leverage on the bails: `5 mm` at the pad, `14 mm` at `24°`. The model's cord does not stretch, so real peaks are lower. But from about `1 mm` long the model's peak passes the `445 N` that the doubled `100 lb` braid holds knotted.

Four traps, notch 6, hole `56`, at `74%` of the spring energy, with air drag:

| Cord against the design length | Fired bails rest off the pad | Lands past the front edge | Peak cord pull (model) |
| --- | --- | --- | --- |
| `0.4 mm` short | `18°` | `5.3 m` | `290 N` |
| as designed | `16°` | `5.3 m` | `330 N` |
| `0.5 mm` long | `14°` | `5.2 m` | `390 N` |
| `1.0 mm` long | `11°` | `5.2 m` | `480 N` |
| `1.5 mm` long | `8.5°` | `5.2 m` | `620 N` |
| `2.0 mm` long | `5°` | `5.2 m` | `910 N` |
| `2.7 mm` long | on the pad | `4.9 m` | `1570 N` |
| `3.0 mm` long | on the pad | `3.9 m` | `475 N` |
| `4.0 mm` long | on the pad | `3.3 m` | `20 N` |

- **The shot fits the energy share.** With the cord at its length, `5.2 m` past the front edge fits `74%` of the spring energy, inside the `68–75%` that the filmed shots gave. At the same share, the short shots with the nail agree with a cord `2.7 mm` or more too long.
- **Check it before shooting.** Fire with no ball and look at the bails once the arm has settled. They should rest `12°` to `18°` off the rubber strip; the design gives `16°`. If they lie on the strip, or nearly, the cord is too long: re-tie the hitches at the horn shorter, as when it was first tied (arm in notch 6, bails held flat back). Knots in braid settle under load, so look again every few shots.
- **No more range is to be had from the cord.** The toggle has it within about `0.5 mm` of the design length.

### Six clicks, 5.4 m every shot: the calibrated range table (2026-12-03)

**The owner confirmed that the arm reaches six clicks, and four traps at notch 6 behind hole `56` now throw `5.4 m` past the board's front edge, shot after shot,** with the cord at its length. So the `4°` short latch read from the side clip is not where the energy goes. The model matches `5.4 m` at **`76%` of the spring energy** (`mise run hornsim -- --traps 4 --energy 0.76`): `7.6 m/s` at `37°` up, `360 N` peak cord pull.

Four traps at `76%`, metres past the board's front edge to the first landing, with air drag. Add `0.44 m` for the distance from the ball's rest spot in the cocked cup. Only the notch 6, hole `56` figure has been measured; the rest are the model's. Since then every click has been measured at hole `56`: see [one shot at each click](#one-shot-at-each-click-the-measured-range-table-2026-12-03), which replaces this table.

| Notch (ball height) | Hole `56` | Hole `48` | Hole `40` | Hole `32` |
| --- | --- | --- | --- | --- |
| **6** (`1.08"`) | **`5.4 m`** (measured) | `4.4 m` | `3.3 m` | `2.5 m` |
| **5** (`2.02"`) | `4.1 m` | `3.3 m` | `2.5 m` | `1.7 m` |
| **4** (`2.96"`) | `3.5 m` | `2.7 m` | `1.9 m` | `1.2 m` |
| 3 (`3.96"`, over the 3-inch rule) | `2.8 m` | `2.0 m` | `1.3 m` | `0.7 m` |
| 2 (`4.94"`, over the 3-inch rule) | `2.0 m` | `1.5 m` | `0.7 m` | `0.1 m` |
| 1 (`5.86"`, over the 3-inch rule) | `1.2 m` | `0.8 m` | `0.1 m` | — (behind the cocked arm) |

- **Day 2:** notches 4 to 6 keep the ball under `3"` and cover `1.2` to `5.4 m`. Notches 1 to 3 start it higher, so they are for practice only; they reach from about the board's front edge to `2.8 m`. The energy share may not be the same at every setting (friction and losses scale differently at lower cord loads), so fire a few shots at each setting you plan to use and write the landings down.
- **Where the other `24%` goes is still open:** friction where the cord runs round the printed roller on its bolt, friction in the traps' hinges, cord stretch, flex, and how the springs' torque really rises toward full cock. Only the torque at `90°` has been measured. Weighing the pull at the cord eye with the bails near full cock would test the last of these.
- The build sheet's shooting table now carries these figures for clicks 1 to 6 (four traps) and the same share for three traps.
- **The browser simulator** ([mtc180.harm.org](https://mtc180.harm.org/)) now models this launcher (2026-12-03): four traps on the four-trap coupler, the cord roller `22 mm` above the board, the raised lip acting `1.5 mm` low, and `77%` of the spring energy (`trapBank.driveEfficiency` in `src/models/v51_cord_horn.ts`; it also models hinge friction and its own golf-ball drag). It lands within `0.15 m` of this table at every notch and hole, and `5.42 m` at notch 6, hole `56`. Two solver faults turned up on the way and are fixed: the seated ball's cache ignored the cup's shape, and the seat settled for only `3 ms` from a fixed `3.48 mm` outward start, so with the taller lip the shot began with the ball still moving. With them fixed the solver matches `horn_ball_sim.py` within `0.03 m/s`, `0.2°` and `3 N` at every hole.

### A pin for the stop sleeve, for quick hole changes (2026-12-03)

The stop sleeve rides on bolt D through the stanchions' stop holes, and moving it means taking the nut off. **Use a `5/32 in` (`4 mm`) steel clevis pin, `2 in` long, with an R-clip (hitch-pin clip)** instead: pull the clip and the pin, move the sleeve to the other hole, push the pin back through and clip it. It is on the [shopping list](https://artifact.harm.org/krevau/shopping_list.html) and the build sheet.

- **Fit:** the pin spans both stanchions and the sleeve, `38.4 mm` (two `9 mm` cheeks and the `20.4 mm` gap), so a `2 in` pin leaves room for the clip. A `5/32 in` pin is `3.97 mm` in the `4.6 mm` stop holes and the `4.8 mm` sleeve bore. The arm always drives the sleeve the same way, so the play does not move the stop from shot to shot. A ball-lock quick-release pin also works if its grip is at least `40 mm`.
- **Strength:** the arm meets the stop with about `0.37 J`. Over `1.5–2 mm` of rubber that is roughly `400–500 N`, spread along the sleeve: about `20 MPa` in shear and `150–200 MPa` in bending for the pin, inside what zinc-plated steel takes and no worse than the M4 bolt's threads. Do not use an aluminium or printed pin.
- **3/16 in pins:** if the store has only those, drill the eight stop holes in the stanchions with a `3/16 in` bit first. The sleeve's `4.8 mm` bore already takes `3/16 in`.
- Tie the pin and its clip to a stanchion with a short string so they are not lost on the field.

### A red T-handle for the trigger (2026-12-03)

[Red plate, ready to print](https://artifact.harm.org/hy2r8c/mtc180_t_handle_h2s.gcode.3mf?download=1) (`launchers/v51_cord_horn/exports/mtc180_t_handle_h2s.gcode.3mf`) · [Editable Bambu Studio project](https://artifact.harm.org/hy2r8c/mtc180_t_handle_h2s.3mf?download=1) · [STL](https://artifact.harm.org/hy2r8c/mtc180_t_handle.stl?download=1) · [Turn it round in 3D](https://3dviewer.harm.org/#model=https://3dviewer.harm.org/models/y0dma4/mtc180_t_handle.glb)

![The red T-handle: a bowed crossbar, a tapered stem with the string hole at its tip, rounded all over the top](launchers/v51_cord_horn/docs/images/t_handle_hero.png)

![The T-handle resting on the board behind the red string guide, the string running from its stem through the guide to bolt E](launchers/v51_cord_horn/docs/images/t_handle_on_board.png)

**22 min, 9.1 g** of red PETG Basic from slot 1, at the plates' usual settings. `mise run t-handle-plate` rebuilds it (`launchers/v51_cord_horn/cad/print_t_handle.star`; the part is `build_t_handle` in `cad/pull_handle.star`). The [red plate](#bambu-lab-h2s-print-plates-petg-supports-off-arachne-on-15-cubic) now prints it with the string guide.

- **Shape:** the crossbar is `64 mm` tip to tip and `15 mm` deep, its ends swept `3 mm` toward the stem so the front face cups the fingers. The stem is `26 mm` long, tapers from `13` to `10 mm` and meets the crossbar in `6 mm` fillets. It is `13 mm` thick, rounded `4.5 mm` over the top, with a `2 mm` 45° chamfer at the bed. Hold it like a starter-cord handle, the stem between two fingers.
- **Printing:** it lies flat with no supports. Both holes have 45° roofs, and the stem's pull runs along the printed lines.
- **Stringing it:** stiffen the string's end with a drop of thin superglue and let it set. Push it into the hole at the stem's tip, and it comes out of the pocket in the back of the crossbar. Tie a figure-eight knot near the end, trim it, add a drop of glue and pull the knot back into the pocket. The string runs in a `2.8 mm` channel and the pocket is `7 × 4.8 mm`, so the knot stops at the channel and stays out of sight. If it pulls into the channel, tie a second overhand over the figure-eight. If a thick string will not go through, run a `7/64 in` drill down the channel. This replaces the Palomar knot on the old toggle bar.
- **Strength:** a hard `200 N` yank on two fingers puts at most about `4 MPa` of bending stress in the crossbar beside the stem, along the printed lines. PETG takes ten times that.
- **Where it rests:** on the board behind the string guide, stem toward it, `6 mm` in from the rear edge, so its weight is off the string. The pull takes it about `22 mm` back. The assembly's tests keep it more than `3 mm` from the guide, the cocked arm and the ball.
- **The first build's toggle bar** stays on the [four-colour](#one-plate-for-everything-but-the-arm-4-ams-colours) and [blue, yellow and red](#blue-yellow-and-red-on-one-plate-by-object) plates, which printed it. Skip that object there and print this plate.

### One shot at each click: the measured range table (2026-12-03)

**The owner fired one shot at each click with four traps, the stop in hole `56` and the cord at its length. Measured from the board's front edge, the shots landed at `0.94`, `1.72`, `2.60`, `3.60`, `4.20` and `5.20 m` for clicks 1 to 6.** By the sixth shot the drive cord had pulled some slack through its knot, so click 6 fell to `5.2 m`. Before that it had thrown `5.4 m` every time.

| Clicks | Measured | Model at `76%` | Share that fits |
| --- | --- | --- | --- |
| 6 | `5.2 m` (knot slipped; `5.4 m` before) | `5.42 m` | `76%` (for `5.4 m`) |
| 5 | `4.20 m` | `4.14 m` | `78%` |
| 4 | `3.60 m` | `3.48 m` | `78%` |
| 3 | `2.60 m` | `2.80 m` | `71%` |
| 2 | `1.72 m` | `1.98 m` | `67%` |
| 1 | `0.94 m` | `1.19 m` | `63%` |

- **Clicks 4 to 6, the ones the rules allow, land within `0.12 m` of the [calibrated table](#six-clicks-54-m-every-shot-the-calibrated-range-table-2026-12-03).** For Day 2 it holds as it was.
- **Clicks 1 to 3 land `0.20–0.26 m` short of it.** The less the springs are wound, the larger the share lost: the bails are cocked to `68°` at one click and `171°` at six. Two things would do that:
  - The springs' torque may fall off toward rest faster than the model's straight line through the one point measured at `90°`. About `30%` of full-cock torque left at rest, instead of `50%`, flattens the shares to `72–77%`, except click 4.
  - Or a friction torque in the trap hinges may take the same bite from every degree of swing.
- **To tell them apart, weigh the pull at the coupler's cord hole at two more bail angles, about `45°` and `150°`,** as at `90°` before. Take each reading twice: once while pulling the bails up slowly and once while letting them down slowly. Half the difference between the two readings is the friction, and their average is the spring.
- **The table below uses the share that fits each click.** Clicks 1 to 3 take `63`, `67` and `71%`; clicks 4 to 6 keep the `76%` of the repeated `5.4 m`, so those rows of the other holes do not change. One shot each at clicks 4 and 5 is not enough to move them. Reproduce it with `mise run hornsim -- --traps 4 --energy 0.63,0.67,0.71,0.76,0.76,0.76`; `--energy` now takes one share per notch.

Four traps, metres past the board's front edge to the first landing, with air drag. Add `0.41–0.45 m` for the distance from the ball's rest spot in the cocked cup. The hole `56` column is measured; the other holes are the model's at the same shares.

| Notch (ball height) | Hole `56` | Hole `48` | Hole `40` | Hole `32` |
| --- | --- | --- | --- | --- |
| **6** (`1.08"`) | **`5.4 m`** (measured) | `4.4 m` | `3.3 m` | `2.5 m` |
| **5** (`2.02"`) | **`4.2 m`** (measured) | `3.3 m` | `2.5 m` | `1.7 m` |
| **4** (`2.96"`) | **`3.6 m`** (measured) | `2.7 m` | `1.9 m` | `1.2 m` |
| 3 (`3.96"`, over the 3-inch rule) | **`2.6 m`** (measured) | `1.9 m` | `1.2 m` | `0.6 m` |
| 2 (`4.94"`, over the 3-inch rule) | **`1.7 m`** (measured) | `1.2 m` | `0.6 m` | `0.0 m` |
| 1 (`5.86"`, over the 3-inch rule) | **`0.9 m`** (measured) | `0.6 m` | `0.0 m` | — (behind the cocked arm) |

- **Three traps** take the same shares (untried): `4.0`, `3.1`, `2.6`, `1.9`, `1.2` and `0.6 m` at hole `56` for clicks 6 to 1. All four holes are in the build sheet.
- **The drive cord's knot:** slack pulled through a knot makes the cord longer. In the model the first `2.4 mm` costs little at hole `56`, but from `2.6 mm` the fired bails reach their pad before the horn's dead centre and the throw drops by more than a metre. So treat a six-click shot short of `5.4 m` as the warning, and look at the fired bails (`12–18°` off the strip). Braid knots settle most in their first shots: after re-tying, fire five times with no ball, look again, and re-tie shorter if the bails have dropped toward the strip. Then glue the hitches.
- **The browser simulator** ([mtc180.harm.org](https://mtc180.harm.org/)) takes the same per-click shares (`trapBank.driveEfficiencyByNotch` in `src/models/v51_cord_horn.ts`): `63`, `68`, `72` and then `77%`. With its own hinge friction and drag it needs one point more than `horn_ball_sim.py` at every click but the first. It lands within `0.05 m` of the measured shots at clicks 1, 2, 3 and 6, and within `0.12 m` at 4 and 5. A unit test holds it there.
- The [build sheet](https://artifact.harm.org/bry3v8/build_sheet.html) has the new table. Its cord check now says to fire five times with no ball after tying and look again.

### Blue, yellow and red on one plate (by object)

[Sliced plate, ready to print](https://artifact.harm.org/0nt6fe/mtc180_blue_yellow_red_h2s.gcode.3mf?download=1) (`launchers/v51_cord_horn/exports/mtc180_blue_yellow_red_h2s.gcode.3mf`) · [Editable Bambu Studio project](https://artifact.harm.org/0nt6fe/mtc180_blue_yellow_red_h2s.3mf?download=1) (`launchers/v51_cord_horn/exports/mtc180_blue_yellow_red_h2s.3mf`)

![The plate: blue stanchions on the left with the stop sleeve beside them and the six spacers in their middle windows, yellow sear, roller and bolt E's roller at the back right, red pull handle and string guide at the front right](launchers/v51_cord_horn/exports/mtc180_blue_yellow_red_h2s_plate_1_MTC_180_v5_1_Blue_Yellow_and_Red_Parts_By_Object_H2S.png)

The blue, yellow and red plates above, as one print: **4 h 21 min, 186 g** (blue 170.0 g, yellow 12.1 g, red 4.2 g) and **2 filament changes**. Each colour is one object and prints to full height before the next starts: blue (slot 2), yellow (slot 3), then red (slot 1). Red PETG Basic must be in slot 1 before the red object starts.

- **The spacers print inside the stanchions' middle windows**: the three arm spacers in one, the three sear spacers in the other. That keeps them inside the blue object's outline, so the plate keeps Bambu Studio's 81 mm by-object clearance between the colours. Do not move the parts in Bambu Studio.
- Same settings as the other plates. `mise run blue-yellow-red-plate` rebuilds it (`launchers/v51_cord_horn/cad/print_blue_yellow_red_plate.star`).

### One plate for everything but the arm (4 AMS colours)

[Sliced plate, ready to print](https://artifact.harm.org/0nt6fe/mtc180_remaining_plate_h2s.gcode.3mf?download=1) (`launchers/v51_cord_horn/exports/mtc180_remaining_plate_h2s.gcode.3mf`) · [Editable Bambu Studio project](https://artifact.harm.org/0nt6fe/mtc180_remaining_plate_h2s.3mf?download=1) (`launchers/v51_cord_horn/exports/mtc180_remaining_plate_h2s.3mf`)

![The plate: blue stanchions and stop sleeve on the left, yellow sear and roller at the back right, orange coupler along the right edge, red pull handle at the front](launchers/v51_cord_horn/exports/mtc180_remaining_plate_h2s_plate_1_MTC_180_v5_1_Remaining_Parts_4_Colours_By_Object_H2S.png)

Bambu Studio 02.09.01.70 estimates **4 h 36 min and 198 g** for the plate. It has every part but the arm and the red string guide: the guide finds no spot on this plate that keeps 81 mm from both the stanchions and the coupler, so it comes from the red plate or one of the plates above. Filament slots match the AMS as loaded on 2026-11-29, all Bambu PETG Basic:

| AMS slot | Colour | Parts | Filament |
| --- | --- | --- | ---: |
| 1 | Red `#D6001C` | Pull handle | 1.9 g |
| 2 | Blue `#0086D6` | Both stanchions, stop sleeve | 168.3 g |
| 3 | Yellow `#FCE300` | Gravity sear, cord roller, bolt E's roller | 12.1 g |
| 4 | Orange `#FF671F` | 3-bail coupler | 15.6 g |

- **One colour at a time.** The project uses Bambu Studio's **Print sequence: By object**. Each colour group is one object and prints to full height before the next starts: blue, yellow, orange, red. That is **3 filament changes**. Sliced layer by layer, the same plate needs 150 changes, 7 h 51 min and 275 g, about 80 g of it purged.
- **Do not move the parts in Bambu Studio.** By-object printing needs 81 mm between the outlines of separately printed objects on the H2S, and the layout keeps at least 85 mm. Bambu Studio refuses to slice a closer layout.
- **Strength settings.** 4 walls (1.8 mm, the shell the FEA assumes), 15% infill, 5 top and 4 bottom layers, at the stock PETG Basic temperature and flow limit for the 0.4 mm High Flow nozzle (245 °C, 21 mm³/s), on the Textured PEI plate. No supports and no brim (the [throwing arm](#throwing-arm) adds one).
- **Speed settings.** 0.24 mm layers, the thickest stock H2S profile for this nozzle, and cubic infill in place of gyroid, which saves 38 min at the same density. 0.28 mm layers would save another 18 min at some cost in layer bonding.
- **The pull handle** on this plate is the first build's 32 × 8.4 mm toggle bar, a chamfered bar with a 3.4 mm hole for the trigger string. It prints last. The [red T-handle](#a-red-t-handle-for-the-trigger-2026-12-03) has replaced it: skip that object on the printer and print the T-handle's plate.

`mise run plate` rebuilds the settings template (`launchers/v51_cord_horn/cad/assets/h2s_hf_petg_basic_4color.3mf`), the project and the sliced file. It needs the Bambu Studio install and the headless Studio job scripts on `proximal`. `mise run plate-check` rechecks the sliced file's settings and print order.

### A complete set

Three prints, about 6 h 5 min in all:

| Order | Plate | Time | Filament |
| --- | --- | --- | --- |
| 1 | [Orange coupler](https://artifact.harm.org/6vact4/mtc180_coupler_h2s.gcode.3mf?download=1) | 31 min | Orange, `15 g` |
| 2 | [Throwing arm](#throwing-arm) | 1 h 13 min | Green, `53 g` |
| 3 | [Blue, yellow and red](#blue-yellow-and-red-on-one-plate-by-object) | 4 h 21 min | Three colours, `186 g` |

The spacers print on the third plate, inside the stanchions' windows. They are also a test of the hole allowance: an `M4` bolt should drop through them. Bolt holes are drawn `4.6 mm` in the stanchions and the arm, `4.8 mm` in the roller, sear, stop sleeve and spacers, and the coupler's six self-tapped pilot holes `3.7 mm`. They were `4.2–4.3 mm` and `3.5 mm` before 2026-11-30, and the owner's test fit found an `M4` bolt would not pass.

### Throwing arm

[Sliced plate, ready to print](https://artifact.harm.org/1jfsn0/mtc180_throwing_arm_h2s.gcode.3mf?download=1) (`launchers/v51_cord_horn/exports/mtc180_throwing_arm_h2s.gcode.3mf`) · [Editable Bambu Studio project](https://artifact.harm.org/1jfsn0/mtc180_throwing_arm_h2s.3mf?download=1) (`launchers/v51_cord_horn/exports/mtc180_throwing_arm_h2s.3mf`)

Green PETG Basic, **1 h 13 min and 53 g**, same settings as the plate above plus a brim. Since 2026-12-02 the cup's outer lip is `3 mm` taller, `9.3 mm` ([why](#the-ball-rolls-out-over-the-lip-2026-12-02)); the earlier arm's plate is at [`5xy7rn`](https://artifact.harm.org/5xy7rn/). The cord-post collar is `8.0 mm` across, up from `7.6 mm`, so its wall stays `1.7 mm` around the larger bolt hole. `mise run arm-plate` rebuilds it.

**The arm has a brim** (outer only, `5 mm` wide, `0.1 mm` from the part), set on the arm alone in the project. On the first print of the arm without one (2026-11-30), the free tip of the cup's front wall lifted off the plate in its first layers, and the nozzle tore up its lower `6 mm`. The brim runs around the whole outline, into the cup too. Trim it off the cup's inside faces cleanly, because the ball seats against them. Wash the plate with dish soap before printing: skin oil is the usual cause of a lifted PETG corner.

### Stanchions alone (third version)

[Sliced plate, ready to print](https://artifact.harm.org/0nt6fe/mtc180_stanchions_h2s.gcode.3mf?download=1) (`launchers/v51_cord_horn/exports/mtc180_stanchions_h2s.gcode.3mf`) · [Editable Bambu Studio project](https://artifact.harm.org/0nt6fe/mtc180_stanchions_h2s.3mf?download=1) (`launchers/v51_cord_horn/exports/mtc180_stanchions_h2s.3mf`)

![The two stanchions base to base in the middle of the bed, each with a row of four stop holes at its top](launchers/v51_cord_horn/exports/mtc180_stanchions_h2s_plate_1_MTC_180_v5_1_Stanchions_Third_Version_H2S.png)

For reprinting the stanchions without the rest of the kit: blue PETG from AMS slot 2, **3 h 18 min and 166 g**, same settings as the plate above. The [changed-parts plate](#changes-after-the-first-shots-2026-12-02) carries them too, with the new sear, bolt E's roller and the string guide. The second version differed from the first in two ways:

- **Bolt holes are `4.6 mm`.** The first version's `4.2 mm` holes printed too tight for an `M4` bolt.
- **A fourth stop hole in front of the other three** stops the arm at `56°`, past the horn's dead centre, for the longest throw ([why](#why-the-front-stop-hole-is-past-dead-centre)).

The third version (2026-12-02) moves two holes: the cord roller's bolt B `3 mm` lower and bolt E `3.5 mm` lower ([why](#changes-after-the-first-shots-2026-12-02)). It needs the new sear, whose tab clears bolt E's new roller. The outline, the feet and their screw holes, the arm pivot, the sear pivot and the stop holes are unchanged, so it fits a board drilled for the first and takes the same arm, sleeve and spacers. `mise run stanchion-plate` rebuilds it.

### Spacers for the arm and the sear

[Sliced plate, ready to print](https://artifact.harm.org/3nj6r5/mtc180_spacers_h2s.gcode.3mf?download=1) (`launchers/v51_cord_horn/exports/mtc180_spacers_h2s.gcode.3mf`) · [Editable Bambu Studio project](https://artifact.harm.org/3nj6r5/mtc180_spacers_h2s.3mf?download=1) (`launchers/v51_cord_horn/exports/mtc180_spacers_h2s.3mf`)

The `12 mm` arm and the `14 mm` sear are narrower than the `20.4 mm` gap between the stanchions, so each takes one printed spacer per side on its bolt. The two kinds differ in diameter so they cannot be mixed up:

| Spacer | Across | Thick | Goes on | Side play left, in total |
|---|---|---|---|---|
| Arm | `12 mm` | `3.8 mm` | Bolt A, one each side of the arm | `0.2` to `0.8 mm` |
| Sear | `9 mm` | `2.6 mm` | Bolt C, one each side of the sear | `0.6` to `1.2 mm` |

The play depends on how far the stop sleeve's nut pulls the stanchion tops in (`19.8 mm` at the tightest). The plate carries three of each, one a spare: blue PETG from AMS slot 2, `10 min 37 s`, `1.7 g`. The bore is `4.8 mm`, because the `4.2 mm` holes of the other parts printed too tight for an `M4` bolt. `mise run spacer-plate` rebuilds it.

## Hardware BOM (100% `M4` — Zero `M3`, Zero Rubber Bands)

**Building it:** print the [build sheet](https://artifact.harm.org/bry3v8/build_sheet.html) (`launchers/v51_cord_horn/docs/build_sheet.html`, written by `launchers/v51_cord_horn/scripts/make_build_sheet.py` from the CAD dimensions). It has the board layout, which bolt goes in which hole, the steps and the checks before the first shot. The [shopping list](https://artifact.harm.org/krevau/shopping_list.html) (`launchers/v51_cord_horn/docs/shopping_list.html`) gives the same hardware as store items with pack counts. The [drill template](https://artifact.harm.org/9h4quk/drill_template.pdf) (`launchers/v51_cord_horn/docs/drill_template.pdf`, written by `launchers/v51_cord_horn/scripts/make_drill_template.py`) is a full-size paper pattern for the twelve screw holes in the board: two Letter pages, printed at 100%, joined on a marked line.

- **Wood Base:** `1×` `470 × 204 × 18 mm` (`18.5" × 8.0" × 3/4"`, `≤ 1"`) flat plywood board.
- **Mousetraps:** `3×` standard Victor mousetraps (`46.1 × 98.4 mm`; strip only the bait pedal and loose trigger wire — leave all springs and spring-anchoring staples untouched), screwed flat (`0.00°`) side-by-side at `X = 74.8..173.2 mm` (`hinge at X = 124.0 mm`).
- **3-Bail Coupler Locks:** `6×` `M4 × 6 mm` screws (`8 mm` also fits) + `6×` standard `M4` flat washers (`9 mm` OD) into the self-tapping `Ø3.7 mm` bosses (`Ø3.5 mm` on parts printed before 2026-11-30). The printed washer seats take at most `9.5 mm`; a wider washer rides up on the seat's rear lip.
- **Through-Bolted Cord Post:** `1×` `M4 × 16 mm` bolt + `1×` wide washer (`11–12 mm` OD: an `M4` fender or a `#8` flat washer) + `1×` plain `M4` hex nut (a lock nut is taller than the `4.2 mm` side gap) clamping across the horn tip (`cord loop turns on the Ø8.0 mm printed collar centered on Y = 0`).
- **Stanchion Axles & Mounting:** `4×` `M4 × 45 mm` bolts (arm pivot, front cord roller, gravity sear pivot, and bolt E with its small roller for the trigger string in the small rear holes) across the `20.4 mm` stanchion gap; `50 mm` also works, `40 mm` is too short for a nut. The stop sleeve rides on a `5/32 in × 2 in` steel clevis pin with an R-clip, so it moves between holes in seconds ([details](#a-pin-for-the-stop-sleeve-for-quick-hole-changes-2026-12-03)); a fifth `M4 × 45` bolt also works. Bolt holes are now `4.6 mm` in the stanchions and the arm and `4.8 mm` in the roller, sear and stop sleeve. Parts printed before 2026-11-30 have `Ø4.2–4.3 mm` holes, which print too tight for `M4` (the owner's test fit): run an `11/64 in` (`4.4 mm`) bit through those before assembly, but never through the coupler's six pilot holes. One [printed spacer](#spacers-for-the-arm-and-the-sear) either side of the `12 mm` arm on its pivot bolt and either side of the `14 mm` sear keeps them centred in the `20.4 mm` gap (without them, about `4 mm` of washers a side for the arm and `2.5 mm` for the sear); the `19.4 mm` roller and `19.8 mm` stop sleeve fill the gap and need none. `6×` `#6 × 3/4 in` pan-head screws with washers through the outboard stanchion L-flanges into the plywood base, and `6×` `#6 × 3/4 in` flat-head wood screws for the traps.
- **Trigger-string guide:** `2×` `#6 × ¾ in` pan-head or wood screws hold the red guide to the board.
- **Cord & Cushioning:** Non-stretch braided Dacron/nylon cord with a breaking strength of `100 lb` (`450 N`) or more (`~800 mm` for the drive cord, tied doubled on the printed red toggle (or a `20–25 mm` nail stub) at the coupler, + `~400 mm` rear trigger string; with the third-version stanchions the model puts `54 N` on the drive cord at full cock and `255 N` at its peak in a shot (`440 N` with four traps), and a knot costs about half a line's strength) and `2.8–3 mm` adhesive rubber/foam strip on the CoP stop sleeve and front bail landing pad.

## Browser shot telemetry

Open [https://mtc180.harm.org/](https://mtc180.harm.org/), or run `npm ci` and `npm run dev` from the repository root. The field view opens
with a synthetic example. Use **Import trace** to view your own completed
trajectory. Select **Play** to follow the ball from release to rest. The slider
pauses playback at the chosen time. Use **Speed** for half- or quarter-speed
replay. The marker follows straight segments between timestamped positions.
The **Trace format** panel contains a downloadable JSON example.
Use `npm test` for the headless telemetry and rubric tests and `npm run build` for the
TypeScript check and production bundle.

Carry and total distance are horizontal displacements from the release point
to first contact and final rest respectively. Bounce/rollout is the horizontal
path length between sampled positions after first contact. Apex is the highest
sampled altitude. Radial error is the horizontal distance from rest to the
optional target point. Lateral error is signed crossrange offset from that
point.

### Practice targets

Open **Practice targets** and enter a centre offset from release (downrange and
crossrange, in metres). Set a circle radius or the full length and width of a
rectangle. Choose **First contact** or **Final rest**, then **Apply target**.
The field shows the footprint. A point on its edge counts as a hit in this
practice scenario.

Import trials with distinct filenames to compare them against the same target.
Optional text fields `design` and `setting` in the trace JSON identify the
configuration the operator selected. Reimporting a filename replaces its result.
The first imported trace replaces the synthetic example in the comparison.
Changing the practice target reevaluates all loaded trials. **Clear target**
restores the current trace’s original target. Competition hits remain
judge-entered.

### Competition scorecard

The scorecard follows *The Mousetrap Catapult Project*, pp. 2–4. Enter the
distance accepted by the judge on Day 1. Each completed metre from 1 to 5 earns
2 points, up to 10. On Day 2 each of the two targets is worth 5 points for a hit.
For example, a recorded 4.99 m and one hit across the two targets earn 13 of
the 20 competition points.

The handout leaves the distance measurement endpoint unspecified. The two
targets are straight ahead at different distances. Their sizes and distances
are announced on competition day. The handout estimates 3–4 minutes for 6–8
balls and allows either a football field or tennis courts. The scorecard uses
the recorded competition outcomes. To score an imported trace, explicitly choose
its carry or total distance according to the judge's convention. Importing a new
trace preserves the scorecard entries.

The other 90 base points cover the catapult (20), design paragraph (20),
physics paragraph (25), diagram (15), and group performance (10). The equipment
bonus is +4 for a real golf ball, +6 for a gravity-powered sling trebuchet, or
+8 for both together. Group members divide a separate pool of exactly 6 points.
Late work loses 10 points per day.

Two details distinguish the handout from the build notes above. The ball
must pass within 3 inches of the ground at some point during launch.
Rubber bands are allowed for attachment.
