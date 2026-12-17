"use client";

import { useId } from "react";

/**
 * Ink stamps and passport paper. Inspired by real visa pages (guilloche paper, rubber stamps
 * in blue, red, violet and green ink), without copying any state's emblems or documents.
 */

/** Small integer hash, so server and client draw the same stamp. */
export function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

export const INKS = ["#1d3f8f", "#a3242c", "#5a2d82", "#1f6a48", "#22313f", "#8a3b12"];

/** Rough rubber-stamp ink: wobbly edges and a patchy fill. One filter per stamp id. */
function InkFilter({ id, seed }: { id: string; seed: number }) {
  return (
    <filter id={id} x="-10%" y="-10%" width="120%" height="120%">
      <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed={seed % 97} result="grain" />
      <feDisplacementMap in="SourceGraphic" in2="grain" scale="2.2" xChannelSelector="R" yChannelSelector="G" result="wobble" />
      <feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="3" seed={(seed >>> 3) % 97} result="patch" />
      <feColorMatrix in="patch" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.7 1.55" result="mask" />
      <feComposite in="wobble" in2="mask" operator="in" />
    </filter>
  );
}

export type StampShape = "round" | "oval" | "rect" | "octagon";
const SHAPES: StampShape[] = ["round", "rect", "oval", "octagon"];

export interface StampProps {
  /** Big line: the country, or a round's label. */
  title: string;
  /** The score, e.g. "38.4". */
  score: string;
  /** What it is out of, e.g. "50". */
  outOf?: string;
  /** Small line: a date or a word. */
  sub?: string;
  /** Seed for shape, ink and tilt (e.g. the country code plus date). */
  seed: string;
  shape?: StampShape;
  ink?: string;
  size?: number;
  className?: string;
  style?: React.CSSProperties;
  /** Big type for small stamps (round shape only): title on the rim, score in the middle. */
  compact?: boolean;
}

/** One rubber stamp. Draws in a 200×200 box (rect and oval are wider than tall). */
export function Stamp({ title, score, outOf, sub, seed, shape, ink, size = 150, className = "", style, compact = false }: StampProps) {
  const uid = useId().replace(/:/g, "");
  const h = hash(seed);
  const sh = shape ?? SHAPES[h % SHAPES.length]!;
  const col = ink ?? INKS[(h >>> 4) % INKS.length]!;
  const tilt = ((h >>> 8) % 23) - 11;
  const T = title.toUpperCase();
  const long = T.length > 12;
  const common = { fill: "none", stroke: col } as const;
  const full = outOf ? `${score}/${outOf}` : score;
  let body: React.ReactNode;
  if (sh === "round" && compact) {
    body = (
      <>
        <circle cx={100} cy={100} r={92} {...common} strokeWidth={7} />
        <circle cx={100} cy={100} r={80} {...common} strokeWidth={2.5} />
        <path id={`${uid}-top`} d="M 42 100 A 58 58 0 0 1 158 100" fill="none" />
        <text fill={col} fontSize={T.length > 7 ? 24 : 28} fontWeight={800} letterSpacing={2}>
          <textPath href={`#${uid}-top`} startOffset="50%" textAnchor="middle">{T}</textPath>
        </text>
        <text x={100} y={142} textAnchor="middle" fill={col} fontSize={54} fontWeight={800}>{score}</text>
      </>
    );
  } else if (sh === "round") {
    body = (
      <>
        <circle cx={100} cy={100} r={92} {...common} strokeWidth={5} />
        <circle cx={100} cy={100} r={84} {...common} strokeWidth={1.6} />
        <circle cx={100} cy={100} r={56} {...common} strokeWidth={1.6} />
        <path id={`${uid}-top`} d="M 30 100 A 70 70 0 0 1 170 100" fill="none" />
        <path id={`${uid}-bot`} d="M 26 100 A 74 74 0 0 0 174 100" fill="none" />
        <text fill={col} fontSize={long ? 13 : 16} fontWeight={800} letterSpacing={long ? 1 : 2.5}>
          <textPath href={`#${uid}-top`} startOffset="50%" textAnchor="middle">{T}</textPath>
        </text>
        <text fill={col} fontSize={11} fontWeight={700} letterSpacing={2.5}>
          <textPath href={`#${uid}-bot`} startOffset="50%" textAnchor="middle">{`★ ${(sub ?? "ENTRY").toUpperCase()} ★`}</textPath>
        </text>
        <text x={100} y={104} textAnchor="middle" fill={col} fontSize={28} fontWeight={800}>{score}</text>
        <text x={100} y={124} textAnchor="middle" fill={col} fontSize={10} fontWeight={700} letterSpacing={1.5}>{outOf ? `OF ${outOf}` : "POINTS"}</text>
      </>
    );
  } else if (sh === "oval") {
    body = (
      <>
        <ellipse cx={100} cy={100} rx={94} ry={64} {...common} strokeWidth={4.5} />
        <ellipse cx={100} cy={100} rx={86} ry={56} {...common} strokeWidth={1.4} />
        <text x={100} y={78} textAnchor="middle" fill={col} fontSize={long ? 14 : 18} fontWeight={800} letterSpacing={long ? 0.5 : 2}>{T}</text>
        <line x1={34} x2={166} y1={86} y2={86} stroke={col} strokeWidth={1.4} />
        <text x={100} y={115} textAnchor="middle" fill={col} fontSize={28} fontWeight={800}>{full}</text>
        <text x={100} y={136} textAnchor="middle" fill={col} fontSize={11} fontWeight={700} letterSpacing={2}>{(sub ?? "").toUpperCase()}</text>
      </>
    );
  } else if (sh === "rect") {
    body = (
      <>
        <rect x={8} y={40} width={184} height={120} rx={8} {...common} strokeWidth={5} />
        <rect x={16} y={48} width={168} height={104} rx={4} {...common} strokeWidth={1.4} />
        <text x={100} y={74} textAnchor="middle" fill={col} fontSize={long ? 14 : 18} fontWeight={800} letterSpacing={long ? 0.5 : 2}>{T}</text>
        <text x={100} y={112} textAnchor="middle" fill={col} fontSize={30} fontWeight={800}>{full}</text>
        <line x1={28} x2={172} y1={122} y2={122} stroke={col} strokeWidth={1.2} strokeDasharray="3 3" />
        <text x={100} y={140} textAnchor="middle" fill={col} fontSize={11} fontWeight={700} letterSpacing={2}>{(sub ?? "").toUpperCase()}</text>
      </>
    );
  } else {
    const oct = (r: number) => Array.from({ length: 8 }, (_, i) => { const a = (Math.PI / 8) * (2 * i + 1); return `${(100 + r * Math.cos(a)).toFixed(1)},${(100 + r * Math.sin(a)).toFixed(1)}`; }).join(" ");
    body = (
      <>
        <polygon points={oct(92)} {...common} strokeWidth={5} strokeLinejoin="round" />
        <polygon points={oct(82)} {...common} strokeWidth={1.4} strokeLinejoin="round" />
        <text x={100} y={78} textAnchor="middle" fill={col} fontSize={long ? 13 : 17} fontWeight={800} letterSpacing={long ? 0.5 : 2}>{T}</text>
        <text x={100} y={114} textAnchor="middle" fill={col} fontSize={28} fontWeight={800}>{full}</text>
        <text x={100} y={136} textAnchor="middle" fill={col} fontSize={11} fontWeight={700} letterSpacing={2}>{(sub ?? "").toUpperCase()}</text>
      </>
    );
  }
  return (
    <svg
      viewBox="0 0 200 200"
      width={size}
      height={size}
      className={`pointer-events-none select-none ${className}`}
      style={{ transform: `rotate(${tilt}deg)`, mixBlendMode: "multiply", fontFamily: "var(--font-display), ui-sans-serif, system-ui", opacity: 0.88, ...style }}
      aria-hidden
    >
      <defs>
        <InkFilter id={`${uid}-ink`} seed={h} />
      </defs>
      <g filter={`url(#${uid}-ink)`}>{body}</g>
    </svg>
  );
}

/** Guilloche paper: soft pastel bands crossed by fine wave lines. */
export function Paper({ seed = "p", children, className = "", label = "Stamps · Visas", page }: { seed?: string; children?: React.ReactNode; className?: string; label?: string; page?: number }) {
  const h = hash(seed);
  const uid = useId().replace(/:/g, "");
  const lines = Array.from({ length: 26 }, (_, i) => {
    const y0 = 8 + i * 12;
    const amp = 10 + ((h >>> (i % 16)) % 8);
    const ph = (i * 37 + (h % 50)) % 100;
    let d = `M -10 ${y0}`;
    for (let x = -10; x <= 330; x += 20) d += ` L ${x} ${(y0 + amp * Math.sin(((x + ph) / 320) * Math.PI * 4)).toFixed(1)}`;
    return d;
  });
  return (
    <div className={`relative overflow-hidden ${className}`} style={{ background: "linear-gradient(135deg, #eef1e6 0%, #e9eef0 35%, #f3e9e2 70%, #eaf0e4 100%)", color: "#22313f" }}>
      <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 320 320" preserveAspectRatio="none">
        <defs>
          <linearGradient id={`${uid}-band`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#b9d3c8" stopOpacity="0.35" />
            <stop offset="0.5" stopColor="#c8d5ea" stopOpacity="0.3" />
            <stop offset="1" stopColor="#ecc9b6" stopOpacity="0.35" />
          </linearGradient>
        </defs>
        <path d="M -20 230 C 80 120, 200 330, 340 140 L 340 220 C 200 380, 90 180, -20 300 Z" fill={`url(#${uid}-band)`} />
        <path d="M -20 60 C 100 160, 220 -20, 340 90 L 340 30 C 220 -60, 100 110, -20 0 Z" fill={`url(#${uid}-band)`} opacity={0.7} />
        {lines.map((d, i) => (
          <path key={i} d={d} fill="none" stroke={i % 3 === 0 ? "#7ea597" : i % 3 === 1 ? "#8ea2c8" : "#c79f8b"} strokeOpacity={0.28} strokeWidth={0.5} />
        ))}
      </svg>
      <div aria-hidden className="pointer-events-none absolute bottom-4 left-2 top-4 flex flex-col items-center justify-between">
        <span className="text-[9px] font-bold uppercase tracking-[0.18em] text-[#2b4a7a]/70 [writing-mode:vertical-rl] rotate-180">{label}</span>
        {page !== undefined && <span className="font-display text-[13px] font-bold text-[#2b4a7a]/80 tnum">{page}</span>}
      </div>
      <div className="relative h-full">{children}</div>
    </div>
  );
}
