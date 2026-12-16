"use client";

import { ExternalLink } from "lucide-react";
import { motion } from "motion/react";
import type { Reveal } from "@/games/knowledge";

/** Context sentence and a small, clickable source under every knowledge result. */
export function RevealNote({ reveal, delay = 1.1 }: { reveal: Reveal; delay?: number }) {
  return (
    <motion.div className="mt-4 rounded-2xl bg-white/[0.05] px-4 py-3" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay, duration: 0.35 }}>
      {reveal.explain && <p className="text-[14px] leading-snug text-white/75">{reveal.explain}</p>}
      <a
        href={reveal.source.url}
        target="_blank"
        rel="noreferrer"
        className="mt-1.5 inline-flex max-w-full items-center gap-1.5 text-[12px] font-medium text-white/45 hover:text-white"
        title={`${reveal.source.name} · ${reveal.source.license}${reveal.source.version ? ` · ${reveal.source.version}` : ""}`}
      >
        <span className="truncate">Source: {reveal.source.name}</span>
        <ExternalLink size={12} className="shrink-0" />
      </a>
      {reveal.source.note && <p className="mt-1 text-[11px] leading-snug text-white/35">{reveal.source.note}</p>}
    </motion.div>
  );
}

/** Reveal data of a round, if its game has one. */
export function revealsOf(challenge: unknown): Reveal[] {
  const c = challenge as { answer?: Reveal; board?: { reveals?: Reveal[] }; slot?: number };
  if (c?.answer?.source) return [c.answer];
  if (c?.board?.reveals && typeof c.slot === "number") {
    const r = c.board.reveals[c.slot];
    return r ? [r] : [];
  }
  return [];
}
