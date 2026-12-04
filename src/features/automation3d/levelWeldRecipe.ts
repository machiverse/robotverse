/** Reference starter only; dimensions in metres, no supplier/item identifiers. */
export type WeldVariant = "A" | "B";
export type WeldWall = "left" | "rear" | "right" | "front";
export interface WeldPart { id: string; name: string; type: string; wall: WeldWall; inside: boolean; size: [number, number, number]; at: [number, number, number]; spots: number; after?: string }
export const WELD_BOX = { size: [0.660, 0.165, 0.458] as const, thickness: 0.002, openTop: true };
export function weldRecipe(variant: WeldVariant): WeldPart[] {
  const parts: WeldPart[] = [];
  const add = (type: string, name: string, wall: WeldWall, inside: boolean, count: number, spots: number, length: number, after?: string) => {
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0 : (i / (count - 1) - 0.5) * (wall === "left" || wall === "right" ? 0.28 : 0.48);
      const x = wall === "left" ? -0.328 : wall === "right" ? 0.328 : t;
      const z = wall === "rear" ? -0.227 : wall === "front" ? 0.227 : t;
      parts.push({ id: `${type}-${i}`, type, name: `${name}${count > 1 ? ` ${i + 1}` : ""}`, wall, inside, spots, size: [length, 0.045, 0.004], at: [x, type === "clip" ? 0.065 : 0.11, z], ...(after ? { after } : {}) });
    }
  };
  add("clip", "Small inside clip", "left", true, 3, 1, 0.025);
  add("clip", "Small inside clip", "right", true, 3, 1, 0.025);
  // Distinct IDs even when a type appears on two ends.
  parts.forEach((p, i) => p.id = `${p.type}-${i}`);
  add("rear-plate", "Inside rear plate · 200 mm", "rear", true, 2, 2, 0.2);
  add("corner", "Inside rear corner guard", "rear", true, 2, 2, 0.045);
  add("front-plate", "Inside front plate · 560 mm", "front", true, 1, 4, 0.56);
  add("latch-left", "Outside left end latch", "left", false, 1, 6, 0.09, "clip");
  add("latch-right", "Outside right end latch", "right", false, 1, 6, 0.09, "clip");
  add("hanger", "Outside rear hanger · 620 mm", "rear", false, 1, 4, 0.62);
  add("harness", "Outside front harness plate · 620 mm", "front", false, 1, 4, 0.62);
  add("omega", "Outside front omega plate", "front", false, variant === "A" ? 2 : 1, 2, 0.07);
  add("m5", "Outside front M5 plate", "front", false, variant === "A" ? 3 : 2, 1, 0.035);
  // Separate nests on crowded walls; real nest coordinates require tooling drawings.
  parts.forEach(p => { if (p.type === "corner") p.at[0] = p.id.endsWith("-0") ? -0.29 : 0.29; if (p.type === "harness" || p.type === "hanger") p.at[1] = 0.035; if (p.type === "omega") p.at[1] = 0.08; if (p.type === "m5") p.at[1] = 0.14; });
  return parts;
}
export function semiWeldOrder(parts: WeldPart[]) {
  const walls: WeldWall[] = ["left", "rear", "right", "front"];
  return [...parts.filter(p => p.type === "clip"), ...walls.flatMap(wall => parts.filter(p => p.wall === wall && p.type !== "clip"))];
}
export const LEVEL_STARTERS = [
  { id: "multi-part-weld-full", level: "full" as const, name: "Multi-part weld · Full", what: "Handler + vision placing + outside spot welding" },
  { id: "multi-part-weld-semi", level: "semi" as const, name: "Multi-part weld · Semi", what: "Operator loading + indexed spot welding" },
] as const;
