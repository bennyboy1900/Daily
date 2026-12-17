"use client";

import { motion } from "motion/react";
import { useState } from "react";
import { imageCandidates } from "@/lib/wiki-image";
import { useLightbox, ZoomBadge } from "./Lightbox";

/**
 * The picture of the thing a question is about (film poster, single cover,
 * portrait, mountain). Shown whole on a blurred copy of itself, so posters and
 * square covers both fit the frame. A tap opens it big and zoomable.
 */
export function SubjectPhoto({ src, alt = "", className = "" }: { src?: string; alt?: string; className?: string }) {
  const [loaded, setLoaded] = useState(false);
  const [tries, setTries] = useState(0);
  const { show, node } = useLightbox();
  const candidates = src ? imageCandidates(src, 960) : [];
  const url = candidates[tries];
  if (!src || !url) return null;
  const open = () => show({ src, alt });
  return (
    <>
      <motion.div
        className={`relative cursor-zoom-in overflow-hidden rounded-[22px] bg-white/[0.04] ${className}`}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: loaded ? 1 : 0, y: loaded ? 0 : 8 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        onClick={open}
        role="button"
        tabIndex={0}
        aria-label={alt ? `Enlarge photo: ${alt}` : "Enlarge photo"}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), open())}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} alt="" className="absolute inset-0 h-full w-full scale-125 object-cover opacity-50 blur-2xl" referrerPolicy="no-referrer" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={url}
          alt=""
          className="relative h-full w-full object-contain drop-shadow-[0_10px_30px_rgba(0,0,0,0.5)]"
          onLoad={() => setLoaded(true)}
          onError={() => setTries(tries + 1)}
          referrerPolicy="no-referrer"
          decoding="async"
          draggable={false}
        />
        <ZoomBadge onClick={open} className="bottom-2 right-2 !h-7 !w-7" />
      </motion.div>
      {node}
    </>
  );
}
