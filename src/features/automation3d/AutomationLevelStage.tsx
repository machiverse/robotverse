import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { ArrowLeft, Camera, Pause, Play, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createSimulation, type Simulation } from "./robotSim.js";
import { createLevelScene } from "./levelScene";
import { LevelCycle } from "./levelSimulation";
import { weldRecipe, type WeldVariant } from "./levelWeldRecipe";
import type { AutomationLevel } from "./automationLevels";
export default function AutomationLevelStage({ initialLevel="semi" }: {initialLevel?:AutomationLevel}) {
  const [level,setLevel]=useState(initialLevel),[variant,setVariant]=useState<WeldVariant>("A");
  const [playing,setPlaying]=useState(true),[ready,setReady]=useState(false);
  const [state,setState]=useState<ReturnType<LevelCycle["snapshot"]>|null>(null);
  const host=useRef<HTMLDivElement>(null),sim=useRef<Simulation|null>(null),cycleRef=useRef<LevelCycle|null>(null);
  useEffect(()=>{
    if(!host.current)return;
    setReady(false);setState(null);setPlaying(true);
    const cycle=new LevelCycle(level,variant);cycleRef.current=cycle;
    const s=createSimulation({THREE,OrbitControls,RoomEnvironment,container:host.current,quality:"standard",extension:ctx=>createLevelScene(ctx,cycle),onStatus:status=>setReady(status==="ready")});sim.current=s;
    const phone=host.current.clientWidth<600;
    s.setCamera(phone?[5,5.5,7.6]:[4.3,3.6,5.6],[0,.8,0]);
    const timer=window.setInterval(()=>setState(cycle.snapshot()),200);
    if(import.meta.env.DEV)(host.current as HTMLDivElement & {__levelSimulation?:unknown}).__levelSimulation={snapshot:()=>cycle.snapshot(),sim:(seconds:number)=>{s.stepLevel(seconds);setState(cycle.snapshot());},pause:()=>{s.pause();setPlaying(false);}};
    return ()=>{window.clearInterval(timer);s.dispose();sim.current=null;};
  },[level,variant]);
  const parts=weldRecipe(variant),spots=parts.reduce((n,p)=>n+p.spots,0),measured=state?.last;
  return <section className="min-w-0 space-y-3 p-3" aria-label="Automation level simulation">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-base font-semibold">Multi-part spot welding · {level==="semi"?"Semi":"Full"} automation</h2>
      <Button variant="ghost" size="sm" onClick={()=>{window.location.hash="";}}><ArrowLeft className="mr-2 h-4 w-4"/>Cell Builder</Button>
    </div>
    <div className="flex flex-wrap gap-2">
      <div role="group" aria-label="Automation level">{(["full","semi"] as const).map(l=><Button key={l} size="sm" variant={level===l?"default":"outline"} aria-pressed={level===l} onClick={()=>{setLevel(l);window.history.replaceState(null,"",`#starter=multi-part-weld-${l}`);}}>{l==="full"?"Full":"Semi"} automation</Button>)}</div>
      <div role="group" aria-label="Variant">{(["A","B"] as const).map(v=><Button key={v} size="sm" variant={variant===v?"default":"outline"} aria-pressed={variant===v} onClick={()=>setVariant(v)}>Variant {v} · {v==="A"?"double":"single"} hole</Button>)}</div>
    </div>
    <p className="text-xs text-muted-foreground">Reference starter · sheet-metal box 660 × 458 × 165 mm · open top · {parts.length} child parts · {spots} spots</p>
    <div className="relative h-[60vh] min-h-[400px] max-h-[760px] overflow-hidden rounded-lg border border-border bg-muted">
      <div ref={host} data-level-stage className="absolute inset-0"/>
      {!ready&&<div className="absolute inset-0 grid place-items-center bg-background/90" role="status">Preparing cell…</div>}
      <div className="absolute left-2 top-2 flex gap-1"><Button size="icon" variant="secondary" aria-label={playing?"Pause simulation":"Play simulation"} onClick={()=>{if(playing)sim.current?.pause();else sim.current?.play();setPlaying(!playing);}}>{playing?<Pause className="h-4 w-4"/>:<Play className="h-4 w-4"/>}</Button><Button size="icon" variant="secondary" aria-label="Restart recipe" onClick={()=>setVariant(v=>v==="A"?"B":"A")}><RotateCcw className="h-4 w-4"/></Button><Button size="icon" variant="secondary" aria-label="Overview camera" onClick={()=>sim.current?.setCamera([4.3,3.6,5.6],[0,.8,0])}><Camera className="h-4 w-4"/></Button><Button size="sm" variant="secondary" onClick={()=>sim.current?.setCamera([.01,7,.01],[0,0,0])}>Top</Button></div>
      <div className="pointer-events-none absolute bottom-2 left-2 right-2 max-w-xl rounded-md border border-border bg-background/95 p-2 text-xs"><b>Robot:</b> {state?.beat??"Preparing"}{state?.part&&<> · {state.part}</>}<br/><b>{level==="semi"?"Operator":"Shared zone"}:</b> {level==="semi"?(state?.load??"Preparing"):state?.zoneOwner}<br/><b>Spots:</b> {state?.spots??0}/{spots} · <b>Station ready:</b> {state?.stationReady?"Yes":"No"} · <b>Live clearance:</b> {state?.liveGap==null?"Not measured":`${(state.liveGap*1000).toFixed(1)} mm`}</div>
    </div>
    <div className="border-y border-border py-3"><h3 className="text-sm font-semibold">Measured in this simulation · {state?.cycles??0} completed cycles</h3><dl className="mt-2 grid grid-cols-2 gap-3 text-xs md:grid-cols-6">
      {[["Cycle time",measured?`${measured.cycleTime.toFixed(2)} s`:"Not measured"],["Parts/hour",measured?measured.partsPerHour.toFixed(1):"Not measured"],["Spots done",measured?`${measured.spots}`:`${state?.spots??0} / ${spots}`],["Robot busy",measured?Object.entries(measured.busy).map(([r,p])=>`${r}: ${p.toFixed(1)}%`).join(" · "):"Not measured"],["Tightest clearance",measured?.tightest!=null?`${(measured.tightest*1000).toFixed(1)} mm`:"Not measured"],["Clashes",measured?`${measured.clashes}`:`${state?.clashes??0} current`]].map(([label,value])=><div key={label}><dt className="text-muted-foreground">{label}</dt><dd className="mt-1 break-words font-medium tabular-nums">{value}</dd></div>)}
    </dl><p className="mt-2 break-words text-xs text-muted-foreground">{measured?.pair??state?.pair} · Simulated timing, not a factory production or certified safety measurement.</p></div>
    <details className="text-xs"><summary className="cursor-pointer font-medium">Recipe and cell assumptions</summary><ul className="mt-2 grid gap-1 sm:grid-cols-2">{parts.map(p=><li key={p.id}>{p.name} · {p.spots} spot{p.spots===1?"":"s"}{p.after?" · after all inside clips":""}</li>)}</ul><p className="mt-3 text-muted-foreground">Nest positions, reach and beat timings are conceptual. Warm-start: the weld-side station contains a loaded box. Each measured cycle includes parallel operator loading, every weld and the 3-second index. Tool-to-workpiece contact is intentional; clearance watches the robot/tool against the divider and operator.</p></details>
  </section>;
}
