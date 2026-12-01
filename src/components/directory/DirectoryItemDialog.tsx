import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import DatasheetButton from "./DatasheetButton";
import { directorySlug } from "@/lib/seo/seoText";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import ItemImage from "./ItemImage";
import RobotComponents from "./RobotComponents";
import { type CatalogItem, type CatalogKind, type Photo } from "./directoryTypes";
import DirectoryLeadButton from "./DirectoryLeadButton";
import Robot3DView from "./Robot3DView";

interface Props {
  kind: CatalogKind;
  item: CatalogItem | null;
  photo?: Photo;
  onOpenChange: (open: boolean) => void;
}

const row = (label: string, value: string | number | undefined, unit = "") =>
  value === undefined || value === "" ? null : (
    <div key={label} className="flex justify-between gap-4 border-b border-border/60 py-2 text-sm last:border-0">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-medium text-foreground">
        {typeof value === "number" ? value.toLocaleString("en-IN") : value}
        {unit && ` ${unit}`}
      </dd>
    </div>
  );

const KIND_TYPE = { robots: "robot", tools: "tool", axes: "axis" } as const;

const DirectoryItemDialog = ({ kind, item, photo, onOpenChange }: Props) => {
  const [show3d, setShow3d] = useState(false);
  useEffect(() => setShow3d(false), [item?.id]);
  if (!item) return <Dialog open={false} onOpenChange={onOpenChange} />;

  return (
    <Dialog open={!!item} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary" className="font-mono">
              {item.id}
            </Badge>
            {(item.t || item.c) && <Badge variant="outline">{item.t || item.c}</Badge>}
            {item.ap?.includes("Collaborative") && <Badge variant="outline">Cobot</Badge>}
          </div>
          <DialogTitle className="text-xl">{item.n}</DialogTitle>
          <DialogDescription>Brand: {item.b}</DialogDescription>
        </DialogHeader>

        <div className="grid gap-6 md:grid-cols-2">
          <figure>
            {kind === "robots" && (
              <div className="mb-2 inline-flex rounded-md border border-border p-0.5 text-xs" role="group" aria-label="Picture or 3D view">
                {([[false, "Photo"], [true, "3D view"]] as const).map(([on, label]) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => setShow3d(on)}
                    aria-pressed={show3d === on}
                    className={`rounded px-3 py-1 transition-colors ${show3d === on ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
            {kind === "robots" && show3d ? (
              <Robot3DView key={item.id} item={item} className="h-[22rem]" />
            ) : (
              <div className="h-64 overflow-hidden rounded-lg border border-border">
                <ItemImage key={item.id} kind={kind} item={item} photo={photo} large />
              </div>
            )}
          </figure>

          <dl>
            {row("RobotVerse ID", item.id)}
            {row("Brand", item.b)}
            {row("Model", item.m)}
            {row(kind === "robots" ? "Robot type" : "Category", item.t || item.c)}
            {row(kind === "tools" ? "Moving axes" : "Axes", item.a)}
            {row("Payload", item.p, "kg")}
            {row(kind === "axes" ? "Stroke / reach" : "Reach", item.r, "mm")}
            {row("Repeatability", item.e, "mm")}
            {row("Weight", item.w, "kg")}
          </dl>
        </div>

        {item.ap && item.ap.length > 0 && (
          <div>
            <h3 className="mb-2 text-sm font-semibold">Applications</h3>
            <div className="flex flex-wrap gap-1.5">
              {item.ap.map((a) => (
                <Badge key={a} variant="secondary" className="font-normal">
                  {a}
                </Badge>
              ))}
            </div>
          </div>
        )}

        {kind === "robots" && <RobotComponents robot={item} />}

        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          <Button variant="outline" asChild>
            <Link to={`/directory/${KIND_TYPE[kind]}/${directorySlug(item.n)}`}>Full specifications page</Link>
          </Button>
          <DirectoryLeadButton lead="enquiry" catalog={kind} item={item} label="Enquire about this" />
          <DatasheetButton kind={kind} item={item} />
        </div>

        <p className="text-xs text-muted-foreground">
          Specifications are indicative. Please confirm with the manufacturer before purchase.
        </p>
      </DialogContent>
    </Dialog>
  );
};

export default DirectoryItemDialog;
