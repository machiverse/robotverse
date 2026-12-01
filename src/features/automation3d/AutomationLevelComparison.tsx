import { useMemo } from "react";
import { Box } from "lucide-react";
import { Button } from "@/components/ui/button";
import { designAutomationLevels, type LevelFact } from "./automationLevels";

const sourceLabel = { said: "your words", rule: "rule", assumed: "assumed" };
function Fact({ item }: { item: LevelFact<string | number | null> }) {
  return <span className="break-words">{item.value ?? "Not specified"} <span className="ml-1 inline-block border border-border px-1 text-[10px] text-muted-foreground">{sourceLabel[item.how]}</span></span>;
}

/** Measurements intentionally stay empty until the level-specific simulator is implemented. */
export default function AutomationLevelComparison({ brief, onAsk }: { brief: string; onAsk?: (question: string) => void }) {
  const plan = useMemo(() => designAutomationLevels(brief), [brief]);
  return (
    <section aria-label="Automation level: Full vs Semi" className="min-w-0 border-t border-border pt-5">
      <h2 className="text-base font-semibold">Automation level: Full vs Semi</h2>
      <p className="mt-1 text-xs text-muted-foreground"><Fact item={plan.process} /></p>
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
              {["Measured cycle", "Parts/hour", "Operations done", "Robot busy", "Tightest clearance", "Clashes"].map((label) => <div key={label}><dt className="text-muted-foreground">{label}</dt><dd>Not measured</dd></div>)}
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
            <Button variant="outline" disabled className="mt-4 h-auto min-w-fit whitespace-normal text-left text-xs">
              <Box className="mr-2 h-4 w-4 shrink-0" />Simulate {design.level === "full" ? "full" : "semi"} automation in 3D
            </Button>
            <p className="mt-2 text-xs text-muted-foreground">Level-specific simulation pending; existing Studio 3D remains available.</p>
          </article>
        ))}
      </div>
      {plan.variants.length > 0 && <div className="mt-4 text-xs"><h3 className="font-medium">One cell, separate recipes</h3><ul className="mt-2 space-y-2">{plan.variants.map((variant, i) => <li key={i}><Fact item={variant.name} /> — <Fact item={variant.recipe} /><br />Child parts: <Fact item={variant.childParts} /> · Operations: <Fact item={variant.operations} /></li>)}</ul></div>}
      <div className="mt-4 text-xs"><p className="font-medium">Recommended starting level: <Fact item={plan.recommended} /></p><p className="mt-1"><Fact item={plan.recommendationReason} /></p><ol className="mt-2 list-inside list-decimal space-y-1">{plan.upgradePath.map((item) => <li key={item.value}><Fact item={item} /></li>)}</ol></div>
      <details className="mt-4 border-t border-border pt-3 text-xs"><summary className="cursor-pointer font-medium">Engineering rules and open questions</summary><ul className="mt-3 space-y-2">{plan.rules.map((item) => <li key={item.value}><Fact item={item} /></li>)}</ul><h3 className="mt-4 font-medium">Questions for you</h3><ul className="mt-2 space-y-2">{plan.semi.openQuestions.map((q) => <li key={q}>{onAsk ? <Button variant="link" onClick={() => onAsk(q)} className="h-auto min-w-0 whitespace-normal p-0 text-left text-xs">{q}</Button> : q}</li>)}</ul></details>
    </section>
  );
}