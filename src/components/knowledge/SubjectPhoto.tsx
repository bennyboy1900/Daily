"use client";

import { motion } from "motion/react";
import { useState } from "react";

/**
 * The picture of the thing a question is about (film poster, single cover,
 * portrait, mountain). Shown whole on a blurred copy of itself, so posters and
 * square covers both fit the frame.
 */
export function SubjectPhoto({ src, className = "" }: { src?: string; className?: string }) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  if (!src || failed) return null;
  return (
    <motion.div
      className={`relative overflow-hidden rounded-[22px] bg-white/[0.04] ${className}`}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: loaded ? 1 : 0, y: loaded ? 0 : 8 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      aria-hidden
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="" className="absolute inset-0 h-full w-full scale-125 object-cover opacity-50 blur-2xl" referrerPolicy="no-referrer" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt=""
        className="relative h-full w-full object-contain drop-shadow-[0_10px_30px_rgba(0,0,0,0.5)]"
        onLoad={() => setLoaded(true)}
        onError={() => setFailed(true)}
        referrerPolicy="no-referrer"
        decoding="async"
        draggable={false}
      />
    </motion.div>
  );
}
