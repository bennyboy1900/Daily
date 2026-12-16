import { ArrowRight, Globe2 } from "lucide-react";
import Link from "next/link";
import { GameIcon } from "@/components/icons/GameIcon";
import { CATEGORIES, GAMES } from "@/games/meta";
import { GAME_IDS } from "@/games/types";
import { t } from "@/i18n";

/** Geography is not live yet: honest, compact, and it points to the one geography-near game. */
export function CategoryTeaser() {
  const cat = CATEGORIES.find((c) => c.id === "geography")!;
  const near = GAME_IDS.filter((g) => GAMES[g].alsoIn === "geography");
  return (
    <section id="geography" className="relative scroll-mt-24 overflow-hidden rounded-[var(--r-lg)] bg-[var(--page-2)] p-7 sm:p-9">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="title-lg">{cat.title}</h2>
          <p className="mt-2 max-w-[46ch] text-[16px] leading-relaxed text-[var(--ink-2)]">{cat.body}</p>
        </div>
        <span className="shrink-0 rounded-full border border-[var(--line)] px-3 py-1 text-[12px] font-semibold uppercase tracking-wider text-[var(--ink-3)]">{t.home.comingSoon}</span>
      </div>
      {near.length > 0 && (
        <div className="relative z-10 mt-6 flex flex-wrap gap-2">
          {near.map((g) => (
            <Link key={g} href={`/play/${g}`} className="group inline-flex items-center gap-2.5 rounded-full bg-[var(--chip)] py-1.5 pl-1.5 pr-4 text-[15px] font-semibold transition-colors hover:bg-[var(--chip-hover)]">
              <GameIcon id={g} size={30} />
              {GAMES[g].copy.name}
              <span className="text-[13px] font-medium text-[var(--ink-3)]">already playable in numbers &amp; data</span>
              <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />
            </Link>
          ))}
        </div>
      )}
      <div className="pointer-events-none absolute -bottom-8 -right-6 opacity-[0.10]" aria-hidden>
        <Globe2 size={150} strokeWidth={1.1} />
      </div>
    </section>
  );
}
