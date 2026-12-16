"use client";

import { motion } from "motion/react";
import { useState } from "react";
import type { ImageRef } from "@/content/types";

/** Large content photo with license credit. Reference photos are always labelled as such. */
export function ItemImage({ image, className = "", rounded = 22, children, fallback }: { image?: ImageRef; className?: string; rounded?: number; children?: React.ReactNode; fallback?: React.ReactNode }) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  // "relative" would override a caller's "absolute" in Tailwind's order and collapse the box.
  const pos = /\b(absolute|fixed)\b/.test(className) ? "" : "relative";
  if (!image || failed) return <div className={`${pos} overflow-hidden ${className}`} style={{ borderRadius: rounded }}>{fallback}{children}</div>;
  return (
    <div className={`${pos} overflow-hidden bg-white/[0.04] ${className}`} style={{ borderRadius: rounded }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <motion.img
        src={image.src}
        alt={image.alt}
        className="absolute inset-0 h-full w-full object-cover"
        style={{ objectPosition: image.focus ?? "50% 50%" }}
        initial={{ opacity: 0, scale: 1.04 }}
        animate={{ opacity: loaded ? 1 : 0, scale: loaded ? 1 : 1.04 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        onLoad={() => setLoaded(true)}
        onError={() => setFailed(true)}
        decoding="async"
        draggable={false}
      />
      {!loaded && <div className="absolute inset-0 shimmer" />}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/55 to-transparent" />
      {image.kind === "reference" && (
        <span className="absolute left-3 top-3 rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-semibold text-white/85 backdrop-blur">reference photo</span>
      )}
      <a
        href={image.sourceUrl}
        target="_blank"
        rel="noreferrer"
        className="absolute bottom-2 right-3 max-w-[70%] truncate text-[10px] font-medium text-white/60 hover:text-white"
        title={`${image.credit} · ${image.license}`}
        onClick={(e) => e.stopPropagation()}
      >
        {image.credit} · {image.license}
      </a>
      {children}
    </div>
  );
}
