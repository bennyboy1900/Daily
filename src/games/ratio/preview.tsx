import { MiniChrome } from "@/components/ui/Mini";
import type { PreviewPanels } from "../ui-types";

export const ratioPreview: PreviewPanels = (accent) => [
  <MiniChrome key="a" label="2 / 5">
    <svg className="absolute left-1/2 top-[54%] h-[150px] w-[150px] -translate-x-1/2 -translate-y-1/2" viewBox="-50 -50 100 100">
      <circle r="46" fill="#3a3a3a" />
      <path d="M0 0 L0 -46 A46 46 0 0 1 43.7 14.2 Z" fill={accent} />
    </svg>
  </MiniChrome>,
  <MiniChrome key="b" label="3 / 5" button="check">
    <svg className="absolute left-5 top-11 h-[96px] w-[96px]" viewBox="0 0 100 100">
      <rect width="100" height="100" rx="6" fill="#3a3a3a" />
      <path d="M0 0 H72 L18 100 H0 Z" fill={accent} />
    </svg>
    <div className="absolute right-5 top-14 font-display text-[44px] font-bold leading-none tracking-[-0.05em] tnum">
      42<span className="text-[24px] text-white/50">%</span>
    </div>
    <div className="absolute inset-x-5 bottom-20 h-2.5 rounded-full bg-white/15">
      <span className="absolute top-1/2 h-6 w-6 -translate-y-1/2 rounded-full bg-white shadow-md" style={{ left: "calc(42% - 12px)" }} />
    </div>
  </MiniChrome>,
  <MiniChrome key="c" label="community" button="arrow" bg="#121212">
    <div className="absolute inset-x-4 top-10 font-display text-[26px] font-bold tracking-[-0.04em]">
      38.4<span className="text-white/40">% actual</span>
    </div>
    <div className="absolute inset-x-4 bottom-16 flex h-[90px] items-end gap-[3px]">
      {[1, 1, 3, 5, 9, 12, 8, 4, 2, 1, 1].map((v, i) => (
        <span key={i} className="pv flex-1 origin-bottom rounded-[3px]" style={{ height: `${(v / 12) * 100}%`, background: i === 5 ? accent : "rgba(255,255,255,0.35)", animation: `pv-grow 700ms ${i * 45}ms var(--ease-out) both` }} />
      ))}
    </div>
  </MiniChrome>,
];
