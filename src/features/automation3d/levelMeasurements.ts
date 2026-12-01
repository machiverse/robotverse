import type { JobMeasurement } from "./levelJobCycle";
import type { AutomationLevel } from "./automationLevels";
import type { LevelMeasurement } from "./levelSimulation";
import type { WeldVariant } from "./levelWeldRecipe";
const KEY="rv-level-weld-measurements-v1";
const EVENT="rv-level-measured";
export type LevelResults=Partial<Record<`${AutomationLevel}-${WeldVariant}`,LevelMeasurement>>;
export function supportsLevelStarter(brief:string){
  return /\b(?:spot[- ]?weld\w*|weld\w*)\b/i.test(brief) && /\b(?:multi[- ]part|child parts|clips|brackets|latches|sheet[- ]metal box)\b/i.test(brief) && !/\b(?:mig|mag|tig|arc|laser)\b/i.test(brief);
}
function valid(m:LevelMeasurement){return m.source==="simulated"&&["semi","full"].includes(m.level)&&["A","B"].includes(m.variant)&&Number.isFinite(m.cycleTime)&&m.cycleTime>0&&m.cycles>0&&m.spots===(m.variant==="A"?45:42)&&Number.isFinite(m.partsPerHour)&&m.clashes>=0&&(m.tightest===null||Number.isFinite(m.tightest));}
export function readLevelResults():LevelResults{
  try{const parsed=JSON.parse(localStorage.getItem(KEY)??"{}");const result:LevelResults={};for(const value of Object.values(parsed)){if(value&&typeof value==="object"&&valid(value as LevelMeasurement)){const m=value as LevelMeasurement;result[`${m.level}-${m.variant}`]=m;}}return result;}catch{return {};}
}
export function saveLevelResult(measured:LevelMeasurement){
  if(!valid(measured))return;
  try{localStorage.setItem(KEY,JSON.stringify({...readLevelResults(),[`${measured.level}-${measured.variant}`]:measured}));window.dispatchEvent(new Event(EVENT));}catch{/* Private browsing still keeps the current stage measurement visible. */}
}
export function watchLevelResults(callback:()=>void){window.addEventListener(EVENT,callback);window.addEventListener("storage",callback);return()=>{window.removeEventListener(EVENT,callback);window.removeEventListener("storage",callback);};}
const JOB_KEY="rv-level-job-measurements-v1";
function validJob(m:JobMeasurement){return m&&m.source==="simulated"&&m.basis==="description"&&typeof m.key==="string"&&["semi","full"].includes(m.level)&&Number.isFinite(m.cycleTime)&&m.cycleTime>0&&m.cycles>0&&Number.isFinite(m.operations)&&m.clashes>=0;}
/** Results simulated from a user's description, keyed by brief hash, level and variant. */
export function readJobLevelResults():Record<string,JobMeasurement>{
  try{const parsed=JSON.parse(localStorage.getItem(JOB_KEY)??"{}");return Object.fromEntries(Object.entries(parsed).filter(([,m])=>validJob(m as JobMeasurement))) as Record<string,JobMeasurement>;}catch{return {};}
}
export function saveJobLevelResult(m:JobMeasurement){
  if(!validJob(m))return;
  try{const all={...readJobLevelResults(),[m.key]:m};const keys=Object.keys(all);if(keys.length>60)keys.slice(0,keys.length-60).forEach(k=>delete all[k]);localStorage.setItem(JOB_KEY,JSON.stringify(all));window.dispatchEvent(new Event(EVENT));}catch{/* The stage still shows the measurement. */}
}
