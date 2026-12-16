import type { Metadata } from "next";
import { ArchiveView } from "@/components/archive/ArchiveView";
import { Footer } from "@/components/nav/Footer";
import { Header } from "@/components/nav/Header";
import { RUN_IDS, type RunId } from "@/games/types";
import { isValidDate, utcDate } from "@/lib/daily";

export const metadata: Metadata = { title: "Archive" };
export const dynamic = "force-dynamic";

export default async function ArchivePage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const run = (RUN_IDS as readonly string[]).includes(sp.run ?? "") ? (sp.run as RunId) : "all";
  const date = sp.date && isValidDate(sp.date) ? sp.date : null;
  return (
    <>
      <Header />
      <main className="mx-auto w-full max-w-[1240px] px-4 pt-4 sm:px-8">
        <ArchiveView initialRun={run} initialDate={date} today={utcDate()} />
      </main>
      <Footer />
    </>
  );
}
