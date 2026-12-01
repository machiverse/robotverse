import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { readJobLevelResults, readLevelResults, supportsLevelStarter, watchLevelResults } from "./levelMeasurements";
import { levelJobSpec } from "./levelJobSpec";
import { briefKey } from "./levelJobCycle";
import type { WeldVariant } from "./levelWeldRecipe";
import { Box } from "lucide-react";
import { Button } from "@/components/ui/button";
import { designAutomationLevels, type LevelFact } from "./automationLevels";

const sourceLabel = { said: "your words", rule: "rule", assumed: "assumed" };
function Fact({ item }: { item: LevelFact<string | number | null> }) {
  return <span className="break-words">{item.value ?? "Not specified"} <span className="ml-1 inline-block border border-border px-1 text-[10px] text-muted-foreground">{sourceLabel[item.how]}</span></span>;
}

/** Only completed simulations (reference box, or the level scene built from this description) populate measurements. */
export default function AutomationLevelComparison({ brief, onAsk }: { brief: string; onAsk?: (question: string) => void }) {
  const navigate=useNavigate();
  const [results,setResults]=useState(readLevelResults),[variant,setVariant]=useState<WeldVariant>("A");
  const supported=supportsLevelStarter(brief);
  const [jobResults,setJobResults]=useState(readJobLevelResults);
  const job=useMemo(()=>levelJobSpec(brief),[brief]);
  const [jobVariant,setJobVariant]=useState("");
  useEffect(()=>setJobVariant(job.variants[0]?.name??""),[job]);
  useEffect(()=>watchLevelResults(()=>{setResults(readLevelResults());setJobResults(readJobLevelResults());}),[]);
  const plan = useMemo(() => designAutomationLevels(brief), [brief]);
  return (
    <section aria-label="Automation level: Full vs Semi" className="min-w-0 border-t border-border pt-5">
      <h2 className="text-base font-semibold">Automation level: Full vs Semi</h2>
      <p className="mt-1 text-xs text-muted-foreground"><Fact item={plan.process} /></p>
      {supported&&<div className="mt-3 flex flex-wrap items-center gap-2 text-xs"><span className="text-muted-foreground">Reference box simulation results:</span>{(["A","B"] as const).map(v=><Button key={v} size="sm" variant={variant===v?"default":"outline"} aria-pressed={variant===v} onClick={()=>setVariant(v)}>Variant {v}</Button>)}</div>}
      {!supported&&job.variants.length>1&&<div className="mt-3 flex flex-wrap items-center gap-2 text-xs"><span className="text-muted-foreground">Variant to simulate:</span>{job.variants.map(v=><Button key={v.name} size="sm" variant={jobVariant===v.name?"default":"outline"} aria-pressed={jobVariant===v.name} onClick={()=>setJobVariant(v.name)}>{v.name}</Button>)}</div>}
      <div className="mt-4 grid min-w-0 gap-4 md:grid-cols-2">
        {[plan.full, plan.semi].map((design) => (
          <article key={design.level} className="min-w-0 rounded-lg border border-border bg-card p-4">
            <h3 className="text-sm font-semibold">{design.level === "full" ? "Full automation" : "Semi automation"}</h3>
            <dl className="mt-3 space-y-2 text-xs">
              <div><dt className="text-muted-foreground">Robots</dt><dd><Fact item={{ value: design.robots.length, how: "rule" }} /></dd></div>
              <div><dt className="text-muted-foreground">Operators per shift</dt><dd><Fact item={design.operatorsPerShift} /></dd></div>
              <div><dt className="text-muted-foreground">Operator work</dt><dd><Fact item={design.operatorWork} /></dd></div>
              <div><dt className="text-muted-foreground">Relative cost band</dt><dd><Fact item={design.costBand} /></dd></div>
              <div><dt className="text-muted-foreground">Main risk</dt><dd><Fact item={design.mainRisk} /></dd></div>
            </dl>
            <dl className="mt-3 grid grid-cols-2 gap-2 border-y border-border py-3 text-xs">
              {(() => {const r=supported?results[`${design.level}-${variant}`]:undefined;const jm=!supported?jobResults[`${briefKey(job.brief)}-${design.level}-${jobVariant||"-"}`]:undefined;const m=r??jm;const ops=r?`${r.spots} spots`:jm?`${jm.operations} ${jm.opLabel}`:"";return [["Measured cycle",m?`${m.cycleTime.toFixed(2)} s`:"Not measured"],["Parts/hour",m?m.partsPerHour.toFixed(1):"Not measured"],["Operations done",m?ops:"Not measured"],["Robot busy",m?Object.entries(m.busy).map(([r,p])=>`${r} ${p.toFixed(1)}%`).join(" · "):"Not measured"],["Tightest clearance",m?.tightest!=null?`${(m.tightest*1000).toFixed(1)} mm`:"Not measured"],["Clashes",m?`${m.clashes}`:"Not measured"]].map(([label,value])=><div key={label}><dt className="text-muted-foreground">{label}</dt><dd className="break-words">{value}</dd></div>);})()}
            </dl>
            <ul className="mt-3 space-y-2 text-xs">
              {design.robots.map((robot) => <li key={robot.role}><b className="capitalize">{robot.role}</b>: <Fact item={robot.job} /><br /><span className="text-muted-foreground">Tool: </span><Fact item={robot.tool} /></li>)}
              {design.simplifications.map((item) => <li key={item.value}><Fact item={item} /></li>)}
            </ul>
            <details className="mt-4 border-t border-border pt-3 text-xs">
              <summary className="cursor-pointer font-medium">Fixtures, stations and sequence</summary>
              <h4 className="mt-3 font-medium">Part holding</h4>
              <ul className="mt-2 space-y-2">{design.parts.map((part, i) => <li key={i}><Fact item={part.name} /> · Count: <Fact item={part.count} /><br /><Fact item={part.holding} /></li>)}</ul>
              <h4 className="mt-3 font-medium">Stations</h4>
              <ul className="mt-2 space-y-2">{design.stations.map((item) => <li key={item.value}><Fact item={item} /></li>)}</ul>
              <h4 className="mt-3 font-medium">Sequence</h4>
              <ol className="mt-2 list-inside list-decimal space-y-2">{design.sequence.map((item, i) => <li key={i}><Fact item={item} /></li>)}</ol>
              <h4 className="mt-3 font-medium">Interlocks</h4>
              <ul className="mt-2 space-y-2">{design.interlocks.map((item) => <li key={item.value}><Fact item={item} /></li>)}</ul>
              <h4 className="mt-3 font-medium">Assumptions</h4>
              <ul className="mt-2 space-y-2">{design.assumptions.map((item) => <li key={item.value}><Fact item={item} /></li>)}</ul>
            </details>
            <Button variant="outline" disabled={!supported&&!job.buildable} onClick={()=>navigate(supported?`/automation-studio/build#starter=multi-part-weld-${design.level}&variant=${variant}`:`/automation-studio/build#describe=${encodeURIComponent(job.brief)}&level=${design.level}${jobVariant?`&variant=${encodeURIComponent(jobVariant)}`:""}`)} className="mt-4 h-auto min-w-fit whitespace-normal text-left text-xs">
              <Box className="mr-2 h-4 w-4 shrink-0" />Simulate {design.level === "full" ? "full" : "semi"} automation in 3D
            </Button>
            <p className="mt-2 text-xs text-muted-foreground">{supported?"Reference box · opens the 660 × 458 × 165 mm reference box, not a reconstruction of your job. Results are local simulated cycles, not factory measurements.":job.buildable?`Simulated from your description · ${job[design.level].robots.length} robot${job[design.level].robots.length===1?"":"s"}, ${job[design.level].stationRule.value.toLowerCase()}${job.mappedFrom?` · ${job.mappedFrom} shown as ${job.label.toLowerCase()}`:""}. Schematic cell; results are local simulated cycles, not factory measurements.`:`Not enough detail to build a cell: ${job.questions[0]}`}</p>
          </article>
        ))}
      </div>
      {plan.variants.length > 0 && <div className="mt-4 text-xs"><h3 className="font-medium">One cell, separate recipes</h3><ul className="mt-2 space-y-2">{plan.variants.map((variant, i) => <li key={i}><Fact item={variant.name} /> — <Fact item={variant.recipe} /><br />Child parts: <Fact item={variant.childParts} /> · Operations: <Fact item={variant.operations} /></li>)}</ul></div>}
      <div className="mt-4 text-xs"><p className="font-medium">Recommended starting level: <Fact item={plan.recommended} /></p><p className="mt-1"><Fact item={plan.recommendationReason} /></p><ol className="mt-2 list-inside list-decimal space-y-1">{plan.upgradePath.map((item) => <li key={item.value}><Fact item={item} /></li>)}</ol></div>
      <details className="mt-4 border-t border-border pt-3 text-xs"><summary className="cursor-pointer font-medium">Engineering rules and open questions</summary><ul className="mt-3 space-y-2">{plan.rules.map((item) => <li key={item.value}><Fact item={item} /></li>)}</ul><h3 className="mt-4 font-medium">Questions for you</h3><ul className="mt-2 space-y-2">{plan.semi.openQuestions.map((q) => <li key={q}>{onAsk ? <Button variant="link" onClick={() => onAsk(q)} className="h-auto min-w-0 whitespace-normal p-0 text-left text-xs">{q}</Button> : q}</li>)}</ul></details>
    </section>
  );
}