import { Header } from "@/components/nav/Header";

/** Shown instantly while a page loads: same header and frame as the real page, so nothing jumps. */
export default function Loading() {
  return (
    <>
      <Header />
      <main className="mx-auto w-full max-w-[1240px] px-4 pt-4 sm:px-8" aria-busy="true">
        <div className="h-10 w-28 animate-pulse rounded-full bg-[var(--chip)]" />
        <div className="mt-4 h-14 w-72 max-w-full animate-pulse rounded-2xl bg-[var(--chip)]" />
        <div className="mt-8 h-[420px] animate-pulse rounded-[28px] bg-[var(--chip)]" />
      </main>
    </>
  );
}
