"use client";

import { motion, useReducedMotion } from "motion/react";

/** Odometer-style number: each digit rolls into place. Non-digits are static. */
export function DigitRoller({ text, className = "", digitClass = "" }: { text: string; className?: string; digitClass?: string }) {
  const reduce = useReducedMotion();
  return (
    <span className={`inline-flex items-baseline tnum ${className}`} aria-label={text}>
      {text.split("").map((ch, i) => {
        const d = ch.charCodeAt(0) - 48;
        if (d < 0 || d > 9) return <span key={`s${i}`} aria-hidden>{ch}</span>;
        return (
          <span key={`d${text.length - i}`} className={`relative inline-block overflow-hidden ${digitClass}`} style={{ height: "1em", width: "0.62em" }} aria-hidden>
            <motion.span
              className="absolute left-0 top-0 flex flex-col items-center"
              style={{ width: "100%" }}
              initial={false}
              animate={{ y: `${-d}em` }}
              transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 36, mass: 0.7 }}
            >
              {Array.from({ length: 10 }, (_, k) => (
                <span key={k} style={{ height: "1em", lineHeight: "1em" }}>{k}</span>
              ))}
            </motion.span>
          </span>
        );
      })}
    </span>
  );
}
