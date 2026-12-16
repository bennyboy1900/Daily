import { CategoryTeaser } from "@/components/home/CategoryTeaser";
import { DailyOverview } from "@/components/home/DailyOverview";
import { GameCard } from "@/components/home/GameCard";
import { MixCard } from "@/components/home/MixCard";
import { SurpriseButton } from "@/components/home/SurpriseButton";
import { Footer } from "@/components/nav/Footer";
import { Header } from "@/components/nav/Header";
import { mixGames } from "@/games/cores";
import { GAME_IDS } from "@/games/types";
import { utcDate } from "@/lib/daily";
import { t } from "@/i18n";

export const dynamic = "force-dynamic";

export default function Home() {
  const today = utcDate();
  return (
    <>
      <Header />
      <main className="mx-auto w-full max-w-[1240px] px-4 sm:px-8">
        <div className="mb-6 mt-2 px-1 sm:mb-8 sm:mt-4">
          <DailyOverview today={today} />
        </div>
        <MixCard games={mixGames(today)} />

        <section id="basic" className="mt-16 scroll-mt-24 sm:mt-20">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4 px-1">
            <div>
              <h2 className="title-lg">{t.home.basicTitle}</h2>
              <p className="mt-2 text-[16px] text-[var(--ink-2)]">{t.home.basicBody}</p>
            </div>
            <SurpriseButton />
          </div>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3 xl:gap-6">
            {GAME_IDS.map((id, i) => (
              <GameCard key={id} id={id} index={i} />
            ))}
          </div>
        </section>

        <div className="mt-16 grid grid-cols-1 gap-5 md:grid-cols-2">
          <CategoryTeaser id="geography" />
          <CategoryTeaser id="trivia" />
        </div>
      </main>
      <Footer />
    </>
  );
}
