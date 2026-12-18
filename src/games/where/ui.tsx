"use client";

import { geoInterpolate } from "d3-geo";
import { Hand, MapPin } from "lucide-react";
import { animate, motion, useReducedMotion } from "motion/react";
import { useContext, useEffect, useRef, useState } from "react";
import { Globe } from "@/components/geo/Globe";
import { Question } from "@/components/knowledge/Question";
import { SubmitButton } from "@/components/shell/Paused";
import { imageCandidates } from "@/lib/wiki-image";
import { t } from "@/i18n";
import { RecapSize } from "../stage";
import type { PlayProps, ResultProps } from "../ui-types";
import { kmText } from "./stats";
import { CATEGORY_LABEL, type WhereAnswer, type WhereChallenge, type WhereDetail } from "./core";

type LonLat = [number, number];
const TRUTH = "#4ade80";


/* ---------- play ---------- */

export function Play({ challenge: c, accent, onSubmit, busy }: PlayProps<WhereChallenge, WhereAnswer>) {
  const [at, setAt] = useState<LonLat | null>(null);
  const [pinMode, setPinMode] = useState(false);
  const [moved, setMoved] = useState(false);
  const mode = (m: boolean, Icon: typeof Hand, label: string) => (
    <button
      type="button"
      onClick={() => setPinMode(m)}
      aria-pressed={pinMode === m}
      className="flex h-9 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold transition-colors"
      style={pinMode === m ? { background: m ? accent : "#fff", color: "#111" } : { color: "rgba(255,255,255,0.6)" }}
    >
      <Icon size={15} strokeWidth={2.4} />
      {label}
    </button>
  );
  const hint = pinMode ? "Drag to move your pin." : at ? "Spin to look around · tap to move your pin." : moved ? "Tap where you think it happened." : "Spin the globe · pinch or scroll to zoom.";
  return (
    <div className="absolute inset-0 flex flex-col px-5 pb-6 pt-16 game-surface sm:px-8 sm:pb-8">
      <Question kicker={CATEGORY_LABEL[c.cat]} text={c.question} accent={accent} photo={c.image} photoAlt={c.label} />
      <div className="flex min-h-0 flex-1 items-center justify-center py-2">
        <div className="aspect-square h-full max-h-[520px] max-w-full">
          <Globe focus={c.focus} onPick={setAt} pinMode={pinMode} marks={at ? [{ at, color: accent, kind: "pin" }] : []} accent={accent} spin={!at && !moved} borders labels onTouch={() => setMoved(true)} />
        </div>
      </div>
      <div className="mt-2 flex min-h-16 items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="inline-flex rounded-full bg-white/[0.07] p-1" role="group" aria-label="What a drag does">
            {mode(false, Hand, "Spin")}
            {mode(true, MapPin, "Pin")}
          </div>
          <div className="mt-1.5 truncate text-[12px] text-white/45" aria-live="polite">{hint}</div>
        </div>
        <SubmitButton onClick={() => at && onSubmit({ at })} disabled={busy || !at} label={t.play.submit} className="!h-16 !w-16 shrink-0" />
      </div>
    </div>
  );
}

/* ---------- result ---------- */

/** Counts the distance up from 0 while the arc draws in. */
function Distance({ km, delay = 0.9 }: { km: number; delay?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduce = useReducedMotion();
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (reduce || km < 1) {
      el.textContent = kmText(km);
      return;
    }
    el.textContent = "0 km";
    const ctl = animate(0, km, { duration: 1.1, delay, ease: [0.22, 1, 0.36, 1], onUpdate: (v) => (el.textContent = kmText(v)) });
    return () => ctl.stop();
  }, [km, delay, reduce]);
  return <span ref={ref} className="tnum">{kmText(km)}</span>;
}

export function Result({ outcome, accent }: ResultProps<WhereChallenge, WhereAnswer, WhereDetail>) {
  const c = outcome.challenge;
  const guess = outcome.answer.at;
  const truth = c.answer?.at ?? outcome.detail.actual;
  const km = outcome.detail.km;
  const cap = useContext(RecapSize);
  const [fly, setFly] = useState<LonLat | null>(null);
  // Turn to the middle of the two points, zoomed out just far enough to keep both in view.
  const mid = geoInterpolate(guess, truth)(0.5) as LonLat;
  const zoom = km < 60 ? 5 : km < 200 ? 3.6 : km < 600 ? 2.6 : km < 1500 ? 1.8 : km < 3500 ? 1.3 : 1;
  useEffect(() => {
    const id = window.setTimeout(() => setFly(mid), 250);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mid[0], mid[1]]);
  const close = km <= 25;
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <Question kicker={CATEGORY_LABEL[c.cat]} text={c.question} accent={accent} photo={c.image} photoAlt={c.label} still size="sm" />
      <p className="sr-only">{`You were ${kmText(km)} from ${c.answer?.place ?? "the answer"}.`}</p>
      <div className="flex min-h-0 flex-1 items-center justify-center py-2" aria-hidden>
        <div className="relative aspect-square h-full max-h-[460px] max-w-full" style={cap ? { height: cap + 40 } : undefined}>
          <Globe
            focus={guess}
            marks={[{ at: guess, color: accent, kind: "pin" }, { at: truth, color: TRUTH, kind: "target" }]}
            arc={km >= 1 ? [guess, truth] : null}
            arcDraw
            arcColor="#fff"
            flyTo={fly}
            flyZoom={zoom}
            accent={accent}
            borders
            labels
            controls={false}
          />
        </div>
      </div>
      <motion.div className="flex flex-wrap items-baseline gap-x-2.5" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.7 }} aria-hidden>
        <span className="font-display text-[26px] font-bold leading-none tracking-[-0.03em]" style={{ color: close ? TRUTH : accent }}>
          <Distance km={km} />
        </span>
        <span className="text-[14px] font-semibold text-white/55">{close ? "bullseye" : "away"}</span>
      </motion.div>
      {c.answer && (
        <motion.div className="mt-1.5" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.3 }}>
          <div className="flex items-center gap-1.5 font-display text-[17px] font-bold leading-tight tracking-[-0.02em]">
            <MapPin size={15} strokeWidth={2.6} style={{ color: TRUTH }} className="shrink-0" />
            <span className="truncate">{c.answer.place}</span>
          </div>
          <p className="mt-1 line-clamp-3 text-[13.5px] leading-snug text-white/65">{c.answer.blurb}</p>
        </motion.div>
      )}
    </div>
  );
}

/* ---------- recap ---------- */

/** The question's picture as a small square (or the globe glyph's colours when it has none). */
function Thumb({ src, className = "" }: { src?: string; className?: string }) {
  const [tries, setTries] = useState(0);
  const urls = src ? imageCandidates(src, 120) : [];
  const url = urls[tries];
  return (
    <span className={`relative block shrink-0 overflow-hidden bg-white/[0.06] ${className}`}>
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="" className="absolute inset-0 h-full w-full object-cover" onError={() => setTries(tries + 1)} referrerPolicy="no-referrer" draggable={false} />
      ) : (
        <span className="absolute inset-0" style={{ background: "radial-gradient(circle at 35% 30%, #1d3550, #0b1624)" }} />
      )}
    </span>
  );
}

/** A row of the final recap: picture, what it was about, where it was and how far off. */
export function Line({ outcome, accent }: ResultProps<WhereChallenge, WhereAnswer, WhereDetail>) {
  const c = outcome.challenge;
  const km = outcome.detail.km;
  return (
    <span className="flex min-w-0 flex-1 items-center gap-3">
      <Thumb src={c.image} className="h-12 w-12 rounded-[10px]" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14px] font-semibold text-white/90">{c.label}</span>
        <span className="block truncate text-[12.5px]">
          <span style={{ color: km <= 25 ? TRUTH : accent }} className="tnum">{kmText(km)}</span>
          {c.answer && (
            <>
              <span className="mx-1.5 text-white/25">·</span>
              <span className="text-white/55">{c.answer.place}</span>
            </>
          )}
        </span>
      </span>
    </span>
  );
}

/** Tile in a mixed recap grid: the picture with the distance over it. */
export function Mini({ outcome, accent }: ResultProps<WhereChallenge, WhereAnswer, WhereDetail>) {
  const km = outcome.detail.km;
  return (
    <div className="absolute inset-0" style={{ containerType: "inline-size" }}>
      <Thumb src={outcome.challenge.image} className="absolute inset-0" />
      <span className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />
      <span className="absolute inset-x-0 bottom-[8%] text-center font-display font-bold leading-none tracking-[-0.03em] tnum" style={{ color: km <= 25 ? TRUTH : accent, fontSize: "min(17cqw, 20px)" }}>
        {km >= 10000 ? `${Math.round(km / 1000)}k km` : kmText(km)}
      </span>
    </div>
  );
}
