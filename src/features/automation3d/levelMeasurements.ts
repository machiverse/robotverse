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
