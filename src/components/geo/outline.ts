/** Signed shoelace area of an SVG path made of M/L/Z commands (the outlines from scripts/geo/shapes.mjs). */
export function pathArea(d: string): number {
  let total = 0;
  for (const ring of d.split(/[Mm]/).filter(Boolean)) {
    const pts = ring.replace(/[Zz]/g, "").split(/[Ll]/).map((p) => p.split(",").map(Number) as [number, number]).filter((p) => p.length === 2 && p.every(Number.isFinite));
    let s = 0;
    for (let i = 0; i < pts.length; i++) {
      const [x1, y1] = pts[i]!, [x2, y2] = pts[(i + 1) % pts.length]!;
      s += x1 * y2 - x2 * y1;
    }
    total += s / 2;
  }
  return Math.abs(total);
}

/** "1.8×", "12×", "0.35×". */
export function fmtRatio(r: number): string {
  return r >= 10 ? `${Math.round(r)}×` : r >= 1 ? `${r.toFixed(1).replace(/\.0$/, "")}×` : `${r.toPrecision(2)}×`;
}
