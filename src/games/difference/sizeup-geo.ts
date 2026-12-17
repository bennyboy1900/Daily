/** Client-safe geometry for "difference" v4: outlines only, never real sizes. */
import { SIZEUP_RINGS } from "./sizeup.data";
import type { SizeupItem } from "./sizeup-types";

type Pt = [number, number];

function builtin(icon: string): number[][] | null {
  if (icon === "circle") return [Array.from({ length: 72 }, (_, i) => [Math.cos((i / 72) * 2 * Math.PI), Math.sin((i / 72) * 2 * Math.PI)]).flat()];
  if (icon === "box") {
    // A shipping container seen from the side; the game adds a few ribs on top.
    return [[-1, -1, 1, -1, 1, 1, -1, 1]];
  }
  return null;
}

export interface SizeShape {
  /** Rings with the counted dimension = 1, x centred, y = 0 on the ground and negative upwards. */
  rings: Pt[][];
  /** Width and height in the same unit. */
  w: number;
  h: number;
}

const cache = new Map<string, SizeShape>();

/** The outline of an object, stretched to its real proportions and scaled so its counted measure is 1. */
export function sizeShape(o: Pick<SizeupItem, "icon" | "dim" | "ar" | "axis">): SizeShape {
  const key = `${o.icon}|${o.dim}|${o.ar ?? ""}|${o.axis ?? ""}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const flat = builtin(o.icon) ?? SIZEUP_RINGS[o.icon];
  if (!flat) throw new Error(`unknown outline ${o.icon}`);
  const raw = flat.map((r) => Array.from({ length: r.length / 2 }, (_, i) => [r[2 * i]!, r[2 * i + 1]!] as Pt));
  const all = raw.flat();
  const x0 = Math.min(...all.map((p) => p[0])), x1 = Math.max(...all.map((p) => p[0]));
  const y0 = Math.min(...all.map((p) => p[1])), y1 = Math.max(...all.map((p) => p[1]));
  const bw = x1 - x0, bh = y1 - y0;
  const sx = o.ar ? (o.ar * bh) / bw : 1;
  const W0 = bw * sx, H0 = bh;
  const axis = o.axis ?? (o.dim === "height" || o.dim === "diameter" ? "y" : "x");
  const L0 = axis === "y" ? H0 : W0;
  const cx = (x0 + x1) / 2;
  const shape: SizeShape = {
    rings: raw.map((r) => r.map(([x, y]) => [((x - cx) * sx) / L0, (y - y1) / L0] as Pt)),
    w: W0 / L0,
    h: H0 / L0,
  };
  cache.set(key, shape);
  return shape;
}

/** SVG path of a shape whose counted measure is `size` px, standing on (x, ground). */
export function sizePath(s: SizeShape, size: number, x: number, ground: number): string {
  return s.rings.map((r) => r.map(([px, py], i) => `${i ? "L" : "M"}${(x + px * size).toFixed(1)},${(ground + py * size).toFixed(1)}`).join("") + "Z").join("");
}

export const DIM_WORD: Record<SizeupItem["dim"], string> = { height: "height", length: "length", width: "width", diameter: "diameter" };

/** "24 cm", "4.28 m", "111 m", "2.6 cm". */
export function formatCm(cm: number): string {
  if (cm >= 1000) return `${cm >= 10000 ? Math.round(cm / 100) : (cm / 100).toFixed(1)} m`;
  if (cm >= 100) return `${(cm / 100).toFixed(2)} m`;
  if (cm >= 10) return `${cm >= 20 ? Math.round(cm) : cm.toFixed(1)} cm`;
  return `${cm.toFixed(1)} cm`;
}
