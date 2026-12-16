import { CategoryTeaser } from "@/components/home/CategoryTeaser";
import { DailyOverview } from "@/components/home/DailyOverview";
import { GameCard } from "@/components/home/GameCard";
import { MixCard } from "@/components/home/MixCard";
import { SurpriseButton } from "@/components/home/SurpriseButton";
import { Footer } from "@/components/nav/Footer";
import { Header } from "@/components/nav/Header";
import { mixGames } from "@/games/cores";
import { CATEGORIES } from "@/games/meta";
import { utcDate } from "@/lib/daily";

export const dynamic = "force-dynamic";

export default function Home() {
  const today = utcDate();
  let index = 0;
  return (
    <>
      <Header />
      <main className="mx-auto w-full max-w-[1240px] px-4 sm:px-8">
        <div className="mb-6 mt-2 px-1 sm:mb-8 sm:mt-4">
          <DailyOverview today={today} />
        </div>
        <MixCard games={mixGames(today)} />

        {CATEGORIES.filter((c) => c.games.length > 0).map((c, ci) => (
          <section key={c.id} id={c.id} className="mt-16 scroll-mt-24 sm:mt-24">
            <div className="mb-6 flex flex-wrap items-end justify-between gap-4 px-1 sm:mb-8">
              <div>
                <div className="mb-2 flex items-center gap-3 text-[13px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-3)]">
                  <span className="tnum">0{ci + 1}</span>
                  <span className="h-px w-10 bg-[var(--line)]" />
                  <span className="tnum">{c.games.length} games</span>
                </div>
                <h2 className="title-lg">{c.title}</h2>
                <p className="mt-2 max-w-[52ch] text-[16px] text-[var(--ink-2)]">{c.body}</p>
              </div>
              {ci === 0 && <SurpriseButton />}
            </div>
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3 xl:gap-6">
              {c.games.map((id) => (
                <GameCard key={id} id={id} index={index++} />
              ))}
            </div>
          </section>
        ))}

        <div className="mt-16 sm:mt-24">
          <CategoryTeaser />
        </div>
      </main>
      <Footer />
    </>
  );
}
