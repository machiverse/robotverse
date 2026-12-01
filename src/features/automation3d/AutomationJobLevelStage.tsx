import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { ArrowLeft, Camera, Pause, Play, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createSimulation, type Simulation } from "./robotSim.js";
import { createJobLevelScene } from "./levelJobScene";
import { JobLevelCycle } from "./levelJobCycle";
import { levelJobSpec } from "./levelJobSpec";
import { saveJobLevelResult } from "./levelMeasurements";
import type { AutomationLevel, LevelFact } from "./automationLevels";

const SRC = { said: "your words", rule: "rule", assumed: "assumed" } as const;
const Tag = ({ f }: { f: LevelFact<unknown> }) => <span className="ml-1 inline-block border border-border px-1 text-[10px] text-muted-foreground">{SRC[f.how]}</span>;
export const jobLevelLink = (brief: string, level: AutomationLevel, variant = "") => `/automation-studio/build#describe=${encodeURIComponent(brief.trim())}&level=${level}${variant ? `&variant=${encodeURIComponent(variant)}` : ""}`;

/** Level-specific stage built from any description: questions first when vague, confirmations before building, then a measured cycle. */
export default function AutomationJobLevelStage({ brief, initialLevel = "full", initialVariant = "" }: { brief: string; initialLevel?: AutomationLevel; initialVariant?: string }) {
  const [text, setText] = useState(brief);
  const spec = useMemo(() => levelJobSpec(text), [text]);
  const [level, setLevel] = useState<AutomationLevel>(initialLevel);
  const [variant, setVariant] = useState(initialVariant || spec.variants[0]?.name || "");
  const [answers, setAnswers] = useState<string[]>([]);
  const [ok, setOk] = useState<boolean[]>([]);
  useEffect(() => setOk(spec.confirm.map(() => false)), [spec]);
  const confirmed = ok.length === spec.confirm.length && ok.every(Boolean);
  const [restart, setRestart] = useState(0), [playing, setPlaying] = useState(true), [ready, setReady] = useState(false);
  const [state, setState] = useState<ReturnType<JobLevelCycle["snapshot"]> | null>(null);
  const host = useRef<HTMLDivElement>(null), sim = useRef<Simulation | null>(null);
  const sync = (l: AutomationLevel, v: string, t = text) => window.history.replaceState(null, "", `#describe=${encodeURIComponent(t)}&level=${l}${v ? `&variant=${encodeURIComponent(v)}` : ""}`);
  const build = spec.buildable && confirmed;
  useEffect(() => {
    if (!build || !host.current) return;
    setReady(false); setState(null); setPlaying(true);
    const cycle = new JobLevelCycle(spec, level, variant);
    const s = createSimulation({ THREE, OrbitControls, RoomEnvironment, container: host.current, quality: "standard", extension: ctx => createJobLevelScene(ctx, cycle), onStatus: st => setReady(st === "ready") }); sim.current = s;
    const phone = host.current.clientWidth < 600;
    s.setCamera(phone ? [4.6, 4.6, 6.4] : [3.8, 3.2, 4.6], [0, .8, 0]);
    let recorded = 0;
    const publish = () => { const snap = cycle.snapshot(); setState(snap); if (snap.last && snap.cycles !== recorded) { recorded = snap.cycles; saveJobLevelResult(snap.last); } };
    const timer = window.setInterval(publish, 200);
    if (import.meta.env.DEV) (host.current as HTMLDivElement & { __levelSimulation?: unknown }).__levelSimulation = { snapshot: () => cycle.snapshot(), sim: (seconds: number) => { s.stepLevel(seconds); publish(); }, pause: () => { s.pause(); setPlaying(false); } };
    return () => { window.clearInterval(timer); s.dispose(); sim.current = null; };
  }, [build, spec, level, variant, restart]);
  const scene = spec[level], measured = state?.last;
  return <section className="min-w-0 space-y-3 p-3" aria-label="Automation level simulation">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="min-w-0 break-words text-base font-semibold">{spec.buildable ? spec.label : "Your job"} · {level === "semi" ? "Semi" : "Full"} automation</h2>
      <Button variant="ghost" size="sm" onClick={() => { window.location.hash = ""; }}><ArrowLeft className="mr-2 h-4 w-4" />Cell Builder</Button>
    </div>
    <p className="break-words text-xs text-muted-foreground">Simulated from your description: “{spec.brief}”</p>
    {!spec.buildable ? <div className="space-y-3 rounded-lg border border-border p-4" role="group" aria-label="Questions before building">
      <p className="text-sm">The process is not clear enough to build a cell yet. No unrelated cell is opened — please answer:</p>
      {spec.questions.map((q, i) => <label key={q} className="block text-xs"><span className="mb-1 block font-medium">{q}</span><Input value={answers[i] ?? ""} onChange={e => setAnswers(a => { const n = [...a]; n[i] = e.target.value; return n; })} /></label>)}
      <Button size="sm" disabled={!answers.some(a => a?.trim())} onClick={() => { const t = [text, ...answers.filter(a => a?.trim())].join(". "); setText(t); sync(level, variant, t); }}>Build with these answers</Button>
    </div> : <>
      <div className="flex flex-wrap gap-2">
        <div role="group" aria-label="Automation level" className="flex flex-wrap gap-1">{(["full", "semi"] as const).map(l => <Button key={l} size="sm" variant={level === l ? "default" : "outline"} aria-pressed={level === l} onClick={() => { setLevel(l); sync(l, variant); }}>{l === "full" ? "Full" : "Semi"} automation</Button>)}</div>
        {spec.variants.length > 1 && <div role="group" aria-label="Variant" className="flex flex-wrap gap-1">{spec.variants.map(v => <Button key={v.name} size="sm" variant={variant === v.name ? "default" : "outline"} aria-pressed={variant === v.name} onClick={() => { setVariant(v.name); sync(level, v.name); }}>{v.name} · {v.operations} {spec.opLabel}</Button>)}</div>}
      </div>
      <dl className="grid gap-2 text-xs sm:grid-cols-2 lg:grid-cols-4">
        <div><dt className="text-muted-foreground">Item</dt><dd className="break-words">{spec.workpiece.label.value}<Tag f={spec.workpiece.label} /> · {spec.workpiece.size.value.map(n => Math.round(n * 1000)).join(" × ")} mm<Tag f={spec.workpiece.size} /> · {spec.workpiece.kg.value} kg<Tag f={spec.workpiece.kg} /></dd></div>
        <div><dt className="text-muted-foreground">Process tool</dt><dd>{spec.tool.value}<Tag f={spec.tool} />{spec.mappedFrom && <span className="block text-muted-foreground">{spec.mappedFrom} simulated as the nearest family: {spec.label}</span>}</dd></div>
        <div><dt className="text-muted-foreground">Per cycle</dt><dd>{spec.parts.value > 0 && <>{spec.parts.value} child parts<Tag f={spec.parts} /> · </>}{state?.ops ?? spec.operations.value} {spec.opLabel}<Tag f={spec.operations} />{spec.machineTime && <> · machine {spec.machineTime.value} s<Tag f={spec.machineTime} /></>}{spec.rate && <> · target {spec.rate.value}<Tag f={spec.rate} /></>}</dd></div>
        <div><dt className="text-muted-foreground">Station</dt><dd className="break-words">{scene.stationRule.value}<Tag f={scene.stationRule} /></dd></div>
      </dl>
      <ul className="text-xs">{scene.robots.map(r => <li key={r.name} className="break-words"><b>{r.name}</b> · {r.job}</li>)}{scene.operator && <li><b>Operator</b> · loads/unloads behind a light curtain; “station ready” starts the robot</li>}</ul>
      {!confirmed ? <fieldset className="rounded-md border border-border p-3"><legend className="px-1 text-xs font-medium">Confirm before building</legend>
        {spec.confirm.map((c, i) => <label key={c} className="flex items-start gap-2 py-0.5 text-xs"><input type="checkbox" className="mt-0.5 h-3.5 w-3.5 accent-primary" checked={!!ok[i]} onChange={e => setOk(v => v.map((x, k) => k === i ? e.target.checked : x))} /><span>{c}</span></label>)}
        <p className="mt-2 text-[11px] text-muted-foreground">Change your description to replace an assumption with your own value.</p>
      </fieldset> : <>
        <div className="relative h-[60vh] min-h-[400px] max-h-[760px] overflow-hidden rounded-lg border border-border bg-muted">
          <div ref={host} data-level-stage data-scene-ready={ready ? "true" : undefined} className="absolute inset-0" />
          {!ready && <div className="absolute inset-0 grid place-items-center bg-background/90" role="status">Preparing cell…</div>}
          <div className="absolute left-2 top-2 flex gap-1"><Button size="icon" variant="secondary" aria-label={playing ? "Pause simulation" : "Play simulation"} onClick={() => { if (playing) sim.current?.pause(); else sim.current?.play(); setPlaying(!playing); }}>{playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}</Button><Button size="icon" variant="secondary" aria-label="Restart cycle" onClick={() => setRestart(n => n + 1)}><RotateCcw className="h-4 w-4" /></Button><Button size="icon" variant="secondary" aria-label="Overview camera" onClick={() => sim.current?.setCamera([3.8, 3.2, 4.6], [0, .8, 0])}><Camera className="h-4 w-4" /></Button><Button size="sm" variant="secondary" onClick={() => sim.current?.setCamera([.01, 7, .01], [0, 0, 0])}>Top</Button></div>
          <div className="pointer-events-none absolute bottom-2 left-2 right-2 max-w-xl rounded-md border border-border bg-background/95 p-2 text-xs"><b>{state?.robot || "Cell"}:</b> {state?.beat ?? "Preparing"}<br /><b>{scene.operator ? "Operator" : "Shared zone"}:</b> {scene.operator ? state?.load : state?.zoneOwner}<br /><b>{spec.opLabel}:</b> {state?.done ?? 0}/{state?.ops ?? spec.operations.value} · <b>Station ready:</b> {state?.stationReady ? "Yes" : "No"} · <b>Live clearance:</b> {state?.liveGap == null ? "Not measured" : `${(state.liveGap * 1000).toFixed(1)} mm`}</div>
        </div>
        <div className="border-y border-border py-3"><h3 className="text-sm font-semibold">Measured in this simulation · {state?.cycles ?? 0} completed cycles</h3><dl className="mt-2 grid grid-cols-2 gap-3 text-xs md:grid-cols-6">
          {[["Cycle time", measured ? `${measured.cycleTime.toFixed(2)} s` : "Not measured"], ["Parts/hour", measured ? measured.partsPerHour.toFixed(1) : "Not measured"], ["Operations done", measured ? `${measured.operations} ${spec.opLabel}` : `${state?.done ?? 0} / ${state?.ops ?? spec.operations.value}`], ["Robot busy", measured ? Object.entries(measured.busy).map(([r, p]) => `${r}: ${p.toFixed(1)}%`).join(" · ") || "—" : "Not measured"], ["Tightest clearance", measured?.tightest != null ? `${(measured.tightest * 1000).toFixed(1)} mm` : "Not measured"], ["Clashes", measured ? `${measured.clashes}` : `${state?.clashes ?? 0} current`]].map(([l, val]) => <div key={l}><dt className="text-muted-foreground">{l}</dt><dd className="mt-1 break-words font-medium tabular-nums">{val}</dd></div>)}
        </dl><p className="mt-2 break-words text-xs text-muted-foreground">{measured?.pair ?? state?.pair} · Schematic cell simulated from your description with rule-based beat timings — not a factory measurement, certified safety check or validated design.</p></div>
      </>}
    </>}
  </section>;
}
