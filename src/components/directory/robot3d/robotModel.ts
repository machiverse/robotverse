// Turns one Directory robot (type, axes, payload, reach) into the proportions of an
// illustrative 3D model. Nothing here is OEM CAD: every size is derived from the
// catalogue reach and payload, so all models in /public/directory/robots.json get a view.
import type { CatalogItem } from "../directoryTypes";

export type RobotFamily = "articulated" | "cobot" | "palletizer" | "scara" | "delta";

export interface RobotModel {
  family: RobotFamily;
  /** Reach in metres (estimated from payload when the catalogue has none). */
  reach: number;
  reachKnown: boolean;
  axes: number;
  /** Link thickness multiplier: heavier payloads and shorter arms are stockier. */
  bulk: number;
  body: string;
  trim: string;
}

/** Factory paint per brand as [body, trim]; same palette as the Automation Studio simulator. */
const BRAND_PAINT: [RegExp, string, string][] = [
  [/fanuc/i, "#f2c500", "#1f2937"],
  [/kuka/i, "#f07c00", "#2b2b2b"],
  [/abb/i, "#eceff2", "#e8631a"],
  [/yaskawa|motoman/i, "#2d6fd6", "#eceff2"],
  [/universal robots|\bur\d/i, "#d9dde2", "#3d8fd6"],
  [/doosan/i, "#f1f3f5", "#1b1f24"],
  [/kawasaki/i, "#e9e2c8", "#d65a1f"],
  [/nachi/i, "#8fa3b8", "#1f2937"],
  [/st[aä]ubli/i, "#f4b400", "#1f2937"],
  [/comau/i, "#1f5fb0", "#eceff2"],
  [/epson/i, "#eef1f5", "#1d4ed8"],
  [/denso/i, "#eef1f5", "#2b6cb0"],
  [/mitsubishi/i, "#eef1f5", "#c81e1e"],
  [/hyundai/i, "#1f5fb0", "#eceff2"],
];

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export const isCobot = (item: CatalogItem) => !!item.ap?.includes("Collaborative");

export function robotFamily(item: CatalogItem): RobotFamily {
  const type = (item.t || "").toLowerCase();
  if (type === "scara") return "scara";
  if (type === "delta") return "delta";
  if (type === "palletizing" || (item.a !== undefined && item.a <= 4)) return "palletizer";
  return isCobot(item) ? "cobot" : "articulated";
}

export function robotModel(item: CatalogItem): RobotModel {
  const family = robotFamily(item);
  const payload = Math.max(item.p ?? 5, 0.1);
  const reachKnown = !!item.r && item.r > 0;
  // No reach in the catalogue: a typical reach for the payload class keeps the model plausible.
  const reach = reachKnown ? (item.r as number) / 1000 : clamp(0.55 + 0.17 * Math.sqrt(payload), 0.4, 3.2);
  const bulk = clamp(0.756 + 0.11 * Math.log10(payload + 1), 0.72, 1.2) * clamp(1.35 - 0.14 * reach, 0.92, 1.3);
  const cobot = isCobot(item);
  const hit = BRAND_PAINT.find(([re]) => re.test(item.b || ""));
  const [body, trim] = hit ? [hit[1], hit[2]] : cobot ? ["#eef1f5", "#2f7de1"] : ["#f2b705", "#1f2937"];
  return { family, reach, reachKnown, axes: item.a ?? (family === "scara" || family === "palletizer" ? 4 : 6), bulk, body, trim };
}

export const FAMILY_LABEL: Record<RobotFamily, string> = {
  articulated: "Articulated arm",
  cobot: "Collaborative arm",
  palletizer: "Palletizing arm",
  scara: "SCARA",
  delta: "Delta / parallel",
};
