import type { Metadata } from "next";
import { LeaderboardView } from "@/components/leaderboard/LeaderboardView";
import { Footer } from "@/components/nav/Footer";
import { Header } from "@/components/nav/Header";
import { RUN_IDS, type RunId } from "@/games/types";
import { isValidDate, utcDate } from "@/lib/daily";

export const metadata: Metadata = { title: "Leaderboards" };
export const dynamic = "force-dynamic";

export default async function LeaderboardPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const today = utcDate();
  const run = (RUN_IDS as readonly string[]).includes(sp.run ?? "") ? (sp.run as RunId) : "mix";
  const date = sp.date && isValidDate(sp.date) && sp.date <= today ? sp.date : today;
  return (
    <>
      <Header />
      <main className="mx-auto w-full max-w-[1240px] px-4 pt-4 sm:px-8">
        <LeaderboardView initialRun={run} initialDate={date} initialView={sp.view === "alltime" ? "alltime" : "daily"} today={today} />
      </main>
      <Footer />
    </>
  );
}
