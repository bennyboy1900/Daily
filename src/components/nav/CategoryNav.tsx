"use client";

import { ArrowRight, CalendarDays, ChartLine, ChevronDown, Eye, Globe2, Lightbulb, Shuffle } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Check } from "@/components/icons/Check";
import { GameIcon } from "@/components/icons/GameIcon";
import { LeaderboardIcon } from "@/components/icons/LeaderboardIcon";
import { useApp } from "@/components/providers/AppProviders";
import { CATEGORIES, GAMES } from "@/games/meta";
import { GAME_IDS, type Category, type GameId, type RunId } from "@/games/types";
import { t } from "@/i18n";

const ICONS: Record<Category, ReactNode> = {
  basic: <Eye size={18} strokeWidth={2} />,
  trivia: <Lightbulb size={18} strokeWidth={2} />,
  data: <ChartLine size={18} strokeWidth={2} />,
  geography: <Globe2 size={18} strokeWidth={2} />,
};
const STORE_KEY = "knack:nav-open";

function readOpen(): Partial<Record<Category, boolean>> {
  try {
    return JSON.parse(localStorage.getItem(STORE_KEY) ?? "{}") as Partial<Record<Category, boolean>>;
  } catch {
    return {};
  }
}

function Row({ run, name, current, onNav, size = "md" }: { run: RunId; name: string; current?: boolean; onNav?: () => void; size?: "md" | "lg" }) {
  const { me } = useApp();
  const res = me?.results[run];
  return (
    <Link
      href={`/play/${run}`}
      onClick={onNav}
      aria-current={current ? "page" : undefined}
      className={`group flex items-center gap-3 rounded-xl px-2 transition-colors hover:bg-[var(--nav-hover)] ${size === "lg" ? "min-h-[52px]" : "min-h-[44px]"} ${current ? "bg-[var(--nav-hover)]" : ""}`}
    >
      <GameIcon id={run} size={size === "lg" ? 34 : 28} />
      <span className={`min-w-0 flex-1 truncate font-display font-bold tracking-[-0.03em] ${size === "lg" ? "text-[20px]" : "text-[16px]"}`}>{name}</span>
      {run !== "mix" && GAMES[run].isNew && !res && <span className="rounded-full px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider" style={{ background: `${GAMES[run].accent}26`, color: GAMES[run].accent }}>new</span>}
      <span className="flex shrink-0 items-center gap-1.5 text-[13px] font-semibold tnum">
        {res ? (
          <>
            <Check size={13} color="#4ADE80" animate={false} />
            {res.total.toFixed(1)}
          </>
        ) : (
          <ArrowRight size={17} className="opacity-40 transition-transform group-hover:translate-x-0.5 group-hover:opacity-100" />
        )}
      </span>
    </Link>
  );
}

function Section({ id, open, onToggle, current, onNav }: { id: Category; open: boolean; onToggle: () => void; current?: RunId; onNav?: () => void }) {
  const { me } = useApp();
  const reduce = useReducedMotion();
  const cat = CATEGORIES.find((c) => c.id === id)!;
  const games = cat.games;
  const extra: GameId[] = id === "geography" ? GAME_IDS.filter((g) => GAMES[g].alsoIn === "geography") : [];
  const done = games.filter((g) => me?.results[g]).length;
  return (
    <div>
      <button onClick={onToggle} aria-expanded={open} className="flex min-h-[46px] w-full items-center gap-3 rounded-xl px-2 text-left transition-colors hover:bg-[var(--nav-hover)]">
        <span className="grid h-7 w-7 place-items-center rounded-lg bg-[var(--nav-hover)]">{ICONS[id]}</span>
        <span className="flex-1 text-[15px] font-semibold capitalize">{cat.title}</span>
        {games.length > 0 ? (
          <span className="text-[13px] font-semibold opacity-55 tnum">
            {done}/{games.length}
          </span>
        ) : (
          <span className="text-[11px] font-semibold uppercase tracking-wider opacity-45">{t.home.comingSoon}</span>
        )}
        <motion.span animate={{ rotate: open ? 180 : 0 }} transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 30 }} className="opacity-55">
          <ChevronDown size={18} />
        </motion.span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="body"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={reduce ? { duration: 0 } : { duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            {games.length > 0 && (
              <div className="mt-0.5 flex flex-col pb-2 pl-3">
                <div className="mx-2 mb-1 h-[3px] overflow-hidden rounded-full bg-[var(--nav-hover)]" aria-hidden>
                  <motion.div className="h-full rounded-full bg-[#4ADE80]" initial={false} animate={{ width: `${(100 * done) / games.length}%` }} />
                </div>
                {games.map((g) => <Row key={g} run={g} name={GAMES[g].copy.name} current={current === g} onNav={onNav} />)}
              </div>
            )}
            {id === "geography" && (
              <div className="pb-2 pl-3">
                <p className="px-2 py-1.5 text-[13px] leading-snug opacity-55">{cat.body}</p>
                {extra.map((g) => (
                  <Row key={g} run={g} name={`${GAMES[g].copy.name} ↗`} current={current === g} onNav={onNav} />
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Categorised game navigation, shared by the drawer and the sidebar beside a game. */
export function CategoryNav({ current, onNav, compact = false }: { current?: RunId; onNav?: () => void; compact?: boolean }) {
  const router = useRouter();
  const currentCat = current && current !== "mix" ? GAMES[current].category : null;
  const [open, setOpen] = useState<Partial<Record<Category, boolean>>>({});
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const saved = readOpen();
    // the current game's category always opens; first visit opens basic
    const init = Object.keys(saved).length ? saved : { basic: true };
    if (currentCat) init[currentCat] = true;
    setOpen(init);
    setReady(true);
  }, [currentCat]);

  const toggle = (c: Category) =>
    setOpen((o) => {
      const n = { ...o, [c]: !o[c] };
      try {
        localStorage.setItem(STORE_KEY, JSON.stringify(n));
      } catch {}
      return n;
    });

  const randomGame = () => {
    const pool = GAME_IDS.filter((g) => g !== current);
    const g = pool[Math.floor(Math.random() * pool.length)];
    onNav?.();
    router.push(`/play/${g}?mode=random`);
  };

  return (
    <nav className="flex flex-col gap-0.5" aria-label={t.nav.allGames}>
      {current !== "mix" && <Row run="mix" name={t.sidebar.mix} onNav={onNav} size={compact ? "md" : "lg"} />}
      <button onClick={randomGame} className="group flex min-h-[44px] items-center gap-3 rounded-xl px-2 text-left transition-colors hover:bg-[var(--nav-hover)]">
        <span className="grid h-7 w-7 place-items-center rounded-lg bg-[var(--nav-hover)]"><Shuffle size={16} /></span>
        <span className="flex-1 text-[15px] font-semibold">{t.sidebar.random}</span>
      </button>
      <div className="my-1.5 h-px bg-[var(--nav-hover)]" />
      {CATEGORIES.map((c) => (
        <Section key={c.id} id={c.id} open={ready && !!open[c.id]} onToggle={() => toggle(c.id)} current={current} onNav={onNav} />
      ))}
      <div className="my-1.5 h-px bg-[var(--nav-hover)]" />
      <Link href="/leaderboard" onClick={onNav} className="flex min-h-[44px] items-center gap-3 rounded-xl px-2 text-[15px] font-semibold transition-colors hover:bg-[var(--nav-hover)]">
        <span className="grid h-7 w-7 place-items-center rounded-lg bg-[var(--nav-hover)]"><LeaderboardIcon size={16} /></span>
        {t.nav.leaderboards}
      </Link>
      <Link href="/archive" onClick={onNav} className="flex min-h-[44px] items-center gap-3 rounded-xl px-2 text-[15px] font-semibold transition-colors hover:bg-[var(--nav-hover)]">
        <span className="grid h-7 w-7 place-items-center rounded-lg bg-[var(--nav-hover)]"><CalendarDays size={16} /></span>
        {t.nav.archive}
      </Link>
    </nav>
  );
}
