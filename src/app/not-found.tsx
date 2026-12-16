import Link from "next/link";

export default function NotFound() {
  return (
    <main className="grid min-h-[100dvh] place-items-center p-8 text-center">
      <div>
        <div className="title-xl">lost?</div>
        <p className="mt-4 text-[var(--ink-2)]">This page doesn&apos;t exist. The games do.</p>
        <Link href="/" className="btn btn-dark mt-8">Back to games</Link>
      </div>
    </main>
  );
}
