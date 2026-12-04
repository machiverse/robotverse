import { AUTOMATION_SKILLS, proposeAutomation } from "./conveyorAutomation";
import { processKind, type ProcessKind } from "./processProfiles";

export type LevelSource = "said" | "rule" | "assumed";
export interface LevelFact<T> { value: T; how: LevelSource }
export type AutomationLevel = "full" | "semi";
export type LevelRobotRole = "handler" | "placer" | "process";
export interface LevelRobot {
  role: LevelRobotRole;
  job: LevelFact<string>;
  tool: LevelFact<string>;
}
export interface LevelPart {
  name: LevelFact<string>;
  count: LevelFact<number | null>;
  holding: LevelFact<string>;
}
export interface LevelVariant {
  name: LevelFact<string>;
  recipe: LevelFact<string>;
  childParts: LevelFact<number | null>;
  operations: LevelFact<number | null>;
}
export interface LevelDependency { before: LevelFact<string>; after: LevelFact<string> }
export interface AutomationLevelDesign {
  level: AutomationLevel;
  robots: LevelRobot[];
  parts: LevelPart[];
  stations: LevelFact<string>[];
  sequence: LevelFact<string>[];
  interlocks: LevelFact<string>[];
  operatorsPerShift: LevelFact<number>;
  operatorWork: LevelFact<string>;
  costBand: LevelFact<"low" | "medium" | "high">;
  mainRisk: LevelFact<string>;
  simplifications: LevelFact<string>[];
  assumptions: LevelFact<string>[];
  openQuestions: string[];
  // No nominal or estimated timings masquerading as measurements.
  measured: null;
  clearance: null;
}
export interface AutomationLevelPlan {
  process: LevelFact<string>;
  kind: ProcessKind;
  rules: LevelFact<string>[];
  dependencies: LevelDependency[];
  variants: LevelVariant[];
  full: AutomationLevelDesign;
  semi: AutomationLevelDesign;
  recommended: LevelFact<AutomationLevel>;
  recommendationReason: LevelFact<string>;
  upgradePath: LevelFact<string>[];
}
const fact = <T>(value: T, how: LevelSource): LevelFact<T> => ({ value, how });
const rule = <T>(value: T) => fact(value, "rule");
const assumed = <T>(value: T) => fact(value, "assumed");

export const AUTOMATION_LEVEL_RULES: LevelFact<string>[] = [
  rule("Prefer self-locating dimples, holes on pins and tabs plus gravity. Present the receiving face upward so a placed part rests without being held; clamp, nest or first tack only when it cannot rest."),
  rule("Keep magnets 20–30 mm from weld points. Use clips and spring nests only on level faces; confirm material compatibility and weld access."),
  rule("Respect A after B dependencies. In a fixture, later parts stay on a swing or slide nest that closes only after earlier parts are done."),
  rule("Reach from outside a box or enclosure rather than putting a large tool inside. Turn the workpiece to the tool, not the tool around the workpiece."),
  rule("Only one robot enters a shared zone at a time. Park the process robot at home while the placing robot is in the zone; the handler holds outside that zone."),
  rule("Separate operator loading with a light curtain and turntable divider. Require part-present, clamps-closed, operator-clear and two-hand station-ready signals before indexing; validate safety with a risk assessment."),
  rule("Check gripper-to-tool clearance and arm-to-arm clearance. Report the tightest measured gap, the two objects and clash count; no checked geometry means no safety claim."),
  rule("Keep variants in one cell and switch a recipe with a part list and program. Report child-part count and operation count for each variant; unknown counts remain unknown."),
  rule("Full automation is not always faster: every small part needs a locate, pick and place cycle. Semi automation can load in parallel. Compare throughput only after measuring complete simulation cycles."),
];

const TOOLS: Record<ProcessKind, string> = {
  welding: "Welding tool selected for the stated process",
  assembly: "Assembly end-effector; torque-controlled screwdriver for screw operations",
  machining: "Machine-tending gripper with grip confirmation",
  palletizing: "Case or layer gripper with grip confirmation",
  coating: "Dispensing nozzle or application head selected for the material",
  inspection: "Inspection camera or probe selected for the tolerance",
  packing: "Packing gripper selected for the item",
  finishing: "Finishing tool with force control",
  handling: "Part gripper with grip confirmation",
  transport: "Load handling end-effector",
  filling: "Dosing head with fill confirmation",
  sealing: "Sealing or capping head",
  labeling: "Label applicator with verification",
};

function classify(text: string): { kind: ProcessKind; name: LevelFact<string>; machine: boolean } {
  const proposal = proposeAutomation(text);
  const matched = AUTOMATION_SKILLS.find((s) => s.when.test(text.toLowerCase()));
  // Incidental words such as "box" must not hide a stated process.
  const signals: [RegExp, ProcessKind, string][] = [
    [/\b(weld\w*|solder\w*)/i, "welding", "Welding"],
    [/\b(cnc|lathe|vmc|machine tend\w*|injection mould\w*|injection mold\w*|press tending)/i, "machining", "Machine tending"],
    [/\b(assembl\w*|screw\w*|fasten\w*|rivet\w*)/i, "assembly", "Assembly"],
    [/\b(palleti[sz]\w*)/i, "palletizing", "Palletizing"],
    [/\b(dispens\w*|paint\w*|coating|sealant|adhesive)/i, "coating", "Dispensing / coating"],
    [/\b(inspect\w*|scan\w*|quality check)/i, "inspection", "Inspection"],
    [/\b(pack\w*|cartoning)/i, "packing", "Packing"],
  ];
  const hit = signals.find(([re]) => re.test(text));
  const kind = hit?.[1] ?? processKind({ name: matched?.job ?? proposal.skill.name });
  return { kind, name: fact(hit?.[2] ?? matched?.name ?? "Handling (process to confirm)", hit || matched ? "rule" : "assumed"), machine: kind === "machining" };
}

/** Deliberately bounded grammar: named recipes are not invented from incidental numbers. */
function readVariants(text: string, count: LevelFact<number | null>, operations: LevelFact<number | null>): LevelVariant[] {
  const starts = [...text.matchAll(/\bvariant\s+([a-z0-9_-]{1,16})\s*[:(—-]?/gi)];
  return starts.map((m, i) => {
    const start = (m.index ?? 0) + m[0].length;
    const end = starts[i + 1]?.index ?? text.length;
    const clause = text.slice(start, end).split(/[;\n]/)[0].replace(/\)\s*$/, "").trim();
    const parts = clause.match(/\b(\d+)\s+(?:small\s+|child\s+)?(?:parts|brackets|clips|latches|components|screws)\b/i);
    const ops = clause.match(/\b(\d+)\s+(?:spots|welds|operations|fastenings)\b/i);
    // Only geometry/part features are carried into a recipe label, never arbitrary identifiers.
    const features = [...clause.matchAll(/\b(?:double hole|single hole|one hole|two holes|with stiffener|without stiffener|\d+\s+(?:spots|welds|operations|parts|brackets|clips|latches|screws))\b/gi)].map((x) => x[0]);
    return {
      name: fact(m[1].toUpperCase(), "said"),
      recipe: features.length ? fact(features.join(" · "), "said") : assumed("Recipe details to confirm"),
      childParts: parts ? fact(Number(parts[1]), "said") : count,
      operations: ops ? fact(Number(ops[1]), "said") : operations,
    };
  });
}

/** Additive browser-only planning. No old planner outputs or simulator defaults are changed. */
export function designAutomationLevels(brief: string): AutomationLevelPlan {
  const text = brief.trim();
  const { kind, name, machine } = classify(text);
  const variantStart = text.search(/\bvariant\s+[a-z0-9_-]+/i);
  const sharedText = variantStart < 0 ? text : text.slice(0, variantStart);
  const countMatch = sharedText.match(/\b(\d+)\s+(?:(?:small|child|raw)\s+)?(brackets|clips|latches|components|child parts|screws)\b/i);
  const opMatch = sharedText.match(/\b(\d+)\s+(spots|welds|operations|fastenings)\b/i);
  const noChildren = /\b(no|without)\s+(child parts|components|brackets|clips)\b/i.test(text);
  const children = !noChildren && (Boolean(countMatch) || /\b(child parts|brackets|clips|latches|components|stiffener|cover|multi[- ]part)\b/i.test(text) || kind === "assembly");
  const count = noChildren ? fact<number | null>(0, "said") : countMatch ? fact<number | null>(Number(countMatch[1]), "said") : assumed<number | null>(null);
  const operations = opMatch ? fact<number | null>(Number(opMatch[1]), "said") : assumed<number | null>(null);
  const variants = readVariants(text, count, operations);
  const dependencies: LevelDependency[] = [];
  const noun = "(?:outer cover|inner clips|cover|clips|brackets|latches|stiffener|screws|body|panel|lid|sealant|inspection|welding|assembly)";
  const after = new RegExp(`\\b(${noun})\\s+(?:(?:is |are )?(?:fixed|placed|fitted|welded|installed)\\s+)?(?:only\\s+)?after\\s+(?:the\\s+)?(${noun})\\b`, "gi");
  for (const m of text.matchAll(after)) dependencies.push({ before: fact(m[2], "said"), after: fact(m[1], "said") });
  const before = new RegExp(`\\b(${noun})\\s+(?:(?:is |are )?(?:fixed|placed|fitted|welded|installed)\\s+)?before\\s+(?:the\\s+)?(${noun})\\b`, "gi");
  for (const m of text.matchAll(before)) dependencies.push({ before: fact(m[1], "said"), after: fact(m[2], "said") });

  const needsPresentation = !machine && !["palletizing", "handling", "transport", "packing"].includes(kind);
  const needsPlacer = children && !machine && kind !== "palletizing";
  const tool = /\bspot[- ]?weld/i.test(text) ? rule("Servo spot-welding gun; tip dresser") : /\b(mig|mag)\b/i.test(text) ? rule("MIG/MAG torch; torch cleaner") : rule(TOOLS[kind]);
  const process: LevelRobot = { role: "process", job: rule(name.value), tool };
  const robots: LevelRobot[] = [];
  if (needsPresentation) robots.push({ role: "handler", job: rule("Hold and present the main workpiece; a positioner may replace this robot"), tool: assumed("Gripper or fixture selected after surface, mass and geometry confirmation") });
  if (needsPlacer) robots.push({ role: "placer", job: rule("Vision locate → pick → place child parts from kit trays, conveyor or stack"), tool: assumed("Part-specific gripper; camera location and grip confirmation") });
  robots.push(process);
  const commonQuestions = [
    "What are the item dimensions, material, weight and permissible gripping surfaces?",
    "Which locating features exist and which receiving faces let the parts rest under gravity?",
    "What process settings, acceptance criteria and safe tool approach are required?",
    "What are the required output, shifts and actual operator loading time?",
    "What is the gripper/tool geometry for a real clearance check?",
    "Are there any other A after B dependencies?",
    ...(!countMatch && children ? ["How many child parts are in each recipe?"] : []),
    ...(!opMatch ? ["How many process operations are needed in each recipe?"] : []),
    ...(machine ? ["Does the machine have an automatic door, automatic workholding and a robot-safe interface?"] : []),
  ];
  const main: LevelPart = { name: rule("Main workpiece"), count: assumed(1), holding: rule(machine ? "Machine chuck or vice with seated-part and clamp confirmation" : "Self-locating pins, tabs or dimples plus gravity; clamp only if the item cannot rest") };
  const child: LevelPart = { name: countMatch ? fact(countMatch[2], "said") : assumed("Child parts"), count, holding: rule("Receiving face upward; pins/tabs locate. If it cannot rest, use a clamp, nest or first tack; magnets 20–30 mm from weld points; clips/spring nests on level faces only") };
  const order = dependencies.map((d) => rule(`${d.before.value} first, then ${d.after.value}; keep the later part on a swing/slide nest until the earlier operation is complete`));
  const commonSequence = [...order, rule(`Perform ${name.value.toLowerCase()} operations in the selected recipe; turn each face to the tool; confirm process result`)];
  const full: AutomationLevelDesign = {
    level: "full", robots, parts: children ? [main, child] : [main],
    stations: [assumed(/\bconveyor\b/i.test(text) ? "Conveyor infeed" : "Kit trays or raw-part stack"), rule(machine ? "Machine with interlocked loading interface" : needsPresentation ? "Handler or positioner presentation station" : "Process and output station"), rule("Finished-item outfeed")],
    sequence: [rule(machine ? "Tending robot waits for machine-ready, unloads finished item, loads raw item and confirms chuck/vice clamped" : needsPresentation ? "Handler loads and presents the main workpiece with its receiving face upward" : "Process robot locates and picks the input item"), ...(needsPlacer ? [rule("Park process robot at home; grant shared-zone token to placing robot"), rule("Vision locate → pick → place each child part; release zone only after the placing arm and gripper clear")] : []), ...commonSequence, rule("Confirm finished output, release workholding and transfer to outfeed")],
    interlocks: [rule("Exclusive shared-zone token; process robot home before placing robot entry"), rule("Grip/part-present and fixture-clamped confirmation before processing"), ...(machine ? [rule("Machine ready and door open before entry; robot clear before door close and cycle start")] : [])],
    operatorsPerShift: assumed(1), operatorWork: rule("Refill trays/raw stock and remove finished goods only; staffing and shared-cell coverage to confirm"),
    costBand: assumed(robots.length >= 3 ? "high" : "medium"), mainRisk: rule(needsPlacer ? "Repeated small-part locating, placement and shared-zone handoffs may dominate cycle time" : "Input presentation, grip reliability and process interface need validation"),
    simplifications: [...(!needsPresentation ? [rule(machine ? "No separate handler: the machine holds the workpiece and the tending robot swaps it" : "No separate handler: the process robot can carry the item")] : []), ...(!needsPlacer ? [rule(noChildren ? "No placing robot: the user specified no child parts" : machine ? "No placing robot: the tending robot handles raw and finished parts itself" : kind === "palletizing" ? "Plain palletizing uses one robot; no child-part assembly step" : "No separate placing robot: no child-part placement is established in the brief")] : [])],
    assumptions: [assumed("Robot reach, payload, gripping surfaces and cell dimensions are not validated"), assumed("One operator allocation is provisional, not measured staffing")],
    openQuestions: commonQuestions, measured: null, clearance: null,
  };
  const semi: AutomationLevelDesign = {
    level: "semi", robots: [process], parts: children ? [main, child] : [main],
    stations: [rule("Operator load station outside the light curtain"), rule("Two-station 180° turntable or shuttle with divider wall"), rule("One- or two-axis positioner fixtures with locating pins, toggle clamps, nests and part-present sensors"), ...(machine ? [rule("Machine workholding and interlocked transfer interface; validate transfer from the indexing fixture")] : [])],
    sequence: [rule("Operator loads main workpiece and child parts into the fixture on the separated load side"), ...order, rule("Locate on pins/nests; close toggle clamps; confirm part-present"), rule("Two-hand station-ready plus operator-clear enables 180° index; divider separates load and process stations"), rule("Positioner turns each face to the process robot while operator loads the other station"), ...commonSequence, rule("Process robot parks; index completed fixture to load side; operator unclamps and unloads finished item")],
    interlocks: [rule("Light curtain, divider and operator-clear permit indexing; two-hand station-ready required"), rule("Part-present and clamps-closed permit processing"), rule("Process robot at home and tool clear before indexing; positioner motion coordinated with tool access"), ...(machine ? [rule("Machine-ready and robot-clear handshake required for transfer")] : [])],
    operatorsPerShift: assumed(1), operatorWork: rule("Load body and child parts and unload finished item, in parallel with robot processing on the opposite station"),
    costBand: assumed("medium"), mainRisk: rule(machine || kind === "palletizing" ? "Indexing fixture suitability must be confirmed: this pattern may add unnecessary handling for this job" : "Operator loading consistency, fixture accessibility and safe indexing must be validated"),
    simplifications: [rule("One process robot; operator replaces automated loading and child-part placement")],
    assumptions: [assumed("Positioner axes, clamp design and load time need geometry and trials"), assumed("The turntable pattern is a candidate, not validated for every machine or pallet size")],
    openQuestions: [...commonQuestions, "Can both fixture faces, the divider and the operator station fit safely on site?"], measured: null, clearance: null,
  };
  const recommendFull = machine || kind === "palletizing";
  return {
    process: name, kind, rules: AUTOMATION_LEVEL_RULES, dependencies, variants, full, semi,
    recommended: rule(recommendFull ? "full" : "semi"),
    recommendationReason: rule(recommendFull ? "Start by evaluating one robot: the machine or pallet already provides the destination. A turntable may add handling. This is not a speed claim." : "Start by validating a one-robot fixture and parallel manual loading before investing in automated part presentation. This is not a speed claim."),
    upgradePath: [rule("Semi: validate fixture, process and operator loading"), rule("Add handler or positioner-driven automatic loading only when presentation requires it"), rule("Add vision pick-and-place robot only when child-part placement requires it")],
  };
}