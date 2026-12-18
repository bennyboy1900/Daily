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

/* Country borders (one mesh, no names) for games that want a little orientation.
   The 50m set loads only once someone zooms in, so its borders meet the detailed coast. */
const bordersCache: Partial<Record<"110m" | "50m", Promise<Land>>> = {};
function loadBorders(res: "110m" | "50m"): Promise<Land> {
  return (bordersCache[res] ??= fetch(`/geo/countries-${res}.json`)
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

/* Map detail for close-up views: cities (biggest first, tier 0 = capital, 1 = world city) and state lines. */
type City = [name: string, lon: number, lat: number, tier: number];
let detailCache: Promise<{ cities: City[]; admin: Land }> | undefined;
function loadDetail() {
  return (detailCache ??= Promise.all([
    fetch("/geo/cities.json").then((r) => r.json() as Promise<City[]>),
    fetch("/geo/admin1.json").then((r) => r.json() as Promise<Land>),
  ]).then(([cities, admin]) => ({ cities, admin })));
}
const CITY_SLOTS = 90;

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
  /** Close up, a map: cities with names and state lines appear as you zoom in. */
  detail?: boolean;
  /** Draw the arc in as a solid line instead of a dashed one. */
  arcDraw?: boolean;
  arcColor?: string;
  /** Zoom and reset buttons (default true while interactive). */
  controls?: boolean;
  /**
   * Fill the whole box instead of a square: zoomed in, the globe grows past its circle
   * and covers the box like a map, as a real globe does when you come close.
   */
  fill?: boolean;
  /** Called once the user turns or zooms the globe for the first time. */
  onTouch?: () => void;
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const MIN_Z = 1, MAX_Z = 40;

/**
 * An orthographic globe in SVG: drag to turn it (with momentum), pinch or wheel
 * to zoom, tap to pick a point. Land and sea, with optional borders and country names.
 * Rendering bypasses React during gestures, and a coarse coastline is used while
 * the globe moves, the detailed one when it rests or is zoomed in.
 */
export function Globe({ focus = [10, 20], onPick, marks = [], highlight, highlightColor, arc, flyTo, flyZoom = 2.2, accent = "#fff", className = "", interactive = true, spin = false, pinMode = false, borders = false, labels = false, detail = false, arcDraw = false, arcColor = "#fff", onTouch, controls = true, fill = false }: GlobeProps) {
  const box = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const [dims, setDims] = useState({ w: 320, h: 320 });
  const { w, h } = dims;
  /** Radius of the whole globe at zoom 1, leaving room for the atmosphere. */
  const base = Math.min(w, h) / 2 - Math.max(8, Math.min(w, h) * 0.035);
  const [land, setLand] = useState<{ coarse?: Land; fine?: Land; borders?: Land; fineBorders?: Land }>({});
  const [names, setNames] = useState<Label[]>([]);
  const [mapDetail, setMapDetail] = useState<{ cities: City[]; admin: Land } | null>(null);
  const detailAsked = useRef(false);
  const view = useRef({ rot: [-focus[0], -focus[1]] as [number, number], zoom: 1, moving: false });
  const raf = useRef(0);
  const fineBordersAsked = useRef(false);
  const anim = useRef(0);
  const props = useRef({ marks, highlight, highlightColor, arc, accent });
  props.current = { marks, highlight, highlightColor, arc, accent };

  useEffect(() => {
    let live = true;
    loadLand("110m").then((coarse) => live && setLand((l) => ({ ...l, coarse })));
    loadLand("50m").then((fine) => live && setLand((l) => ({ ...l, fine })));
    if (borders) loadBorders("110m").then((b) => live && setLand((l) => ({ ...l, borders: b })));
    if (labels) loadLabels().then((n) => live && setNames(n));
    return () => {
      live = false;
    };
  }, []);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const cw = Math.max(160, el.clientWidth);
      const ch = fill ? Math.max(160, el.clientHeight || cw) : cw;
      setDims((d) => (d.w === cw && d.h === ch ? d : { w: cw, h: ch }));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const projection = useCallback(() => {
    const v = view.current;
    const r = base * v.zoom;
    return geoOrthographic().scale(r).translate([w / 2, h / 2]).rotate([v.rot[0], v.rot[1], 0]).clipAngle(90).precision(v.moving ? 1.2 : 0.4);
  }, [w, h, base]);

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
    q("[data-light]")?.setAttribute("d", sphere);
    // The atmosphere: a thin glow around the rim, gone once the rim leaves the box.
    const atmo = q("[data-atmo]");
    if (atmo) {
      const r = p.scale();
      atmo.setAttribute("r", String(r * 1.06));
      atmo.setAttribute("cx", String(w / 2));
      atmo.setAttribute("cy", String(h / 2));
    }
    // The grid helps the ball read as a ball; close up it would only cross the map.
    q("[data-grat]")?.setAttribute("d", v.zoom < 3 ? path(geoGraticule10()) ?? "" : "");
    const useFine = land.fine && (!v.moving || v.zoom > 2.5);
    const l = useFine ? land.fine : land.coarse ?? land.fine;
    q("[data-land]")?.setAttribute("d", l ? path(l) ?? "" : "");
    if (land.borders && v.zoom > 2.2 && !land.fineBorders && !fineBordersAsked.current) {
      fineBordersAsked.current = true;
      loadBorders("50m").then((b) => setLand((x) => ({ ...x, fineBorders: b })));
    }
    const bl = useFine && land.fineBorders && v.zoom > 1.6 ? land.fineBorders : land.borders;
    q("[data-borders]")?.setAttribute("d", bl ? path(bl) ?? "" : "");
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
    if (detail && v.zoom > 1.4 && !detailAsked.current) {
      detailAsked.current = true;
      loadDetail().then(setMapDetail);
    }
    q("[data-admin]")?.setAttribute("d", mapDetail && v.zoom > 2.4 && !(v.moving && v.zoom < 4) ? path(mapDetail.admin) ?? "" : "");
    const taken = placeLabels(el, p, v, names, w, h);
    placeCities(el, p, v, mapDetail?.cities ?? [], w, h, taken);
    q("[data-arc]")?.setAttribute("d", a ? path({ type: "LineString", coordinates: a }) ?? "" : "");
    ms.forEach((m, i) => {
      const g = q(`[data-mark="${i}"]`);
      if (!g) return;
      const vis = geoDistance(m.at, [-v.rot[0], -v.rot[1]]) < Math.PI / 2 - 0.02;
      const xy = p(m.at);
      g.setAttribute("opacity", vis && xy ? "1" : "0");
      if (xy) g.setAttribute("transform", `translate(${xy[0]},${xy[1]})`);
    });
  }, [projection, land, names, w, h, detail, mapDetail]);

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

  const radius = () => base * view.current.zoom;
  const turn = (dx: number, dy: number) => {
    const v = view.current;
    const k = 180 / Math.PI / radius();
    v.rot = [v.rot[0] + dx * k, clamp(v.rot[1] - dy * k, -89, 89)];
  };

  /** The surface point under a client position, if it is on the visible half. */
  const pointAt = (clientX: number, clientY: number): LonLat | null => {
    const rect = svg.current!.getBoundingClientRect();
    const p = projection().invert?.([((clientX - rect.left) / rect.width) * w, ((clientY - rect.top) / rect.height) * h]);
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
  const uid = useId().replace(/:/g, "");
  const gid = (n: string) => `globe-${n}-${uid}`;
  return (
    <div ref={box} className={`relative w-full select-none ${fill ? "h-full" : "aspect-square"} ${className}`}>
      <svg
        ref={svg}
        viewBox={`0 0 ${w} ${h}`}
        className={`absolute inset-0 h-full w-full touch-none overflow-hidden rounded-[22px] ${interactive ? (pinMode ? "cursor-crosshair" : "cursor-grab active:cursor-grabbing") : ""}`}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        role="img"
        aria-label="Globe. Drag to turn, pinch or scroll to zoom, tap to place your answer."
      >
        <defs>
          {/* Sea: a clear light blue, a touch deeper towards the rim. */}
          <radialGradient id={gid("sea")} cx="42%" cy="38%" r="70%">
            <stop offset="0%" stopColor="#bfe0ec" />
            <stop offset="70%" stopColor="#a7d1e2" />
            <stop offset="100%" stopColor="#86b9d0" />
          </radialGradient>
          {/* Sunlight from the upper left and a night side at the rim make it read as a ball. */}
          <radialGradient id={gid("light")} cx="34%" cy="28%" r="62%">
            <stop offset="0%" stopColor="#fff" stopOpacity="0.28" />
            <stop offset="45%" stopColor="#fff" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#fff" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={gid("shade")} cx="40%" cy="36%" r="66%">
            <stop offset="62%" stopColor="#0a1a2a" stopOpacity="0" />
            <stop offset="88%" stopColor="#0a1a2a" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#0a1a2a" stopOpacity="0.5" />
          </radialGradient>
          <radialGradient id={gid("atmo")}>
            <stop offset="88%" stopColor="#7cc4ff" stopOpacity="0.55" />
            <stop offset="93%" stopColor="#4b9be0" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#4b9be0" stopOpacity="0" />
          </radialGradient>
          <filter id={gid("pinshadow")} x="-50%" y="-50%" width="200%" height="200%">
            <feDropShadow dx="0" dy="1.5" stdDeviation="1.6" floodColor="#000" floodOpacity="0.35" />
          </filter>
        </defs>
        <circle data-atmo fill={`url(#${gid("atmo")})`} style={{ pointerEvents: "none" }} />
        <path data-sphere fill={`url(#${gid("sea")})`} />
        <path data-grat fill="none" stroke="#fff" strokeOpacity={0.22} strokeWidth={0.5} />
        <path data-land fill="#4f8f58" stroke="#3f7a48" strokeWidth={0.4} strokeLinejoin="round" />
        {borders && <path data-borders fill="none" stroke="#fff" strokeOpacity={0.6} strokeWidth={0.6} strokeLinejoin="round" style={{ pointerEvents: "none" }} />}
        {names.length > 0 && (
          <g data-labels style={{ pointerEvents: "none" }} fontWeight={650} fill="#fff" stroke="#1f4a28" strokeOpacity={0.55} strokeWidth={2.4} strokeLinejoin="round" paintOrder="stroke" textAnchor="middle" dominantBaseline="central">
            {names.map((l, i) => (
              <text key={i} data-label={i} visibility="hidden">
                {l.n}
              </text>
            ))}
          </g>
        )}
        {detail && <path data-admin fill="none" stroke="#fff" strokeOpacity={0.4} strokeWidth={0.5} strokeDasharray="2 2" style={{ pointerEvents: "none" }} />}
        {detail && (
          <g data-cities style={{ pointerEvents: "none" }} fontSize={10.5} fill="#16241a" stroke="#fff" strokeOpacity={0.85} strokeWidth={2.4} strokeLinejoin="round" paintOrder="stroke" dominantBaseline="central">
            {Array.from({ length: CITY_SLOTS }, (_, i) => (
              <g key={i} data-city={i} visibility="hidden">
                <circle r={2.6} fill="#fff" stroke="#16241a" strokeWidth={1.2} strokeOpacity={1} />
                <text x={5} />
              </g>
            ))}
          </g>
        )}
        <path data-shade fill={`url(#${gid("shade")})`} style={{ pointerEvents: "none" }} />
        <path data-light fill={`url(#${gid("light")})`} style={{ pointerEvents: "none" }} />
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
                <ellipse rx={4.5} ry={1.6} fill="#000" opacity={0.3} />
                <g filter={`url(#${gid("pinshadow")})`}>
                  <path d="M0 0C-1.2-5.5-10-11.5-10-20a10 10 0 0 1 20 0C10-11.5 1.2-5.5 0 0z" fill={m.color} stroke="#fff" strokeWidth={2} strokeLinejoin="round" />
                  <circle cy={-20} r={3.6} fill="#fff" />
                </g>
              </>
            ) : m.kind === "target" ? (
              <>
                <circle r={16} fill="none" stroke="#fff" strokeWidth={2} className="globe-target-ring" />
                <g filter={`url(#${gid("pinshadow")})`}>
                  <circle r={8} fill="#fff" />
                  <circle r={5} fill={m.color} />
                </g>
              </>
            ) : (
              <>
                <g filter={`url(#${gid("pinshadow")})`}>
                  <circle r={7.5} fill="#fff" />
                  <circle r={5} fill={m.color} />
                </g>
              </>
            )}
            {m.label && (
              <text y={-14} textAnchor="middle" fontSize={12} fontWeight={700} fill="#fff" stroke="#000" strokeWidth={3} paintOrder="stroke">
                {m.label}
              </text>
            )}
          </g>
        ))}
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
type Box = [number, number, number, number];
const overlaps = (box: Box, taken: Box[]) => taken.some((b) => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1]);

function placeLabels(el: SVGSVGElement, p: ReturnType<typeof geoOrthographic>, v: { rot: [number, number] }, names: Label[], w: number, h: number): Box[] {
  const taken: Box[] = [];
  if (!names.length) return taken;
  const nodes = el.querySelectorAll<SVGTextElement>("[data-label]");
  const r = p.scale();
  const centre: LonLat = [-v.rot[0], -v.rot[1]];
  const [cx, cy] = p.translate();
  // A name must sit wholly on the globe and inside the box, never cut by the rim or the edge.
  const inLens = (x: number, y: number) => Math.hypot(x - cx, y - cy) < r - 2 && x > 4 && x < w - 4 && y > 4 && y < h - 4;
  names.forEach((l, i) => {
    const node = nodes[i];
    if (!node) return;
    const extent = (Math.sqrt(Math.max(1, l.a)) / EARTH_KM) * r;
    const d = geoDistance(l.at, centre);
    const xy = extent >= 12 && d < 1.25 ? p(l.at) : null;
    let show = false;
    if (xy) {
      const fs = clamp(8.5 + extent * 0.025, 9, 13);
      const bw = l.n.length * fs * 0.56 + 4, bh = fs + 3;
      const box: Box = [xy[0] - bw / 2, xy[1] - bh / 2, xy[0] + bw / 2, xy[1] + bh / 2];
      const inside = inLens(box[0], box[1]) && inLens(box[2], box[1]) && inLens(box[0], box[3]) && inLens(box[2], box[3]);
      if (inside && !overlaps(box, taken)) {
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
  return taken;
}

/**
 * Cities, as on a road map: from a little zoom on, capitals first, then the biggest cities,
 * more of them the closer you come. A fixed pool of slots keeps the DOM small; a city whose
 * name would overlap a name already placed is left out.
 */
function placeCities(el: SVGSVGElement, p: ReturnType<typeof geoOrthographic>, v: { rot: [number, number]; zoom: number }, cities: City[], w: number, h: number, taken: Box[]) {
  const slots = el.querySelectorAll<SVGGElement>("[data-city]");
  if (!slots.length) return;
  let used = 0;
  if (cities.length && v.zoom >= 1.7) {
    const r = p.scale();
    const [cx, cy] = p.translate();
    const centre: LonLat = [-v.rot[0], -v.rot[1]];
    const budget = Math.round(12 * v.zoom ** 2.3);
    const fs = clamp(9.5 + v.zoom * 0.25, 10, 12);
    // Capitals go first, then by size.
    const order = [0, 1, 2];
    for (const tier of order) {
      for (let i = 0; i < cities.length && used < slots.length; i++) {
        const [name, lon, lat, t] = cities[i]!;
        if (t !== tier || (tier === 2 && i > budget) || (tier === 1 && v.zoom < 2.2)) continue;
        if (geoDistance([lon, lat], centre) > 1.35) continue;
        const xy = p([lon, lat]);
        if (!xy || xy[0] < 4 || xy[0] > w - 4 || xy[1] < 4 || xy[1] > h - 4) continue;
        if (Math.hypot(xy[0] - cx, xy[1] - cy) > r - 4) continue;
        const bw = name.length * fs * 0.55 + 9;
        const box: Box = [xy[0] - 4, xy[1] - fs / 2 - 1, xy[0] + bw, xy[1] + fs / 2 + 1];
        if (box[2] > w - 2 || overlaps(box, taken)) continue;
        taken.push(box);
        const g = slots[used++]!;
        g.setAttribute("transform", `translate(${xy[0].toFixed(1)},${xy[1].toFixed(1)})`);
        g.setAttribute("visibility", "visible");
        const text = g.lastElementChild as SVGTextElement;
        if (text.textContent !== name) text.textContent = name;
        text.setAttribute("font-size", fs.toFixed(1));
        text.setAttribute("font-weight", tier === 0 ? "700" : "550");
        const dot = g.firstElementChild as SVGCircleElement;
        dot.setAttribute("r", tier === 0 ? "3.2" : "2.4");
      }
    }
  }
  for (let i = used; i < slots.length; i++) slots[i]!.setAttribute("visibility", "hidden");
}
