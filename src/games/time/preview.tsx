import { MiniChrome, MiniScore } from "@/components/ui/Mini";
import type { PreviewPanels } from "../ui-types";

export function Rings({ accent, count = 9, spin = true, size = 220 }: { accent: string; count?: number; spin?: boolean; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="-110 -110 220 220" className={spin ? "pv" : ""} style={spin ? { animation: "pv-spin 18s linear infinite" } : undefined}>
      <defs>
        <linearGradient id={`rg-${accent.slice(1)}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8fb3ff" />
          <stop offset="1" stopColor={accent} />
        </linearGradient>
      </defs>
      {Array.from({ length: count }, (_, i) => {
        const r = 10 + i * 11;
        const off = Math.sin(i * 1.7) * (3 + i * 0.9);
        return <circle key={i} cx={off} cy={Math.cos(i * 1.3) * (2 + i * 0.6)} r={r} fill="none" stroke={`url(#rg-${accent.slice(1)})`} strokeWidth="1.4" opacity={0.85 - i * 0.05} />;
      })}
    </svg>
  );
}

export const timePreview: PreviewPanels = (accent) => [
  <MiniChrome key="a" label="1 / 5" bg="#050507">
    <div className="absolute inset-0 grid place-items-center">
      <Rings accent={accent} />
    </div>
    <span className="absolute inset-x-0 bottom-4 text-center text-[12px] font-medium text-white/60">feel the duration</span>
  </MiniChrome>,
  <MiniChrome key="b" label="2 / 5" button="arrow" bg="#0c0b14">
    <MiniScore value="9.58" line="So close it's spooky." />
    <div className="absolute inset-x-4 bottom-16 flex flex-col gap-2">
      {[["original", "82%", "#fff"], ["you", "86%", accent]].map(([l, w, c]) => (
        <div key={l}>
          <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-white/45">{l}</div>
          <div className="pv h-2 origin-left rounded-full" style={{ width: w, background: c, animation: "pv-fill 1.4s var(--ease-out) both" }} />
        </div>
      ))}
    </div>
  </MiniChrome>,
  <MiniChrome key="c" label="3 / 5" bg="#07070a">
    <div className="absolute inset-0 grid place-items-center">
      <div className="pv grid h-[120px] w-[120px] place-items-center rounded-full" style={{ background: `radial-gradient(circle, ${accent}55, transparent 70%)`, animation: "pv-breathe 3.2s ease-in-out infinite" }}>
        <div className="h-[84px] w-[84px] rounded-full border border-white/25 bg-white/5" />
      </div>
    </div>
    <span className="absolute inset-x-0 bottom-4 text-center text-[12px] font-medium text-white/60">hold</span>
  </MiniChrome>,
];
