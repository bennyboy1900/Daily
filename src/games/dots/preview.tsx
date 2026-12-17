import { MiniChrome } from "@/components/ui/Mini";
import { createRng } from "@/lib/rng";
import type { PreviewPanels } from "../ui-types";
import { placeDots } from "./core";

const FIELD = placeDots(createRng("preview-dots"), 46, "clusters", false);
const BY_LEVEL = {
  easy: placeDots(createRng("preview-dots-easy"), 22, "scatter", false),
  normal: FIELD,
  hard: placeDots(createRng("preview-dots-hard"), 84, "mixed", true),
};

export function DotField({ dots, color, pop = false }: { dots: [number, number, number][]; color: string; pop?: boolean }) {
  return (
    <svg viewBox="0 0 100 100" className="h-full w-full">
      {dots.map(([x, y, r], i) => (
        <circle
          key={i}
          cx={x * 100}
          cy={y * 100}
          r={r * 100}
          fill={color}
          className={pop ? "pv" : ""}
          style={pop ? { transformOrigin: `${x * 100}px ${y * 100}px`, animation: `pv-pop 600ms ${i * 18}ms var(--ease-out) both` } : undefined}
        />
      ))}
    </svg>
  );
}

const HIST = [1, 2, 4, 7, 11, 9, 6, 3, 2, 1];

export const dotsPreview: PreviewPanels = (accent, level = "normal") => [
  <MiniChrome key="a" label="1 / 5">
    <div className="absolute inset-x-4 bottom-4 top-10">
      <DotField key={level} dots={BY_LEVEL[level]} color="#f4f4f0" pop />
    </div>
  </MiniChrome>,
  <MiniChrome key="b" label="1 / 5" button="check">
    <div className="absolute inset-x-4 bottom-4 top-10 opacity-90">
      <DotField dots={BY_LEVEL.normal} color={accent} />
    </div>
  </MiniChrome>,
  <MiniChrome key="c" label="community" button="arrow" bg="#121212">
    <div className="absolute inset-x-4 bottom-10 flex h-[150px] items-end gap-[3px]">
      {HIST.map((v, i) => (
        <span key={i} className="pv flex-1 origin-bottom rounded-[3px]" style={{ height: `${(v / 11) * 100}%`, background: i === 4 ? accent : "rgba(255,255,255,0.35)", animation: `pv-grow 700ms ${i * 50}ms var(--ease-out) both` }} />
      ))}
    </div>
  </MiniChrome>,
];
