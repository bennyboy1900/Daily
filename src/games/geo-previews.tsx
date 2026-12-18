/**
 * Preview stacks for the geography games: illustrations only, never a real daily task or a
 * community result. Map art is real: a world map and country outlines from Natural Earth,
 * pre-simplified by scripts/geo/preview_art.py into geo-preview-art.json. Facts shown in an
 * illustration are true (Austria has no coast and 8 neighbours; Australia is ~2.4× India).
 */
"use client";

import { useId } from "react";
import { Check, Landmark, MapPin, Mountain, Network, Scaling, Users, Waves, X, type LucideIcon } from "lucide-react";
import { Flag } from "@/components/geo/Flag";
import { MiniChrome } from "@/components/ui/Mini";
import ART from "./geo-preview-art.json";
import type { PreviewPanels } from "./ui-types";

type Outline = { d: string; w: number; h: number; area: number };
const OUT = ART.outlines as Record<string, Outline>;
const anim = (a: string): React.CSSProperties => ({ animation: a });

/* ───────────── shared pieces ───────────── */

/** A few fixed "stars" so the dark panels have depth. */
function Stars({ n = 26, seed = 3 }: { n?: number; seed?: number }) {
  // Integer hash (same on server and client, unlike Math.sin), rounded positions.
  const h = (i: number, k: number) => (((i + 1) * 2654435761 + seed * 40503 * k) >>> 0) % 1000 / 1000;
  const pts = Array.from({ length: n }, (_, i) => ({ x: Math.round(h(i, 1) * 220), y: Math.round(h(i, 7) * 272), s: 0.6 + ((i * 7) % 5) * 0.25, o: 0.15 + ((i * 3) % 6) * 0.08 }));
  return (
    <svg className="absolute inset-0" width="220" height="272" aria-hidden>
      {pts.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r={p.s} fill="#fff" opacity={p.o} className={i % 4 === 0 ? "pv" : undefined} style={i % 4 === 0 ? anim(`pv-glow ${2 + (i % 3)}s ${i * 0.2}s ease-in-out infinite`) : undefined} />
      ))}
    </svg>
  );
}

/** A turning globe: the real world map scrolls behind a round clip, with shading and an atmosphere. */
function Globe({ accent, glow, size = 180, center }: { accent: string; glow: string; size?: number; center?: number }) {
  const id = useId().replace(/:/g, "");
  const R = 72;
  // 180° of longitude across the disc: 0.8 units per degree, so one world is 288 wide.
  return (
    <svg viewBox="0 0 160 160" width={size} height={size} className="overflow-visible" aria-hidden>
      <defs>
        <radialGradient id={`${id}sea`} cx="36%" cy="30%" r="80%">
          <stop offset="0%" stopColor="#1c4a6e" />
          <stop offset="60%" stopColor="#0c2238" />
          <stop offset="100%" stopColor="#050d18" />
        </radialGradient>
        <radialGradient id={`${id}shade`} cx="34%" cy="28%" r="78%">
          <stop offset="0%" stopColor="#fff" stopOpacity=".28" />
          <stop offset="35%" stopColor="#fff" stopOpacity="0" />
          <stop offset="78%" stopColor="#000" stopOpacity=".25" />
          <stop offset="100%" stopColor="#000" stopOpacity=".75" />
        </radialGradient>
        <radialGradient id={`${id}atmo`} cx="50%" cy="50%" r="50%">
          <stop offset="82%" stopColor={glow} stopOpacity="0" />
          <stop offset="90%" stopColor={glow} stopOpacity=".55" />
          <stop offset="100%" stopColor={glow} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}land`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={accent} />
          <stop offset="100%" stopColor={glow} />
        </linearGradient>
        <clipPath id={`${id}clip`}><circle cx="80" cy="80" r={R} /></clipPath>
      </defs>
      <circle cx="80" cy="80" r={R * 1.22} fill={`url(#${id}atmo)`} className="pv" style={anim("pv-glow 3.2s ease-in-out infinite")} />
      <circle cx="80" cy="80" r={R} fill={`url(#${id}sea)`} />
      <g clipPath={`url(#${id}clip)`}>
        {/* graticule */}
        <g fill="none" stroke="#fff" strokeOpacity=".08" strokeWidth=".6">
          {[0.25, 0.55, 0.82].map((k) => <ellipse key={k} cx="80" cy="80" rx={R * k} ry={R} />)}
          {[-0.6, -0.3, 0, 0.3, 0.6].map((k) => <ellipse key={k} cx="80" cy={80 + k * R} rx={R * Math.sqrt(1 - k * k)} ry={R * 0.12 * Math.sqrt(1 - k * k)} />)}
        </g>
        <g transform="translate(8 14) scale(0.8 0.92)">
          {/* `center` holds the globe still on one longitude (world x = lon + 180, disc centre = 90). */}
          <g className={center === undefined ? "pv" : undefined} transform={center === undefined ? undefined : `translate(${90 - (center + 180)} 0)`} style={center === undefined ? { ...anim("pv-globe 26s linear infinite"), transformBox: "fill-box" } : undefined}>
            <path d={ART.world} fill={`url(#${id}land)`} fillOpacity=".92" stroke="#03141f" strokeWidth=".5" strokeLinejoin="round" />
            <path d={ART.world} transform="translate(360 0)" fill={`url(#${id}land)`} fillOpacity=".92" stroke="#03141f" strokeWidth=".5" strokeLinejoin="round" />
          </g>
        </g>
      </g>
      <circle cx="80" cy="80" r={R} fill={`url(#${id}shade)`} />
      <circle cx="80" cy="80" r={R} fill="none" stroke={glow} strokeOpacity=".5" strokeWidth=".8" />
    </svg>
  );
}

/** A real country outline, fitted into a box of `box` px, glowing. */
function Shape({ cc, box, color, fill = 0.85, glow = true, stroke = 0, dashed = false, style, className }: { cc: string; box: number; color: string; fill?: number; glow?: boolean; stroke?: number; dashed?: boolean; style?: React.CSSProperties; className?: string }) {
  const o = OUT[cc]!;
  return (
    <svg viewBox={`-4 -4 ${o.w + 8} ${o.h + 8}`} width={box * ((o.w + 8) / 108)} height={box * ((o.h + 8) / 108)} className={`overflow-visible ${className ?? ""}`} style={{ filter: glow ? `drop-shadow(0 0 10px ${color}aa)` : undefined, ...style }} aria-hidden>
      <path d={o.d} fill={color} fillOpacity={fill} stroke={color} strokeWidth={stroke || 1.4} strokeDasharray={dashed ? "4 3" : undefined} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** Big score with a short line and a soft accent halo: last panel of a stack. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
function Score({ accent, value, line, children }: { accent: string; value: string; line: string; children?: React.ReactNode }) {
  return (
    <>
      <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full opacity-50 blur-3xl" style={{ background: accent }} />
      {children}
    </>
  );
}

/** Retired (no text in previews); kept so the panels stay readable as code. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
function Chip(_: { children: React.ReactNode; accent: string }) {
  return null;
}
// eslint-disable-next-line @typescript-eslint/no-unused-vars
function OldChip({ children, accent }: { children: React.ReactNode; accent: string }) {
  return (
    <div className="flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12px] font-bold backdrop-blur" style={{ borderColor: `${accent}66`, background: "rgba(5,10,20,0.55)", boxShadow: `0 0 18px -6px ${accent}` }}>
      {children}
    </div>
  );
}

/* ───────────── country ───────────── */

const COUNTRY_STEPS: LucideIcon[] = [MapPin, Landmark, Users, Network, Scaling];
/** One background for all three country panels, so the stack reads as one game. */
const COUNTRY_BG = "radial-gradient(120% 90% at 50% 18%, #0d3140, #061019 62%, #03070d)";

/** Japan sits at about 138°E 36°N: with the globe centred on 128°E it lands right of centre. */
const JP_ON_GLOBE: [number, number] = [8 + 0.8 * 100, 14 + 0.92 * 54];

export const countryPreview: PreviewPanels = (accent) => {
  const glow = "#60A5FA";
  const scale = 176 / 160;
  const [jx, jy] = [JP_ON_GLOBE[0] * scale, JP_ON_GLOBE[1] * scale];
  return [
    /* 1 · find it on the globe: the pin drops onto Japan, rings pulse out */
    <MiniChrome key="a" bg={COUNTRY_BG}>
      <Stars seed={9} />
      <div className="absolute left-1/2 top-[30px] -translate-x-1/2" style={{ width: 176, height: 176 }}>
        <Globe accent={accent} glow={glow} size={176} center={128} />
        <span className="pv absolute h-6 w-6 rounded-full border-2" style={{ left: jx - 12, top: jy - 12, borderColor: accent, ...anim("pv-ping 2s ease-out infinite") }} />
        <span className="pv absolute h-6 w-6 rounded-full border-2" style={{ left: jx - 12, top: jy - 12, borderColor: accent, ...anim("pv-ping 2s 1s ease-out infinite") }} />
        <span className="absolute h-2 w-2 rounded-full bg-white" style={{ left: jx - 4, top: jy - 4, boxShadow: `0 0 10px 2px ${accent}` }} />
        <div className="pv absolute" style={{ left: jx - 13, top: jy - 27, ...anim("pv-float 1.8s ease-in-out infinite") }}>
          <MapPin className="h-[26px] w-[26px]" style={{ color: "#03201c", fill: accent, filter: `drop-shadow(0 4px 8px rgba(0,0,0,.5)) drop-shadow(0 0 8px ${accent})` }} />
        </div>
      </div>
    </MiniChrome>,

    /* 2 · one country, five questions: the outline over contour rings, a five-step track */
    <MiniChrome key="b" bg={COUNTRY_BG}>
      <Stars n={14} seed={4} />
      <div className="absolute left-1/2 top-[92px] -translate-x-1/2 -translate-y-1/2">
        <svg width="200" height="200" viewBox="0 0 200 200" className="absolute -left-[100px] -top-[100px]" aria-hidden>
          {[34, 52, 70].map((r, i) => (
            <circle key={r} cx="100" cy="100" r={r} fill="none" stroke={i === 0 ? accent : "#fff"} strokeOpacity={i === 0 ? 0.25 : 0.1 - i * 0.02} strokeDasharray={i % 2 ? "2 5" : undefined} />
          ))}
        </svg>
        <div className="pointer-events-none absolute -left-[60px] -top-[60px] h-[120px] w-[120px] rounded-full opacity-40 blur-2xl" style={{ background: accent }} />
        <div className="pv absolute -left-[42px] -top-[46px]" style={anim("pv-breathe 4s ease-in-out infinite")}><Shape cc="jp" box={88} color={accent} fill={0.92} /></div>
      </div>
      <div className="absolute inset-x-5 top-[170px] flex items-center justify-between">
        <div className="absolute inset-x-4 top-1/2 h-[2px] -translate-y-1/2 rounded-full bg-white/10" />
        <div className="absolute left-4 top-1/2 h-[2px] w-[62%] -translate-y-1/2 rounded-full" style={{ background: accent, boxShadow: `0 0 10px ${accent}` }} />
        {COUNTRY_STEPS.map((Icon, i) => {
          const done = i < 3;
          const now = i === 3;
          return (
            <div key={i} className="pv relative grid h-8 w-8 place-items-center rounded-full" style={{ background: done ? accent : "#0a1a22", boxShadow: done ? `0 0 14px -2px ${accent}` : `inset 0 0 0 1.5px ${now ? accent : "rgba(255,255,255,.14)"}` }}>
              {now && <span className="pv absolute inset-0 rounded-full border-2" style={{ borderColor: accent, ...anim("pv-ping 1.8s 1s ease-out infinite") }} />}
              <Icon className="h-[15px] w-[15px]" strokeWidth={2.4} style={{ color: done ? "#03201c" : now ? accent : "rgba(255,255,255,.35)" }} />
            </div>
          );
        })}
      </div>
    </MiniChrome>,

    /* 3 · the passport: older stamps faint, today's stamp slams down */
    <MiniChrome key="c" bg={COUNTRY_BG}>
      <div className="absolute inset-x-3 top-3 bottom-3 overflow-hidden rounded-[16px] border border-white/10" style={{ background: "linear-gradient(170deg, #0f3a37, #08221f 70%)" }}>
        <div className="absolute inset-0 opacity-60" style={{ background: "repeating-linear-gradient(135deg, rgba(255,255,255,0.03) 0 1px, transparent 1px 7px)" }} />
        <div className="absolute inset-x-0 top-0 h-7 border-b border-dashed" style={{ borderColor: `${accent}33`, background: `${accent}10` }} />
        <PassportStamp cc="it" accent={accent} size={70} className="left-[14px] top-[44px]" rotate={-16} faint />
        <PassportStamp cc="br" accent={accent} size={62} className="right-[12px] top-[40px]" rotate={12} faint />
        <PassportStamp cc="eg" accent={accent} size={56} className="left-[60px] top-[170px]" rotate={-6} faint />
      </div>
      <div className="pv absolute left-1/2 top-[112px] -ml-[56px] -mt-[56px]" style={{ ...anim("pv-restamp 3.6s ease-out infinite") }}>
        <PassportStamp cc="jp" accent={accent} size={112} />
      </div>
    </MiniChrome>,
  ];
};

/** A round entry stamp: double ring, dotted inner ring, the country outline and its flag. */
function PassportStamp({ cc, accent, size, className = "", rotate = 0, faint = false }: { cc: string; accent: string; size: number; className?: string; rotate?: number; faint?: boolean }) {
  return (
    <div className={`${faint ? "absolute" : "relative"} grid place-items-center rounded-full ${className}`} style={{ width: size, height: size, transform: rotate ? `rotate(${rotate}deg)` : undefined, opacity: faint ? 0.32 : 1, border: `${faint ? 2 : 3}px solid ${accent}`, background: faint ? undefined : "rgba(3,22,20,0.82)", boxShadow: faint ? undefined : `0 0 26px -4px ${accent}, inset 0 0 14px -6px ${accent}` }}>
      <div className="absolute inset-[5px] rounded-full border border-dashed" style={{ borderColor: `${accent}aa` }} />
      <div className="flex flex-col items-center" style={{ gap: size * 0.05 }}>
        <Shape cc={cc} box={size * 0.42} color={accent} fill={faint ? 0.5 : 0.9} glow={!faint} />
        {!faint && <Flag cc={cc} size={Math.round(size * 0.17)} rounded={2} shadow={false} />}
      </div>
    </div>
  );
}

/* ───────────── flags ───────────── */

const LOOKALIKES = ["it", "ci", "in", "mx", "ie", "ne", "hu", "ng", "ro"];

function FlagTile({ cc, accent, hit, i }: { cc: string; accent: string; hit?: boolean; i: number }) {
  return (
    <div
      className="relative grid aspect-[4/3] place-items-center overflow-hidden rounded-xl"
      style={{
        background: hit ? `${accent}22` : "rgba(255,255,255,0.06)",
        boxShadow: hit ? `0 0 0 2px ${accent}, 0 0 22px -2px ${accent}` : "inset 0 0 0 1px rgba(255,255,255,0.06)",
      }}
    >
      <Flag cc={cc} size={26} rounded={3} shadow={false} />
      <span className="pv pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/35 to-transparent" style={anim(`pv-shine 3.2s ${i * 0.12}s ease-in-out infinite`)} />
    </div>
  );
}

export const flagsPreview: PreviewPanels = (accent) => [
  <MiniChrome key="a" bg="radial-gradient(110% 80% at 50% 0%, #3a1414, #0d0a10 70%)">
    <div className="absolute inset-x-3 top-1/2 grid -translate-y-1/2 grid-cols-3 gap-2" style={{ perspective: 400 }}>
      {LOOKALIKES.map((cc, i) => <FlagTile key={cc} cc={cc} accent={accent} hit={cc === "ie"} i={i} />)}
    </div>
  </MiniChrome>,
  <MiniChrome key="b" bg="radial-gradient(100% 80% at 50% 40%, #2a1012, #0b0a0f 70%)">
    <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
      <svg width="170" height="170" viewBox="0 0 170 170" className="absolute -left-[85px] -top-[85px] -rotate-90" aria-hidden>
        <circle cx="85" cy="85" r="76" fill="none" stroke="#fff" strokeOpacity=".08" strokeWidth="8" />
        <circle cx="85" cy="85" r="76" fill="none" stroke={accent} strokeWidth="8" strokeLinecap="round" strokeDasharray="477.5" className="pv" style={{ "--len": 477.5, filter: `drop-shadow(0 0 8px ${accent})`, ...anim("pv-ring 4s linear infinite") } as React.CSSProperties} />
      </svg>
      <div className="pv absolute -left-[50px] -top-[34px]" style={anim("pv-breathe 2s ease-in-out infinite")}>
        <Flag cc="ie" size={68} rounded={8} />
      </div>
    </div>
  </MiniChrome>,
  <MiniChrome key="c" bg="#0e0b10">
    <Score accent={accent} value="9.70" line="Five flags, five right.">
      <div className="absolute inset-x-3 top-1/2 flex -translate-y-1/2 flex-col gap-2">
        {["ie", "ci", "ro", "id"].map((cc, i) => (
          <div key={cc} className="pv flex items-center gap-2 rounded-lg bg-white/[0.06] px-2 py-1.5" style={anim(`pv-reveal 3s ${i * 0.15}s both`)}>
            <Flag cc={cc} size={14} rounded={2} shadow={false} />
            <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10"><span className="block h-full rounded-full" style={{ width: `${96 - i * 7}%`, background: accent }} /></span>
            <Check className="h-3.5 w-3.5" style={{ color: accent }} />
          </div>
        ))}
      </div>
    </Score>
  </MiniChrome>,
];

/* ───────────── scale ───────────── */

/** Linear size of a country relative to another, from true areas. */
const lin = (a: string, b: string) => Math.sqrt(OUT[a]!.area / OUT[b]!.area);

export const scalePreview: PreviewPanels = (accent) => {
  const k = lin("it", "br"); // Italy next to Brazil, both true to scale
  return [
    <MiniChrome key="a" bg="radial-gradient(110% 90% at 50% 30%, #1c2a0c, #0a0d08 70%)">
      <div className="absolute inset-x-0 top-1/2 flex -translate-y-1/2 items-center justify-center gap-2">
        <Shape cc="de" box={64} color="#ffffff" fill={0.14} glow={false} />
        <div className="grid h-[120px] w-[120px] place-items-center">
          <div className="pv" style={anim("pv-size 3.4s ease-in-out infinite")}><Shape cc="fr" box={100} color={accent} fill={0.55} /></div>
        </div>
      </div>
    </MiniChrome>,
    <MiniChrome key="b" bg="radial-gradient(110% 90% at 50% 45%, #1d2b0b, #090c07 70%)">
      <div className="absolute left-1/2 top-[132px] -translate-x-1/2 -translate-y-1/2">
        <Shape cc="br" box={170} color={accent} fill={0.28} />
        <div className="pv absolute left-[56%] top-[30%]" style={anim("pv-pop 0.6s 0.4s both")}>
          <Shape cc="it" box={170 * k} color="#ffffff" fill={0.9} />
        </div>
      </div>
      <div className="absolute inset-x-0 top-6 flex justify-center gap-2">
        <Chip accent={accent}><Flag cc="it" size={11} rounded={2} shadow={false} />Italy fits {Math.round(OUT.br!.area / OUT.it!.area)}× into Brazil</Chip>
      </div>
    </MiniChrome>,
    <MiniChrome key="c" bg="#0b0e08">
      <Score accent={accent} value="8.20" line="Only 9% too big.">
        <div className="absolute left-1/2 top-1/2 grid h-[140px] w-[150px] -translate-x-1/2 -translate-y-1/2 place-items-center">
          <div className="absolute"><Shape cc="fr" box={116} color="#ffffff" fill={0} glow={false} dashed /></div>
          <div className="absolute"><Shape cc="fr" box={106} color={accent} fill={0.6} /></div>
        </div>
      </Score>
    </MiniChrome>,
  ];
};

/* ───────────── versus ───────────── */

export const versusPreview: PreviewPanels = (accent) => {
  const glow = "#C084FC";
  const ratio = OUT.au!.area / OUT.in!.area;
  return [
    <MiniChrome key="a" bg={`linear-gradient(115deg, #2a0f22 0%, #120a16 50%, #1a0d2a 100%)`}>
      <div className="absolute inset-y-0 left-1/2 w-[2px] -translate-x-1/2 rotate-[14deg]" style={{ background: `linear-gradient(transparent, ${accent}, transparent)`, boxShadow: `0 0 18px ${accent}` }} />
      <div className="absolute left-2 top-[58px] flex w-[100px] flex-col items-center">
        <div className="pv" style={anim("pv-float 3s ease-in-out infinite")}><Shape cc="in" box={86} color={glow} fill={0.75} /></div>
        <div className="mt-3"><Flag cc="in" size={20} rounded={3} shadow={false} /></div>
      </div>
      <div className="absolute right-2 top-[64px] flex w-[100px] flex-col items-center">
        <div className="pv" style={anim("pv-float 3s 1.5s ease-in-out infinite")}><Shape cc="au" box={86} color={accent} fill={0.75} /></div>
        <div className="mt-3"><Flag cc="au" size={20} rounded={3} shadow={false} /></div>
      </div>
      <div className="pv absolute left-1/2 top-[108px] grid h-11 w-11 -translate-x-1/2 place-items-center rounded-full font-display text-[16px] font-black italic" style={{ background: accent, color: "#3A0A24", boxShadow: `0 0 0 4px #120a16, 0 0 28px ${accent}`, ...anim("pv-breathe 1.6s ease-in-out infinite") }}>VS</div>
    </MiniChrome>,
    <MiniChrome key="b" bg="linear-gradient(180deg, #1c0c1c, #0e0912)">
      <div className="absolute inset-x-0 top-8 flex items-end justify-between px-6">
        <Shape cc="in" box={70} color={glow} fill={0.7} />
        <Shape cc="au" box={70} color={accent} fill={0.7} />
      </div>
      <div className="absolute inset-x-5 top-[132px]">
        <div className="h-3 rounded-full" style={{ background: `linear-gradient(90deg, ${glow}, rgba(255,255,255,0.15) 50%, ${accent})` }} />
        <div className="absolute left-1/2 top-[-6px] h-6 w-[2px] -translate-x-1/2 bg-white/40" />
        <span className="pv absolute -top-[9px] h-[30px] w-[30px] rounded-full border-[3px] border-white" style={{ left: "44%", background: accent, boxShadow: `0 0 22px ${accent}`, "--dx": "56px", ...anim("pv-move-x 3s ease-in-out infinite") } as React.CSSProperties} />
      </div>
    </MiniChrome>,
    <MiniChrome key="c" bg="#0e0910">
      <Score accent={accent} value="8.60" line={`Truth: ${ratio.toFixed(1)}× bigger.`}>
        <div className="absolute inset-x-6 top-1/2 flex h-[150px] -translate-y-1/2 items-end justify-center gap-6">
          {[["in", 1 / ratio, glow], ["au", 1, accent]].map(([cc, h, c]) => (
            <div key={cc as string} className="flex w-14 flex-col items-center gap-1.5">
              <div className="pv w-full origin-bottom rounded-t-lg" style={{ height: `${(h as number) * 120}px`, background: `linear-gradient(${c}, ${c}55)`, boxShadow: `0 0 18px -4px ${c}`, ...anim("pv-rise 0.9s both") }} />
              <Flag cc={cc as string} size={14} rounded={2} shadow={false} />
            </div>
          ))}
        </div>
      </Score>
    </MiniChrome>,
  ];
};

/* ───────────── mystery ───────────── */

const CLUES: [LucideIcon, string][] = [
  [Mountain, "It is in Europe."],
  [Waves, "It has no coastline."],
  [Network, "It borders 8 countries."],
];

function Dossier({ accent, upto, top = 132, still = false }: { accent: string; upto: number; top?: number; still?: boolean }) {
  return (
    <div className="absolute inset-x-3 flex flex-col gap-1.5" style={{ top }}>
      {CLUES.slice(0, upto).map(([Icon, c], i) => (
        <div key={c} className="pv flex items-center gap-2 rounded-lg border px-2 py-1.5 text-[12px] font-semibold" style={{ borderColor: `${accent}40`, background: "rgba(20,14,4,0.8)", ...(still ? {} : anim(`pv-reveal 4s ${i * 0.5}s both`)) }}>
          <span className="grid h-5 w-5 shrink-0 place-items-center rounded-md" style={{ background: accent, color: "#2E2000" }}><Icon className="h-3 w-3" /></span>
          <span className="block h-[6px] rounded-full bg-white/25" style={{ width: `${48 + i * 14}%` }} />
        </div>
      ))}
    </div>
  );
}

export const mysteryPreview: PreviewPanels = (accent) => [
  <MiniChrome key="a" bg="radial-gradient(90% 70% at 50% 25%, #2b2008, #0b0906 70%)">
    {/* spotlight */}
    <div className="pv absolute left-1/2 top-[-40px] h-[220px] w-[160px] -translate-x-1/2 origin-top" style={{ background: `conic-gradient(from 160deg at 50% 0%, transparent 0deg, ${accent}30 20deg, transparent 40deg)`, ...anim("pv-sweep 5s ease-in-out infinite") }} />
    <div className="absolute left-1/2 top-[22px] -translate-x-1/2">
      <Shape cc="at" box={150} color="#000000" fill={0.85} glow={false} style={{ filter: `drop-shadow(0 0 1px ${accent}) drop-shadow(0 0 14px ${accent}66)` }} />
      <div className="pv absolute inset-0 grid place-items-center font-display text-[44px] font-black" style={{ color: accent, textShadow: `0 0 22px ${accent}`, ...anim("pv-glow 2.2s ease-in-out infinite") }}>?</div>
    </div>
    <Dossier accent={accent} upto={3} still />
  </MiniChrome>,
  <MiniChrome key="b" bg="radial-gradient(90% 70% at 50% 25%, #2b2008, #0b0906 70%)">
    <div className="absolute inset-x-3 top-6">
      <div className="flex items-center gap-2 rounded-xl border bg-black/40 px-3 py-2 text-[13px] font-semibold" style={{ borderColor: `${accent}88`, boxShadow: `0 0 18px -6px ${accent}` }}>
        <span className="pv inline-block h-4 w-[2px]" style={{ background: accent, ...anim("pv-blink 1s steps(1) infinite") }} />
      </div>
    </div>
    <div className="pv absolute left-3 top-[76px] grid h-7 w-7 place-items-center rounded-full bg-[#ff5a5a22] text-[#ff8a8a]" style={anim("pv-pop 0.4s 0.3s both")}>
      <X className="h-4 w-4" />
    </div>
    <Dossier accent={accent} upto={3} top={120} />
  </MiniChrome>,
  <MiniChrome key="c" bg="radial-gradient(90% 70% at 50% 30%, #3a2a06, #0b0906 70%)">
    <div className="pointer-events-none absolute left-1/2 top-[70px] h-40 w-40 -translate-x-1/2 rounded-full opacity-60 blur-3xl" style={{ background: accent }} />
    <div className="pv absolute left-1/2 top-[54px] -translate-x-1/2" style={anim("pv-pop 0.7s both")}>
      <Shape cc="at" box={160} color={accent} fill={0.9} />
    </div>
    <div className="absolute inset-x-0 top-[200px] flex justify-center"><Flag cc="at" size={34} rounded={4} /></div>
  </MiniChrome>,
];

/* ───────────── rankings ───────────── */

// Order by population is true (India > Nigeria > Germany > Peru > Iceland); bar lengths are illustrative.
const RANK: [string, string, number][] = [["in", "India", 1], ["ng", "Nigeria", 0.62], ["de", "Germany", 0.46], ["pe", "Peru", 0.3], ["is", "Iceland", 0.08]];
const MEDAL = ["#FFD54A", "#D7DEE8", "#E4A46A"];

export const rankingsPreview: PreviewPanels = (accent) => [
  <MiniChrome key="a" bg="radial-gradient(110% 80% at 50% 0%, #0d2a3a, #070b12 70%)">
    <div className="absolute inset-x-3 top-[46px] flex flex-col gap-2">
      {RANK.map(([cc, n, w], i) => (
        <div
          key={cc}
          className="pv relative flex h-[34px] items-center gap-2 overflow-hidden rounded-xl border border-white/10 bg-white/[0.05] px-2"
          style={
            i === 1 || i === 2
              ? ({ "--sx": "0px", "--sy": `${i === 1 ? 42 : -42}px`, ...anim("pv-swap-a 4s ease-in-out infinite") } as React.CSSProperties)
              : undefined
          }
        >
          <span className="absolute inset-y-0 left-0" style={{ width: `${w * 100}%`, background: `linear-gradient(90deg, ${accent}55, ${accent}11)` }} />
          <span className="relative grid h-5 w-5 place-items-center rounded-full text-[10px] font-black" style={{ background: MEDAL[i] ?? "rgba(255,255,255,0.12)", color: i < 3 ? "#1a1406" : "#fff" }}>{i + 1}</span>
          <Flag cc={cc} size={14} rounded={2} shadow={false} className="relative" />
          <span className="relative block h-[6px] w-12 rounded-full bg-white/30" data-n={n} />
        </div>
      ))}
    </div>
  </MiniChrome>,
  <MiniChrome key="b" bg="radial-gradient(100% 80% at 50% 30%, #0f2638, #060a10 70%)">
    <div className="absolute inset-x-4 bottom-6 flex items-end justify-center gap-2">
      {[1, 0, 2].map((r) => {
        const [cc] = RANK[r]!;
        const h = [120, 88, 64][r]!;
        return (
          <div key={cc} className="flex w-[58px] flex-col items-center gap-1.5">
            <div className="pv" style={anim(`pv-float 2.4s ${r * 0.3}s ease-in-out infinite`)}><Flag cc={cc} size={26} /></div>
            <div className="pv grid w-full origin-bottom place-items-start justify-center rounded-t-xl pt-2 font-display text-[24px] font-black" style={{ height: h, background: `linear-gradient(${MEDAL[r]}, ${MEDAL[r]}33)`, color: "#1a1406", boxShadow: `0 0 26px -8px ${MEDAL[r]}`, ...anim(`pv-rise 0.8s ${0.1 + r * 0.12}s both`) }}>
              {r + 1}
            </div>
          </div>
        );
      })}
    </div>
  </MiniChrome>,
  <MiniChrome key="c" bg="#070b12">
    <Score accent={accent} value="9/10" line="Nine of ten pairs in order.">
      <div className="absolute inset-x-4 top-1/2 grid -translate-y-1/2 grid-cols-5 gap-1.5">
        {Array.from({ length: 10 }, (_, i) => (
          <div key={i} className="pv grid aspect-square place-items-center rounded-lg" style={{ background: i === 6 ? "#ff5a5a26" : `${accent}26`, boxShadow: `inset 0 0 0 1.5px ${i === 6 ? "#ff6b6b" : accent}`, ...anim(`pv-pop 0.4s ${i * 0.06}s both`) }}>
            {i === 6 ? <X className="h-4 w-4 text-[#ff8080]" /> : <Check className="h-4 w-4" style={{ color: accent }} />}
          </div>
        ))}
      </div>
    </Score>
  </MiniChrome>,
];

/* ───────────── where ───────────── */

/** A guess pin, the true spot (rings) and a curved line between them, laid over the globe. */
function GuessArc({ accent, from, to, lift = 26, draw = false, truth = "#4ade80" }: { accent: string; from: [number, number]; to: [number, number]; lift?: number; draw?: boolean; truth?: string }) {
  const mx = (from[0] + to[0]) / 2, my = (from[1] + to[1]) / 2 - lift;
  return (
    <svg viewBox="0 0 196 196" width="196" height="196" className="absolute inset-0 overflow-visible" aria-hidden>
      <path d={`M${from[0]} ${from[1]} Q${mx} ${my} ${to[0]} ${to[1]}`} fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeDasharray={draw ? "160" : "3 5"} className={draw ? "pv" : undefined} style={draw ? { strokeDashoffset: 160, ...anim("pv-draw 3.2s ease-out infinite") } : undefined} />
      <circle cx={to[0]} cy={to[1]} r="7" fill="none" stroke={truth} strokeWidth="2" className="pv" style={{ transformBox: "fill-box", transformOrigin: "center", ...anim("pv-ping 1.8s ease-out infinite") }} />
      <circle cx={to[0]} cy={to[1]} r="4.5" fill={truth} stroke="#06140c" strokeWidth="1.6" />
      <g transform={`translate(${from[0]} ${from[1]})`}>
        <ellipse rx="4" ry="1.6" fill="#000" opacity=".4" />
        <path d="M0 0C-1.2-5-7.5-9-7.5-15a7.5 7.5 0 0 1 15 0C7.5-9 1.2-5 0 0z" fill={accent} stroke="#111" strokeWidth="1.3" />
        <circle cy="-15" r="2.8" fill="#111" />
      </g>
    </svg>
  );
}

export const wherePreview: PreviewPanels = (accent) => {
  const glow = "#F0ABFC";
  return [
    <MiniChrome key="a" bg="radial-gradient(120% 90% at 50% 20%, #17183d, #070814 70%)">
      <Stars seed={11} />
      <div className="absolute left-1/2 top-[44px] -translate-x-1/2">
        <Globe accent={accent} glow={glow} size={196} />
        <div className="pv absolute left-[86px] top-[70px]" style={anim("pv-float 1.6s ease-in-out infinite")}>
          <MapPin className="h-8 w-8" style={{ color: "#111", fill: accent, filter: `drop-shadow(0 0 8px ${accent})` }} />
        </div>
      </div>
      <div className="absolute bottom-6 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-2xl border border-white/10 bg-black/40 p-1.5 pr-3 backdrop-blur">
        <span className="grid h-8 w-8 place-items-center rounded-[10px]" style={{ background: `linear-gradient(140deg, ${accent}, ${glow})` }}><Landmark className="h-4 w-4 text-[#11163F]" /></span>
        <span className="flex flex-col gap-1"><span className="block h-1.5 w-20 rounded-full bg-white/70" /><span className="block h-1.5 w-12 rounded-full bg-white/30" /></span>
      </div>
    </MiniChrome>,
    <MiniChrome key="b" bg="radial-gradient(100% 80% at 50% 40%, #191a44, #06070f 75%)">
      <Stars n={18} seed={5} />
      <div className="absolute left-1/2 top-[38px] -translate-x-1/2">
        <Globe accent={accent} glow={glow} size={196} />
        <GuessArc accent={accent} from={[70, 112]} to={[128, 84]} draw />
      </div>
      <div className="absolute inset-x-0 bottom-7 flex justify-center">
        <span className="rounded-full px-3 py-1 font-display text-[19px] font-bold tracking-[-0.03em]" style={{ color: accent, background: "rgba(10,10,30,0.6)" }}>
          <span className="inline-block h-2.5 w-2.5 rounded-full align-middle" style={{ background: "#4ade80" }} />
          <span className="ml-2 inline-block h-1.5 w-14 rounded-full bg-white/60 align-middle" />
        </span>
      </div>
    </MiniChrome>,
    <MiniChrome key="c" bg="linear-gradient(160deg, #1c1d4a, #0b0c22 60%, #06060f)">
      <div className="absolute inset-x-4 top-6 flex flex-col gap-2">
        {[0.92, 0.7, 0.98, 0.45, 0.8].map((q, i) => (
          <div key={i} className="pv flex items-center gap-2 rounded-xl bg-white/[0.06] p-1.5" style={anim(`pv-pop 0.5s ${0.1 + i * 0.1}s both`)}>
            <span className="h-7 w-7 shrink-0 rounded-lg" style={{ background: `linear-gradient(${40 + i * 50}deg, ${accent}, ${glow}66)` }} />
            <span className="relative h-1.5 flex-1 rounded-full bg-white/10">
              <span className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${q * 100}%`, background: q > 0.85 ? "#4ade80" : accent }} />
            </span>
            <MapPin className="h-3.5 w-3.5 shrink-0" style={{ color: q > 0.85 ? "#4ade80" : accent }} />
          </div>
        ))}
      </div>
    </MiniChrome>,
  ];
};
