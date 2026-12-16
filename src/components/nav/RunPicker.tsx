"use client";

import { motion } from "motion/react";
import { Fragment, useEffect, useRef } from "react";
import { GameIcon } from "@/components/icons/GameIcon";
import { CATEGORIES, runName } from "@/games/meta";
import type { RunId } from "@/games/types";

/** Horizontal, scrollable game selector shared by leaderboards and archive, grouped by category. */
export function RunPicker({ value, onChange }: { value: RunId; onChange: (r: RunId) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const groups: { label: string | null; runs: RunId[] }[] = [{ label: null, runs: ["mix"] }, ...CATEGORIES.filter((c) => c.games.length).map((c) => ({ label: c.title, runs: c.games as RunId[] }))];

  // Keep the selected game in view (deep links land on games far to the right).
  useEffect(() => {
    const el = box.current?.querySelector<HTMLElement>('[aria-selected="true"]');
    el?.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
  }, [value]);

  return (
    <div ref={box} className="scroll-x -mx-4 flex items-center gap-1.5 px-4 pb-1" role="tablist">
      {groups.map((g) => (
        <Fragment key={g.label ?? "mix"}>
          {g.label && (
            <span className="ml-3 mr-1 flex shrink-0 items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-3)]">
              <span className="h-5 w-px bg-[var(--line)]" />
              {g.label}
            </span>
          )}
          {g.runs.map((r) => {
            const active = r === value;
            return (
              <button key={r} role="tab" aria-selected={active} onClick={() => onChange(r)} className="relative flex min-h-[44px] shrink-0 items-center gap-2 rounded-full py-1.5 pl-1.5 pr-4 text-[15px] font-semibold">
                {active && <motion.span layoutId="runpick" className="absolute inset-0 rounded-full bg-[var(--ink)]" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
                <span className="relative">
                  <GameIcon id={r} size={30} />
                </span>
                <span className="relative transition-colors" style={{ color: active ? "var(--page)" : "var(--ink-2)" }}>
                  {runName(r)}
                </span>
              </button>
            );
          })}
        </Fragment>
      ))}
    </div>
  );
}
