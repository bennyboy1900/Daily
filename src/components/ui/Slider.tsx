"use client";

import { useCallback, useRef, useState } from "react";

interface SliderProps {
  /** Normalized 0..1. */
  value: number;
  onChange: (v: number) => void;
  onCommit?: (v: number) => void;
  orientation?: "horizontal" | "vertical";
  /** CSS background of the track (gradient, color…). */
  track?: string;
  thickness?: number;
  knob?: number;
  label: string;
  valueText?: string;
  className?: string;
  style?: React.CSSProperties;
  /** Rounded track ends. */
  rounded?: boolean;
  /** Extra hit area around the track, in px. */
  hitSlop?: number;
  disabled?: boolean;
  /** Track fills the whole element (used by the color columns). */
  fill?: boolean;
  children?: React.ReactNode;
}

/**
 * Pointer-driven slider. While dragging, the knob follows the pointer 1:1 (no easing),
 * with pointer capture so fast swipes never lose the slider. Works for mouse, touch and pen.
 */
export function Slider({
  value, onChange, onCommit, orientation = "horizontal", track = "rgba(255,255,255,0.14)", thickness = 10, knob = 30,
  label, valueText, className = "", style, rounded = true, hitSlop = 16, disabled, fill = false, children,
}: SliderProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);
  const vertical = orientation === "vertical";
  const latest = useRef(value);
  latest.current = value;

  const fromEvent = useCallback(
    (e: React.PointerEvent) => {
      const el = ref.current;
      if (!el) return latest.current;
      const r = el.getBoundingClientRect();
      const half = knob / 2;
      const t = vertical
        ? 1 - (e.clientY - r.top - half) / Math.max(1, r.height - knob)
        : (e.clientX - r.left - half) / Math.max(1, r.width - knob);
      return Math.min(1, Math.max(0, t));
    },
    [knob, vertical],
  );

  const onPointerDown = (e: React.PointerEvent) => {
    if (disabled || (e.pointerType === "mouse" && e.button !== 0)) return;
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setDragging(true);
    const v = fromEvent(e);
    onChange(v);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!dragging) return;
    onChange(fromEvent(e));
  };
  const end = (e: React.PointerEvent) => {
    if (!dragging) return;
    setDragging(false);
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {}
    onCommit?.(latest.current);
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    const step = e.shiftKey ? 0.05 : 0.005;
    let v = value;
    if (e.key === "ArrowRight" || e.key === "ArrowUp") v += step;
    else if (e.key === "ArrowLeft" || e.key === "ArrowDown") v -= step;
    else if (e.key === "Home") v = 0;
    else if (e.key === "End") v = 1;
    else return;
    e.preventDefault();
    onChange(Math.min(1, Math.max(0, v)));
  };

  const pos = `calc(${value} * (100% - ${knob}px))`;
  const knobSize = dragging ? knob * 1.12 : knob;
  return (
    <div
      ref={ref}
      role="slider"
      tabIndex={disabled ? -1 : 0}
      aria-label={label}
      aria-orientation={orientation}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(value * 100)}
      aria-valuetext={valueText}
      aria-disabled={disabled}
      className={`slider-track game-surface ${className}`}
      style={{
        ...(vertical ? { width: Math.max(thickness, knob) + hitSlop, height: "100%" } : { height: Math.max(thickness, knob) + hitSlop, width: "100%" }),
        ...style,
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={end}
      onPointerCancel={end}
      onLostPointerCapture={() => setDragging(false)}
      onKeyDown={onKeyDown}
    >
      <div
        aria-hidden
        style={{
          position: "absolute",
          background: track,
          borderRadius: rounded ? thickness : 0,
          ...(fill
            ? { inset: 0 }
            : vertical
            ? { top: 0, bottom: 0, left: "50%", width: thickness, transform: "translateX(-50%)" }
            : { left: 0, right: 0, top: "50%", height: thickness, transform: "translateY(-50%)" }),
        }}
      />
      {children}
      <div
        aria-hidden
        className="slider-knob"
        style={{
          width: knobSize,
          height: knobSize,
          ...(vertical
            ? { left: "50%", bottom: pos, transform: `translate(-50%, ${(knobSize - knob) / 2}px)` }
            : { top: "50%", left: pos, transform: `translate(${-(knobSize - knob) / 2}px, -50%)` }),
        }}
      />
    </div>
  );
}
