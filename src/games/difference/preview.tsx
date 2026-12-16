import { MiniChrome, MiniScore } from "@/components/ui/Mini";
import type { PreviewPanels } from "../ui-types";

export const differencePreview: PreviewPanels = (accent) => [
  <MiniChrome key="a" label="1 / 5" button="check">
    <svg className="absolute inset-x-4 top-12 h-[110px]" viewBox="0 0 200 110">
      <rect x="18" y="32" width="54" height="54" rx="4" fill={accent} />
      <rect className="pv" x="104" y="12" width="84" height="84" rx="5" fill="#f4f4f0" style={{ transformOrigin: "146px 54px", animation: "pv-breathe 3s ease-in-out infinite" }} />
    </svg>
    <div className="absolute inset-x-0 bottom-16 text-center font-display text-[34px] font-bold tracking-[-0.05em] tnum">
      <span className="text-white/45">+</span>140<span className="text-[18px] text-white/45">%</span>
    </div>
  </MiniChrome>,
  <MiniChrome key="b" label="1 / 5" button="arrow">
    <MiniScore value="8.62" line="Sharp eye for area." />
  </MiniChrome>,
  <MiniChrome key="c" label="reward" button={null}>
    <div className="absolute inset-x-4 top-12 text-[13px] font-semibold text-white/70">Unlocked with a 7-day streak.</div>
  </MiniChrome>,
];
