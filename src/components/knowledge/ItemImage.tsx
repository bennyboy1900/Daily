"use client";

import { motion } from "motion/react";
import { useState } from "react";
import type { ImageRef } from "@/content/types";
import type { InfoLine } from "./InfoButton";
import { imageCandidates } from "@/lib/wiki-image";
import { useLightbox, ZoomBadge } from "./Lightbox";

/** Large content photo. Credits are listed on the sources page. */
export function ItemImage({ image, className = "", rounded = 22, children, fallback, zoomable = false, zoomAt = "right-2.5 top-2.5", tapToZoom = true }: { image?: ImageRef; className?: string; rounded?: number; children?: React.ReactNode; fallback?: React.ReactNode; /** Shows an enlarge button that opens the zoomable viewer. */ zoomable?: boolean; zoomAt?: string; /** A tap anywhere on the photo opens it too (off inside cards where a tap means "pick"). */ tapToZoom?: boolean }) {
  const { show, node } = useLightbox();
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  // Each candidate in turn (thumbnail via our relay, original, direct), then the fallback card.
  const [tries, setTries] = useState(0);
  const candidates = image ? imageCandidates(image.src, image.width) : [];
  const src = candidates[tries] ?? "";
  // "relative" would override a caller's "absolute" in Tailwind's order and collapse the box.
  const pos = /\b(absolute|fixed)\b/.test(className) ? "" : "relative";
  if (!image || failed) return <div className={`${pos} overflow-hidden ${className}`} style={{ borderRadius: rounded }}>{fallback}{children}</div>;
  return (
    <div
      className={`${pos} overflow-hidden bg-white/[0.04] ${zoomable && tapToZoom ? "cursor-zoom-in" : ""} ${className}`}
      style={{ borderRadius: rounded }}
      onClick={zoomable && tapToZoom && loaded ? () => show({ src: image.src, alt: image.alt, width: image.width }) : undefined}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <motion.img
        key={src}
        src={src}
        alt={image.alt}
        className="absolute inset-0 h-full w-full object-cover"
        style={{ objectPosition: image.focus ?? "50% 50%" }}
        initial={{ opacity: 0, scale: 1.04 }}
        animate={{ opacity: loaded ? 1 : 0, scale: loaded ? 1 : 1.04 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        onLoad={() => setLoaded(true)}
        onError={() => (tries + 1 < candidates.length ? setTries(tries + 1) : setFailed(true))}
        decoding="async"
        draggable={false}
      />
      {!loaded && <div className="absolute inset-0 shimmer" />}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/55 to-transparent" />
      {children}
      {zoomable && loaded && <ZoomBadge onClick={() => show({ src: image.src, alt: image.alt, width: image.width })} className={zoomAt} />}
      {node}
    </div>
  );
}

export function imageLines(image: { alt: string; credit: string; license: string; sourceUrl: string; kind?: string }): InfoLine[] {
  return [
    { label: "Photo", value: image.alt },
    { label: "Credit", value: image.credit },
    { label: "Licence", value: image.license, href: image.sourceUrl },
  ];
}
