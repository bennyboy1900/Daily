/**
 * Preview stacks for the trivia and data games. Every panel is a clearly labelled demo:
 * illustrative shapes and numbers, never a real daily task or a community result.
 */
import { MiniChrome, MiniScore } from "@/components/ui/Mini";
import type { PreviewPanels } from "./ui-types";

const DEMO = "demo";

function Ruler({ accent, knob = 46 }: { accent: string; knob?: number }) {
  return (
    <div className="absolute inset-y-10 left-3 w-[30px]">
      {Array.from({ length: 17 }, (_, i) => (
        <span key={i} className="absolute left-0 h-px bg-white/40" style={{ top: `${(i / 16) * 100}%`, width: i % 4 === 0 ? 18 : 9 }} />
      ))}
      <span className="pv absolute left-0 h-[26px] w-[26px] -translate-y-1/2 rounded-full bg-white shadow-lg" style={{ top: `${knob}%`, animation: "pv-slide-b 5s ease-in-out infinite", boxShadow: `0 0 0 4px ${accent}55` }} />
    </div>
  );
}

function Digits({ text, size = 22 }: { text: string; size?: number }) {
  return (
    <div className="flex gap-[3px]">
      {text.split("").map((ch, i) =>
        /\d/.test(ch) ? (
          <span key={i} className="grid place-items-center rounded-[5px] bg-white/10 font-display font-bold tnum" style={{ width: size * 0.72, height: size * 1.25, fontSize: size }}>{ch}</span>
        ) : (
          <span key={i} className="self-end font-display font-bold text-white/60" style={{ fontSize: size }}>{ch}</span>
        ),
      )}
    </div>
  );
}

function Poster({ accent, title, sub }: { accent: string; title: string; sub: string }) {
  return (
    <div className="absolute inset-x-3 top-10 h-[120px] overflow-hidden rounded-xl" style={{ background: `radial-gradient(120% 90% at 70% 20%, ${accent}66, transparent 60%), linear-gradient(160deg,#1c2433,#0c0f16)` }}>
      <div className="absolute inset-0 opacity-40" style={{ backgroundImage: "repeating-linear-gradient(135deg, rgba(255,255,255,0.06) 0 2px, transparent 2px 10px)" }} />
      <span className="absolute bottom-2 left-3 font-display text-[15px] font-bold leading-tight">{title}<br /><span className="text-[11px] font-semibold text-white/55">{sub}</span></span>
    </div>
  );
}

function Final({ total, accent }: { total: string; accent: string }) {
  return (
    <MiniChrome label="your day" button={null}>
      <div className="absolute inset-x-4 top-10 font-display text-[30px] font-bold tracking-[-0.04em] tnum">{total}<span className="text-white/40">/50</span></div>
      <div className="absolute inset-x-4 bottom-5 flex flex-col gap-1.5">
        {[0.82, 0.55, 0.94, 0.38, 0.7].map((w, i) => (
          <div key={i} className="h-[22px] overflow-hidden rounded-md bg-white/[0.07]">
            <span className="pv block h-full origin-left rounded-md" style={{ width: `${w * 100}%`, background: accent, opacity: 0.55 + w * 0.45, animation: `pv-fill 0.9s ${i * 0.08}s both` }} />
          </div>
        ))}
      </div>
    </MiniChrome>
  );
}

const money = (variant: "price" | "auction"): PreviewPanels => (accent) => [
  <MiniChrome key="a" label={DEMO} button="check" bg="#0f1219">
    <Poster accent={accent} title={variant === "price" ? "Demo item" : "Demo lot 42"} sub={variant === "price" ? "price in its own year" : "hammer price · demo house"} />
    <Ruler accent={accent} />
    <div className="absolute left-12 top-[172px] text-[10px] font-semibold uppercase tracking-wider text-white/45">your guess</div>
    <div className="absolute left-12 top-[188px]"><Digits text="$3,640" size={18} /></div>
  </MiniChrome>,
  <MiniChrome key="b" label={DEMO} button="arrow" bg="#10151f">
    <MiniScore value="8.12" line="Within a factor of 1.3." />
    <div className="absolute inset-x-4 bottom-16 h-[10px] rounded-full bg-white/10">
      <span className="absolute -top-1 h-[18px] w-[3px] rounded bg-white" style={{ left: "58%" }} />
      <span className="absolute -top-1 h-[18px] w-[3px] rounded" style={{ left: "66%", background: accent }} />
    </div>
    <div className="absolute inset-x-4 bottom-10 flex justify-between text-[10px] text-white/40"><span>$10k</span><span>$10M</span></div>
  </MiniChrome>,
  <Final key="c" total="37.4" accent={accent} />,
];

export const pricePreview = money("price");
export const auctionPreview = money("auction");

export const matchPreview: PreviewPanels = (accent) => [
  <MiniChrome key="a" label={DEMO} button="check" bg="#14101a">
    <div className="absolute inset-x-3 top-10 flex flex-col gap-1.5">
      {["Fact one", "Fact two", "Fact three"].map((f, i) => (
        <div key={f} className="flex h-[30px] items-center justify-between rounded-lg bg-white/[0.06] px-2 text-[11px] text-white/75">
          {f}
          <span className="grid h-[22px] w-[44px] place-items-center rounded-md border border-dashed border-white/20 text-[11px] font-bold tnum">
            {i === 0 && <span className="pv rounded px-1" style={{ background: "#22c55e", color: "#07140b", animation: "pv-pop 0.5s 0.4s both" }}>1969</span>}
          </span>
        </div>
      ))}
    </div>
    <div className="absolute inset-x-3 bottom-14 flex flex-wrap gap-1.5">
      {["42%", "8,849", "1.4B", "206"].map((n, i) => (
        <span key={n} className="rounded-md px-2 py-1 font-display text-[12px] font-bold tnum" style={{ background: i === 1 ? accent : "rgba(255,255,255,0.1)", color: i === 1 ? "#1a0610" : "#fff" }}>{n}</span>
      ))}
    </div>
  </MiniChrome>,
  <MiniChrome key="b" label={DEMO} button="arrow" bg="#1a1220">
    <MiniScore value="42.5" line="4 of 5 facts placed." />
    <div className="absolute inset-x-4 bottom-14 flex gap-2">
      {[1, 1, 0, 1, 1].map((ok, i) => <span key={i} className="h-3 flex-1 rounded-full" style={{ background: ok ? "#34d399" : "rgba(255,255,255,0.18)" }} />)}
    </div>
  </MiniChrome>,
  <Final key="c" total="42.5" accent={accent} />,
];

export const whenPreview: PreviewPanels = (accent) => [
  <MiniChrome key="a" label={DEMO} button="check" bg="#120f1c">
    <p className="absolute inset-x-4 top-11 text-[13px] font-semibold leading-snug text-white/85">When did this demo event happen?</p>
    <div className="absolute inset-x-4 top-[104px]"><Digits text="1969" size={28} /></div>
    <div className="absolute inset-x-0 bottom-14 h-[44px] overflow-hidden">
      <div className="pv absolute inset-y-0 left-0 flex w-[400px] items-end gap-[9px]" style={{ animation: "pv-move-x 6s ease-in-out infinite", ["--dx" as string]: "-120px" }}>
        {Array.from({ length: 40 }, (_, i) => <span key={i} className="w-px shrink-0 bg-white/40" style={{ height: i % 5 === 0 ? 28 : 12 }} />)}
      </div>
      <span className="absolute inset-y-0 left-1/2 w-[2px]" style={{ background: accent }} />
    </div>
  </MiniChrome>,
  <MiniChrome key="b" label={DEMO} button="arrow" bg="#16122a">
    <MiniScore value="9.10" line="One year off." />
  </MiniChrome>,
  <Final key="c" total="39.8" accent={accent} />,
];

export const higherPreview: PreviewPanels = (accent) => [
  <MiniChrome key="a" label={DEMO} button="check" bg="#1a0f13">
    <p className="absolute inset-x-4 top-10 text-[12px] font-semibold text-white/70">Which is higher?</p>
    <div className="absolute inset-x-3 top-[64px] grid grid-cols-2 gap-2">
      {["Demo A", "Demo B"].map((n, i) => (
        <div key={n} className="pv grid h-[110px] place-items-center rounded-xl font-display text-[15px] font-bold" style={{ background: i === 1 ? accent : "rgba(255,255,255,0.08)", color: i === 1 ? "#2a0710" : "#fff", animation: i === 1 ? "pv-breathe 2.4s ease-in-out infinite" : undefined }}>{n}</div>
      ))}
    </div>
    <p className="absolute inset-x-4 bottom-16 text-[11px] text-white/50">about <b className="text-white">2.5×</b> higher</p>
  </MiniChrome>,
  <MiniChrome key="b" label={DEMO} button="arrow" bg="#22101a">
    <MiniScore value="8.90" line="Right pick, close ratio." />
  </MiniChrome>,
  <Final key="c" total="36.1" accent={accent} />,
];

export const orderPreview: PreviewPanels = (accent) => [
  <MiniChrome key="a" label={DEMO} button="check" bg="#1a130d">
    <div className="absolute inset-x-3 top-10 flex flex-col gap-1.5">
      {["Demo item C", "Demo item A", "Demo item D", "Demo item B"].map((n, i) => (
        <div key={n} className="pv flex h-[34px] items-center gap-2 rounded-lg bg-white/[0.07] px-2 text-[12px] font-semibold" style={i < 2 ? { ["--sx" as string]: "0px", ["--sy" as string]: "40px", animation: `${i === 0 ? "pv-swap-a" : "pv-swap-b"} 4s ease-in-out infinite` } : undefined}>
          <span className="text-white/30">⋮⋮</span>{n}
          <span className="ml-auto h-2 w-2 rounded-full" style={{ background: accent, opacity: 0.4 + i * 0.2 }} />
        </div>
      ))}
    </div>
  </MiniChrome>,
  <MiniChrome key="b" label={DEMO} button="arrow" bg="#21160c">
    <MiniScore value="7.36" line="5 of 6 pairs in order." />
  </MiniChrome>,
  <Final key="c" total="34.0" accent={accent} />,
];

export const trendPreview: PreviewPanels = (accent) => [
  <MiniChrome key="a" label={DEMO} button="check" bg="#0b161a">
    <svg className="absolute inset-x-3 top-12 h-[150px] w-[194px]" viewBox="0 0 194 150" fill="none">
      <path d="M0 120 L40 110 L70 96" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" />
      <path className="pv" d="M70 96 C 100 80, 120 70, 140 50 S 180 30, 194 24" stroke={accent} strokeWidth="2.5" strokeDasharray="200" strokeDashoffset="200" strokeLinecap="round" style={{ animation: "pv-dash 2.4s ease-out infinite" }} />
      <line x1="70" y1="0" x2="70" y2="150" stroke="rgba(255,255,255,0.2)" strokeDasharray="3 4" />
    </svg>
    <p className="absolute bottom-16 left-4 text-[11px] text-white/50">draw what came next</p>
  </MiniChrome>,
  <MiniChrome key="b" label={DEMO} button="arrow" bg="#0d1b20">
    <MiniScore value="7.80" line="Shape right, a bit too steep." />
  </MiniChrome>,
  <Final key="c" total="35.6" accent={accent} />,
];

export const barsPreview: PreviewPanels = (accent) => [
  <MiniChrome key="a" label={DEMO} button="check" bg="#10111f">
    <div className="absolute inset-x-5 bottom-16 top-12 flex items-end gap-3">
      {[0.7, 0.45, 0.85, 0.3].map((h, i) => (
        <div key={i} className="relative flex-1 rounded-t-md" style={{ height: `${h * 100}%`, background: i === 0 ? "rgba(255,255,255,0.35)" : accent, opacity: i === 0 ? 1 : 0.6 + i * 0.12 }}>
          {i === 2 && <span className="pv absolute -top-2 left-1/2 h-4 w-4 -translate-x-1/2 rounded-full bg-white" style={{ animation: "pv-breathe 1.8s ease-in-out infinite" }} />}
        </div>
      ))}
    </div>
  </MiniChrome>,
  <MiniChrome key="b" label={DEMO} button="arrow" bg="#141530">
    <MiniScore value="8.04" line="Bars mostly in proportion." />
  </MiniChrome>,
  <Final key="c" total="38.2" accent={accent} />,
];

export const slicePreview: PreviewPanels = (accent) => [
  <MiniChrome key="a" label={DEMO} button="check" bg="#1c120e">
    <svg className="pv absolute left-1/2 top-[54px] h-[140px] w-[140px] -translate-x-1/2" viewBox="0 0 42 42" style={{ animation: "pv-spin 18s linear infinite" }}>
      {[[40, accent], [25, "#fbbf24"], [20, "#60a5fa"], [15, "#a78bfa"]].reduce<{ off: number; els: React.ReactNode[] }>((acc, [p, c], i) => {
        acc.els.push(<circle key={i} r="15.9" cx="21" cy="21" fill="none" stroke={c as string} strokeWidth="6" strokeDasharray={`${p} ${100 - (p as number)}`} strokeDashoffset={25 - acc.off} />);
        acc.off += p as number;
        return acc;
      }, { off: 0, els: [] }).els}
    </svg>
    <p className="absolute inset-x-0 bottom-16 text-center text-[11px] text-white/50">always 100%</p>
  </MiniChrome>,
  <MiniChrome key="b" label={DEMO} button="arrow" bg="#24140f">
    <MiniScore value="8.60" line="Only 7 points misplaced." />
  </MiniChrome>,
  <Final key="c" total="40.3" accent={accent} />,
];

export const percentPreview: PreviewPanels = (accent) => [
  <MiniChrome key="a" label={DEMO} button="check" bg="#0d1a12">
    <svg className="absolute left-1/2 top-[64px] h-[100px] w-[180px] -translate-x-1/2" viewBox="0 0 180 100" fill="none">
      <path d="M10 90 A80 80 0 0 1 170 90" stroke="rgba(255,255,255,0.12)" strokeWidth="14" strokeLinecap="round" />
      <path className="pv" d="M10 90 A80 80 0 0 1 170 90" stroke={accent} strokeWidth="14" strokeLinecap="round" strokeDasharray="252" strokeDashoffset="90" style={{ animation: "pv-breathe 3s ease-in-out infinite", transformOrigin: "90px 90px" }} />
    </svg>
    <div className="absolute inset-x-0 top-[150px] text-center font-display text-[34px] font-bold tnum">64%</div>
  </MiniChrome>,
  <MiniChrome key="b" label={DEMO} button="arrow" bg="#102016">
    <MiniScore value="9.30" line="Two points off." />
  </MiniChrome>,
  <Final key="c" total="41.0" accent={accent} />,
];

export const rangePreview: PreviewPanels = (accent) => [
  <MiniChrome key="a" label={DEMO} button="check" bg="#1a0f1c">
    <div className="absolute inset-x-5 top-[120px] h-[8px] rounded-full bg-white/10">
      <span className="pv absolute inset-y-0 rounded-full" style={{ left: "32%", width: "26%", background: accent, animation: "pv-breathe 2.6s ease-in-out infinite" }} />
      <span className="absolute -top-[7px] h-[22px] w-[22px] rounded-full bg-white" style={{ left: "calc(32% - 11px)" }} />
      <span className="absolute -top-[7px] h-[22px] w-[22px] rounded-full bg-white" style={{ left: "calc(58% - 11px)" }} />
    </div>
    <p className="absolute inset-x-5 top-[150px] text-[11px] text-white/50">narrow and right pays most</p>
  </MiniChrome>,
  <MiniChrome key="b" label={DEMO} button="arrow" bg="#231226">
    <MiniScore value="7.90" line="Inside your range." />
  </MiniChrome>,
  <Final key="c" total="33.7" accent={accent} />,
];

export const pyramidPreview: PreviewPanels = (accent) => [
  <MiniChrome key="a" label={DEMO} button="check" bg="#1a170c">
    <div className="absolute inset-x-6 top-11 flex h-[130px] flex-col-reverse gap-[2px]">
      {[0.9, 0.95, 0.92, 0.85, 0.78, 0.66, 0.52, 0.38, 0.22, 0.1].map((w, i) => (
        <div key={i} className="flex flex-1 gap-[2px]">
          <div className="flex flex-1 justify-end"><span className="pv h-full origin-right rounded-l-sm bg-sky-300" style={{ width: `${w * 100}%`, animation: `pv-fill 0.7s ${i * 0.04}s both` }} /></div>
          <div className="flex flex-1"><span className="pv h-full origin-left rounded-r-sm bg-pink-300" style={{ width: `${w * 98}%`, animation: `pv-fill 0.7s ${i * 0.04}s both` }} /></div>
        </div>
      ))}
    </div>
    <div className="absolute inset-x-3 bottom-14 grid grid-cols-2 gap-1">
      {["Option A", "Option B"].map((o, i) => <span key={o} className="rounded-md px-2 py-1 text-[11px] font-semibold" style={{ background: i === 0 ? accent : "rgba(255,255,255,0.08)", color: i === 0 ? "#1f1a00" : "#fff" }}>{o}</span>)}
    </div>
  </MiniChrome>,
  <MiniChrome key="b" label={DEMO} button="arrow" bg="#221d0c">
    <MiniScore value="10.0" line="Right country." />
  </MiniChrome>,
  <Final key="c" total="38.0" accent={accent} />,
];
