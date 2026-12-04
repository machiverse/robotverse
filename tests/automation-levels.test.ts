import assert from "node:assert/strict";
import { AUTOMATION_LEVEL_RULES, designAutomationLevels } from "../src/features/automation3d/automationLevels";

const weld = designAutomationLevels("Spot welding a sheet-metal box with 20 small brackets. The outer cover is fixed after the inner clips. Variant A (double hole, 45 spots); variant B (single hole, 42 spots).");
assert.deepEqual(weld.full.robots.map((r) => r.role), ["handler", "placer", "process"]);
assert.match(weld.full.robots[2].tool.value, /Servo spot-welding gun/);
assert.deepEqual(weld.variants.map((v) => v.operations.value), [45, 42]);
assert.deepEqual(weld.variants.map((v) => v.childParts.value), [20, 20]);
assert.deepEqual(weld.dependencies.map((d) => [d.before.value, d.after.value]), [["inner clips", "outer cover"]]);
assert.ok(weld.semi.sequence.some((s) => /swing\/slide nest/.test(s.value)));
assert.match(weld.full.parts[1].holding.value, /Receiving face upward/);
assert.match(weld.full.parts[1].holding.value, /20–30 mm/);
assert.match(weld.full.parts[1].holding.value, /level faces only/);
assert.equal(weld.full.measured, null);
assert.equal(weld.full.clearance, null);

for (const brief of ["CNC tending 5 kg shafts", "Palletizing cartons from a conveyor"]) {
  const plan = designAutomationLevels(brief);
  assert.deepEqual(plan.full.robots.map((r) => r.role), ["process"]);
  assert.ok(plan.full.simplifications.length >= 2);
  assert.equal(plan.recommended.value, "full");
}
const cnc = designAutomationLevels("CNC tending 5 kg shafts");
assert.match(cnc.full.parts[0].holding.value, /chuck or vice/);
assert.ok(cnc.full.interlocks.some((s) => /door open/.test(s.value)));
const screw = designAutomationLevels("Screw assembly with 8 screws");
assert.deepEqual(screw.full.robots.map((r) => r.role), ["handler", "placer", "process"]);
assert.match(screw.full.robots[2].tool.value, /torque-controlled screwdriver/);
assert.equal(screw.full.parts[1].count.value, 8);
const dispense = designAutomationLevels("Dispensing adhesive on a housing with no child parts");
assert.deepEqual(dispense.full.robots.map((r) => r.role), ["handler", "process"]);
assert.match(dispense.full.robots[1].tool.value, /Dispensing nozzle/);
assert.equal(dispense.full.parts.length, 1);

for (const brief of ["Spot weld clips on four walls", "CNC tending shafts", "Palletizing boxes", "Screw assembly", "Dispensing sealant", "Inspect machined housings", "Packing bottles"]) {
  const plan = designAutomationLevels(brief);
  assert.equal(plan.semi.robots.length, 1);
  assert.equal(plan.semi.robots[0].role, "process");
  assert.ok(plan.semi.stations.some((s) => /Two-station 180° turntable/.test(s.value)));
  assert.ok(plan.semi.stations.some((s) => /positioner fixtures/.test(s.value)));
  assert.ok(plan.semi.interlocks.some((s) => /two-hand station-ready/.test(s.value)));
  assert.ok(plan.semi.sequence.some((s) => /operator loads the other station/.test(s.value)));
  assert.equal(plan.semi.operatorsPerShift.value, 1);
  assert.equal(plan.semi.operatorsPerShift.how, "assumed");
  // Every descriptive/scalar engineering claim carries provenance; unknowns are never "said".
  function provenance(value: unknown): void {
    if (!value || typeof value !== "object") return;
    if ("value" in value) {
      assert.ok("how" in value && ["said", "rule", "assumed"].includes(String(value.how)));
      if (value.value === null) assert.equal(value.how, "assumed");
    } else for (const child of Object.values(value)) provenance(child);
  }
  provenance(plan);
  assert.equal(plan.full.measured, null);
  assert.equal(plan.semi.measured, null);
}
assert.ok(AUTOMATION_LEVEL_RULES.every((r) => r.how === "rule"));
assert.ok(AUTOMATION_LEVEL_RULES.some((r) => /Full automation is not always faster/.test(r.value)));
const unknown = designAutomationLevels("Make my unusual item");
assert.equal(unknown.process.how, "assumed");
assert.equal(unknown.variants.length, 0);
assert.equal(designAutomationLevels("Assembly variant A; variant B").variants[0].operations.value, null);
assert.deepEqual(designAutomationLevels("Welding clips before cover").dependencies.map((d) => [d.before.value, d.after.value]), [["clips", "cover"]]);
console.log("automation levels: roles, holding, semi pattern, recipes, dependencies and honest provenance passed");