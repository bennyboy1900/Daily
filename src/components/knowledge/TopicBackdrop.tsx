"use client";

import { motion } from "motion/react";
import images from "@/content/data/topic-images.json";

type TopicImage = { src: string; alt: string; credit: string; license: string; sourceUrl: string };
const IMAGES = images as Record<string, TopicImage>;

/** Games whose questions get a quiet topic photo behind them. */
export const BACKDROP_GAMES = new Set(["trend", "bars", "slice", "percent", "when", "higher"]);

/**
 * A public-domain photo for the question's topic, very low opacity, fading out
 * towards the middle of the panel. Purely atmosphere: it never claims to show
 * the thing asked about, and it carries its credit.
 */
export function TopicBackdrop({ topic }: { topic?: string }) {
  const img = topic ? IMAGES[topic] : undefined;
  if (!img) return null;
  return (
    <div className="pointer-events-none absolute inset-0 -z-0 overflow-hidden" aria-hidden>
      <motion.img
        src={img.src}
        alt=""
        className="absolute inset-x-0 top-0 h-[62%] w-full object-cover"
        style={{
          maskImage: "linear-gradient(180deg, #000 0%, rgba(0,0,0,0.6) 45%, transparent 100%)",
          WebkitMaskImage: "linear-gradient(180deg, #000 0%, rgba(0,0,0,0.6) 45%, transparent 100%)",
          filter: "saturate(0.7)",
        }}
        initial={{ opacity: 0, scale: 1.06 }}
        animate={{ opacity: 0.2, scale: 1 }}
        transition={{ duration: 1.2, ease: [0.2, 0.7, 0.2, 1] }}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
      />
      <a
        href={img.sourceUrl}
        target="_blank"
        rel="noreferrer"
        className="pointer-events-auto absolute right-3 top-[56%] max-w-[60%] truncate text-[9.5px] text-white/30 hover:text-white/60"
        title={`${img.alt} · ${img.credit} · ${img.license}`}
      >
        Photo: {img.credit} · {img.license}
      </a>
    </div>
  );
}
