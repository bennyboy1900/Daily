"use client";

import { CalendarDays, Flame, LayoutGrid, Moon, Sun } from "lucide-react";
import Link from "next/link";
import { LeaderboardIcon } from "@/components/icons/LeaderboardIcon";
import { CATEGORIES } from "@/games/meta";
import { Logo } from "@/components/icons/Logo";
import { useApp } from "@/components/providers/AppProviders";
import { t } from "@/i18n";
import { ProfileMenu } from "./ProfileMenu";

export function StreakPill({ compact = false }: { compact?: boolean }) {
  const { me } = useApp();
  const n = me?.streak.current ?? 0;
  return (
    <Link
      href="/streak"
      className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[var(--chip)] px-3.5 text-[15px] font-semibold tnum transition-colors hover:bg-[var(--chip-hover)]"
      title={t.overview.streak(n)}
      aria-label={t.overview.streak(n)}
    >
      <Flame size={17} strokeWidth={2.2} className={n > 0 ? "text-[#FF8A3D]" : "text-[var(--ink-3)]"} fill={n > 0 ? "#FF8A3D" : "none"} />
      {n}
      {!compact && <span className="sr-only"> day streak</span>}
    </Link>
  );
}

export function Header() {
  const { setDrawerOpen, toggleTheme, theme } = useApp();
  return (
    <header className="mx-auto flex h-[76px] w-full max-w-[1240px] items-center gap-2 px-5 sm:h-[92px] sm:px-8" style={{ paddingTop: "env(safe-area-inset-top)" }}>
      <Logo />
      <nav className="ml-8 hidden items-center gap-1 text-[17px] font-medium text-[var(--ink-2)] lg:flex" aria-label="Categories">
        {CATEGORIES.map((c) => (
          <a key={c.id} href={`/#${c.id}`} className="whitespace-nowrap rounded-full px-3.5 py-2 transition-colors hover:bg-[var(--chip)] hover:text-[var(--ink)]">
            {c.id === "data" ? "data" : c.title.replace(" games", "")}
          </a>
        ))}
      </nav>
      <div className="ml-auto flex items-center gap-1 sm:gap-1.5">
        <StreakPill />
        <Link href="/archive" className="icon-btn hidden sm:inline-grid" aria-label={t.nav.archive} title={t.nav.archive}>
          <CalendarDays size={20} />
        </Link>
        <Link href="/leaderboard" className="icon-btn hidden sm:inline-grid" aria-label={t.nav.leaderboards} title={t.nav.leaderboards}>
          <LeaderboardIcon size={20} />
        </Link>
        <button className="icon-btn hidden sm:inline-grid" onClick={toggleTheme} aria-label={t.nav.theme} title={t.nav.theme}>
          {theme === "dark" ? <Sun size={20} /> : <Moon size={20} />}
        </button>
        <ProfileMenu />
        <button className="btn btn-dark btn-sm ml-1 gap-2" onClick={() => setDrawerOpen(true)} aria-label={t.nav.allGames}>
          <LayoutGrid size={17} />
          <span className="hidden sm:inline">{t.nav.allGames}</span>
        </button>
      </div>
    </header>
  );
}
