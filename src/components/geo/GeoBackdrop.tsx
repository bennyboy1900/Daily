"use client";

import { geoAzimuthalEqualArea, geoCentroid, geoGraticule10, geoOrthographic, geoPath } from "d3-geo";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useMemo, useRef } from "react";
import { useShape } from "./useShape";

/**
 * Ambient decoration for geography game pages. Everything here is aria-hidden, sits behind the
 * game (the page container needs `isolate`) and never shows anything the player has to guess.
 */

/** A slowly turning wireframe globe, half out of the panel in one corner. */
export function SpinningGlobe({ accent, corner = "br", size = 420, opacity = 0.16 }: { accent: string; corner?: "br" | "bl" | "tr"; size?: number; opacity?: number }) {
  const reduce = useReducedMotion();
  const grat = useRef<SVGPathElement>(null);
  const R = size / 2;
  useEffect(() => {
    const proj = geoOrthographic().scale(R - 2).translate([R, R]).clipAngle(90);
    const path = geoPath(proj);
    const g = geoGraticule10();
    let lon = 20, raf = 0, last = performance.now();
    const draw = () => {
      proj.rotate([lon, -18]);
      grat.current?.setAttribute("d", path(g) ?? "");
    };
    draw();
    if (reduce) return;
    const tick = (now: number) => {
      lon += ((now - last) / 1000) * 6; // 6° a second
      last = now;
      draw();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [R, reduce]);
  const pos = corner === "br" ? { right: -R * 0.55, bottom: -R * 0.6 } : corner === "bl" ? { left: -R * 0.55, bottom: -R * 0.6 } : { right: -R * 0.5, top: -R * 0.45 };
  return (
    <motion.svg
      aria-hidden
      className="pointer-events-none absolute -z-10"
      style={{ ...pos, width: size, height: size, opacity }}
      viewBox={`0 0 ${size} ${size}`}
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity, scale: 1 }}
      transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
    >
      <defs>
        <radialGradient id={`sg-${corner}`} cx="40%" cy="35%" r="70%">
          <stop offset="0%" stopColor={accent} stopOpacity={0.35} />
          <stop offset="100%" stopColor={accent} stopOpacity={0} />
        </radialGradient>
      </defs>
      <circle cx={R} cy={R} r={R - 2} fill={`url(#sg-${corner})`} stroke={accent} strokeWidth={1.5} />
      <path ref={grat} fill="none" stroke={accent} strokeWidth={0.9} />
    </motion.svg>
  );
}

/**
 * A country's outline, drawn as a stroke and then filled, drifting gently.
 * Fills its box (the projection fits the shape into `w`×`h`).
 */
export function DriftingOutline({ cc, accent, w = 300, h = 300, fill = 0.16, stroke = 0.5, delay = 0, drift = 1, className = "", style }: { cc: string; accent: string; w?: number; h?: number; fill?: number; stroke?: number; delay?: number; drift?: number; className?: string; style?: React.CSSProperties }) {
  const reduce = useReducedMotion();
  const shape = useShape(cc);
  const d = useMemo(() => {
    if (!shape) return null;
    const c = geoCentroid(shape);
    const proj = geoAzimuthalEqualArea().rotate([-c[0], -c[1]]).fitExtent([[6, 6], [w - 6, h - 6]], shape);
    const out = geoPath(proj)(shape) ?? null;
    // Micro-states come as a handful of points; blown up they look like crude polygons, so skip them.
    return out && (out.match(/L/g)?.length ?? 0) >= 24 ? out : null;
  }, [shape, w, h]);
  return (
    <motion.svg
      aria-hidden
      viewBox={`0 0 ${w} ${h}`}
      className={`pointer-events-none ${className}`}
      style={style}
      animate={reduce || !drift ? undefined : { y: [0, -8 * drift, 0], rotate: [0, 1.5 * drift, 0] }}
      transition={{ duration: 9, repeat: Infinity, ease: "easeInOut", delay }}
    >
      {d && (
        <>
          <motion.path
            d={d}
            fill={accent}
            initial={{ fillOpacity: 0 }}
            animate={{ fillOpacity: fill }}
            transition={{ delay: delay + (reduce ? 0 : 0.9), duration: 0.8 }}
          />
          <motion.path
            d={d}
            fill="none"
            stroke={accent}
            strokeOpacity={stroke}
            strokeWidth={1.4}
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
            initial={reduce ? false : { pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ delay, duration: 1.4, ease: [0.65, 0, 0.35, 1] }}
          />
        </>
      )}
    </motion.svg>
  );
}

/** Soft drifting light behind the content: two blurred accent blobs. */
export function Aurora({ accent, second = "#3DA9FC" }: { accent: string; second?: string }) {
  const reduce = useReducedMotion();
  const blob = (bg: string, from: Record<string, string>, to: { x: number[]; y: number[] }, dur: number) => (
    <motion.div
      className="absolute h-[60%] w-[70%] rounded-full blur-3xl"
      style={{ ...from, background: `radial-gradient(closest-side, ${bg}, transparent)` }}
      animate={reduce ? undefined : to}
      transition={{ duration: dur, repeat: Infinity, ease: "easeInOut" }}
    />
  );
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden opacity-[0.22]">
      {blob(accent, { left: "-15%", top: "-10%" }, { x: [0, 40, 0], y: [0, 30, 0] }, 14)}
      {blob(second, { right: "-20%", bottom: "-5%" }, { x: [0, -30, 0], y: [0, -40, 0] }, 17)}
    </div>
  );
}

/** A slow radar sweep: concentric rings with a turning beam, for "find the hidden country". */
export function Radar({ accent, className = "" }: { accent: string; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <div aria-hidden className={`pointer-events-none absolute -z-10 aspect-square ${className}`}>
      {[1, 0.74, 0.48, 0.22].map((k, i) => (
        <motion.div
          key={i}
          className="absolute rounded-full border"
          style={{ inset: `${(1 - k) * 50}%`, borderColor: `${accent}${i === 0 ? "30" : "22"}` }}
          animate={reduce ? undefined : { opacity: [0.5, 1, 0.5] }}
          transition={{ duration: 3, repeat: Infinity, delay: i * 0.4 }}
        />
      ))}
      <motion.div
        className="absolute inset-0 rounded-full"
        style={{ background: `conic-gradient(from 0deg, ${accent}00 0deg, ${accent}00 290deg, ${accent}44 360deg)` }}
        animate={reduce ? undefined : { rotate: 360 }}
        transition={{ duration: 6, repeat: Infinity, ease: "linear" }}
      />
      <div className="absolute left-1/2 top-0 h-full w-px -translate-x-1/2" style={{ background: `${accent}18` }} />
      <div className="absolute left-0 top-1/2 h-px w-full -translate-y-1/2" style={{ background: `${accent}18` }} />
    </div>
  );
}
