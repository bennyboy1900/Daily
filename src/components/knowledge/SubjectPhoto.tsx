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
export function SubjectPhoto({ src, alt = "", className = "", fit = false }: { src?: string; alt?: string; className?: string; /** Fill the given box with the photo itself at its own shape (no blurred frame). */ fit?: boolean }) {
  const [loaded, setLoaded] = useState(false);
  const [tries, setTries] = useState(0);
  const [ratio, setRatio] = useState(4 / 3);
  const { show, node } = useLightbox();
  const candidates = src ? imageCandidates(src, 960) : [];
  const url = candidates[tries];
  if (!src || !url) return null;
  const open = () => show({ src, alt });
  const a11y = {
    onClick: open,
    role: "button",
    tabIndex: 0,
    "aria-label": alt ? `Enlarge photo: ${alt}` : "Enlarge photo",
    onKeyDown: (e: React.KeyboardEvent) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), open()),
  } as const;
  if (fit)
    return (
      <>
        <div className={`relative ${className}`}>
          {/* A size container: the photo takes the largest box of its own shape that fits. */}
          <div className="absolute inset-0 flex items-center justify-center [container-type:size]">
            <motion.span
              className="relative block cursor-zoom-in"
              style={{ width: `min(100cqw, ${ratio} * 100cqh)`, aspectRatio: String(ratio) }}
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: loaded ? 1 : 0, scale: loaded ? 1 : 0.97 }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              {...a11y}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={url}
                alt=""
                className="h-full w-full rounded-[20px] object-cover shadow-[0_18px_50px_rgba(0,0,0,0.55)] ring-1 ring-white/10"
                onLoad={(e) => {
                  const im = e.currentTarget;
                  if (im.naturalWidth && im.naturalHeight) setRatio(im.naturalWidth / im.naturalHeight);
                  setLoaded(true);
                }}
                onError={() => setTries(tries + 1)}
                referrerPolicy="no-referrer"
                decoding="async"
                draggable={false}
              />
              <ZoomBadge onClick={open} className="bottom-2 right-2 !h-7 !w-7" />
            </motion.span>
          </div>
        </div>
        {node}
      </>
    );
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
