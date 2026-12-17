import type { Metadata } from "next";
import { LockInView } from "@/components/lockin/LockInView";
import { countryIntro } from "@/games/country/core";
import { utcDate } from "@/lib/daily";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "lock in" };

/** Lock In: today's single dailies one by one, in catalogue order, inside a dark frame. */
export default function LockInPage() {
  const today = utcDate();
  return <LockInView today={today} countryIntro={countryIntro(today)} />;
}
