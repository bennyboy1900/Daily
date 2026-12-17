/** Lock In loads behind its own black frame (and behind the wipe when entered from the site). */
export default function Loading() {
  return <div className="min-h-[100dvh]" style={{ background: "var(--lock-bg)" }} aria-busy="true" />;
}
