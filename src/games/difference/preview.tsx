import { MiniChrome } from "@/components/ui/Mini";
import type { PreviewPanels } from "../ui-types";

// Size it up, pre-drawn so the home page does not load the outlines: a known phone stands on the
// ground, a tablet beside it grows and shrinks until it looks right.
const GROUND = 112;
const Phone = ({ x, h }: { x: number; h: number }) => <rect x={x} y={GROUND - h} width={h * 0.485} height={h} rx={h * 0.08} fill="#f4f4f0" />;

export const differencePreview: PreviewPanels = (accent) => [
  <MiniChrome key="a">
    <svg className="absolute inset-x-4 top-14 h-[130px]" viewBox="0 0 200 130">
      <line x1="10" x2="190" y1={GROUND} y2={GROUND} stroke="rgba(255,255,255,0.2)" strokeWidth="2" strokeLinecap="round" />
      <Phone x={38} h={46} />
      <g className="pv" style={{ transformOrigin: `128px ${GROUND}px`, animation: "pv-breathe 3s ease-in-out infinite" }}>
        <rect x={96} y={GROUND - 74} width={64} height={74} rx={6} fill={accent} />
      </g>
      <line x1="26" x2="26" y1={GROUND - 46} y2={GROUND} stroke="#f4f4f0" strokeWidth="2" opacity="0.6" />
    </svg>
  </MiniChrome>,
  <MiniChrome key="b">
    <svg className="absolute inset-x-4 top-14 h-[130px]" viewBox="0 0 200 130">
      <line x1="10" x2="190" y1={GROUND} y2={GROUND} stroke="rgba(255,255,255,0.2)" strokeWidth="2" strokeLinecap="round" />
      <Phone x={38} h={46} />
      <rect x={100} y={GROUND - 78} width={60} height={78} rx={6} fill={accent} />
      <rect x={96} y={GROUND - 92} width={70} height={92} rx={7} fill="none" stroke="#fff" strokeWidth="2" strokeDasharray="5 4" />
    </svg>
  </MiniChrome>,
  <MiniChrome key="c">
    <svg className="absolute inset-x-4 top-16 h-[120px]" viewBox="0 0 200 120">
      <line x1="10" x2="190" y1={GROUND - 4} y2={GROUND - 4} stroke="rgba(255,255,255,0.2)" strokeWidth="2" strokeLinecap="round" />
      <circle cx="62" cy={GROUND - 4 - 22} r="22" fill="#f4f4f0" />
      <circle cx="136" cy={GROUND - 4 - 40} r="40" fill={accent} />
    </svg>
  </MiniChrome>,
];
