"use client";

import { ArrowRight, LayoutGrid, List, Lock, RectangleVertical } from "lucide-react";
import { LayoutGroup, motion } from "motion/react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Check } from "@/components/icons/Check";
import { GameIcon } from "@/components/icons/GameIcon";
import { useApp } from "@/components/providers/AppProviders";
import { CATEGORIES, GAMES } from "@/games/meta";
import type { GameId } from "@/games/types";
import { GameCard } from "./GameCard";
import { LockOverlay } from "./LockOverlay";
import { SurpriseButton } from "./SurpriseButton";

type Density = "cards" | "grid" | "list";
const KEY = "knack:density";
const OPTIONS: { id: Density; label: string; icon: typeof LayoutGrid }[] = [
  { id: "cards", label: "Big cards", icon: RectangleVertical },
  { id: "grid", label: "Grid", icon: LayoutGrid },
  { id: "list", label: "List", icon: List },
];

/** Whether a reward game is still locked for this player. */
export function useLocked(id: GameId) {
  const { me } = useApp();
  const need = GAMES[id].locked?.streak;
  return need ? (me?.streak.longest ?? 0) < need : false;
}

function Tile({ id, list }: { id: GameId; list: boolean }) {
  const meta = GAMES[id];
  const { me } = useApp();
  const locked = useLocked(id);
  const result = me?.results[id];
  const href = locked ? "/streak" : `/play/${id}`;
  return (
    <motion.div layout transition={{ type: "spring", stiffness: 380, damping: 34 }}>
      <Link
        href={href}
        aria-label={locked ? `unlock ${meta.copy.name}` : `play ${meta.copy.name}`}
        className={`game-card group relative flex overflow-hidden ${list ? "min-h-[76px] flex-row items-center gap-4 !rounded-[22px] px-4 py-3" : "aspect-[4/5] flex-col justify-between !rounded-[26px] p-4 sm:aspect-[5/4] sm:p-5"}`}
        style={{ ["--glow" as string]: meta.glow }}
      >
        <div className="card-glow" />
        {locked && !list && <LockOverlay streak={meta.locked!.streak} compact />}
        <span className={`relative transition-transform duration-500 group-hover:-rotate-6 group-hover:scale-105 ${locked ? "opacity-50 grayscale" : ""}`}>
          <GameIcon id={id} size={list ? 44 : 48} />
        </span>
        <div className={`relative min-w-0 ${list ? "flex-1" : ""}`}>
          <div className="flex items-center gap-2">
            <span className="font-display text-[20px] font-bold leading-tight tracking-[-0.03em] sm:text-[22px]">{meta.copy.name}</span>
            {meta.isNew && !result && !locked && <span className="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider" style={{ background: `${meta.accent}26`, color: meta.accent }}>new</span>}
          </div>
          <p className={`text-[13px] leading-snug text-[var(--on-card-2)] ${list ? "truncate" : "mt-1 line-clamp-2"}`}>{locked ? `Unlocks with a ${meta.locked!.streak}-day streak.` : meta.copy.card}</p>
        </div>
        <span className={`relative shrink-0 ${list ? "" : "absolute right-4 top-4 sm:right-5 sm:top-5"}`}>
          {locked ? (
            list && <span className="grid h-8 w-8 place-items-center rounded-full bg-white/10"><Lock size={15} /></span>
          ) : result ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[12px] font-semibold tnum"><Check size={12} color={meta.accent} />{result.total.toFixed(1)}</span>
          ) : list ? (
            <ArrowRight size={18} className="text-white/40 transition-transform group-hover:translate-x-1 group-hover:text-white" />
          ) : null}
        </span>
      </Link>
    </motion.div>
  );
}

/** Every category of games, with a small switch for how dense the page is. */
export function HomeGames() {
  const [density, setDensity] = useState<Density>("cards");
  useEffect(() => {
    try {
      const v = localStorage.getItem(KEY) as Density | null;
      if (v && OPTIONS.some((o) => o.id === v)) setDensity(v);
      // On phones the big cards make for a long scroll: start with the grid.
      else if (window.matchMedia("(max-width: 640px)").matches) setDensity("grid");
    } catch {}
  }, []);
  const choose = (d: Density) => {
    setDensity(d);
    try {
      localStorage.setItem(KEY, d);
    } catch {}
  };
  let index = 0;
  return (
    <LayoutGroup>
      <div className="sticky top-2 z-30 mt-10 flex justify-end sm:top-4">
        <div className="flex items-center gap-1 rounded-full bg-[var(--page)]/80 p-1 shadow-[0_6px_24px_-10px_rgba(0,0,0,0.25)] ring-1 ring-[var(--line)] backdrop-blur-xl" role="radiogroup" aria-label="Layout">
          {OPTIONS.map((o) => {
            const on = density === o.id;
            return (
              <button key={o.id} role="radio" aria-checked={on} aria-label={o.label} title={o.label} onClick={() => choose(o.id)} className="relative grid h-9 w-11 place-items-center rounded-full text-[var(--ink-2)]">
                {on && <motion.span layoutId="density-pill" className="absolute inset-0 rounded-full bg-[var(--ink)]" transition={{ type: "spring", stiffness: 500, damping: 36 }} />}
                <o.icon size={17} className={`relative ${on ? "text-[var(--page)]" : ""}`} />
              </button>
            );
          })}
        </div>
      </div>
      {CATEGORIES.filter((c) => c.games.length > 0).map((c, ci) => (
        <section key={c.id} id={c.id} className={`scroll-mt-24 ${density === "cards" ? "mt-12 sm:mt-20" : "mt-8 sm:mt-12"}`}>
          <div className={`flex flex-wrap items-end justify-between gap-4 px-1 ${density === "cards" ? "mb-6 sm:mb-8" : "mb-4"}`}>
            <div>
              <div className="mb-2 flex items-center gap-3 text-[13px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-3)]">
                <span className="tnum">0{ci + 1}</span>
                <span className="h-px w-10 bg-[var(--line)]" />
                <span className="tnum">{c.games.length} games</span>
              </div>
              <h2 className={density === "cards" ? "title-lg" : "title-md"}>{c.title}</h2>
              {density === "cards" && <p className="mt-2 max-w-[52ch] text-[16px] text-[var(--ink-2)]">{c.body}</p>}
            </div>
            {ci === 0 && <SurpriseButton />}
          </div>
          {density === "cards" ? (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-3 md:gap-3 lg:gap-4 xl:gap-6">
              {c.games.map((id) => (
                <GameCard key={id} id={id} index={index++} />
              ))}
            </div>
          ) : (
            <div className={density === "grid" ? "grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4" : "grid grid-cols-1 gap-2 md:grid-cols-2"}>
              {c.games.map((id) => (
                <Tile key={id} id={id} list={density === "list"} />
              ))}
            </div>
          )}
        </section>
      ))}
    </LayoutGroup>
  );
}
