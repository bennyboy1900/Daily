"use client";

import { Countdown } from "./Countdown";

/** Shown when the tab was hidden before the player had seen the full task. */
export function Paused({ onResume }: { onResume: () => void }) {
  return (
    <button onClick={onResume} className="absolute inset-0 z-20 grid place-items-center bg-black/80 text-center text-white backdrop-blur-sm">
      <span>
        <span className="block font-display text-[30px] font-bold tracking-[-0.04em]">paused</span>
        <span className="mt-1 block text-[15px] text-white/60">You looked away. Tap to watch again.</span>
      </span>
    </button>
  );
}

/** Ready · set · go after a pause. The first round start is handled by the game shell. */
export function GetReady({ accent, text, active = true }: { accent: string; text?: string; active?: boolean }) {
  return active ? <Countdown accent={accent} label={text} /> : null;
}

export function SubmitButton({ onClick, disabled, label = "Submit", className = "" }: { onClick: () => void; disabled?: boolean; label?: string; className?: string }) {
  return (
    <button className={`round-btn ${className}`} onClick={onClick} disabled={disabled} aria-label={label}>
      <svg width="26" height="26" viewBox="0 0 16 16" fill="none" aria-hidden>
        <path d="M3.5 8.5l3 3 6-7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );
}
