import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GameScreen } from "@/components/shell/GameScreen";
import { mixGames } from "@/games/cores";
import { plannedMixGames } from "@/server/manifest";
import { getStore } from "@/server/store";
import { countryIntro } from "@/games/country/core";
import { runName, runSince } from "@/games/meta";
import { RUN_IDS, type RunId } from "@/games/types";
import { isValidDate, LAUNCH_DATE, utcDate } from "@/lib/daily";

export const dynamic = "force-dynamic";

type Params = Promise<{ run: string }>;
type Search = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { run } = await params;
  return { title: (RUN_IDS as readonly string[]).includes(run) ? runName(run as RunId) : "Not found" };
}

export default async function PlayPage({ params, searchParams }: { params: Params; searchParams: Search }) {
  const { run } = await params;
  const sp = await searchParams;
  if (!(RUN_IDS as readonly string[]).includes(run)) notFound();
  const today = utcDate();
  const reqDate = typeof sp.date === "string" ? sp.date : undefined;
  const archive = reqDate && isValidDate(reqDate) && reqDate < today && reqDate >= runSince(run as RunId);
  const mode = sp.mode === "random" ? "random" : archive ? "archive" : "daily";
  const date = archive ? (reqDate as string) : today;
  return <GameScreen key={`${run}-${mode}-${date}`} run={run as RunId} initialMode={mode} date={date} today={today} mixGames={run === "mix" ? await plannedMixGames(getStore(), date) : mixGames(date)} countryIntro={run === "country" ? countryIntro(date) : undefined} />;
}
