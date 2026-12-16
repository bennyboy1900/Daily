"use client";

import { motion } from "motion/react";
import { GameIcon } from "@/components/icons/GameIcon";
import { runName } from "@/games/meta";
import { RUN_IDS, type RunId } from "@/games/types";

/** Horizontal, scrollable game selector shared by leaderboards and archive. */
export function RunPicker({ value, onChange }: { value: RunId; onChange: (r: RunId) => void }) {
  const order: RunId[] = ["mix", ...RUN_IDS.filter((r) => r !== "mix")];
  return (
    <div className="scroll-x -mx-4 flex gap-1.5 px-4 pb-1" role="tablist">
      {order.map((r) => {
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
    </div>
  );
}
