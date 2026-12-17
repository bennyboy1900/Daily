import { DailyOverview } from "@/components/home/DailyOverview";
import { FeedbackBox } from "@/components/home/FeedbackBox";
import { HomeGames } from "@/components/home/HomeGames";
import { MixCard } from "@/components/home/MixCard";
import { LockInBanner } from "@/components/lockin/LockInEntry";
import { Footer } from "@/components/nav/Footer";
import { Header } from "@/components/nav/Header";
import { plannedMixGames } from "@/server/manifest";
import { getStore } from "@/server/store";
import { utcDate } from "@/lib/daily";

export const dynamic = "force-dynamic";

export default async function Home() {
  const today = utcDate();
  return (
    <>
      <Header />
      <main className="mx-auto w-full max-w-[1240px] px-4 sm:px-8">
        <div className="mb-6 mt-2 px-1 sm:mb-8 sm:mt-4">
          <DailyOverview today={today} />
        </div>
        <MixCard games={await plannedMixGames(getStore(), today)} />
        <LockInBanner />

        <HomeGames />

        <div className="mt-16 sm:mt-24">
          <FeedbackBox />
        </div>
      </main>
      <Footer />
    </>
  );
}
