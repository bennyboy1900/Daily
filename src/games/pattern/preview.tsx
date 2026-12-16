import { MiniChrome, MiniScore } from "@/components/ui/Mini";
import { mixOklab, oklabCss, oklch } from "@/lib/color";
import type { PreviewPanels } from "../ui-types";

function grid(n: number, h0: number, spread: number) {
  const tl = oklch(0.85, 0.12, h0), tr = oklch(0.72, 0.14, h0 + spread);
  const bl = oklch(0.6, 0.15, h0 - spread * 0.6), br = oklch(0.45, 0.13, h0 + spread * 1.5);
  const out: string[] = [];
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const u = x / (n - 1), v = y / (n - 1);
      out.push(oklabCss(mixOklab(mixOklab(tl, tr, u), mixOklab(bl, br, u), v)));
    }
  return out;
}

export function TileGrid({ colors, n, gap = 5, swap }: { colors: string[]; n: number; gap?: number; swap?: [number, number] }) {
  return (
    <div className="grid h-full w-full" style={{ gridTemplateColumns: `repeat(${n}, 1fr)`, gridTemplateRows: `repeat(${n}, 1fr)`, gap }}>
      {colors.map((c, i) => {
        const isA = swap && i === swap[0], isB = swap && i === swap[1];
        const dx = swap ? (swap[1] % n) - (swap[0] % n) : 0;
        const dy = swap ? Math.floor(swap[1] / n) - Math.floor(swap[0] / n) : 0;
        return (
          <span
            key={i}
            className={isA || isB ? "pv" : ""}
            style={{
              background: c,
              borderRadius: 7,
              ["--sx" as string]: `calc(${dx} * (100% + ${gap}px))`,
              ["--sy" as string]: `calc(${dy} * (100% + ${gap}px))`,
              animation: isA ? "pv-swap-a 4s var(--ease-in-out) infinite" : isB ? "pv-swap-b 4s var(--ease-in-out) infinite" : undefined,
              position: "relative",
              zIndex: isA || isB ? 2 : 1,
            }}
          />
        );
      })}
    </div>
  );
}

const A = grid(5, 300, 70);
// Pre-swap two tiles so the animation restores them.
const swappedA = A.slice();
[swappedA[7], swappedA[17]] = [swappedA[17] as string, swappedA[7] as string];

const BY_LEVEL = {
  easy: { n: 4, swap: [5, 10] as [number, number], colors: grid(4, 160, 80) },
  normal: { n: 5, swap: [7, 17] as [number, number], colors: A },
  hard: { n: 7, swap: [9, 31] as [number, number], colors: grid(7, 20, 120) },
};
for (const k of ["easy", "hard"] as const) {
  const g = BY_LEVEL[k];
  g.colors = g.colors.slice();
  [g.colors[g.swap[0]], g.colors[g.swap[1]]] = [g.colors[g.swap[1]] as string, g.colors[g.swap[0]] as string];
}
BY_LEVEL.normal.colors = swappedA;

export const patternPreview: PreviewPanels = (_accent, level = "normal") => [
  <MiniChrome key="a" label={`${BY_LEVEL[level].n}×${BY_LEVEL[level].n}`} brand={false}>
    <div className="absolute inset-x-0 bottom-3.5 top-10 flex justify-center">
      <div className="aspect-square h-full">
        <TileGrid key={level} colors={BY_LEVEL[level].colors} n={BY_LEVEL[level].n} gap={BY_LEVEL[level].n > 5 ? 3 : 5} swap={BY_LEVEL[level].swap} />
      </div>
    </div>
  </MiniChrome>,
  <MiniChrome key="b" label="2 / 5" brand={false}>
    <div className="absolute inset-x-3.5 bottom-3.5 top-10">
      <TileGrid colors={grid(4, 120, 90)} n={4} gap={6} />
    </div>
  </MiniChrome>,
  <MiniChrome key="c" label="3 / 5" button="arrow" bg="#141414">
    <MiniScore value="9.12" line="Solved in 6.4s, 2 moves." />
    <div className="absolute bottom-4 left-4 h-[86px] w-[86px] opacity-90">
      <TileGrid colors={grid(4, 30, 80)} n={4} gap={3} />
    </div>
  </MiniChrome>,
];
