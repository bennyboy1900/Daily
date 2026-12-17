"use client";

import { motion, useReducedMotion } from "motion/react";
import { PhotoThumb } from "./Lightbox";

// Years, decades, year ranges and month names: the time frame of a question must never be missed.
const TIME_WORD = /^[(“"']?(?:(?:1[0-9]|20)\d{2}s?(?:[–-](?:\d{2}|\d{4}))?|January|February|March|April|May|June|July|August|September|October|November|December)[)”"'.,;:?!]*$/;

/** Question block used at the top of knowledge rounds: kicker pill, then the words settle in one by one. */
export function Question({ kicker, text, accent, size = "md", still = false, photo, photoAlt }: { kicker?: string; text: string; accent: string; size?: "sm" | "md" | "lg"; /** No entrance animation: the reveal shows the same question in place. */ still?: boolean; /** Picture of what the question is about: a thumbnail that opens big. */ photo?: string; photoAlt?: string }) {
  const reduce = useReducedMotion() || still;
  const fs = size === "lg" ? "text-[clamp(22px,5.6vw,30px)]" : size === "sm" ? "text-[17px] sm:text-[19px]" : "text-[19px] sm:text-[23px]";
  const words = text.split(" ");
  const body = (
    <div className={photo ? "relative min-w-0 flex-1" : "relative"}>
      {kicker && (
        <motion.div
          className="mb-2 inline-flex items-center gap-1.5 rounded-full py-1 pl-2 pr-2.5 text-[11.5px] font-semibold uppercase tracking-[0.08em]"
          style={{ background: `${accent}1c`, color: accent }}
          initial={reduce ? false : { opacity: 0, y: 6, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.3 }}
        >
          <motion.span className="h-1.5 w-1.5 rounded-full" style={{ background: accent }} animate={reduce ? {} : { opacity: [1, 0.35, 1] }} transition={{ duration: 1.8, repeat: Infinity }} />
          {kicker}
        </motion.div>
      )}
      <h2 className={`font-display font-semibold leading-[1.18] tracking-[-0.02em] text-white ${fs}`} aria-label={text}>
        {words.map((w, i) => (
          <motion.span
            key={i}
            className="inline-block whitespace-pre"
            style={TIME_WORD.test(w) ? { color: accent, fontWeight: 700 } : undefined}
            aria-hidden
            initial={reduce ? false : { opacity: 0, y: 8, filter: "blur(5px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            transition={{ delay: 0.08 + Math.min(i, 24) * 0.028, duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          >
            {w}
            {i < words.length - 1 ? " " : ""}
          </motion.span>
        ))}
      </h2>
    </div>
  );
  if (!photo) return body;
  return (
    <div className="relative flex items-start gap-3">
      {body}
      <PhotoThumb src={photo} alt={photoAlt ?? text} className="mt-0.5 h-[clamp(58px,15vw,78px)] w-[clamp(58px,15vw,78px)]" />
    </div>
  );
}
