import { capsuleClearance, type Capsule } from "./levelSimulation";
import type { AutomationLevel } from "./automationLevels";
import type { LevelJobSpec, LevelSceneSpec } from "./levelJobSpec";

/** Where a beat sends its robot; the scene resolves each key to a world point. */
export type Target = "home" | "infeed" | "work" | "outfeed" | "tray" | "machine" | "reject" | "feeder" | "camera" | "pallet" | "case" | "hold";
export interface JobBeat { action: string; duration: number; robot?: string; target?: Target; op?: number; part?: number; path?: boolean; counts?: boolean; busy: string[]; carry?: "work" | "part" | "item" | null }
export interface JobMeasurement { key: string; level: AutomationLevel; variant: string; family: string; cycleTime: number; partsPerHour: number; operations: number; opLabel: string; busy: Record<string, number>; tightest: number | null; clashes: number; pair: string; cycles: number; source: "simulated"; basis: "description" }
const clamp = (n: number) => Math.max(0, Math.min(1, n));
const OP_TIME: Record<string, number> = { "spot-gun": .45, torch: 3, screwdriver: 1.6, nozzle: 5, spindle: 4, spray: 3, camera: 1.2 };
const OP_NAME: Record<string, string> = { "spot-gun": "Squeeze and weld", torch: "Weld seam", screwdriver: "Drive screw to torque", nozzle: "Dispense bead", spindle: "Finishing pass", spray: "Spray pass", camera: "Inspect" };
/** Short stable key so a result belongs to one brief, level and variant only. */
export function briefKey(brief: string) { let h = 2166136261; for (const c of brief.trim().toLowerCase()) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); }

export function robotBeats(spec: LevelJobSpec, scene: LevelSceneSpec, ops: number): JobBeat[] {
  const P = scene.robots.find(r => r.role === "process")!, H = scene.robots.find(r => r.role === "handler"), C = scene.robots.find(r => r.role === "placer");
  const p = P.name, b: JobBeat[] = [], full = scene.level === "full";
  const hold = H ? [H.name] : [];
  const fam = spec.family;
  if (["machine-tending", "press-tending"].includes(fam)) {
    const src: Target = full ? "infeed" : "tray", t = spec.machineTime!.value;
    b.push({ action: full ? "Pick raw part from infeed conveyor" : "Pick raw part from fixture trolley", duration: 1.6, robot: p, target: src, busy: [p], carry: null },
      { action: "Wait for machine done; door opens", duration: 1.5, robot: p, target: "home", busy: [p], carry: "item" },
      { action: "Unload finished part, load raw part", duration: 2.4, robot: p, target: "machine", busy: [p], carry: "item" },
      { action: "Workholding closes; retract; door closes", duration: 1.4, robot: p, target: "home", busy: [p], carry: "item" },
      { action: full ? "Place finished part on outfeed" : "Return finished part to trolley", duration: 1.6, robot: p, target: full ? "outfeed" : "tray", busy: [p], carry: "item" },
      { action: fam === "press-tending" ? "Press stroke" : "Machine cycle", duration: t, robot: p, target: "home", counts: true, busy: [], carry: null });
    return b;
  }
  if (["palletizing", "depalletizing", "case-packing", "pick-place", "inspection"].includes(fam)) {
    const dest: Target = fam === "case-packing" ? "case" : fam === "pick-place" || fam === "inspection" ? "outfeed" : "pallet";
    const [from, to]: Target[] = fam === "depalletizing" ? ["pallet", "infeed"] : ["infeed", dest];
    for (let i = 0; i < ops; i++) {
      b.push({ action: `Pick ${spec.workpiece.label.value.toLowerCase()} ${i + 1}`, duration: 1, robot: p, target: from, op: i, busy: [p], carry: null });
      if (fam === "inspection") b.push({ action: "Present to inspection camera", duration: 1.4, robot: p, target: "camera", op: i, counts: true, busy: [p], carry: "item" });
      b.push({ action: fam === "inspection" ? (i % 5 === 4 ? "Place in reject bin" : "Place on good outfeed") : `Place ${i + 1} in ${fam === "case-packing" ? "case" : fam === "depalletizing" ? "outfeed conveyor" : fam === "pick-place" ? "outfeed" : "layer pattern"}`, duration: 1.3, robot: p, target: fam === "inspection" && i % 5 === 4 ? "reject" : to, op: i, counts: fam !== "inspection", busy: [p], carry: "item" });
    }
    b.push({ action: "Return home", duration: 1, robot: p, target: "home", busy: [p], carry: null });
    if (fam === "palletizing" || fam === "depalletizing") b.push({ action: full ? "Automatic pallet change" : "Operator pallet change behind light curtain", duration: full ? 6 : 0, busy: [], carry: null });
    if (fam === "case-packing") b.push({ action: full ? "Case closes and leaves; next case erected" : "Operator closes case and places an empty one", duration: full ? 4 : 0, busy: [], carry: null });
    return b.filter(x => x.duration > 0);
  }
  if (full && H) b.push({ action: "Pick workpiece from infeed", duration: 2, robot: H.name, target: "infeed", busy: [H.name], carry: null }, { action: "Present workpiece at process point", duration: 1.8, robot: H.name, target: "hold", busy: [H.name], carry: "work" });
  else if (full) b.push({ action: "Pallet conveyor brings workpiece; locating pins up", duration: 2.4, busy: [], carry: null });
  if (full && C) for (let i = 0; i < spec.parts.value; i++) b.push(
    { action: `Vision locate part ${i + 1}`, duration: .6, robot: C.name, target: "tray", part: i, busy: [C.name, ...hold] },
    { action: `Pick part ${i + 1} from kit tray`, duration: 1, robot: C.name, target: "tray", part: i, busy: [C.name, ...hold] },
    { action: `Place part ${i + 1} on its locating features`, duration: 1.3, robot: C.name, target: "work", part: i, busy: [C.name, ...hold], carry: "part" },
    { action: "Release and leave shared zone", duration: 1, robot: C.name, target: "home", part: i, busy: [C.name, ...hold] });
  const opName = OP_NAME[P.tool] ?? "Process", opTime = OP_TIME[P.tool] ?? 2, path = ["torch", "nozzle", "spindle", "spray"].includes(P.tool);
  for (let i = 0; i < ops; i++) {
    if (P.tool === "screwdriver") b.push({ action: "Pick screw from feeder", duration: .7, robot: p, target: "feeder", op: i, busy: [p, ...hold] });
    b.push({ action: "Approach", duration: .5, robot: p, target: "work", op: i, busy: [p, ...hold] }, { action: opName, duration: opTime, robot: p, target: "work", op: i, path, counts: true, busy: [p, ...hold] }, { action: "Retract", duration: .3, robot: p, target: "work", op: i, busy: [p, ...hold] });
  }
  b.push({ action: P.tool === "spot-gun" ? "Home and dress tips" : P.tool === "torch" ? "Home and clean torch" : "Return home", duration: 1.2, robot: p, target: "home", busy: [p, ...hold] });
  if (full && H) b.push({ action: "Unload finished item to outfeed", duration: 2, robot: H.name, target: "outfeed", busy: [H.name], carry: "work" }, { action: "Release and return", duration: 1.2, robot: H.name, target: "home", busy: [H.name], carry: null });
  else if (full) b.push({ action: "Pins down; conveyor carries finished item out", duration: 2.4, busy: [], carry: null });
  return b;
}
export function operatorBeats(spec: LevelJobSpec, scene: LevelSceneSpec): JobBeat[] {
  if (!scene.operator) return [];
  const f = spec.family, w = spec.workpiece.label.value.toLowerCase();
  if (f === "machine-tending" || f === "press-tending") return [{ action: "Remove finished part from trolley", duration: 2, busy: [] }, { action: `Load raw ${w} on trolley nest`, duration: 2.5, busy: [] }, { action: "Press station ready", duration: .8, busy: [] }, { action: "Operator clear of light curtain", duration: .7, busy: [] }];
  if (f === "palletizing") return [{ action: "Remove full pallet with pallet truck", duration: 8, busy: [] }, { action: "Place empty pallet base", duration: 6, busy: [] }, { action: "Lay slip sheet", duration: 3, busy: [] }, { action: "Press station ready", duration: .8, busy: [] }];
  if (f === "depalletizing") return [{ action: "Remove empty pallet", duration: 6, busy: [] }, { action: "Bring full pallet in", duration: 8, busy: [] }, { action: "Press station ready", duration: .8, busy: [] }];
  if (f === "case-packing") return [{ action: "Remove packed case", duration: 2.5, busy: [] }, { action: "Erect and place empty case", duration: 5, busy: [] }, { action: "Press station ready", duration: .8, busy: [] }];
  if (f === "pick-place" || f === "inspection") return [{ action: `Place ${w} on infeed`, duration: 1.5, busy: [] }, { action: "Press station ready", duration: .6, busy: [] }];
  return [{ action: "Unload finished item", duration: 2, busy: [] }, { action: `Seat ${w} on locating pins`, duration: 1.8, busy: [] }, { action: "Close toggle clamps", duration: 1, busy: [] },
    ...Array.from({ length: spec.parts.value }, (_, i) => ({ action: `Load part ${i + 1} into its nest`, duration: 1.3, part: i, busy: [] })), { action: "Two-hand station ready", duration: .8, busy: [] }, { action: "Operator clear", duration: .7, busy: [] }];
}
/** One simulated cycle of a data-driven level scene; every number is measured from the clock and observed poses. */
export class JobLevelCycle {
  readonly scene: LevelSceneSpec; readonly ops: number; beats: JobBeat[]; readonly load: JobBeat[]; readonly key: string;
  time = 0; elapsed = 0; cycles = 0; done = 0; stepIndex = 0; beatTime = 0; station = 0; indexProgress = 0;
  busy: Record<string, number> = {}; tightest: number | null = null; liveGap: number | null = null; pair = ""; clashes = 0; inClash = false; last: JobMeasurement | null = null;
  private base: JobBeat[];
  constructor(readonly spec: LevelJobSpec, readonly level: AutomationLevel, readonly variant = "") {
    this.scene = spec[level]; this.ops = spec.variants.find(v => v.name === variant)?.operations ?? spec.operations.value;
    this.load = operatorBeats(spec, this.scene); this.key = `${briefKey(spec.brief)}-${level}-${variant || "-"}`;
    const robot = robotBeats(spec, this.scene, this.ops);
    // Fixed stations hand over sequentially: the robot waits for the operator's station-ready.
    this.base = this.scene.operator && this.scene.station === "fixed" ? [{ action: "Wait for station ready", duration: this.loadDuration, busy: [] }, { action: "Light curtain muted; robot zone active", duration: .5, busy: [] }, ...robot] : robot;
    this.beats = [...this.base];
  }
  get parallel() { return this.scene.operator && this.scene.station !== "fixed"; }
  get beat() { return this.beats[this.stepIndex]; }
  get progress() { return clamp(this.beatTime / this.beat.duration); }
  get loadDuration() { return this.load.reduce((n, b) => n + b.duration, 0); }
  get loadState() { let t = this.elapsed; for (let i = 0; i < this.load.length; i++) { const b = this.load[i]; if (t < b.duration) return { beat: b, index: i, progress: clamp(t / b.duration), ready: false }; t -= b.duration; } return { beat: this.load[this.load.length - 1], index: this.load.length, progress: 1, ready: true }; }
  get operating() { return this.scene.operator && (this.parallel || this.stepIndex === 0); }
  step(dt: number) {
    let remaining = dt;
    while (remaining > 1e-9) {
      const beat = this.beat, d = Math.min(remaining, beat.duration - this.beatTime);
      this.time += d; this.elapsed += d; this.beatTime += d; remaining -= d;
      beat.busy.forEach(r => this.busy[r] = (this.busy[r] ?? 0) + d);
      if (/^Index|^Shuttle/.test(beat.action)) this.indexProgress = this.progress;
      if (this.beatTime + 1e-8 >= beat.duration) {
        if (beat.counts) this.done++;
        this.beatTime = 0; this.stepIndex++;
        if (this.stepIndex === this.beats.length) {
          if (this.parallel && !/^Index|^Shuttle/.test(beat.action)) {
            const wait = Math.max(0, this.loadDuration - this.elapsed);
            if (wait > 0) this.beats.push({ action: "Wait for station ready", duration: wait, busy: [] });
            this.beats.push(this.scene.station === "turntable" ? { action: "Index turntable 180°", duration: 3, busy: [] } : { action: "Shuttle table changes over", duration: 4, busy: [] });
          } else this.finish();
        }
      }
    }
  }
  private finish() {
    this.cycles++;
    this.last = { key: this.key, level: this.level, variant: this.variant, family: this.spec.family, cycleTime: this.elapsed, partsPerHour: 3600 / this.elapsed, operations: this.done, opLabel: this.spec.opLabel, busy: Object.fromEntries(Object.entries(this.busy).map(([r, t]) => [r, 100 * t / this.elapsed])), tightest: this.tightest, clashes: this.clashes, pair: this.pair, cycles: this.cycles, source: "simulated", basis: "description" };
    this.elapsed = 0; this.done = 0; this.stepIndex = 0; this.beatTime = 0; this.busy = {}; this.tightest = null; this.clashes = 0; this.inClash = false; this.indexProgress = 0; this.station = 1 - this.station;
    this.beats = [...this.base];
  }
  observe(capsules: Capsule[]) { const c = capsuleClearance(capsules); this.liveGap = c.gap; if (c.gap !== null && (this.tightest === null || c.gap < this.tightest)) { this.tightest = c.gap; this.pair = c.pair; } const clash = c.gap !== null && c.gap < 0; if (clash && !this.inClash) this.clashes++; this.inClash = clash; }
  get zoneOwner() { const r = this.beat.robot; return this.scene.interlock ? (r && this.beat.target === "work" || this.beat.target === "hold" ? r : "None") : "Single robot"; }
  snapshot() { return { level: this.level, variant: this.variant, time: this.time, elapsed: this.elapsed, cycles: this.cycles, done: this.done, ops: this.ops, beat: this.beat.action, robot: this.beat.robot ?? "", progress: this.progress, load: this.scene.operator ? (this.operating ? this.loadState.beat.action : "Waiting outside light curtain") : "No operator in cell", zoneOwner: this.zoneOwner, stationReady: !this.scene.operator || this.loadState.ready, liveGap: this.liveGap, tightest: this.tightest, clashes: this.clashes, pair: this.pair, last: this.last }; }
}
