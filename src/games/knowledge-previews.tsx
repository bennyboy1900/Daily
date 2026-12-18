/**
 * Preview stacks for the trivia and data games. Every panel is an illustration of the game's
 * main element only (Ben, 17.12.: no sliders, labels or texts): never a real answer, never a
 * community result. Panels: play, reveal, final.
 */
import { Flag } from "@/components/geo/Flag";
import { MiniChrome } from "@/components/ui/Mini";
import topicImages from "@/content/data/topic-images.json";
import type { PreviewPanels } from "./ui-types";

const PHOTOS = topicImages as Record<string, { src: string }>;

/** A real public-domain topic photo (credited in the game), faded in behind the demo. */
function PhotoBg({ topic, opacity = 0.3 }: { topic: string; opacity?: number }) {
  const src = PHOTOS[topic]?.src;
  if (!src) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" aria-hidden loading="lazy" onError={(e) => (e.currentTarget.style.display = "none")} decoding="async" referrerPolicy="no-referrer" className="pointer-events-none absolute inset-0 h-full w-full object-cover" style={{ opacity, maskImage: "linear-gradient(180deg,#000 0%,rgba(0,0,0,.5) 55%,transparent 100%)", WebkitMaskImage: "linear-gradient(180deg,#000 0%,rgba(0,0,0,.5) 55%,transparent 100%)" }} />
  );
}

/** Mini tape dial: ticks slide under a fixed needle. */
function Tape({ accent }: { accent: string }) {
  return (
    <div className="absolute inset-x-3 bottom-3 h-[38px] overflow-hidden rounded-xl bg-white/[0.06]" style={{ maskImage: "linear-gradient(90deg,transparent,#000 20%,#000 80%,transparent)" }}>
      <div className="pv absolute inset-y-0 left-0 w-[300%]" style={{ animation: "pv-tape 5s ease-in-out infinite" }}>
        {Array.from({ length: 60 }, (_, i) => (
          <span key={i} className="absolute bottom-0 w-px bg-white" style={{ left: `${(i / 60) * 100}%`, height: i % 10 === 0 ? 18 : i % 5 === 0 ? 12 : 6, opacity: i % 10 === 0 ? 0.7 : 0.25 }} />
        ))}
      </div>
      <span className="absolute bottom-0 left-1/2 top-1 w-[2px] -translate-x-1/2 rounded-full" style={{ background: accent, boxShadow: `0 0 10px ${accent}` }} />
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

/** Final: five round bars, the run at a glance. */
function Final({ accent }: { accent: string }) {
  return (
    <MiniChrome>
      <div className="absolute inset-x-5 bottom-8 top-10 flex items-end gap-2.5">
        {[0.82, 0.55, 0.94, 0.38, 0.7].map((h, i) => (
          <span key={i} className="pv flex-1 origin-bottom rounded-t-lg" style={{ height: `${h * 100}%`, background: accent, opacity: 0.45 + h * 0.55, animation: `pv-rise 0.8s ${i * 0.08}s both` }} />
        ))}
      </div>
    </MiniChrome>
  );
}

/** A log band with two pins: your guess (accent) and the truth (white). */
function TwoPins({ accent, you, truth, top = 150 }: { accent: string; you: number; truth: number; top?: number }) {
  const [a, b] = you < truth ? [you, truth] : [truth, you];
  return (
    <div className="absolute inset-x-5" style={{ top }}>
      <div className="relative h-[8px] rounded-full bg-white/10">
        <span className="pv absolute inset-y-0 origin-left rounded-full" style={{ left: `${a}%`, width: `${b - a}%`, background: accent, opacity: 0.5, animation: "pv-fill 0.9s 0.3s both" }} />
        <span className="absolute -top-[14px] h-[22px] w-[3px] -translate-x-1/2 rounded-full" style={{ left: `${you}%`, background: accent }} />
        <span className="pv absolute -top-[2px] h-[22px] w-[3px] -translate-x-1/2 rounded-full bg-white" style={{ left: `${truth}%`, animation: "pv-pop 0.5s 0.5s both" }} />
      </div>
    </div>
  );
}

/** A cut diamond (Ben, 18.12.: one object you read at a glance instead of a photo). */
const FACETS: [string, string][] = [
  ["5,35 30,10 32,35", "#bfeaff"], ["30,10 50,10 32,35", "#ffffff"], ["50,10 60,35 32,35", "#8fd3ff"],
  ["50,10 70,10 60,35", "#e6f7ff"], ["70,10 88,35 60,35", "#9ad8ff"], ["70,10 90,10 88,35", "#ffffff"],
  ["90,10 115,35 88,35", "#6fc3f5"], ["5,35 32,35 60,95", "#5fb4ec"], ["32,35 60,35 60,95", "#cdeeff"],
  ["60,35 88,35 60,95", "#3f9be0"], ["88,35 115,35 60,95", "#2b7fc8"],
];

function Sparkle({ x, y, s, delay }: { x: number; y: number; s: number; delay: number }) {
  return (
    <svg className="pv absolute" viewBox="0 0 10 10" style={{ left: x, top: y, width: s, height: s, animation: `pv-blink 2.2s ${delay}s ease-in-out infinite alternate` }} aria-hidden>
      <path d="M5 0 L6 4 L10 5 L6 6 L5 10 L4 6 L0 5 L4 4 Z" fill="#fff" />
    </svg>
  );
}

function Diamond({ accent, top, width }: { accent: string; top: number; width: number }) {
  const h = (width * 100) / 120;
  return (
    <div className="absolute left-1/2 -translate-x-1/2" style={{ top, width, height: h }}>
      <div className="absolute -inset-6 rounded-full blur-2xl" style={{ background: `radial-gradient(circle, ${accent}88, transparent 65%)` }} />
      <div className="pv absolute inset-0" style={{ animation: "pv-float 3s ease-in-out infinite" }}>
        <svg viewBox="0 0 120 100" className="absolute inset-0 h-full w-full drop-shadow-[0_8px_18px_rgba(80,170,255,0.45)]" aria-hidden>
          <defs>
            <clipPath id="pv-gem"><polygon points="30,10 90,10 115,35 60,95 5,35" /></clipPath>
          </defs>
          {FACETS.map(([pts, fill]) => <polygon key={pts} points={pts} fill={fill} stroke="#ffffff" strokeOpacity={0.55} strokeWidth={0.6} strokeLinejoin="round" />)}
          <g clipPath="url(#pv-gem)">
            <rect className="pv" x="0" y="0" width="34" height="100" fill="#fff" opacity="0.55" style={{ animation: "pv-shine 3.4s ease-in-out infinite" }} />
          </g>
        </svg>
      </div>
    </div>
  );
}

/** A swing price tag on a string; `text` is the price, "?" while you guess. */
function Tag({ accent, text, pop = false }: { accent: string; text: string; pop?: boolean }) {
  return (
    <div className="pv absolute right-[18px] top-[118px] origin-top-left" style={{ animation: pop ? "pv-pop 0.55s 0.3s both" : "pv-tilt 3s ease-in-out infinite" }}>
      <svg width="34" height="26" viewBox="0 0 34 26" className="absolute -left-[26px] -top-[22px]" aria-hidden><path d="M2 2 C 12 6, 22 14, 30 24" stroke="rgba(255,255,255,.55)" strokeWidth="1.5" fill="none" /></svg>
      <div className="relative flex h-[34px] items-center rounded-r-lg pl-6 pr-3 font-display text-[17px] font-bold tnum shadow-lg" style={{ background: accent, color: "#160c02", clipPath: "polygon(14px 0, 100% 0, 100% 100%, 14px 100%, 0 50%)" }}>
        <span className="absolute left-[9px] top-1/2 h-[7px] w-[7px] -translate-y-1/2 rounded-full" style={{ background: "#0f1219" }} />
        {text}
      </div>
    </div>
  );
}

export const pricePreview: PreviewPanels = (accent) => [
  <MiniChrome key="a" bg="#0f1219">
    <Diamond accent={accent} top={34} width={150} />
    <Sparkle x={34} y={30} s={14} delay={0} />
    <Sparkle x={168} y={52} s={10} delay={0.7} />
    <Sparkle x={58} y={138} s={9} delay={1.3} />
    <Tag accent={accent} text="$ ?" />
    <Tape accent={accent} />
  </MiniChrome>,
  <MiniChrome key="b" bg="#10151f">
    <Diamond accent={accent} top={30} width={130} />
    <Sparkle x={44} y={32} s={12} delay={0.4} />
    <Tag accent={accent} text="$3.6M" pop />
    <TwoPins accent={accent} you={64} truth={40} top={200} />
  </MiniChrome>,
  <Final key="c" accent={accent} />,
];

const Line = ({ w }: { w: number }) => <span className="block h-[7px] rounded-full bg-white/25" style={{ width: `${w}%` }} />;

export const matchPreview: PreviewPanels = (accent) => [
  <MiniChrome key="a" bg="#14101a">
    <div className="absolute inset-x-3 top-8 flex flex-col gap-2">
      {[72, 58, 80].map((w, i) => (
        <div key={i} className="flex h-[36px] items-center justify-between gap-2 rounded-lg bg-white/[0.06] px-2.5">
          <span className="flex-1"><Line w={w} /></span>
          <span className="grid h-[24px] w-[48px] place-items-center rounded-md border border-dashed border-white/20 text-[11px] font-bold tnum">
            {i === 0 && <span className="pv rounded px-1.5 py-0.5" style={{ background: accent, color: "#1a0610", animation: "pv-pop 0.5s 0.4s both" }}>1969</span>}
          </span>
        </div>
      ))}
    </div>
    <div className="absolute inset-x-3 bottom-8 flex flex-wrap gap-1.5">
      {["42%", "8,849", "1.4B", "206"].map((n, i) => (
        <span key={n} className="rounded-md px-2 py-1 font-display text-[12px] font-bold tnum" style={{ background: i === 1 ? accent : "rgba(255,255,255,0.1)", color: i === 1 ? "#1a0610" : "#fff" }}>{n}</span>
      ))}
    </div>
  </MiniChrome>,
  <MiniChrome key="b" bg="#1a1220">
    <div className="absolute inset-x-3 top-8 flex flex-col gap-2">
      {[1, 1, 0, 1, 1].map((ok, i) => (
        <div key={i} className="flex h-[32px] items-center gap-2 rounded-lg px-2.5" style={{ background: ok ? "rgba(34,197,94,0.12)" : "rgba(239,68,68,0.10)", boxShadow: `inset 0 0 0 1px ${ok ? "rgba(34,197,94,0.5)" : "rgba(239,68,68,0.45)"}` }}>
          <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: ok ? "#22c55e" : "#ef4444" }} />
          <span className="flex-1"><Line w={50 + ((i * 17) % 35)} /></span>
          <span className="h-[18px] w-[34px] rounded-md" style={{ background: ok ? "#22c55e" : "#fff" }} />
        </div>
      ))}
    </div>
  </MiniChrome>,
  <Final key="c" accent={accent} />,
];

function Timeline({ accent, pins }: { accent: string; pins?: [number, number] }) {
  return (
    <div className="absolute inset-x-0 bottom-12 h-[54px] overflow-hidden">
      <div className={`${pins ? "" : "pv "}absolute inset-y-0 left-0 flex w-[400px] items-end gap-[9px]`} style={pins ? undefined : { animation: "pv-move-x 6s ease-in-out infinite", ["--dx" as string]: "-120px" }}>
        {Array.from({ length: 40 }, (_, i) => <span key={i} className="w-px shrink-0 bg-white/40" style={{ height: i % 5 === 0 ? 28 : 12 }} />)}
      </div>
      {pins ? (
        <>
          <span className="absolute bottom-0 top-2 w-[3px] rounded-full" style={{ left: `${pins[0]}%`, background: accent }} />
          <span className="pv absolute bottom-0 top-5 w-[3px] rounded-full bg-white" style={{ left: `${pins[1]}%`, animation: "pv-pop 0.5s 0.4s both" }} />
        </>
      ) : (
        <span className="absolute inset-y-0 left-1/2 w-[2px]" style={{ background: accent }} />
      )}
    </div>
  );
}

export const whenPreview: PreviewPanels = (accent) => [
  <MiniChrome key="a" bg="#120f1c">
    <PhotoBg topic="history" />
    <div className="absolute inset-x-0 top-[86px] flex justify-center"><Digits text="1969" size={34} /></div>
    <Timeline accent={accent} />
  </MiniChrome>,
  <MiniChrome key="b" bg="#16122a">
    <PhotoBg topic="history" opacity={0.18} />
    <div className="absolute inset-x-0 top-[86px] flex justify-center"><Digits text="1971" size={34} /></div>
    <Timeline accent={accent} pins={[44, 52]} />
  </MiniChrome>,
  <Final key="c" accent={accent} />,
];

export const higherPreview: PreviewPanels = (accent) => [
  <MiniChrome key="a" bg="#1a0f13">
    <div className="absolute inset-x-3 top-[52px] grid grid-cols-2 gap-2">
      {["jp", "br"].map((cc, i) => (
        <div key={cc} className="pv grid h-[150px] place-items-center rounded-xl" style={{ background: i === 1 ? `${accent}33` : "rgba(255,255,255,0.07)", boxShadow: i === 1 ? `inset 0 0 0 2px ${accent}` : undefined, animation: i === 1 ? "pv-breathe 2.4s ease-in-out infinite" : undefined }}>
          <Flag cc={cc} size={44} rounded={5} />
        </div>
      ))}
    </div>
  </MiniChrome>,
  <MiniChrome key="b" bg="#22101a">
    <div className="absolute inset-x-3 top-[40px] grid grid-cols-2 gap-2">
      {["jp", "br"].map((cc, i) => (
        <div key={cc} className="grid h-[110px] place-items-center rounded-xl" style={{ background: i === 1 ? `${accent}33` : "rgba(255,255,255,0.07)", boxShadow: i === 1 ? `inset 0 0 0 2px ${accent}` : undefined }}>
          <Flag cc={cc} size={36} rounded={5} />
        </div>
      ))}
    </div>
    <div className="absolute inset-x-3 top-[176px] flex flex-col gap-2">
      <span className="pv block h-[12px] origin-left rounded-full bg-white/60" style={{ width: "38%", animation: "pv-fill 0.8s 0.2s both" }} />
      <span className="pv block h-[12px] origin-left rounded-full" style={{ width: "95%", background: accent, animation: "pv-fill 0.8s 0.35s both" }} />
    </div>
  </MiniChrome>,
  <Final key="c" accent={accent} />,
];

/** Plot frame with faint grid. */
function Grid() {
  return (
    <g stroke="rgba(255,255,255,0.08)">
      {[30, 60, 90, 120].map((y) => <line key={y} x1="0" y1={y} x2="194" y2={y} />)}
      <line x1="0" y1="150" x2="194" y2="150" stroke="rgba(255,255,255,0.3)" />
    </g>
  );
}

export const trendPreview: PreviewPanels = (accent) => [
  <MiniChrome key="a" bg="#0b161a">
    <svg className="absolute inset-x-3 top-12 h-[160px] w-[194px]" viewBox="0 0 194 160" fill="none">
      <Grid />
      <path d="M0 120 L40 110 L70 96" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" />
      <path className="pv" d="M70 96 C 100 80, 120 70, 140 50 S 180 30, 194 24" stroke={accent} strokeWidth="2.5" strokeDasharray="200" strokeDashoffset="200" strokeLinecap="round" style={{ animation: "pv-dash 2.4s ease-out infinite" }} />
      <line x1="70" y1="0" x2="70" y2="150" stroke="rgba(255,255,255,0.2)" strokeDasharray="3 4" />
    </svg>
  </MiniChrome>,
  <MiniChrome key="b" bg="#0d1b20">
    <svg className="absolute inset-x-3 top-12 h-[160px] w-[194px]" viewBox="0 0 194 160" fill="none">
      <Grid />
      <path d="M0 120 L40 110 L70 96" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M70 96 C 100 80, 120 70, 140 50 S 180 30, 194 24" stroke="rgba(255,255,255,0.55)" strokeWidth="2" strokeDasharray="4 4" strokeLinecap="round" />
      <path className="pv" d="M70 96 C 100 90, 125 84, 150 70 S 180 52, 194 46" stroke={accent} strokeWidth="2.5" strokeDasharray="200" strokeDashoffset="200" strokeLinecap="round" style={{ animation: "pv-dash 1.6s 0.2s ease-out both" }} />
    </svg>
  </MiniChrome>,
  <Final key="c" accent={accent} />,
];

const HATCH = "repeating-linear-gradient(135deg, rgba(255,255,255,0.28) 0 3px, rgba(255,255,255,0.08) 3px 7px)";

/** Bars on a real axis: the first one is the given reference (hatched), the others are dragged. */
function BarChart({ accent, hs, guess, active }: { accent: string; hs: number[]; guess?: number[]; active?: number }) {
  return (
    <div className="absolute inset-x-5 bottom-10 top-10">
      {[0.25, 0.5, 0.75].map((y) => <span key={y} className="absolute inset-x-0 h-px bg-white/[0.07]" style={{ bottom: `${y * 100}%` }} />)}
      <span className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-white/30" />
      <div className="absolute inset-0 flex items-end gap-3 px-1">
        {hs.map((h, i) => (
          <div key={i} className="relative h-full flex-1">
            {guess && i > 0 && <span className="absolute inset-x-0 bottom-0 rounded-t-md border-2 border-dashed border-white/60" style={{ height: `${guess[i]! * 100}%` }} />}
            <span
              className={`${i > 0 ? "pv " : ""}absolute inset-x-0 bottom-0 origin-bottom rounded-t-md`}
              style={{ height: `${h * 100}%`, background: i === 0 ? HATCH : `linear-gradient(180deg, ${accent}, ${accent}99)`, boxShadow: i === active ? `0 0 0 2px #fff, 0 0 20px ${accent}` : undefined, animation: i > 0 ? `${guess ? "pv-rise 0.8s" : "pv-breathe 2.6s"} ${i * 0.1}s ${guess ? "both" : "ease-in-out infinite"}` : undefined }}
            />
            {i === active && !guess && <span className="pv absolute left-1/2 h-[14px] w-[30px] -translate-x-1/2 rounded-full bg-white" style={{ bottom: `calc(${h * 100}% - 7px)`, boxShadow: "0 2px 8px rgba(0,0,0,0.5)" }} />}
          </div>
        ))}
      </div>
    </div>
  );
}

export const barsPreview: PreviewPanels = (accent) => [
  <MiniChrome key="a" bg={`radial-gradient(120% 80% at 50% 100%, ${accent}26, #0d0e1a 65%)`}>
    <BarChart accent={accent} hs={[0.62, 0.42, 0.86, 0.3]} active={2} />
  </MiniChrome>,
  <MiniChrome key="b" bg={`radial-gradient(120% 80% at 50% 100%, ${accent}22, #11122a 65%)`}>
    <BarChart accent={accent} hs={[0.62, 0.5, 0.74, 0.36]} guess={[0, 0.42, 0.86, 0.3]} />
  </MiniChrome>,
  <Final key="c" accent={accent} />,
];

function Donut({ accent, parts, ghost }: { accent: string; parts: number[]; ghost?: number[] }) {
  const colors = [accent, "#fbbf24", "#60a5fa", "#a78bfa"];
  const ring = (ps: number[], r: number, w: number) => {
    let off = 0;
    return ps.map((p, i) => {
      const el = <circle key={i} r={r} cx="21" cy="21" fill="none" stroke={colors[i]} strokeWidth={w} pathLength={100} strokeDasharray={`${p} ${100 - p}`} strokeDashoffset={25 - off} />;
      off += p;
      return el;
    });
  };
  return (
    <svg className={`${ghost ? "" : "pv "}absolute left-1/2 top-[60px] h-[150px] w-[150px] -translate-x-1/2`} viewBox="0 0 42 42" style={ghost ? undefined : { animation: "pv-spin 18s linear infinite" }}>
      {ring(parts, 14.5, 6)}
      {ghost && <g opacity="0.75">{ring(ghost, 19.5, 1.4)}</g>}
    </svg>
  );
}

export const slicePreview: PreviewPanels = (accent) => [
  <MiniChrome key="a" bg="#1c120e">
    <Donut accent={accent} parts={[40, 25, 20, 15]} />
  </MiniChrome>,
  <MiniChrome key="b" bg="#24140f">
    <Donut accent={accent} parts={[55, 20, 15, 10]} ghost={[40, 25, 20, 15]} />
  </MiniChrome>,
  <Final key="c" accent={accent} />,
];

function Dial({ accent, value, truth }: { accent: string; value: number; truth?: number }) {
  const at = (v: number) => {
    const a = Math.PI * (1 - v / 100);
    return [90 + 80 * Math.cos(a), 90 - 80 * Math.sin(a)];
  };
  const [x, y] = at(value);
  return (
    <svg className="absolute left-1/2 top-[90px] h-[110px] w-[180px] -translate-x-1/2 overflow-visible" viewBox="0 0 180 100" fill="none">
      <path d="M10 90 A80 80 0 0 1 170 90" stroke="rgba(255,255,255,0.12)" strokeWidth="14" strokeLinecap="round" />
      <path className={truth === undefined ? "pv" : undefined} d="M10 90 A80 80 0 0 1 170 90" stroke={accent} strokeWidth="14" strokeLinecap="round" pathLength={100} strokeDasharray={`${value} 100`} style={truth === undefined ? { animation: "pv-breathe 3s ease-in-out infinite" } : undefined} />
      <circle cx={x} cy={y} r="9" fill="#fff" />
      {truth !== undefined && (() => {
        const [tx, ty] = at(truth);
        return <circle className="pv" cx={tx} cy={ty} r="7" fill="#000" stroke="#fff" strokeWidth="3" style={{ animation: "pv-pop 0.5s 0.4s both" }} />;
      })()}
    </svg>
  );
}

export const percentPreview: PreviewPanels = (accent) => [
  <MiniChrome key="a" bg="#0d1a12">
    <Dial accent={accent} value={64} />
  </MiniChrome>,
  <MiniChrome key="b" bg="#102016">
    <Dial accent={accent} value={64} truth={55} />
  </MiniChrome>,
  <Final key="c" accent={accent} />,
];
