import assert from "node:assert/strict";
import { levelJobSpec } from "../src/features/automation3d/levelJobSpec";
import { JobLevelCycle } from "../src/features/automation3d/levelJobCycle";

type Want = { family: string; tool: string; full: string[]; fullStation: string; semi: string; ops?: number; parts?: number };
const cases: [string, Want][] = [
  ["CNC machine tending of 5 kg steel shafts", { family: "machine-tending", tool: "gripper", full: ["process"], fullStation: "infeed-outfeed", semi: "fixed" }],
  ["Press tending of sheet blanks on a stamping press", { family: "press-tending", tool: "gripper", full: ["process"], fullStation: "infeed-outfeed", semi: "fixed" }],
  ["Carton palletizing 10/min, 12 cartons per pallet", { family: "palletizing", tool: "vacuum", full: ["process"], fullStation: "infeed-outfeed", semi: "fixed", ops: 12 }],
  ["Depalletizing bags onto a conveyor", { family: "depalletizing", tool: "vacuum", full: ["process"], fullStation: "infeed-outfeed", semi: "fixed" }],
  ["MIG welding a bracket with 4 child parts", { family: "seam-weld", tool: "torch", full: ["handler", "placer", "process"], fullStation: "infeed-outfeed", semi: "turntable", parts: 4 }],
  ["Spot welding a frame with 3 brackets and 8 spots", { family: "spot-weld", tool: "spot-gun", full: ["handler", "placer", "process"], fullStation: "infeed-outfeed", semi: "turntable", parts: 3, ops: 8 }],
  ["Screw assembly of a housing with 6 screws", { family: "assembly", tool: "screwdriver", full: ["placer", "process"], fullStation: "infeed-outfeed", semi: "turntable", ops: 6 }],
  ["Glue dispensing on a cover", { family: "dispense", tool: "nozzle", full: ["process"], fullStation: "infeed-outfeed", semi: "turntable", ops: 1, parts: 0 }],
  ["Vision inspection and reject of machined parts", { family: "inspection", tool: "gripper", full: ["process"], fullStation: "infeed-outfeed", semi: "turntable" }],
  ["Case packing bottles, 6 bottles per case", { family: "case-packing", tool: "gripper", full: ["process"], fullStation: "infeed-outfeed", semi: "fixed", ops: 6 }],
  ["Pick and place parts from conveyor to tray", { family: "pick-place", tool: "gripper", full: ["process"], fullStation: "infeed-outfeed", semi: "fixed" }],
  ["Deburring cast aluminium housings", { family: "finishing", tool: "spindle", full: ["handler", "process"], fullStation: "infeed-outfeed", semi: "turntable" }],
  ["Spray painting steel panels", { family: "painting", tool: "spray", full: ["handler", "process"], fullStation: "infeed-outfeed", semi: "turntable" }],
  ["TIG welding a 1500 x 800 x 300 mm frame, 120 kg", { family: "seam-weld", tool: "torch", full: ["handler", "placer", "process"], fullStation: "infeed-outfeed", semi: "shuttle" }],
];
for (const [brief, w] of cases) {
  const s = levelJobSpec(brief);
  assert.equal(s.buildable, true, brief); assert.equal(s.family, w.family, brief);
  assert.deepEqual(s.full.robots.map(r => r.role), w.full, brief);
  assert.equal(s.full.robots.find(r => r.role === "process")!.tool, w.tool, brief);
  assert.equal(s.full.station, w.fullStation, brief); assert.equal(s.full.operator, false, brief);
  assert.equal(s.full.interlock, w.full.length > 1, brief);
  assert.equal(s.semi.robots.length, 1, brief); assert.equal(s.semi.operator, true, brief); assert.equal(s.semi.station, w.semi, brief);
  if (w.ops != null) { assert.equal(s.operations.value, w.ops, brief); if (new RegExp(`\\b${w.ops}\\b`).test(brief)) assert.equal(s.operations.how, "said", brief); }
  if (w.parts != null) assert.equal(s.parts.value, w.parts, brief);
  for (const level of ["full", "semi"] as const) {
    const c = new JobLevelCycle(s, level);
    for (let t = 0; t < 2000 && !c.last; t += .1) c.step(.1);
    assert.ok(c.last, `${brief} ${level} completes`);
    assert.equal(c.last!.operations, s.family === "machine-tending" || s.family === "press-tending" || s.family === "inspection" ? 1 : s.operations.value, `${brief} ${level} ops`);
    assert.ok(c.last!.cycleTime > 1, brief);
  }
}
// Stated facts are marked as the user's words; defaults are marked assumed and need confirming.
const cnc = levelJobSpec("CNC machine tending of 5 kg steel shafts");
assert.deepEqual(cnc.workpiece.kg, { value: 5, how: "said" });
assert.equal(cnc.machineTime?.how, "assumed"); assert.ok(cnc.confirm.some(c => /Machine cycle/.test(c)));
const rate = levelJobSpec("Carton palletizing 10/min");
assert.deepEqual(rate.rate, { value: "10 per minute", how: "said" });
// Mapped jobs say which family was used.
const label = levelJobSpec("Labelling jars on a line");
assert.equal(label.family, "pick-place"); assert.equal(label.mappedFrom, "Labelling");
// Vague briefs do not build an unrelated cell.
const vague = levelJobSpec("help my factory");
assert.equal(vague.buildable, false); assert.ok(vague.questions.length >= 2);
// Semi parallel loading: turntable cycle includes the 3 s index; fixed station waits for station ready.
const semiWeld = new JobLevelCycle(levelJobSpec("MIG welding a bracket with 4 child parts"), "semi");
for (let t = 0; t < 500 && !semiWeld.last; t += .1) semiWeld.step(.1);
assert.ok(semiWeld.beats.length > 0 && semiWeld.last!.cycleTime > 3);
const fixed = new JobLevelCycle(levelJobSpec("CNC machine tending of 5 kg steel shafts"), "semi");
assert.equal(fixed.beats[0].action, "Wait for station ready");
console.log("level job spec ok");
