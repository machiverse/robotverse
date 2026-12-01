import { semiWeldOrder, weldRecipe, type WeldPart, type WeldVariant } from "./levelWeldRecipe";
import type { AutomationLevel } from "./automationLevels";
export type V3 = [number, number, number];
export interface Capsule { a: V3; b: V3; r: number; name: string; owner: string }
export interface LevelMeasurement { level: AutomationLevel; variant: WeldVariant; cycleTime: number; partsPerHour: number; spots: number; busy: Record<string, number>; tightest: number | null; clashes: number; pair: string; cycles: number; source: "simulated" }
export interface Beat { action: string; duration: number; part?: WeldPart; spot?: number; busy: string[] }
const clamp = (n: number) => Math.max(0, Math.min(1, n));
const sub = (a: V3, b: V3): V3 => [a[0]-b[0], a[1]-b[1], a[2]-b[2]];
const dot = (a: V3, b: V3) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
/** Exact closest approach of finite segments, including degenerate segments. */
export function segmentDistance(p: V3, q: V3, r: V3, t: V3) {
  const d1=sub(q,p), d2=sub(t,r), v=sub(p,r), a=dot(d1,d1), e=dot(d2,d2), f=dot(d2,v);
  let s=0, u=0;
  if(a<=1e-12) u=e<=1e-12?0:clamp(f/e);
  else { const c=dot(d1,v); if(e<=1e-12) s=clamp(-c/a); else { const b=dot(d1,d2), den=a*e-b*b; s=den>1e-12?clamp((b*f-c*e)/den):0; u=(b*s+f)/e; if(u<0){u=0;s=clamp(-c/a);} else if(u>1){u=1;s=clamp((b-c)/a);} } }
  return Math.hypot(...p.map((n,i)=>n+d1[i]*s-r[i]-d2[i]*u));
}
export function capsuleClearance(capsules: Capsule[]) {
  let gap=Infinity, pair="";
  for(let i=0;i<capsules.length;i++) for(let j=i+1;j<capsules.length;j++) {
    const a=capsules[i], b=capsules[j]; if(a.owner===b.owner) continue;
    const d=segmentDistance(a.a,a.b,b.a,b.b)-a.r-b.r;
    if(d<gap){gap=d;pair=`${a.owner} ${a.name} ↔ ${b.owner} ${b.name}`;}
  }
  return {gap:Number.isFinite(gap)?gap:null,pair};
}
function semiBeats(parts: WeldPart[]): Beat[] {
  const beats: Beat[] = [{action:"Present left end",duration:1,busy:["Welder"]}];
  let wall="";
  for(const part of semiWeldOrder(parts)) {
    if(part.wall!==wall){beats.push({action:`Rotate to ${part.wall} wall`,duration:1.2,part,busy:["Welder"]});wall=part.wall;}
    if(part.after) beats.push({action:"Close dependent swing nest",duration:0.7,part,busy:[]});
    for(let spot=0;spot<part.spots;spot++) {
      beats.push({action:"Outside approach",duration:0.3,part,spot,busy:["Welder"]},{action:"Squeeze and weld",duration:0.45,part,spot,busy:["Welder"]},{action:"Retract gun",duration:0.25,part,spot,busy:["Welder"]});
    }
  }
  beats.push({action:"Home and dress tips",duration:2,busy:["Welder"]});
  return beats;
}
export function fullBeats(parts: WeldPart[]): Beat[] {
  const beats:Beat[]=[{action:"Pick inverted body with bottom vacuum",duration:2.5,busy:["Handler"]},{action:"Lift and hold body",duration:2,busy:["Handler"]}];
  for(const part of parts){
    beats.push({action:part.inside?"Roll inside face up 45°":"Present outside face level up",duration:1.2,part,busy:["Handler"]},
      {action:"Vision locate",duration:.6,part,busy:["Handler","Cobot"]},{action:"Pick from kit tray",duration:1.1,part,busy:["Handler","Cobot"]},
      {action:"Place self-locating part",duration:1.4,part,busy:["Handler","Cobot"]},{action:"Release and leave shared zone",duration:1.2,part,busy:["Handler","Cobot"]});
    for(let spot=0;spot<part.spots;spot++)beats.push({action:"Outside approach",duration:.3,part,spot,busy:["Handler","Welder"]},{action:"Squeeze and weld",duration:.45,part,spot,busy:["Handler","Welder"]},{action:"Retract gun",duration:.25,part,spot,busy:["Handler","Welder"]});
    beats.push({action:"Welder return home",duration:1,part,busy:["Handler","Welder"]});
  }
  beats.push({action:"Unload onto outfeed conveyor",duration:2.5,busy:["Handler"]},{action:"Release vacuum and return",duration:1.5,busy:["Handler"]});
  return beats;
}
export function operatorBeats(parts: WeldPart[]): Beat[] {
  return [{action:"Unload finished box",duration:2,busy:[]},{action:"Fetch body from stack",duration:2,busy:[]},{action:"Seat body on locating pins",duration:1.5,busy:[]},{action:"Close four toggle clamps",duration:1,busy:[]},...parts.map(part=>({action:`Load ${part.name}`,duration:1.2,part,busy:[]})),{action:"Two-hand station ready",duration:0.8,busy:[]},{action:"Operator clear",duration:0.7,busy:[]}];
}
export class LevelCycle {
  readonly parts: WeldPart[];
  readonly beats: Beat[];
  readonly load: Beat[];
  time=0; elapsed=0; cycles=0; spots=0; stepIndex=0; beatTime=0;
  busy: Record<string,number>={}; tightest:number|null=null; liveGap:number|null=null; pair=""; clashes=0; inClash=false;
  last:LevelMeasurement|null=null; paused=false; station=0; indexProgress=0;
  constructor(readonly level: AutomationLevel, readonly variant: WeldVariant) {
    this.parts=weldRecipe(variant); this.beats=level==="full"?fullBeats(this.parts):semiBeats(this.parts); this.load=operatorBeats(this.parts);
  }
  get beat(){return this.beats[this.stepIndex];}
  get progress(){return clamp(this.beatTime/this.beat.duration);}
  get loadDuration(){return this.load.reduce((n,b)=>n+b.duration,0);}
  get loadState(){let t=this.elapsed; for(let i=0;i<this.load.length;i++){const b=this.load[i];if(t<b.duration)return {beat:b,index:i,progress:clamp(t/b.duration),ready:false};t-=b.duration;}return {beat:this.load[this.load.length-1],index:this.load.length,progress:1,ready:true};}
  step(dt:number) {
    if(this.paused || dt<=0) return;
    let remaining=dt;
    while(remaining>1e-9){
      const beat=this.beat, d=Math.min(remaining,beat.duration-this.beatTime);
      this.time+=d;this.elapsed+=d;this.beatTime+=d;remaining-=d;
      beat.busy.forEach(r=>this.busy[r]=(this.busy[r]??0)+d);
      if(beat.action==="Index turntable 180°")this.indexProgress=this.progress;
      if(this.beatTime+1e-8>=beat.duration){
        if(beat.action==="Squeeze and weld")this.spots++;
        this.beatTime=0;this.stepIndex++;
        if(this.stepIndex===this.beats.length){
          if(this.level==="full") this.finish();
          else if(beat.action!=="Index turntable 180°") {
            const wait=Math.max(0,this.loadDuration-this.elapsed);
            if(wait>0)this.beats.push({action:"Wait for station ready",duration:wait,busy:[]});
            this.beats.push({action:"Index turntable 180°",duration:3,busy:[]});
          } else this.finish();
        }
      }
    }
  }
  private finish(){
    this.cycles++;
    this.last={level:this.level,variant:this.variant,cycleTime:this.elapsed,partsPerHour:3600/this.elapsed,spots:this.spots,busy:Object.fromEntries(Object.entries(this.busy).map(([r,t])=>[r,100*t/this.elapsed])),tightest:this.tightest,clashes:this.clashes,pair:this.pair,cycles:this.cycles,source:"simulated"};
    this.elapsed=0;this.spots=0;this.stepIndex=0;this.beatTime=0;this.busy={};this.tightest=null;this.clashes=0;this.inClash=false;this.indexProgress=0;this.station=1-this.station;
    const i=this.beats.findIndex(b=>b.action==="Wait for station ready"||b.action==="Index turntable 180°");if(i>=0)this.beats.splice(i);
  }
  observe(capsules:Capsule[]){const c=capsuleClearance(capsules);this.liveGap=c.gap;if(c.gap!==null&&(this.tightest===null||c.gap<this.tightest)){this.tightest=c.gap;this.pair=c.pair;}const clash=c.gap!==null&&c.gap<0;if(clash&&!this.inClash)this.clashes++;this.inClash=clash;}
  snapshot(){return {level:this.level,variant:this.variant,time:this.time,elapsed:this.elapsed,cycles:this.cycles,spots:this.spots,beat:this.beat.action,part:this.beat.part?.name,progress:this.progress,load:this.level==="semi"?this.loadState.beat.action:"No operator in cell",zoneOwner:/Vision|Pick from|Place self|Release and leave/.test(this.beat.action)?"Cobot":/Outside approach|Squeeze|Retract/.test(this.beat.action)?"Welder":"None",stationReady:this.loadState.ready,liveGap:this.liveGap,tightest:this.tightest,clashes:this.clashes,pair:this.pair,last:this.last};}
}
