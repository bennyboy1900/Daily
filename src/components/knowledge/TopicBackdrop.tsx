"use client";

import { relayed, wikiThumb } from "@/lib/wiki-image";

import { motion } from "motion/react";
import themeImages from "@/content/data/theme-images.json";
import topicImages from "@/content/data/topic-images.json";
import { themeOfRef } from "@/lib/theme";

type Photo = { src: string };
const THEMES = themeImages as Record<string, Photo>;
const TOPICS = topicImages as Record<string, Photo>;

/** Games whose questions get a fitting photo behind them. */
// Charts carry their own stage: no photos behind data games (brief, 16.12.).
export const BACKDROP_GAMES = new Set(["when", "higher"]);

/** The best photo for a question: its own picture, else its theme (solar power, Nobel Prize, Tesla …), else its topic. */
export function backdropFor(challenge: unknown): Photo | undefined {
  const c = challenge as { theme?: string; topic?: string; photo?: string; answer?: { ref?: string } } | null;
  if (c?.photo) return { src: c.photo };
  const theme = c?.theme ?? (c?.answer?.ref ? themeOfRef(c.answer.ref) : null);
  return (theme && (THEMES[theme] ?? THEMES[theme.split(":")[0]!])) || (c?.topic ? TOPICS[c.topic] : undefined);
}

/**
 * A freely licensed photo that fits the question, low opacity, fading out towards
 * the middle of the panel. Atmosphere only; credits are on the sources page.
 */
export function TopicBackdrop({ challenge }: { challenge: unknown }) {
  const img = backdropFor(challenge);
  if (!img) return null;
  return (
    <div className="pointer-events-none absolute inset-0 -z-0 overflow-hidden" aria-hidden>
      <motion.img
        key={img.src}
        src={relayed(wikiThumb(img.src, (img as { width?: number }).width))}
        alt=""
        className="absolute inset-x-0 top-0 h-[62%] w-full object-cover"
        style={{
          maskImage: "linear-gradient(180deg, #000 0%, rgba(0,0,0,0.6) 45%, transparent 100%)",
          WebkitMaskImage: "linear-gradient(180deg, #000 0%, rgba(0,0,0,0.6) 45%, transparent 100%)",
          filter: "saturate(0.8)",
        }}
        initial={{ opacity: 0, scale: 1.06 }}
        animate={{ opacity: 0.32, scale: 1 }}
        transition={{ duration: 1.2, ease: [0.2, 0.7, 0.2, 1] }}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
      />
    </div>
  );
}
