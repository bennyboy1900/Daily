"use client";

import { Maximize2, Minus, Plus, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { imageCandidates } from "@/lib/wiki-image";

const MIN = 1, MAX = 6;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Sharper file for the viewer: Wikimedia's 1920 px standard thumbnail when we hold the 960 px one. */
function zoomCandidates(src: string, width?: number): string[] {
  const base = imageCandidates(src, width);
  const big = /\/960px-/.test(src) ? imageCandidates(src.replace("/960px-", "/1920px-"), 1920)[0] : null;
  return big ? [big, ...base] : base;
}

/**
 * Full-screen photo viewer: pinch, wheel or the buttons zoom, drag pans,
 * double-click toggles 2.5×, Esc or a tap on the dark backdrop closes it.
 */
export function Lightbox({ src, alt, width, onClose }: { src: string; alt: string; width?: number; onClose: () => void }) {
  const candidates = zoomCandidates(src, width);
  const [tries, setTries] = useState(0);
  const [z, setZ] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ d: number; z: number } | null>(null);
  const drag = useRef<{ x: number; y: number; px: number; py: number; moved: boolean } | null>(null);

  const zoomTo = useCallback((nz: number) => {
    const v = clamp(nz, MIN, MAX);
    setZ(v);
    if (v === 1) setPos({ x: 0, y: 0 });
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "+" || e.key === "=") zoomTo(z * 1.5);
      else if (e.key === "-") zoomTo(z / 1.5);
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose, z, zoomTo]);

  const onPointerDown = (e: React.PointerEvent) => {
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()] as [{ x: number; y: number }, { x: number; y: number }];
      pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y), z };
      drag.current = null;
    } else drag.current = { x: e.clientX, y: e.clientY, px: pos.x, py: pos.y, moved: false };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch.current && pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()] as [{ x: number; y: number }, { x: number; y: number }];
      zoomTo((pinch.current.z * Math.hypot(a.x - b.x, a.y - b.y)) / Math.max(1, pinch.current.d));
    } else if (drag.current && z > 1) {
      const dx = e.clientX - drag.current.x, dy = e.clientY - drag.current.y;
      if (Math.abs(dx) + Math.abs(dy) > 3) drag.current.moved = true;
      setPos({ x: drag.current.px + dx, y: drag.current.py + dy });
    }
  };
  const onPointerUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
    if (pointers.current.size === 0) drag.current = null;
  };

  return createPortal(
    <motion.div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 backdrop-blur-sm"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      role="dialog"
      aria-modal="true"
      aria-label={alt ? `Photo: ${alt}` : "Photo"}
      // Portals bubble through the React tree: keep taps in the viewer away from the card that opened it.
      onClick={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget) onClose();
      }}
      onPointerDownCapture={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        // Stopping the event here also hides it from window listeners, so the keys are handled here too.
        e.stopPropagation();
        if (e.key === "Escape") onClose();
        else if (e.key === "+" || e.key === "=") zoomTo(z * 1.5);
        else if (e.key === "-") zoomTo(z / 1.5);
      }}
    >
      <div
        className="relative h-full w-full touch-none select-none overflow-hidden"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onWheel={(e) => zoomTo(z * (e.deltaY < 0 ? 1.15 : 1 / 1.15))}
        onDoubleClick={() => zoomTo(z > 1.2 ? 1 : 2.5)}
        onClick={(e) => {
          // A tap on the empty area around the photo closes; a drag never does.
          if (e.target === e.currentTarget && !drag.current?.moved && z === 1) onClose();
        }}
        style={{ cursor: z > 1 ? "grab" : "zoom-in" }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <motion.img
          src={candidates[tries]}
          alt={alt}
          draggable={false}
          onError={() => tries + 1 < candidates.length && setTries(tries + 1)}
          className="pointer-events-none absolute inset-0 m-auto max-h-[88dvh] max-w-[94vw] object-contain shadow-[0_30px_80px_rgba(0,0,0,0.6)]"
          style={{ x: pos.x, y: pos.y }}
          initial={{ scale: 0.92, opacity: 0 }}
          animate={{ scale: z, opacity: 1 }}
          transition={{ type: "spring", stiffness: 320, damping: 32 }}
          referrerPolicy="no-referrer"
        />
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 bg-gradient-to-t from-black/80 to-transparent p-4 pt-10">
        <p className="min-w-0 truncate text-[13px] text-white/70">{alt}</p>
        <div className="pointer-events-auto flex shrink-0 gap-2">
          <button className="icon-btn !bg-white/[0.12]" onClick={() => zoomTo(z / 1.5)} aria-label="Zoom out" disabled={z <= MIN}><Minus size={18} /></button>
          <button className="icon-btn !bg-white/[0.12]" onClick={() => zoomTo(z * 1.5)} aria-label="Zoom in" disabled={z >= MAX}><Plus size={18} /></button>
        </div>
      </div>
      <button className="icon-btn absolute right-4 top-4 !bg-white/[0.12]" onClick={onClose} aria-label="Close photo" autoFocus>
        <X size={20} />
      </button>
    </motion.div>,
    document.body,
  );
}

/** Wraps a picture so a tap opens it in the zoomable viewer. */
export function useLightbox() {
  const [open, setOpen] = useState<{ src: string; alt: string; width?: number } | null>(null);
  const node = (
    <AnimatePresence>{open && <Lightbox key={open.src} src={open.src} alt={open.alt} width={open.width} onClose={() => setOpen(null)} />}</AnimatePresence>
  );
  return { show: setOpen, node };
}

/** Small round "enlarge" button laid over a picture. */
export function ZoomBadge({ onClick, className = "" }: { onClick: (e: React.MouseEvent) => void; className?: string }) {
  return (
    <span
      role="button"
      tabIndex={0}
      aria-label="Enlarge photo"
      onClick={(e) => {
        e.stopPropagation();
        onClick(e);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          e.stopPropagation();
          onClick(e as unknown as React.MouseEvent);
        }
      }}
      className={`absolute z-10 grid h-8 w-8 cursor-zoom-in place-items-center rounded-full bg-black/55 text-white/90 backdrop-blur transition hover:scale-110 hover:bg-black/75 ${className}`}
    >
      <Maximize2 size={14} />
    </span>
  );
}

/**
 * A small photo next to a question or a fact. A tap opens it big and zoomable;
 * the corner glyph tells players it can be opened.
 */
export function PhotoThumb({ src, alt, className = "", rounded = 16 }: { src?: string; alt: string; className?: string; rounded?: number }) {
  const { show, node } = useLightbox();
  const candidates = src ? imageCandidates(src, 330) : [];
  const [tries, setTries] = useState(0);
  const [loaded, setLoaded] = useState(false);
  if (!src || tries >= candidates.length) return null;
  return (
    <>
      <motion.button
        type="button"
        aria-label={`Enlarge photo: ${alt}`}
        onClick={(e) => {
          e.stopPropagation();
          show({ src, alt });
        }}
        onKeyDown={(e) => e.stopPropagation()}
        className={`group relative shrink-0 cursor-zoom-in overflow-hidden bg-white/[0.06] shadow-[0_8px_24px_rgba(0,0,0,0.35)] ring-1 ring-white/10 ${className}`}
        style={{ borderRadius: rounded }}
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: loaded ? 1 : 0.4, scale: 1 }}
        whileHover={{ scale: 1.04 }}
        whileTap={{ scale: 0.96 }}
        transition={{ duration: 0.3 }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={candidates[tries]}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
          onLoad={() => setLoaded(true)}
          onError={() => setTries(tries + 1)}
          decoding="async"
          draggable={false}
          referrerPolicy="no-referrer"
        />
        <span className="absolute bottom-1 right-1 grid h-5 w-5 place-items-center rounded-full bg-black/60 text-white/90 backdrop-blur transition group-hover:scale-110">
          <Maximize2 size={10} />
        </span>
      </motion.button>
      {node}
    </>
  );
}

/** The question's own picture, added to every single-item content challenge on the server. */
export const photoOf = (c: unknown): string | undefined => (c as { photo?: string } | null)?.photo;
