"use client";

import { ExternalLink, Info } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";

export interface InfoLine {
  label: string;
  value: string;
  href?: string;
}

/**
 * A small ⓘ that opens sources, licences and credits on demand, so they never
 * crowd the game but are always one tap away.
 */
export function InfoButton({ lines, label = "Source and credits", className = "", align = "right", up = false }: { lines: InfoLine[]; label?: string; className?: string; align?: "left" | "right"; up?: boolean }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);
  if (!lines.length) return null;
  return (
    <span ref={ref} className={`relative inline-flex ${className}`} onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        className="grid h-7 w-7 place-items-center rounded-full bg-black/35 text-white/70 backdrop-blur-md transition-colors hover:bg-black/55 hover:text-white"
        aria-label={label}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <Info size={15} strokeWidth={2.2} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.span
            role="dialog"
            aria-label={label}
            className={`absolute z-50 w-[min(300px,80vw)] rounded-2xl bg-[#1c1c1e]/95 p-3.5 text-left shadow-2xl ring-1 ring-white/10 backdrop-blur-xl ${align === "right" ? "right-0" : "left-0"} ${up ? "bottom-9" : "top-9"}`}
            initial={{ opacity: 0, y: up ? 6 : -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.97 }}
            transition={{ duration: 0.16 }}
          >
            {lines.map((l, i) => (
              <span key={i} className="block py-1 text-[12.5px] leading-snug">
                <span className="block text-[10px] font-bold uppercase tracking-[0.1em] text-white/40">{l.label}</span>
                {l.href ? (
                  <a href={l.href} target="_blank" rel="noreferrer" className="inline-flex items-start gap-1 text-white/85 underline decoration-white/25 underline-offset-2 hover:text-white">
                    <span>{l.value}</span>
                    <ExternalLink size={11} className="mt-[3px] shrink-0" />
                  </a>
                ) : (
                  <span className="block text-white/75">{l.value}</span>
                )}
              </span>
            ))}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}
