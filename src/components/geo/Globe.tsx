"use client";

import { geoCentroid, geoDistance, geoGraticule10, geoInterpolate, geoOrthographic, geoPath, type GeoPermissibleObjects } from "d3-geo";
import { Minus, Plus, RotateCcw } from "lucide-react";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { feature, mesh } from "topojson-client";
import type { Topology } from "topojson-specification";

type LonLat = [number, number];
type Land = GeoPermissibleObjects;

/* Land outlines load once per page and are shared by every globe. */
const landCache: Partial<Record<"110m" | "50m", Promise<Land>>> = {};
function loadLand(res: "110m" | "50m"): Promise<Land> {
  return (landCache[res] ??= fetch(`/geo/land-${res}.json`)
    .then((r) => r.json())
    .then((t: Topology) => feature(t, t.objects.land!) as unknown as Land));
}

/* Country borders (one mesh, no names) for games that want a little orientation. */
let bordersCache: Promise<Land> | undefined;
function loadBorders(): Promise<Land> {
  return (bordersCache ??= fetch("/geo/countries-110m.json")
    .then((r) => r.json())
    .then((t: Topology) => mesh(t, t.objects.countries as never, (a, b) => a !== b) as unknown as Land));
}

/* Country names (label point + area in km², largest first) for globes that show names. */
type Label = { n: string; at: LonLat; a: number };
let labelsCache: Promise<Label[]> | undefined;
function loadLabels(): Promise<Label[]> {
  return (labelsCache ??= fetch("/geo/labels.json").then((r) => r.json() as Promise<Label[]>));
}
const EARTH_KM = 6371;

export interface GlobeMark {
  at: LonLat;
  color: string;
  label?: string;
  /** "pin": a map pin standing on the point (the player's guess); "target": rings (the answer). */
  kind?: "dot" | "pin" | "target";
}

export interface GlobeProps {
  /** Where the globe faces at first and after reset. */
  focus?: LonLat;
  /** Tap (not drag) on the globe: the point on the surface. */
  onPick?: (p: LonLat) => void;
  marks?: GlobeMark[];
  /** A country (or any shape) to fill, e.g. the answer after the round. */
  highlight?: GeoPermissibleObjects | null;
  highlightColor?: string;
  /** Great-circle line between two points (guess → nearest part of the answer). */
  arc?: [LonLat, LonLat] | null;
  /** Turn the globe to this point (animated), e.g. to show the answer. */
  flyTo?: LonLat | null;
  flyZoom?: number;
  accent?: string;
  className?: string;
  /** Drag and zoom (default true). */
  interactive?: boolean;
  /** Slow idle spin until the first touch. */
  spin?: boolean;
  /** Pin mode: one finger places and drags the pin instead of turning the globe. */
  pinMode?: boolean;
  /** Faint country borders. */
  borders?: boolean;
  /** Country names: big countries first, smaller ones appear as you zoom in. */
  labels?: boolean;
  /** Draw the arc in as a solid line instead of a dashed one. */
  arcDraw?: boolean;
  arcColor?: string;
  /** Zoom and reset buttons (default true while interactive). */
  controls?: boolean;
  /** Called once the user turns or zooms the globe for the first time. */
  onTouch?: () => void;
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const MIN_Z = 1, MAX_Z = 14;

/**
 * An orthographic globe in SVG: drag to turn it (with momentum), pinch or wheel
 * to zoom, tap to pick a point. Land and sea, with optional borders and country names.
 * Rendering bypasses React during gestures, and a coarse coastline is used while
 * the globe moves, the detailed one when it rests or is zoomed in.
 */
export function Globe({ focus = [10, 20], onPick, marks = [], highlight, highlightColor, arc, flyTo, flyZoom = 2.2, accent = "#fff", className = "", interactive = true, spin = false, pinMode = false, borders = false, labels = false, arcDraw = false, arcColor = "#fff", onTouch, controls = true }: GlobeProps) {
  const box = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState(320);
  const [land, setLand] = useState<{ coarse?: Land; fine?: Land; borders?: Land }>({});
  const [names, setNames] = useState<Label[]>([]);
  const view = useRef({ rot: [-focus[0], -focus[1]] as [number, number], zoom: 1, moving: false });
  const raf = useRef(0);
  const anim = useRef(0);
  const props = useRef({ marks, highlight, highlightColor, arc, accent });
  props.current = { marks, highlight, highlightColor, arc, accent };

  useEffect(() => {
    let live = true;
    loadLand("110m").then((coarse) => live && setLand((l) => ({ ...l, coarse })));
    loadLand("50m").then((fine) => live && setLand((l) => ({ ...l, fine })));
    if (borders) loadBorders().then((b) => live && setLand((l) => ({ ...l, borders: b })));
    if (labels) loadLabels().then((n) => live && setNames(n));
    return () => {
      live = false;
    };
  }, []);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize(Math.max(160, Math.min(el.clientWidth, el.clientHeight || el.clientWidth))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const projection = useCallback(() => {
    const v = view.current;
    const r = (size / 2 - 6) * v.zoom;
    return geoOrthographic().scale(r).translate([size / 2, size / 2]).rotate([v.rot[0], v.rot[1], 0]).clipAngle(90).precision(v.moving ? 1.2 : 0.4);
  }, [size]);

  const draw = useCallback(() => {
    const el = svg.current;
    if (!el) return;
    const v = view.current;
    const p = projection();
    const path = geoPath(p);
    const q = (sel: string) => el.querySelector(sel);
    const sphere = path({ type: "Sphere" }) ?? "";
    q("[data-sphere]")?.setAttribute("d", sphere);
    q("[data-shade]")?.setAttribute("d", sphere);
    q("[data-grat]")?.setAttribute("d", path(geoGraticule10()) ?? "");
    const useFine = land.fine && (!v.moving || v.zoom > 2.5);
    const l = useFine ? land.fine : land.coarse ?? land.fine;
    q("[data-land]")?.setAttribute("d", l ? path(l) ?? "" : "");
    q("[data-borders]")?.setAttribute("d", land.borders ? path(land.borders) ?? "" : "");
    const { marks: ms, highlight: hl, arc: a } = props.current;
    const hlPath = hl ? path(hl) ?? "" : "";
    q("[data-hl]")?.setAttribute("d", hlPath);
    // Microstates would vanish at globe scale: ring them.
    const ring = q("[data-hlring]");
    if (ring) {
      let show = false;
      if (hl) {
        const b = path.bounds(hl);
        const c = geoCentroid(hl);
        const visible = geoDistance(c, [-v.rot[0], -v.rot[1]]) < Math.PI / 2 - 0.05;
        const small = Math.max(b[1][0] - b[0][0], b[1][1] - b[0][1]) < 14;
        const xy = p(c);
        if (visible && small && xy) {
          ring.setAttribute("cx", String(xy[0]));
          ring.setAttribute("cy", String(xy[1]));
          show = true;
        }
      }
      ring.setAttribute("opacity", show ? "1" : "0");
    }
    placeLabels(el, p, v, names);
    q("[data-arc]")?.setAttribute("d", a ? path({ type: "LineString", coordinates: a }) ?? "" : "");
    ms.forEach((m, i) => {
      const g = q(`[data-mark="${i}"]`);
      if (!g) return;
      const vis = geoDistance(m.at, [-v.rot[0], -v.rot[1]]) < Math.PI / 2 - 0.02;
      const xy = p(m.at);
      g.setAttribute("opacity", vis && xy ? "1" : "0");
      if (xy) g.setAttribute("transform", `translate(${xy[0]},${xy[1]})`);
    });
  }, [projection, land, names]);

  const schedule = useCallback(() => {
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(draw);
  }, [draw]);

  useEffect(() => {
    draw();
  }, [draw, marks, highlight, arc, highlightColor]);

  /* Idle spin until the first interaction. */
  const touched = useRef(false);
  const onTouchRef = useRef(onTouch);
  onTouchRef.current = onTouch;
  const userTouch = () => {
    if (!touched.current) onTouchRef.current?.();
    touched.current = true;
  };
  useEffect(() => {
    if (!spin || touched.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let id = 0;
    let last = performance.now();
    const tick = (t: number) => {
      if (touched.current) return;
      view.current.rot[0] += (t - last) * 0.006;
      last = t;
      draw();
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [spin, draw]);

  const animateTo = useCallback(
    (rot: [number, number], zoom: number, ms = 900) => {
      cancelAnimationFrame(anim.current);
      const v = view.current;
      const from = { rot: [...v.rot] as [number, number], zoom: v.zoom };
      const interp = geoInterpolate([-from.rot[0], -from.rot[1]], [-rot[0], -rot[1]]);
      const t0 = performance.now();
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const step = (t: number) => {
        const k = reduce ? 1 : Math.min(1, (t - t0) / ms);
        const e = k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2;
        const [lon, lat] = interp(e);
        v.rot = [-lon, -lat];
        v.zoom = from.zoom * (zoom / from.zoom) ** e;
        v.moving = k < 1;
        draw();
        if (k < 1) anim.current = requestAnimationFrame(step);
      };
      anim.current = requestAnimationFrame(step);
    },
    [draw],
  );

  useEffect(() => {
    if (flyTo) {
      touched.current = true;
      animateTo([-flyTo[0], -flyTo[1]], flyZoom, 1100);
    }
  }, [flyTo, flyZoom, animateTo]);

  /* Gestures: one pointer turns, two pinch; a short still press is a tap. */
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ x0: number; y0: number; t0: number; moved: number; vx: number; vy: number; lt: number; pinch?: { d0: number; z0: number } } | null>(null);

  const radius = () => (size / 2 - 6) * view.current.zoom;
  const turn = (dx: number, dy: number) => {
    const v = view.current;
    const k = 180 / Math.PI / radius();
    v.rot = [v.rot[0] + dx * k, clamp(v.rot[1] - dy * k, -89, 89)];
  };

  /** The surface point under a client position, if it is on the visible half. */
  const pointAt = (clientX: number, clientY: number): LonLat | null => {
    const rect = svg.current!.getBoundingClientRect();
    const p = projection().invert?.([((clientX - rect.left) / rect.width) * size, ((clientY - rect.top) / rect.height) * size]);
    const v = view.current;
    return p && geoDistance(p, [-v.rot[0], -v.rot[1]]) < Math.PI / 2 ? [p[0], p[1]] : null;
  };
  const dragPin = useRef(false);

  const onDown = (e: React.PointerEvent) => {
    if (!interactive) return;
    if (pinMode && onPick && pointers.current.size === 0) {
      userTouch();
      cancelAnimationFrame(anim.current);
      (e.currentTarget as Element).setPointerCapture(e.pointerId);
      dragPin.current = true;
      const p = pointAt(e.clientX, e.clientY);
      if (p) onPick(p);
      return;
    }
    userTouch();
    cancelAnimationFrame(anim.current);
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pts = [...pointers.current.values()];
    if (pts.length === 1) gesture.current = { x0: e.clientX, y0: e.clientY, t0: performance.now(), moved: 0, vx: 0, vy: 0, lt: performance.now() };
    else if (pts.length === 2 && gesture.current) {
      gesture.current.moved = 99; // never a tap
      gesture.current.pinch = { d0: Math.hypot(pts[0]!.x - pts[1]!.x, pts[0]!.y - pts[1]!.y), z0: view.current.zoom };
    }
  };
  const onMove = (e: React.PointerEvent) => {
    if (dragPin.current) {
      const p = pointAt(e.clientX, e.clientY);
      if (p) onPick?.(p);
      return;
    }
    const prev = pointers.current.get(e.pointerId);
    const g = gesture.current;
    if (!prev || !g) return;
    const cur = { x: e.clientX, y: e.clientY };
    pointers.current.set(e.pointerId, cur);
    const pts = [...pointers.current.values()];
    view.current.moving = true;
    if (pts.length >= 2 && g.pinch) {
      const d = Math.hypot(pts[0]!.x - pts[1]!.x, pts[0]!.y - pts[1]!.y);
      view.current.zoom = clamp(g.pinch.z0 * (d / Math.max(1, g.pinch.d0)), MIN_Z, MAX_Z);
    } else {
      const dx = cur.x - prev.x, dy = cur.y - prev.y;
      g.moved += Math.hypot(dx, dy);
      const now = performance.now();
      const dt = Math.max(1, now - g.lt);
      g.vx = 0.8 * (dx / dt) + 0.2 * g.vx;
      g.vy = 0.8 * (dy / dt) + 0.2 * g.vy;
      g.lt = now;
      turn(dx, dy);
    }
    schedule();
  };
  const onUp = (e: React.PointerEvent) => {
    if (dragPin.current) {
      dragPin.current = false;
      return;
    }
    const g = gesture.current;
    pointers.current.delete(e.pointerId);
    if (pointers.current.size > 0) {
      if (g) g.pinch = undefined;
      return;
    }
    gesture.current = null;
    if (!g) return;
    if (g.moved < 7 && performance.now() - g.t0 < 600 && onPick) {
      const p = pointAt(e.clientX, e.clientY);
      if (p) onPick(p);
      view.current.moving = false;
      draw();
      return;
    }
    // Momentum: keep turning and slow down.
    let vx = g.vx * 16, vy = g.vy * 16;
    if (performance.now() - g.lt > 80 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) vx = vy = 0;
    const step = () => {
      vx *= 0.93;
      vy *= 0.93;
      if (Math.hypot(vx, vy) < 0.15) {
        view.current.moving = false;
        draw();
        return;
      }
      turn(vx, vy);
      draw();
      anim.current = requestAnimationFrame(step);
    };
    anim.current = requestAnimationFrame(step);
  };

  useEffect(() => {
    const el = svg.current;
    if (!el || !interactive) return;
    let idle = 0;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      userTouch();
      view.current.zoom = clamp(view.current.zoom * Math.exp(-e.deltaY * 0.0016), MIN_Z, MAX_Z);
      view.current.moving = true;
      schedule();
      clearTimeout(idle);
      idle = window.setTimeout(() => {
        view.current.moving = false;
        draw();
      }, 140);
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, [interactive, schedule, draw]);

  const zoomBy = (k: number) => {
    userTouch();
    animateTo([...view.current.rot] as [number, number], clamp(view.current.zoom * k, MIN_Z, MAX_Z), 260);
  };
  const reset = () => {
    userTouch();
    animateTo([-focus[0], -focus[1]], 1, 700);
  };

  const hc = highlightColor ?? accent;
  // Zoomed in, the globe is seen through a round lens of its resting size, never a square cut.
  const lens = `globe-lens-${useId().replace(/:/g, "")}`;
  return (
    <div ref={box} className={`relative aspect-square w-full select-none ${className}`}>
      <svg
        ref={svg}
        viewBox={`0 0 ${size} ${size}`}
        className={`absolute inset-0 h-full w-full touch-none ${interactive ? (pinMode ? "cursor-crosshair" : "cursor-grab active:cursor-grabbing") : ""}`}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        role="img"
        aria-label="Globe. Drag to turn, pinch or scroll to zoom, tap to place your answer."
      >
        <defs>
          <radialGradient id="globe-sea" cx="38%" cy="32%" r="75%">
            <stop offset="0%" stopColor="#1d3550" />
            <stop offset="100%" stopColor="#0b1624" />
          </radialGradient>
          <radialGradient id="globe-shade" cx="35%" cy="30%" r="80%">
            <stop offset="60%" stopColor="#000" stopOpacity="0" />
            <stop offset="100%" stopColor="#000" stopOpacity="0.45" />
          </radialGradient>
          <clipPath id={lens}>
            <circle cx={size / 2} cy={size / 2} r={size / 2 - 6} />
          </clipPath>
        </defs>
        <g clipPath={`url(#${lens})`}>
        <path data-sphere fill="url(#globe-sea)" />
        <path data-grat fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth={0.6} />
        <path data-land fill="#d9d3c4" fillOpacity={0.9} stroke="#bdb6a6" strokeWidth={0.3} />
        {borders && <path data-borders fill="none" stroke="#6f6a5e" strokeOpacity={0.45} strokeWidth={0.5} strokeLinejoin="round" style={{ pointerEvents: "none" }} />}
        {names.length > 0 && (
          <g data-labels style={{ pointerEvents: "none" }} fontWeight={650} fill="#2e2a23" stroke="#d9d3c4" strokeWidth={2.6} strokeLinejoin="round" paintOrder="stroke" textAnchor="middle" dominantBaseline="central">
            {names.map((l, i) => (
              <text key={i} data-label={i} visibility="hidden">
                {l.n}
              </text>
            ))}
          </g>
        )}
        <path data-hl fill={hc} fillOpacity={0.85} stroke={hc} strokeWidth={1.2} />
        <circle data-hlring r={11} fill="none" stroke={hc} strokeWidth={2.5} opacity={0} />
        {arcDraw ? (
          <path key={arc ? `${arc[0]}${arc[1]}` : "none"} data-arc fill="none" stroke={arcColor} strokeWidth={2.4} strokeLinecap="round" pathLength={1} strokeDasharray="1 1" className="globe-arc-draw" style={{ pointerEvents: "none" }} />
        ) : (
          <path data-arc fill="none" stroke="#fff" strokeWidth={2} strokeDasharray="5 5" strokeLinecap="round" />
        )}
        {marks.map((m, i) => (
          <g key={i} data-mark={i} opacity={0} style={{ pointerEvents: "none" }}>
            {m.kind === "pin" ? (
              <>
                <ellipse rx={5} ry={2} fill="#000" opacity={0.35} />
                <path d="M0 0C-1.5-6-9-11-9-18a9 9 0 0 1 18 0C9-11 1.5-6 0 0z" fill={m.color} stroke="#111" strokeWidth={1.6} />
                <circle cy={-18} r={3.4} fill="#111" />
              </>
            ) : m.kind === "target" ? (
              <>
                <circle r={16} fill="none" stroke={m.color} strokeWidth={2} className="globe-target-ring" />
                <circle r={9} fill={m.color} opacity={0.25} />
                <circle r={5.5} fill={m.color} stroke="#111" strokeWidth={2} />
              </>
            ) : (
              <>
                <circle r={13} fill={m.color} opacity={0.22} />
                <circle r={6} fill={m.color} stroke="#111" strokeWidth={2} />
              </>
            )}
            {m.label && (
              <text y={-14} textAnchor="middle" fontSize={12} fontWeight={700} fill="#fff" stroke="#000" strokeWidth={3} paintOrder="stroke">
                {m.label}
              </text>
            )}
          </g>
        ))}
        <path data-shade fill="url(#globe-shade)" style={{ pointerEvents: "none" }} />
        </g>
      </svg>
      {interactive && controls && (
        <div className="absolute bottom-1 right-1 flex flex-col gap-1.5">
          <button className="icon-btn !h-9 !w-9 !bg-black/45 backdrop-blur" onClick={() => zoomBy(1.6)} aria-label="Zoom in"><Plus size={17} /></button>
          <button className="icon-btn !h-9 !w-9 !bg-black/45 backdrop-blur" onClick={() => zoomBy(1 / 1.6)} aria-label="Zoom out"><Minus size={17} /></button>
          <button className="icon-btn !h-9 !w-9 !bg-black/45 backdrop-blur" onClick={reset} aria-label="Reset view"><RotateCcw size={16} /></button>
        </div>
      )}
    </div>
  );
}

/**
 * Shows the names that fit: a country gets its name once its on-screen size passes a few pixels,
 * bigger countries win when two names would overlap, and names fade out towards the rim.
 */
function placeLabels(el: SVGSVGElement, p: ReturnType<typeof geoOrthographic>, v: { rot: [number, number] }, names: Label[]) {
  if (!names.length) return;
  const nodes = el.querySelectorAll<SVGTextElement>("[data-label]");
  const r = p.scale();
  const centre: LonLat = [-v.rot[0], -v.rot[1]];
  const taken: [number, number, number, number][] = [];
  const c0 = p.translate()[0], lensR = c0 - 6;
  // A name must sit wholly inside the round lens, never cut by its rim.
  const inLens = (x: number, y: number) => Math.hypot(x - c0, y - c0) < lensR - 2;
  names.forEach((l, i) => {
    const node = nodes[i];
    if (!node) return;
    const extent = (Math.sqrt(Math.max(1, l.a)) / EARTH_KM) * r;
    const d = geoDistance(l.at, centre);
    const xy = extent >= 12 && d < 1.25 ? p(l.at) : null;
    let show = false;
    if (xy) {
      const fs = clamp(8.5 + extent * 0.025, 9, 13);
      const w = l.n.length * fs * 0.56 + 4, h = fs + 3;
      const box: [number, number, number, number] = [xy[0] - w / 2, xy[1] - h / 2, xy[0] + w / 2, xy[1] + h / 2];
      const inside = inLens(box[0], box[1]) && inLens(box[2], box[1]) && inLens(box[0], box[3]) && inLens(box[2], box[3]);
      if (inside && !taken.some((b) => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1])) {
        taken.push(box);
        show = true;
        node.setAttribute("x", xy[0].toFixed(1));
        node.setAttribute("y", xy[1].toFixed(1));
        node.setAttribute("font-size", fs.toFixed(1));
        node.setAttribute("opacity", String(clamp((1.25 - d) / 0.3, 0, 1) * 0.85));
      }
    }
    node.setAttribute("visibility", show ? "visible" : "hidden");
  });
}
