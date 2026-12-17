/**
 * Home preview for lean: two photo answer cards, the split under them and the handle that
 * leans toward the trusted answer. Panels: play, reveal, final.
 */
import { MiniChrome } from "@/components/ui/Mini";
import type { PreviewPanels } from "../ui-types";

// Pictures of the first daily's first question (cat vs elephant), from Wikimedia Commons.
const CAT = "https://upload.wikimedia.org/wikipedia/commons/thumb/2/25/Siam_lilacpoint.jpg/330px-Siam_lilacpoint.jpg";
const ELEPHANT = "https://upload.wikimedia.org/wikipedia/commons/thumb/3/37/African_Bush_Elephant.jpg/330px-African_Bush_Elephant.jpg";

function Photo({ src, dim = false, ring }: { src: string; dim?: boolean; ring?: string }) {
  return (
    <div className="relative h-full overflow-hidden rounded-xl bg-white/[0.06]" style={{ boxShadow: ring ? `0 0 0 2px ${ring}` : "inset 0 0 0 1px rgba(255,255,255,0.08)" }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="" aria-hidden loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={(e) => (e.currentTarget.style.display = "none")} className="absolute inset-0 h-full w-full object-cover" style={{ opacity: dim ? 0.45 : 1, filter: dim ? "saturate(.5)" : undefined }} />
    </div>
  );
}

function Split({ accent, at, animate = false }: { accent: string; at: number; animate?: boolean }) {
  // `at`: share of the right card, 0..100; the handle leans toward it.
  return (
    <div className="absolute inset-x-4 top-[170px] h-[16px]">
      <div className="absolute inset-x-0 top-1/2 h-[6px] -translate-y-1/2 rounded-full bg-white/10" />
      <span className="absolute left-1/2 top-1/2 h-[12px] w-[2px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/40" />
      <div className="pv absolute inset-y-0" style={{ left: `${Math.min(at, 50)}%`, width: `${Math.abs(at - 50)}%`, ["--dx" as string]: "0px", animation: animate ? "pv-fill 1.4s 0.2s both" : undefined, transformOrigin: at < 50 ? "right" : "left" }}>
        <span className="absolute inset-x-0 top-1/2 h-[6px] -translate-y-1/2 rounded-full" style={{ background: accent }} />
      </div>
      <span className="absolute top-1/2 h-[16px] w-[16px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow" style={{ left: `${at}%` }} />
    </div>
  );
}

const Num = ({ v, color = "#fff" }: { v: number; color?: string }) => <span className="font-display text-[26px] font-bold leading-none tracking-[-0.05em] tnum" style={{ color }}>{v}</span>;

export const leanPreview: PreviewPanels = (accent) => [
  <MiniChrome key="a" bg="#17120a">
    <div className="absolute inset-x-4 top-[22px] flex h-[104px] gap-2">
      <div className="pv basis-0" style={{ flexGrow: 1.14, animation: "pv-breathe 2.6s ease-in-out infinite" }}><Photo src={CAT} /></div>
      <div className="basis-0" style={{ flexGrow: 0.86 }}><Photo src={ELEPHANT} dim /></div>
    </div>
    <div className="absolute inset-x-5 top-[134px] flex items-baseline justify-between"><Num v={72} /><Num v={28} color="rgba(255,255,255,.6)" /></div>
    <Split accent={accent} at={28} animate />
  </MiniChrome>,
  <MiniChrome key="b" bg="#1b140b">
    <div className="absolute inset-x-4 top-[22px] flex h-[104px] gap-2">
      <div className="flex-1"><Photo src={CAT} dim /></div>
      <div className="flex-1"><Photo src={ELEPHANT} ring={accent} /></div>
    </div>
    <div className="absolute inset-x-5 top-[134px] flex items-baseline justify-between"><Num v={72} color="rgba(255,255,255,.35)" /><span className="pv" style={{ animation: "pv-pop .5s .3s both" }}><Num v={28} color={accent} /></span></div>
    <Split accent={accent} at={28} />
  </MiniChrome>,
  <MiniChrome key="c">
    <div className="absolute inset-x-5 bottom-8 top-10 flex items-end gap-2.5">
      {[0.72, 0.28, 0.9, 0.55, 1].map((h, i) => (
        <span key={i} className="pv flex-1 origin-bottom rounded-t-lg" style={{ height: `${h * 100}%`, background: accent, opacity: 0.45 + h * 0.55, animation: `pv-rise 0.8s ${i * 0.08}s both` }} />
      ))}
    </div>
  </MiniChrome>,
];
