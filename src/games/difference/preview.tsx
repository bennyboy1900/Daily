import { MiniChrome, MiniScore } from "@/components/ui/Mini";
import type { PreviewPanels } from "../ui-types";

export const differencePreview: PreviewPanels = (accent) => [
  <MiniChrome key="a" label="1 / 5" button="check">
    <svg className="absolute inset-x-4 top-12 h-[110px]" viewBox="0 0 200 110">
      <rect x="18" y="32" width="54" height="54" rx="4" fill={accent} />
      <rect className="pv" x="104" y="12" width="84" height="84" rx="5" fill="#f4f4f0" style={{ transformOrigin: "146px 54px", animation: "pv-breathe 3s ease-in-out infinite" }} />
    </svg>
  </MiniChrome>,
  <MiniChrome key="b" label="1 / 5" button="arrow">
    <svg className="absolute inset-x-4 top-16 h-[130px]" viewBox="0 0 200 130">
      <rect x="40" y="10" width="120" height="120" rx="6" fill="#f4f4f0" opacity="0.18" stroke="#f4f4f0" strokeDasharray="5 4" />
      <rect x="52" y="22" width="96" height="96" rx="5" fill={accent} opacity="0.85" />
    </svg>
  </MiniChrome>,
  <MiniChrome key="c" label="reward" button={null}>
    <svg className="absolute inset-x-4 top-20 h-[110px]" viewBox="0 0 200 110">
      <circle cx="62" cy="62" r="34" fill={accent} />
      <rect x="112" y="22" width="76" height="76" rx="5" fill="#f4f4f0" />
    </svg>
  </MiniChrome>,
];
