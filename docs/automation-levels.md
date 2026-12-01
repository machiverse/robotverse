# Full and semi automation — first delivery

## Added
- Additive browser-only `automationLevels.ts`, consuming the existing automation skills and proposal planner without changing their outputs.
- Full and semi designs from the same brief: robot roles, provisional tooling, per-part holding, stations, sequence, interlocks, operator allocation, risks, questions and assumptions.
- Comparison immediately after the existing automation design in the guest quick plan and signed-in plan. Existing planning, uploaded analysis and 3D links remain unchanged.
- Shared engineering rules in the comparison and the engineer's playbook.
- Recipes retain explicit `variant A …; variant B …` part/operation counts; absent counts remain unknown. Explicit common counts are inherited by recipes.
- Bounded dependency recognition for part names with `A after B` or `A before B`; later fixture parts use a swing/slide nest. Unrecognised free prose requires confirmation, not invented dependencies.

## Simulated versus assumed
This delivery is planning only. It does **not** add either level-specific simulation. The existing simulator still runs exactly as before. New simulation buttons are visibly disabled and labelled pending; they do not silently open an unrelated cell.

Cycle time, parts/hour, operations completed, robot utilisation, clearances and clashes are **not measured**. No numerical timing, safety or speed advantage is claimed. Operator allocation, cost bands, fixture axes and generic grippers are assumptions pending trials and geometry. Engineering prescriptions are labelled `rule`; explicit counts/features are `your words`; provisional values are `assumed`.

One robot is proposed for plain palletizing or ordinary machine tending; additional presentation/placing roles are included only when warranted. The semi indexing pattern is a candidate for all jobs, but its machine-transfer and pallet-size suitability are explicitly questioned. Safety interlocks are planning requirements, not certified safety logic.

## Remaining, in delivery order
1. Semi simulation: divider turntable/shuttle, positioner fixtures and clamps, operator animation, two-hand ready, load/process overlap, recipe switching, measured metrics and clash checks. Add `#starter=multi-part-weld-semi`.
2. Full simulation: handler-held item, vision kit-tray locate/pick/place, process beats and shared-zone arbitration. Add `#starter=multi-part-weld-full`.
3. Connect both comparison buttons to the actual level-specific stage and per-level measured results. Starter geometry: sheet-metal box 660 × 458 × 165 mm, about 20 small parts, four walls, A double-hole/45 spots, B single-hole/42 spots. Keep every existing starter and standalone reference untouched.
4. Run complete cycles at desktop and phone widths, checking rendered actions, measured output, arm/tool gaps and zero clashes. Then compare throughput; do not extrapolate from nominal timings.
5. Extend bounded dependency and unnamed-variant parsing, support mixed-process cells with per-operation tooling, and confirm any omitted or conflicting dependencies with the user.

## Validation
`bun tests/automation-levels.test.ts` tests multi-part spot welding, CNC tending, palletizing, screw assembly, dispensing, inspection and packing; roles, holding rules, semi separation, explicit recipes/dependencies, provenance and absent measurements. Existing browser tests retain their skip guard. No dependencies, backend resources, marketplace, Directory or standalone reference are changed.

Preview checks at 1280 and 390 pixels verified the guest's real describe → quick plan → comparison flow, A/B operation counts, both pending buttons, expandable holding/sequence details, adding a question back into the brief, and the playbook rules, without page errors or horizontal overflow. Signed-in plan mounting shares the same comparison but was not exercised with an authenticated session. Preview compilation reports build OK; no separate manual build/typecheck was run.

The pre-existing product-evidence test imports an unavailable `vitest` package. Its three unchanged assertions were run successfully using a temporary copy that substitutes the already-installed `bun:test` runner; no dependency or project test file was changed.

All other existing test scripts passed, including the guarded real-browser simulator performance regression: 227 draw calls for one cell, 615 for four, stable memory after 15 rebuilds each. These are existing simulator regressions, not validation of the deferred full/semi starters.
## Item 1 checkpoint
Semi starter now mounts in the existing simulator through an optional native-arm extension. Two stations, divider, positioners, four animated clamps each, individual loading beats, dependent swing nest, parallel loading/welding and 3-second indexing are implemented. Preview cold-load and complete A cycle: 59.60 simulated seconds, 45 spots, 241.7 mm capsule clearance, zero clashes. Both variants/phone verification and full cell follow in items 2–4. Geometry is schematic and fixture coordinates/timing remain assumptions.

## Item 2 checkpoint
Full starter adds handler-held orientation, bottom vacuum cantilever with articulated foot, kit pockets grouped by part type, wrist camera, separate locate/pick/place/release beats, outside spot welding and shared-zone ownership. First complete A preview cycle: 183.50 simulated seconds, 45 spots, 40.9 mm arm/tool capsule clearance, zero clashes. Initial collisions were measured, then corrected by moving the handler support below the box and changing C-frame orientation; no pair was removed from the check. Exact tooling/reach/joint constraints are still conceptual, not a commissioned system.

## Item 3 checkpoint
Both reference starters are in the Cell Builder ready-cell UI. Full/Semi and A/B switches rebuild the recipe; restart preserves the selected recipe. Multi-part spot-weld comparisons open the matching starter and variant; other jobs stay disabled/pending rather than opening unrelated geometry. Completed measurements are retained browser-locally by level+variant, explicitly labelled reference-box simulated results. Browser verified describe → semi starter → 45-spot complete cycle → return to comparison with 59.60 s readback; CNC button remains disabled.

## Data-driven level scenes for any job (stage 2)
Every recognised description now opens a level scene (`#describe=…&level=full|semi[&variant=…]`), built by `levelJobSpec` → `JobLevelCycle` → `createJobLevelScene` on the shared arm factory. Families: spot weld, arc/MIG/TIG/laser seam, screw/insert assembly, dispensing, machine tending, press tending, palletizing, depalletizing, case packing, pick and place, vision inspection with reject, deburr/grind/polish, painting. Labelling, filling, transport and cutting map to the nearest family and the card/stage say which one is used. Vague briefs show questions and build only after an answer.
- FULL: handler (presented families), vision cobot (when child parts exist) and process robot; shared-zone token and capsule clearance when >1 robot. Tending/palletizing/packing/inspection use automatic infeed/outfeed with no operator.
- SEMI: one robot plus an operator behind a light curtain. Turntable when the item is up to about 1.2 m and 50 kg (rule), shuttle when larger, fixed load station with station-ready handshake for tending, palletizing, packing and pick-and-place.
- Schematic/assumed: workpiece is a sized block (your dimensions/weight when given), beat timings and machine cycle times are rule values, fixtures/grippers are conceptual, clearance uses capsules for arms, tools, operator, divider, machine pillars, feeder, cleaner, camera post and fence posts. Tool-to-workpiece contact is intentional.
- Uploaded photo/video analysis passes its description, item and stations into the comparison card; the Cell Builder confirmation dialog offers Line / Full / Semi before “Build and simulate”. Design-changing assumptions must be ticked before a scene builds.

### Measured in the preview (1280 px and 390 px gave the same results)
| Brief | Level | Cycle | Operations | Tightest | Clashes |
|---|---|---|---|---|---|
| CNC tending of 5 kg shafts | Full / Semi | 28.5 s / 35.0 s | 1 / 1 machine cycle | 99.5–102.1 mm (gripper ↔ machine header) | 0 / 0 |
| Carton palletizing 10/min | Full / Semi | 34.6 s / 46.9 s per 12-carton pallet | 12 / 12 | 763.5 mm (fence) / 632.8 mm (operator) | 0 / 0 |
| MIG bracket, 4 child parts | Full / Semi | 42.8 s / 23.2 s | 5 / 5 seams | 63.6 mm (handler ↔ torch) / 111.4 mm | 0 / 0 |
| Screw assembly, 6 screws | Full / Semi | 28.5 s / 22.8 s | 6 / 6 | 155.1–168.5 mm (feeder) / 87.5 mm (divider) | 0 / 0 |
| Glue dispensing on a cover | Full / Semi | 11.8 s / 10.0 s | 1 / 1 bead | 722.9 mm (fence) / 83.2–86.7 mm (divider) | 0 / 0 |
| Vision inspection and reject | Full / Semi | 4.7 s / 7.7 s | 1 / 1 | 239.7–239.9 mm (camera post) | 0 / 0 |
| Reference box variant B | Full / Semi | 167.5 s / 56.6 s | 42 / 42 spots | 42.2 mm / 961.2 mm | 0 / 0 |
The first MIG full run clashed (−34 mm, handler gripper ↔ torch); fixed by keeping weld points and placed parts clear of the gripped face. The first screw full run touched the feeder model (−5 mm); the feeder obstacle now stops below the pick outlet.

### Remaining
- 10/min is shown as the target but the 12-carton cycle is not compared with it automatically.
- Item shapes are blocks, not the workpieces.js meshes; real CAD, joint limits, reach and gripper feasibility are not validated.
- Press tending reuses the machine-tending enclosure; no ram animation.
