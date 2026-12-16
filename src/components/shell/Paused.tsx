"use client";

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

export function GetReady({ accent, text }: { accent: string; text?: string }) {
  return (
    <div className="absolute inset-0 grid place-items-center">
      <div className="flex flex-col items-center gap-4">
        <span className="relative grid h-14 w-14 place-items-center">
          <span className="absolute inset-0 animate-ping rounded-full opacity-30" style={{ background: accent }} />
          <span className="h-3 w-3 rounded-full" style={{ background: accent }} />
        </span>
        {text && <span className="text-[15px] font-medium text-white/60">{text}</span>}
      </div>
    </div>
  );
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
