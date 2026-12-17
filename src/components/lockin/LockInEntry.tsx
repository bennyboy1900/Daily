"use client";

import { ArrowRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useApp } from "@/components/providers/AppProviders";
import { loadSession, lockInGames, nextOpen } from "@/lib/lockin";
import { utcDate } from "@/lib/daily";
import { Eyes } from "./Eyes";
import { useLockInWipe } from "./LockInWipe";

/** Start or resume today's Lock In (same session from the banner and the header button). */
function useEntry() {
  const { me } = useApp();
  const wipe = useLockInWipe();
  const [resume, setResume] = useState(false);
  const today = me?.today ?? null;
  useEffect(() => {
    setResume(!!loadSession(today ?? utcDate()));
  }, [today]);
  const next = nextOpen(me);
  return {
    resume,
    next,
    warm: () => wipe.warm(next),
    enter: (el: Element | null) => wipe.enter(el, next),
  };
}

/** Small black key in the header: the same eyes, starts or resumes Lock In. */
export function LockInButton() {
  const e = useEntry();
  const ref = useRef<HTMLButtonElement>(null);
  const label = e.resume ? "Resume Lock In: today's games, one by one" : "Lock In: play today's games, one by one";
  return (
    <button
      ref={ref}
      type="button"
      className="lockin-trigger inline-grid h-10 w-[54px] place-items-center rounded-[12px] bg-[#0b0b0c] transition-transform hover:scale-[1.04] active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)]"
      aria-label={label}
      title={label}
      onPointerEnter={e.warm}
      onFocus={e.warm}
      onClick={() => e.enter(ref.current)}
    >
      <Eyes size={34} />
    </button>
  );
}

/** Flat matte banner under the daily mix. Desktop: text left, eyes centred, action right. */
export function LockInBanner() {
  const e = useEntry();
  const eyes = useRef<HTMLSpanElement>(null);
  const { me } = useApp();
  const games = lockInGames(me);
  const done = games.filter((g) => me?.results[g]).length;
  const all = me !== null && done === games.length;
  const action = all ? "Summary" : e.resume ? "Resume" : "Start";
  return (
    <section aria-label="Lock In" className="lockin-trigger group relative mt-4 overflow-hidden rounded-[26px] bg-[#0b0b0c] text-white sm:mt-5">
      <button type="button" className="absolute inset-0 z-10 rounded-[26px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)]" aria-label={`${action} Lock In: play through today's games, one by one`} onPointerEnter={e.warm} onFocus={e.warm} onClick={() => e.enter(eyes.current)} />
      <div className="relative grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-3 px-6 py-5 sm:grid-cols-[1fr_auto_1fr] sm:px-9 sm:py-6">
        <div className="min-w-0">
          <div className="font-display text-[28px] font-bold leading-none tracking-[-0.04em] sm:text-[32px]">lock in</div>
          <p className="mt-1.5 text-[15px] leading-snug text-white/65 sm:text-[16px]">Play through today&apos;s games, one by one.</p>
        </div>
        <span ref={eyes} className="justify-self-end sm:justify-self-center">
          <Eyes size={96} className="h-auto w-[72px] sm:w-[118px]" />
        </span>
        <div className="col-span-2 flex items-center justify-between gap-3 sm:col-span-1 sm:justify-end">
          {me && done > 0 && !all && <span className="text-[13px] font-semibold text-white/45 tnum">{done} / {games.length} done</span>}
          <span className="ml-auto inline-flex h-12 items-center gap-2 rounded-full px-6 text-[17px] font-bold text-[#111] transition-transform group-hover:translate-x-0.5 sm:ml-0" style={{ background: "var(--lock-yellow)" }}>
            {action} <ArrowRight size={19} strokeWidth={2.6} />
          </span>
        </div>
      </div>
    </section>
  );
}
