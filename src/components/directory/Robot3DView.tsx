import { Component, lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Box, Loader2 } from "lucide-react";
import type { CatalogItem } from "./directoryTypes";
import { FAMILY_LABEL, robotModel } from "./robot3d/robotModel";
import type { RobotView } from "./robot3d/Robot3DScene";

// three.js loads only when a 3D view is actually on screen, so the Directory lists stay light.
const Robot3DScene = lazy(() => import("./robot3d/Robot3DScene"));

const VIEWS: [RobotView, string][] = [
  ["iso", "3D"],
  ["front", "Front"],
  ["side", "Side"],
  ["top", "Top"],
];

const webglOk = () => {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
};

class SceneBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

const Notice = ({ children }: { children: ReactNode }) => (
  <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-6 text-center text-sm text-muted-foreground">
    <Box className="h-6 w-6" />
    {children}
  </div>
);

/** Interactive 3D view of a Directory robot, built from its catalogue type, reach and payload. */
export default function Robot3DView({ item, className = "" }: { item: CatalogItem; className?: string }) {
  const model = useMemo(() => robotModel(item), [item]);
  const [view, setView] = useState<RobotView>("iso");
  const [showReach, setShowReach] = useState(false);
  const [touched, setTouched] = useState(false);
  const [near, setNear] = useState(false);
  const [supported] = useState(webglOk);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setView("iso");
    setTouched(false);
  }, [item.id]);

  // Mount the canvas when it scrolls near the viewport, and drop it again far away to free the GPU.
  useEffect(() => {
    const el = box.current;
    if (!el || typeof IntersectionObserver === "undefined") return setNear(true);
    const io = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { rootMargin: "300px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const calm = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const reachLabel = model.family === "delta" ? "Working diameter" : "Reach";
  const loading = (
    <div className="flex h-full w-full items-center justify-center gap-2 text-sm text-muted-foreground">
      <Loader2 className="h-4 w-4 animate-spin" /> Loading 3D view…
    </div>
  );

  return (
    <div className={`flex flex-col ${className}`}>
      <div ref={box} className="relative min-h-0 flex-1 overflow-hidden rounded-lg bg-gradient-to-b from-muted/20 to-muted/60" aria-label={`3D view of the ${item.n}`} role="img">
        {!supported ? (
          <Notice>3D view needs WebGL, which this browser has turned off.</Notice>
        ) : near ? (
          <SceneBoundary fallback={<Notice>The 3D view could not start on this device.</Notice>}>
            <Suspense fallback={loading}>
              <Robot3DScene model={model} view={view} showReach={showReach} spin={!touched && !calm} onInteract={() => setTouched(true)} />
            </Suspense>
          </SceneBoundary>
        ) : (
          loading
        )}
        <div className="pointer-events-none absolute left-2 top-2 rounded-md bg-background/85 px-2 py-1 text-[11px] leading-tight text-muted-foreground shadow-sm">
          <span className="font-medium text-foreground">{FAMILY_LABEL[model.family]}</span>
          {" · "}
          {model.axes} axes
          <br />
          {reachLabel} {model.reachKnown ? `${Math.round(model.reach * 1000).toLocaleString("en-IN")} mm` : "not listed"}
          {item.p ? ` · ${item.p.toLocaleString("en-IN")} kg` : ""}
        </div>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        {VIEWS.map(([v, label]) => (
          <button
            key={v}
            type="button"
            onClick={() => {
              setView(v);
              setTouched(true);
            }}
            aria-pressed={view === v}
            className={`rounded-md border px-2.5 py-1 text-xs transition-colors ${view === v ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background hover:bg-muted"}`}
          >
            {label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setShowReach((s) => !s)}
          aria-pressed={showReach}
          className={`rounded-md border px-2.5 py-1 text-xs transition-colors ${showReach ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background hover:bg-muted"}`}
        >
          {model.family === "delta" ? "Work area" : "Reach circle"}
        </button>
      </div>
      <p className="mt-1.5 text-[11px] leading-snug text-muted-foreground">
        Illustrative model generated from the listed type, reach and payload. Drag to rotate, scroll to zoom. Not manufacturer CAD.
      </p>
    </div>
  );
}
