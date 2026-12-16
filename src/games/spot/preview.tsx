import { MiniChrome, MiniScore } from "@/components/ui/Mini";
import type { PreviewPanels } from "../ui-types";

export function Crosshair({ size = 34, color = "#fff" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 34 34" fill="none" aria-hidden>
      <circle cx="17" cy="17" r="11" stroke={color} strokeWidth="2" />
      <path d="M17 1v7M17 26v7M1 17h7M26 17h7" stroke={color} strokeWidth="2" strokeLinecap="round" />
      <circle cx="17" cy="17" r="2" fill={color} />
    </svg>
  );
}

export const spotPreview: PreviewPanels = (accent) => [
  <MiniChrome key="a" label="2 / 5">
    <div className="absolute inset-x-4 bottom-4 top-10 rounded-2xl bg-white/[0.04]">
      <span className="pv absolute h-3 w-3 rounded-full" style={{ left: "62%", top: "34%", background: accent, boxShadow: `0 0 14px ${accent}`, animation: "pv-blink 2.4s ease-in-out infinite" }} />
    </div>
  </MiniChrome>,
  <MiniChrome key="b" label="2 / 5" button="check">
    <div className="absolute inset-x-4 bottom-16 top-10 rounded-2xl bg-white/[0.04]">
      <span className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: "58%", top: "40%" }}>
        <Crosshair />
      </span>
    </div>
  </MiniChrome>,
  <MiniChrome key="c" label="result" button="arrow" bg="#121212">
    <MiniScore value="9.40" line="2.1% off. Laser focus." />
    <svg className="absolute bottom-4 left-4 h-[90px] w-[150px]" viewBox="0 0 150 90">
      <rect width="150" height="90" rx="12" fill="rgba(255,255,255,0.04)" />
      <line x1="60" y1="40" x2="84" y2="52" stroke="#fff" strokeWidth="1.5" strokeDasharray="40" strokeDashoffset="40" className="pv" style={{ animation: "pv-dash 900ms 300ms var(--ease-out) forwards" }} />
      <circle cx="60" cy="40" r="5" fill={accent} />
      <circle cx="84" cy="52" r="6" fill="none" stroke="#fff" strokeWidth="2" />
    </svg>
  </MiniChrome>,
];
