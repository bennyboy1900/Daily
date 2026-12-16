import type { Metadata } from "next";
import { Footer } from "@/components/nav/Footer";
import { Header } from "@/components/nav/Header";
import { StreakView } from "@/components/streak/StreakView";

export const metadata: Metadata = { title: "Your streak" };
export const dynamic = "force-dynamic";

export default function StreakPage() {
  return (
    <>
      <Header />
      <main className="mx-auto w-full max-w-[980px] px-4 pt-4 sm:px-8">
        <StreakView />
      </main>
      <Footer />
    </>
  );
}
