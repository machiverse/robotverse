import { designAutomationLevels, type AutomationLevel, type LevelFact, type LevelSource } from "./automationLevels";
import { productFor, productInfo } from "./workpieces.js";

/** Process families the data-driven level scene can simulate. Anything else maps to the nearest one. */
export type JobFamily = "spot-weld" | "seam-weld" | "assembly" | "dispense" | "machine-tending" | "press-tending" | "palletizing" | "depalletizing" | "case-packing" | "pick-place" | "inspection" | "finishing" | "painting";
export type ToolKind = "spot-gun" | "torch" | "screwdriver" | "nozzle" | "spindle" | "spray" | "camera" | "gripper" | "vacuum" | "handler" | "cobot";
export type StationKind = "turntable" | "shuttle" | "fixed" | "infeed-outfeed";
export interface SceneRobot { name: string; role: "process" | "placer" | "handler"; tool: ToolKind; job: string }
export interface LevelSceneSpec { level: AutomationLevel; robots: SceneRobot[]; station: StationKind; stationRule: LevelFact<string>; operator: boolean; interlock: boolean }
export interface LevelJobSpec {
  brief: string; family: JobFamily; label: string; mappedFrom: string | null; buildable: boolean; questions: string[];
  tool: LevelFact<string>; opLabel: string;
  workpiece: { label: LevelFact<string>; size: LevelFact<[number, number, number]>; kg: LevelFact<number> };
  parts: LevelFact<number>; partName: string; operations: LevelFact<number>; machineTime: LevelFact<number> | null; rate: LevelFact<string> | null;
  variants: { name: string; operations: number }[];
  confirm: string[]; full: LevelSceneSpec; semi: LevelSceneSpec;
}
const fact = <T>(value: T, how: LevelSource): LevelFact<T> => ({ value, how });
interface FamilyInfo { label: string; tool: string; toolKind: ToolKind; robot: string; opLabel: string; wp: [string, [number, number, number], number]; parts: number; ops: (parts: number) => number; present: boolean; process: boolean; opRe?: RegExp }
export const FAMILIES: Record<JobFamily, FamilyInfo> = {
  "spot-weld": { label: "Spot welding", tool: "Servo spot-welding gun with tip dresser", toolKind: "spot-gun", robot: "Welder", opLabel: "spots", wp: ["Sheet-metal assembly", [.5, .15, .35], 3], parts: 4, ops: p => p * 2, present: true, process: true, opRe: /(\d+)\s*(?:spots?|spot welds?)\b/i },
  "seam-weld": { label: "Arc / seam welding", tool: "Welding torch with torch cleaner", toolKind: "torch", robot: "Welder", opLabel: "seams", wp: ["Welded bracket", [.3, .12, .2], 2], parts: 2, ops: p => p + 1, present: true, process: true, opRe: /(\d+)\s*(?:seams?|weld seams?|welds?|stitches)\b/i },
  assembly: { label: "Screw / insert assembly", tool: "Torque-controlled screwdriver with screw feeder", toolKind: "screwdriver", robot: "Screwdriving robot", opLabel: "screws", wp: ["Housing", [.3, .1, .2], 1.5], parts: 1, ops: () => 4, present: false, process: true, opRe: /(\d+)\s*(?:screws?|fasteners?|rivets?|inserts?|bolts?)\b/i },
  dispense: { label: "Dispensing / glue bead", tool: "Dispensing valve with bead nozzle", toolKind: "nozzle", robot: "Dispensing robot", opLabel: "beads", wp: ["Cover", [.4, .03, .3], 1], parts: 0, ops: () => 1, present: false, process: true, opRe: /(\d+)\s*(?:beads?|dots?|glue lines?)\b/i },
  "machine-tending": { label: "Machine tending", tool: "Double gripper for raw and finished parts", toolKind: "gripper", robot: "Tending robot", opLabel: "machine cycles", wp: ["Shaft", [.3, .06, .06], 5], parts: 0, ops: () => 1, present: false, process: false },
  "press-tending": { label: "Press tending", tool: "Vacuum or finger gripper for blanks", toolKind: "gripper", robot: "Tending robot", opLabel: "press strokes", wp: ["Sheet blank", [.4, .01, .3], 2], parts: 0, ops: () => 1, present: false, process: false },
  palletizing: { label: "Palletizing", tool: "Vacuum pad gripper", toolKind: "vacuum", robot: "Palletizer", opLabel: "cartons", wp: ["Carton", [.4, .25, .3], 8], parts: 0, ops: () => 12, present: false, process: false, opRe: /(\d+)\s*(?:cartons?|boxes|cases|bags)\s*(?:per|\/|a)\s*pallet/i },
  depalletizing: { label: "Depalletizing", tool: "Vacuum pad gripper", toolKind: "vacuum", robot: "Depalletizer", opLabel: "cartons", wp: ["Carton", [.4, .25, .3], 8], parts: 0, ops: () => 12, present: false, process: false, opRe: /(\d+)\s*(?:cartons?|boxes|cases|bags)\s*(?:per|\/|a)\s*pallet/i },
  "case-packing": { label: "Case packing", tool: "Multi-finger or vacuum pick head", toolKind: "gripper", robot: "Packing robot", opLabel: "items packed", wp: ["Item", [.08, .2, .08], .5], parts: 0, ops: () => 6, present: false, process: false, opRe: /(\d+)\s*(?:items?|bottles?|products?|packs?|units?)\s*(?:per|\/|in a|into a|each)\s*(?:case|carton|box)/i },
  "pick-place": { label: "Pick and place", tool: "Finger or vacuum gripper", toolKind: "gripper", robot: "Pick-place robot", opLabel: "transfers", wp: ["Part", [.2, .1, .15], 1], parts: 0, ops: () => 1, present: false, process: false },
  inspection: { label: "Vision inspection and reject", tool: "Gripper plus fixed inspection camera", toolKind: "gripper", robot: "Inspection robot", opLabel: "inspections", wp: ["Part", [.15, .05, .1], .3], parts: 0, ops: () => 1, present: false, process: false, opRe: /(\d+)\s*(?:features?|checks?|views?)\b/i },
  finishing: { label: "Deburr / grind / polish", tool: "Compliant spindle with abrasive", toolKind: "spindle", robot: "Finishing robot", opLabel: "passes", wp: ["Casting", [.3, .15, .2], 4], parts: 0, ops: () => 2, present: true, process: true, opRe: /(\d+)\s*(?:passes|edges)\b/i },
  painting: { label: "Painting / coating", tool: "Spray gun", toolKind: "spray", robot: "Painting robot", opLabel: "passes", wp: ["Panel", [.6, .02, .4], 2], parts: 0, ops: () => 3, present: true, process: true, opRe: /(\d+)\s*(?:passes|coats?)\b/i },
};
/** Ordered: the first match wins. `mapped` records when a job is approximated by its nearest family. */
const DETECT: [RegExp, JobFamily, string | null][] = [
  [/\bdepalleti[sz]\w*/i, "depalletizing", null], [/\bpalleti[sz]\w*|\bpallet\s+(?:stack|build)/i, "palletizing", null],
  [/\bspot[- ]?weld\w*/i, "spot-weld", null], [/\b(?:mig|mag|tig|arc|laser|seam)\b.*weld|\bweld\w*|\bbraz\w*|\bsolder\w*/i, "seam-weld", null],
  [/\bpress[- ]?(?:tend\w*|brake|load\w*)|\bstamping\b|\bpunch(?:ing)? press/i, "press-tending", null],
  [/\b(?:cnc|lathe|vmc|hmc|machining cent\w*|milling machine|injection mou?ld\w*|machine tend\w*|grinding machine)\b/i, "machine-tending", null],
  [/\b(?:screw\w*|assembl\w*|fasten\w*|rivet\w*|bolt\w*|insert\w*|nut runn\w*)/i, "assembly", null],
  [/\b(?:dispens\w*|glu\w*|adhesive|sealant|sealing|bead)\b/i, "dispense", null],
  [/\b(?:paint\w*|coat\w*|spray\w*|powder coat\w*)/i, "painting", null],
  [/\b(?:inspect\w*|vision check|quality check|measur\w* and reject|reject\w*|gauging)\b/i, "inspection", null],
  [/\b(?:deburr\w*|grind\w*|polish\w*|sand\w*|buff\w*|finishing)\b/i, "finishing", null],
  [/\b(?:case[- ]pack\w*|cartoning|pack\w*|box(?:ing)?\b)/i, "case-packing", null],
  [/\b(?:pick\w*|place\w*|sort\w*|transfer\w*|load\w*|unload\w*|handling)\b/i, "pick-place", null],
  [/\b(?:fill\w*|dosing)\b/i, "dispense", "Filling / dosing"], [/\blabel\w*/i, "pick-place", "Labelling"], [/\b(?:convey\w*|transport\w*|kitting)\b/i, "pick-place", "Transport / kitting"],
  [/\b(?:cut\w*|trim\w*|drill\w*)\b/i, "finishing", "Cutting / trimming"],
];
function dims(text: string): [number, number, number] | null {
  const m = text.match(/(\d+(?:\.\d+)?)\s*[x×*]\s*(\d+(?:\.\d+)?)(?:\s*[x×*]\s*(\d+(?:\.\d+)?))?\s*(mm|cm|m)\b/i);
  if (!m) return null;
  const k = m[4].toLowerCase() === "mm" ? .001 : m[4].toLowerCase() === "cm" ? .01 : 1;
  const a = Number(m[1]) * k, b = Number(m[2]) * k, c = m[3] ? Number(m[3]) * k : Math.min(a, b);
  // Length × width × height in the user's order → scene x, y(height), z.
  return [a, m[3] ? c : Math.min(a, b) / 4, b].map(n => Math.max(.01, Math.min(1.6, n))) as [number, number, number];
}
const clampSize = (s: number[]) => s.map(n => Math.max(.02, Math.min(1.6, Number(n) || .1))) as [number, number, number];
/** Brief (typed text or analysed media text) → the level scene spec both simulations are built from. */
export function levelJobSpec(brief: string): LevelJobSpec {
  const text = brief.trim();
  const hit = DETECT.find(([re]) => re.test(text));
  const family = hit?.[1] ?? "pick-place", f = FAMILIES[family];
  const plan = designAutomationLevels(text);
  const buildable = Boolean(hit) && text.split(/\s+/).length >= 2;
  const d = dims(text), kgM = text.match(/(\d+(?:\.\d+)?)\s*kg\b/i);
  let label = fact(f.wp[0], "assumed"), size = fact<[number, number, number]>(f.wp[1], "assumed");
  try {
    const pick = productFor(text);
    if (pick && pick.key !== "block") { const info = productInfo(pick); label = fact(String(info.label), "rule"); if (!d && Array.isArray(info.size)) size = fact(clampSize(info.size), "assumed"); }
  } catch { /* Item matching is optional; the family default still runs. */ }
  if (d) size = fact(d, "said");
  const kg = kgM ? fact(Number(kgM[1]), "said") : fact(f.wp[2], "assumed");
  const partM = text.match(/\b(\d+)\s+(?:small\s+|child\s+|loose\s+)?(?:child parts|parts|components|brackets|clips|nuts|studs|tabs|latches|stiffeners)\b(?!\s*(?:per|\/|an?\s+(?:hour|minute)))/i);
  const none = /\b(?:no|without)\s+(?:child parts|components|brackets|clips)\b/i.test(text);
  const parts = none ? fact(0, "said") : partM && f.process ? fact(Number(partM[1]), "said") : fact(f.process ? f.parts : 0, f.process ? "assumed" : "rule");
  const opM = f.opRe ? text.match(f.opRe) : null;
  const operations = opM ? fact(Number(opM[1]), "said") : fact(f.ops(parts.value), "assumed");
  const rateM = text.match(/(\d+(?:\.\d+)?)\s*(?:\/|per|a)\s*(min(?:ute)?|hour|hr|h)\b/i);
  const rate = rateM ? fact(`${rateM[1]} per ${rateM[2].startsWith("h") ? "hour" : "minute"}`, "said") : null;
  const machineTime = family === "machine-tending" ? fact(/injection/i.test(text) ? 25 : 20, "assumed") : family === "press-tending" ? fact(2.5, "assumed") : null;
  const variants = plan.variants.filter(v => v.operations.value != null).map(v => ({ name: String(v.name.value), operations: Number(v.operations.value) }));
  const big = Math.max(...size.value) > 1.2 || kg.value > 50;
  const procStation: StationKind = big ? "shuttle" : "turntable";
  const robots: SceneRobot[] = [];
  if (f.present) robots.push({ name: "Handler", role: "handler", tool: "handler", job: "Picks the workpiece from the infeed, holds and turns it to the process robot, unloads to the outfeed" });
  if (f.process && parts.value > 0) robots.push({ name: "Cobot", role: "placer", tool: "cobot", job: `Vision locate → pick → place ${parts.value} child part${parts.value === 1 ? "" : "s"} from kit trays` });
  robots.push({ name: f.robot, role: "process", tool: f.toolKind, job: f.label });
  const full: LevelSceneSpec = { level: "full", robots, station: "infeed-outfeed", operator: false, interlock: robots.length > 1,
    stationRule: fact(f.process ? (f.present ? "Infeed and outfeed conveyors; the handler presents the workpiece" : "Pallet conveyor stops the workpiece at the process point") : family === "palletizing" || family === "depalletizing" ? "Carton conveyor with automatic pallet change; no operator in the cycle" : family === "machine-tending" || family === "press-tending" ? "Raw-part infeed conveyor and finished-part outfeed; automatic door" : "Infeed conveyor and outfeed; no operator in the cycle", "rule") };
  const semiStation: StationKind = f.process || family === "inspection" ? procStation : "fixed";
  const semi: LevelSceneSpec = { level: "semi", robots: [{ name: f.robot, role: "process", tool: f.toolKind, job: f.label }], station: semiStation, operator: true, interlock: false,
    stationRule: fact(semiStation === "turntable" ? "Two-station 180° turntable with divider and positioner fixtures: the item fits (up to about 1.2 m and 50 kg)" : semiStation === "shuttle" ? "Shuttle table: the item is larger than about 1.2 m or 50 kg, too big for the turntable" : family === "machine-tending" || family === "press-tending" ? "Fixed load station: operator loads the fixture trolley behind a light curtain; robot tends the machine" : family === "palletizing" ? "Fixed pallet station: operator places the pallet base and removes full pallets behind a light curtain" : "Fixed load station with light-curtain handshake", "rule") };
  const confirm = [
    ...(size.how === "assumed" ? [`Workpiece size ${size.value.map(n => Math.round(n * 1000)).join(" × ")} mm (assumed)`] : []),
    ...(kg.how === "assumed" ? [`Workpiece mass ${kg.value} kg (assumed)`] : []),
    ...(parts.how === "assumed" && parts.value > 0 ? [`${parts.value} child part${parts.value === 1 ? "" : "s"} to place (assumed)`] : []),
    ...(operations.how === "assumed" ? [`${operations.value} ${f.opLabel} per cycle (assumed)`] : []),
    ...(machineTime ? [`Machine cycle ${machineTime.value} s (assumed)`] : []),
    ...(hit?.[2] ? [`${hit[2]} is simulated as the nearest family: ${f.label}`] : []),
  ];
  const questions = buildable ? [] : ["What should the robot do — for example welding, machine tending, palletizing, assembly, dispensing, inspection or packing?", "What is the item, its size and weight?", "How many parts or operations are in one cycle?"];
  return { brief: text, family, label: f.label, mappedFrom: hit?.[2] ?? null, buildable, questions, tool: fact(f.tool, "rule"), opLabel: f.opLabel, workpiece: { label, size, kg }, parts, partName: partM ? partM[0].replace(/^\d+\s+/, "") : "child parts", operations, machineTime, rate, variants, confirm, full, semi };
}
