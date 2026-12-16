import { Lock } from "lucide-react";

/** Covers a whole game card while its game is a locked streak reward. */
export function LockOverlay({ streak, compact = false }: { streak: number; compact?: boolean }) {
  return (
    <div
      data-testid="lock-overlay"
      className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-black/55 text-center text-white backdrop-blur-[6px]"
      style={{ borderRadius: "inherit" }}
    >
      <span className={`grid place-items-center rounded-full bg-white/15 shadow-[inset_0_1px_0_rgba(255,255,255,0.25)] ${compact ? "h-12 w-12" : "h-20 w-20"}`}>
        <Lock size={compact ? 22 : 36} strokeWidth={2.2} />
      </span>
      <span className={`font-display font-bold leading-tight tracking-[-0.03em] ${compact ? "text-[17px]" : "text-[26px]"}`}>{streak}-day streak</span>
      {!compact && <span className="text-[15px] text-white/70">unlocks this game</span>}
    </div>
  );
}
