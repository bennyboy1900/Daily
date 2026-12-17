"use client";

import { useEffect, useRef } from "react";
import type { TimeStyle } from "./core";

/** Smooth pseudo-noise: a sum of sines with incommensurate frequencies. No audible/visible beat. */
function noiseFn(seed: number) {
  const r = (k: number) => {
    const x = Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453;
    return x - Math.floor(x);
  };
  const terms = Array.from({ length: 4 }, (_, i) => ({ f: 0.13 + r(i) * 0.9 * (i + 1) * 0.37, p: r(i + 10) * Math.PI * 2, a: 1 / (i + 1) }));
  const norm = terms.reduce((s, x) => s + x.a, 0);
  return (t: number, k = 0) => terms.reduce((s, x) => s + x.a * Math.sin(t * x.f * (1 + k * 0.17) + x.p + k), 0) / norm;
}

function hexToRgb(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255] as const;
}

/**
 * Organic, non-periodic motion. Nothing in it progresses with time, so it can't be read as a clock.
 * `calm` is the quieter variant used while the player is holding.
 */
export function TimeCanvas({ style, seed, accent, calm = false, intensity = 1, tempo = 1 }: { style: TimeStyle; seed: number; accent: string; calm?: boolean; intensity?: number; /** Playback speed of the motion (tempo rounds mislead on purpose). */ tempo?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const n = noiseFn(seed);
    const [ar, ag, ab] = hexToRgb(accent);
    let w = 0, h = 0, raf = 0;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const resize = () => {
      const r = canvas.getBoundingClientRect();
      w = r.width;
      h = r.height;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    const start = performance.now();
    const speed = (calm ? 0.35 : 1) * tempo;

    const draw = (now: number) => {
      const t = ((now - start) / 1000) * speed + seed % 100;
      ctx.clearRect(0, 0, w, h);
      const cx = w / 2, cy = h / 2;
      const R = Math.min(w, h) * 0.46;
      ctx.lineWidth = 1.4;
      if (style === "rings") {
        for (let i = 0; i < 14; i++) {
          const k = i / 14;
          const rr = R * (0.08 + k * 0.92) * (1 + 0.05 * n(t * 0.7, i));
          const ox = n(t * 0.5, i + 3) * R * 0.12 * (1 - k), oy = n(t * 0.43, i + 7) * R * 0.12 * (1 - k);
          ctx.strokeStyle = `rgba(${Math.round(ar * (0.5 + k * 0.5) + 140 * (1 - k))},${Math.round(ag * 0.8 + 120 * (1 - k))},${ab},${(0.75 - k * 0.45) * intensity})`;
          ctx.beginPath();
          ctx.ellipse(cx + ox, cy + oy, rr, rr * (1 + 0.04 * n(t, i + 11)), n(t * 0.2, i) * 0.6, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else if (style === "orbit") {
        for (let i = 0; i < 7; i++) {
          const k = (i + 1) / 7;
          const a = t * (0.35 + 0.25 * n(t * 0.1, i)) * (i % 2 ? 1 : -1) + i;
          ctx.strokeStyle = `rgba(255,255,255,${0.08 * intensity})`;
          ctx.beginPath();
          ctx.ellipse(cx, cy, R * k, R * k * 0.62, n(t * 0.05, i) * 0.8, 0, Math.PI * 2);
          ctx.stroke();
          const px = cx + Math.cos(a) * R * k, py = cy + Math.sin(a) * R * k * 0.62;
          const g = ctx.createRadialGradient(px, py, 0, px, py, 16);
          g.addColorStop(0, `rgba(${ar},${ag},${ab},${0.95 * intensity})`);
          g.addColorStop(1, `rgba(${ar},${ag},${ab},0)`);
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(px, py, 16, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (style === "bloom") {
        const petals = 9;
        for (let i = 0; i < petals; i++) {
          const a = (i / petals) * Math.PI * 2 + n(t * 0.15, 1) * 0.8;
          const len = R * (0.55 + 0.25 * n(t * 0.6, i));
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(a);
          ctx.strokeStyle = `rgba(${ar},${ag},${ab},${0.6 * intensity})`;
          ctx.fillStyle = `rgba(${ar},${ag},${ab},${0.07 * intensity})`;
          ctx.beginPath();
          ctx.ellipse(len / 2, 0, len / 2, len * (0.16 + 0.05 * n(t, i + 4)), 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      } else if (style === "drift") {
        for (let i = 0; i < 46; i++) {
          const px = cx + n(t * 0.22, i) * R * 1.05, py = cy + n(t * 0.19, i + 50) * R * 1.05;
          const s = 2 + 3 * (0.5 + 0.5 * n(t * 0.4, i + 100));
          ctx.fillStyle = `rgba(${ar},${ag},${ab},${(0.35 + 0.5 * (0.5 + 0.5 * n(t * 0.3, i + 7))) * intensity})`;
          ctx.beginPath();
          ctx.arc(px, py, s, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        for (let j = 0; j < 9; j++) {
          const y0 = cy + (j - 4) * R * 0.18;
          ctx.strokeStyle = `rgba(${ar},${ag},${ab},${(0.15 + 0.08 * (4 - Math.abs(j - 4))) * intensity})`;
          ctx.beginPath();
          for (let x = 0; x <= w; x += 8) {
            const y = y0 + Math.sin(x * 0.012 + t * (0.6 + j * 0.07) + j) * R * 0.08 * (1 + n(t * 0.3, j));
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [style, seed, accent, calm, intensity, tempo]);
  return <canvas ref={ref} className="absolute inset-0 h-full w-full" aria-hidden />;
}
