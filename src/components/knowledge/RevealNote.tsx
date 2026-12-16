"use client";

import { motion } from "motion/react";
import type { Reveal } from "@/games/knowledge";
import { InfoButton, type InfoLine } from "./InfoButton";

/** Context sentence; the source sits behind a small ⓘ. */
export function RevealNote({ reveal, delay = 1.1 }: { reveal: Reveal; delay?: number }) {
  return (
    <motion.div className="relative mt-4 rounded-2xl bg-white/[0.05] py-3 pl-5 pr-11" initial={{ opacity: 0, y: 8, filter: "blur(4px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} transition={{ delay, duration: 0.45 }}>
      <motion.span className="absolute inset-y-3 left-2 w-[3px] origin-top rounded-full bg-white/40" initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ delay: delay + 0.15, duration: 0.4 }} />
      <InfoButton className="!absolute right-2 top-2" up lines={sourceLines(reveal)} label="Source" />
      {reveal.explain ? (
        <p className="text-[14.5px] leading-snug text-white/80">{reveal.explain}</p>
      ) : (
        <p className="text-[13px] text-white/50">{reveal.source.name}</p>
      )}
    </motion.div>
  );
}

export function sourceLines(reveal: Reveal): InfoLine[] {
  const s = reveal.source;
  return [
    { label: "Source", value: s.name, href: s.url },
    { label: "Licence", value: s.license + (s.version ? ` · ${s.version}` : "") },
    ...(s.note ? [{ label: "Note", value: s.note }] : []),
  ];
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
