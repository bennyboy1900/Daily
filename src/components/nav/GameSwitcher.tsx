"use client";

import { ChevronDown, ChevronLeft, ChevronRight, LayoutGrid, Search, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { GameIcon } from "@/components/icons/GameIcon";
import { CATEGORIES, GAMES, runName } from "@/games/meta";
import type { GameId, RunId } from "@/games/types";

export type Pick = RunId | "all";

/** Every run in catalogue order: the mix first, then the games of each shelf. */
export const RUN_ORDER: RunId[] = ["mix", ...CATEGORIES.flatMap((c) => c.games as RunId[])];

const nameOf = (r: Pick) => (r === "all" ? "All games" : runName(r));
const matches = (r: RunId, q: string) => {
  if (!q) return true;
  const s = q.trim().toLowerCase();
  if (!s) return true;
  const hay = r === "mix" ? "daily mix" : `${GAMES[r as GameId].copy.name} ${GAMES[r as GameId].category}`;
  return hay.toLowerCase().split(/\s+/).some((w) => w.startsWith(s)) || hay.toLowerCase().includes(s);
};

/**
 * The game launcher: all games at once, as a grid of icons grouped by shelf, like a home screen.
 * One tap picks a game; typing filters it, Enter takes the first match. `marks` puts a dot on games
 * (e.g. played today); `withAll` adds an "All games" choice for the archive.
 */
export function GameGrid({
  value, onPick, marks, markLabel = "played today", withAll = false, autoFocusSearch = false, cols = 5,
}: {
  value: Pick;
  onPick: (r: Pick) => void;
  marks?: ReadonlySet<RunId>;
  markLabel?: string;
  withAll?: boolean;
  autoFocusSearch?: boolean;
  cols?: number;
}) {
  const [q, setQ] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const hits = useMemo(() => RUN_ORDER.filter((r) => matches(r, q)), [q]);
  useEffect(() => {
    if (autoFocusSearch) input.current?.focus({ preventScroll: true });
  }, [autoFocusSearch]);

  const tile = (r: RunId) => {
    const on = r === value;
    const hit = hits.includes(r);
    const first = !!q && hits[0] === r;
    const marked = marks?.has(r);
    return (
      <button
        key={r}
        type="button"
        data-run={r}
        aria-pressed={on}
        aria-label={`${nameOf(r)}${marked ? `, ${markLabel}` : ""}`}
        disabled={!hit}
        onClick={() => onPick(r)}
        className="group relative flex min-w-0 flex-col items-center gap-1 rounded-[14px] px-0.5 pb-1 pt-1.5 transition-[opacity,background-color] duration-200 hover:bg-[var(--chip)] disabled:pointer-events-none"
        style={{ opacity: hit ? 1 : 0.18, background: on ? "var(--ink)" : first ? "var(--chip-hover)" : undefined }}
      >
        <span className="relative transition-transform duration-200 group-hover:-translate-y-0.5 group-active:scale-95">
          <GameIcon id={r} size={34} />
          {marked && <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border-2" style={{ background: "var(--good)", borderColor: on ? "var(--ink)" : "var(--page)" }} aria-hidden />}
        </span>
        <span className="w-full truncate text-center text-[11.5px] font-semibold leading-tight" style={{ color: on ? "var(--page)" : "var(--ink-2)" }}>
          {nameOf(r)}
        </span>
      </button>
    );
  };

  const wide = (r: Pick) => {
    const on = r === value;
    const hit = r === "all" ? !q : hits.includes(r);
    return (
      <button
        key={r}
        type="button"
        data-run={r}
        aria-pressed={on}
        disabled={!hit}
        onClick={() => onPick(r)}
        className="flex min-h-[44px] min-w-0 flex-1 items-center gap-2 rounded-full py-1 pl-1 pr-3 text-[14px] font-semibold transition-[opacity,background-color] hover:bg-[var(--chip-hover)] disabled:pointer-events-none"
        style={{ opacity: hit ? 1 : 0.18, background: on ? "var(--ink)" : "var(--chip)", color: on ? "var(--page)" : "var(--ink)" }}
      >
        {r === "all" ? (
          <span className="grid h-[34px] w-[34px] shrink-0 place-items-center rounded-full" style={{ background: on ? "rgba(255,255,255,0.14)" : "var(--chip)" }}>
            <LayoutGrid size={16} />
          </span>
        ) : (
          <GameIcon id={r} size={34} className="shrink-0 !rounded-full" />
        )}
        <span className="truncate">{nameOf(r)}</span>
        {r !== "all" && marks?.has(r) && <span className="ml-auto h-2 w-2 shrink-0 rounded-full bg-[var(--good)]" aria-label={markLabel} />}
      </button>
    );
  };

  return (
    <div>
      <label className="flex h-11 items-center gap-2 rounded-full bg-[var(--chip)] px-4 text-[var(--ink-3)] focus-within:bg-[var(--chip-hover)] focus-within:text-[var(--ink)]">
        <Search size={16} aria-hidden />
        <input
          ref={input}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && hits[0]) onPick(hits[0]);
            if (e.key === "Escape" && q) {
              e.stopPropagation();
              setQ("");
            }
          }}
          placeholder="Find a game"
          aria-label="Find a game"
          className="min-w-0 flex-1 bg-transparent text-[15px] text-[var(--ink)] outline-none placeholder:text-[var(--ink-3)]"
        />
        {q && (
          <button type="button" className="-mr-2 grid h-8 w-8 place-items-center rounded-full hover:bg-[var(--chip)]" onClick={() => setQ("")} aria-label="Clear search">
            <X size={15} />
          </button>
        )}
      </label>

      <div className="mt-3 flex gap-1.5">
        {withAll && wide("all")}
        {wide("mix")}
      </div>

      {CATEGORIES.filter((c) => c.games.length).map((c) => (
        <section key={c.id} className="mt-2.5" aria-label={c.title}>
          <h3 className="px-1 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-3)]">{c.title}</h3>
          <div className="mt-0.5 grid gap-0.5" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
            {(c.games as RunId[]).map(tile)}
          </div>
        </section>
      ))}
      {q && !hits.length && <p className="mt-4 px-1 text-[14px] text-[var(--ink-3)]">No game called “{q}”.</p>}
    </div>
  );
}

/**
 * The game switch for narrow screens: the current game as one big button with its neighbours one tap
 * away (‹ ›), and the whole launcher in a sheet. Wide screens show the launcher as a rail instead.
 */
export function GameSwitch({ value, onPick, marks, markLabel, withAll = false }: { value: Pick; onPick: (r: Pick) => void; marks?: ReadonlySet<RunId>; markLabel?: string; withAll?: boolean }) {
  const [open, setOpen] = useState(false);
  const order: Pick[] = withAll ? ["all", ...RUN_ORDER] : RUN_ORDER;
  const i = order.indexOf(value);
  const step = (d: number) => onPick(order[(i + d + order.length) % order.length]!);
  return (
    <>
      <div className="flex items-center gap-1">
        <button type="button" onClick={() => setOpen(true)} className="flex min-h-[52px] min-w-0 flex-1 items-center gap-2.5 rounded-full bg-[var(--chip)] py-1.5 pl-1.5 pr-4 text-left transition-colors hover:bg-[var(--chip-hover)]" aria-haspopup="dialog" aria-label={`Game: ${nameOf(value)}. Choose another game`} data-testid="game-switch">
          {value === "all" ? (
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[var(--chip)]"><LayoutGrid size={18} /></span>
          ) : (
            <GameIcon id={value} size={40} className="shrink-0" />
          )}
          <span className="min-w-0 flex-1">
            <span className="block text-[11px] font-semibold uppercase leading-none tracking-[0.12em] text-[var(--ink-3)]">game</span>
            <span className="mt-1 block truncate font-display text-[19px] font-bold leading-none tracking-[-0.03em]">{nameOf(value)}</span>
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 text-[13px] font-semibold text-[var(--ink-2)]">
            <LayoutGrid size={15} aria-hidden />
            <ChevronDown size={16} aria-hidden />
          </span>
        </button>
        <button type="button" className="icon-btn !h-11 !w-11 shrink-0" onClick={() => step(-1)} aria-label={`Previous game: ${nameOf(order[(i - 1 + order.length) % order.length]!)}`}>
          <ChevronLeft size={20} />
        </button>
        <button type="button" className="icon-btn !h-11 !w-11 shrink-0" onClick={() => step(1)} aria-label={`Next game: ${nameOf(order[(i + 1) % order.length]!)}`}>
          <ChevronRight size={20} />
        </button>
      </div>
      <AnimatePresence>
        {open && (
          <Sheet onClose={() => setOpen(false)}>
            <GameGrid
              value={value}
              withAll={withAll}
              marks={marks}
              markLabel={markLabel}
              cols={5}
              onPick={(r) => {
                onPick(r);
                setOpen(false);
              }}
            />
          </Sheet>
        )}
      </AnimatePresence>
    </>
  );
}

function Sheet({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      html.style.overflow = prev;
    };
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label="Choose a game">
      <motion.button type="button" aria-label="Close" className="absolute inset-0 bg-black/40" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} />
      <motion.div
        className="relative max-h-[92dvh] w-full overflow-y-auto rounded-t-[28px] bg-[var(--page)] px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-3 text-[var(--ink)] shadow-[0_-20px_60px_-20px_rgba(0,0,0,0.5)] sm:max-w-[440px] sm:rounded-[28px] sm:px-5 sm:pb-5"
        initial={{ y: 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 40, opacity: 0 }}
        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-[var(--line)] sm:hidden" aria-hidden />
        <div className="mb-3 flex items-center justify-between px-1">
          <span className="font-display text-[20px] font-bold tracking-[-0.03em]">Choose a game</span>
          <button type="button" className="icon-btn !h-9 !w-9" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        {children}
      </motion.div>
    </div>
  );
}

/** Wide screens: the launcher as a calm rail beside the content, always in reach. */
export function GameRail({ value, onPick, marks, markLabel, withAll = false, title }: { value: Pick; onPick: (r: Pick) => void; marks?: ReadonlySet<RunId>; markLabel?: string; withAll?: boolean; title: string }) {
  return (
    <aside className="hidden lg:block" aria-label={title}>
      <div className="sticky top-5 max-h-[calc(100dvh-40px)] overflow-y-auto overscroll-contain pb-2 [scrollbar-width:none]">
        <div className="mb-3 px-1 text-[12px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-3)]">{title}</div>
        <GameGrid value={value} onPick={onPick} marks={marks} markLabel={markLabel} withAll={withAll} cols={5} />
      </div>
    </aside>
  );
}
