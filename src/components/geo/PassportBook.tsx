"use client";

import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { formatDateShort } from "@/lib/daily";
import { useSize } from "@/lib/hooks/useSize";
import { Paper, Stamp, hash } from "./stamps";

interface Entry {
  cc: string;
  name: string;
  date: string;
  total: number;
}

const PER_PAGE = 4;

/** Where the stamps of a page land: four loose spots, nudged by a hash so pages don't repeat. */
function spots(seed: string) {
  const base = [
    [8, 4],
    [50, 12],
    [12, 50],
    [52, 56],
  ];
  return base.map(([x, y], i) => {
    const h = hash(`${seed}-${i}`);
    return { left: `${x! + (h % 9) - 4}%`, top: `${y! + ((h >>> 5) % 9) - 4}%` };
  });
}

/** Gold-foil line art for the cover: a simple globe with a compass star. Not any state's emblem. */
function Emblem() {
  return (
    <svg viewBox="0 0 100 100" className="h-[86px] w-[86px]" aria-hidden>
      <g fill="none" stroke="url(#foil)" strokeWidth={2.2}>
        <circle cx={50} cy={50} r={34} />
        <ellipse cx={50} cy={50} rx={14} ry={34} />
        <ellipse cx={50} cy={50} rx={27} ry={34} />
        <path d="M16 50 H84 M20 33 H80 M20 67 H80" />
      </g>
      <path d="M50 4 L53 14 L50 12 L47 14 Z M50 96 L53 86 L50 88 L47 86 Z M4 50 L14 47 L12 50 L14 53 Z M96 50 L86 47 L88 50 L86 53 Z" fill="url(#foil)" />
    </svg>
  );
}

function Cover({ count }: { count: number }) {
  return (
    <div
      className="relative h-full w-full overflow-hidden rounded-[4px_14px_14px_4px] text-left"
      style={{ background: "radial-gradient(120% 90% at 30% 20%, #7a2236 0%, #5a1626 60%, #45101d 100%)", boxShadow: "inset 6px 0 10px -6px rgba(0,0,0,0.6), inset 0 0 0 1px rgba(255,255,255,0.05)" }}
    >
      <svg className="absolute inset-0 h-full w-full opacity-40 mix-blend-overlay" aria-hidden>
        <filter id="leather"><feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="3" /><feColorMatrix type="saturate" values="0" /></filter>
        <rect width="100%" height="100%" filter="url(#leather)" />
      </svg>
      <svg width="0" height="0" className="absolute" aria-hidden>
        <defs>
          <linearGradient id="foil" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#f6dc93" />
            <stop offset="0.5" stopColor="#c9a24a" />
            <stop offset="1" stopColor="#f0d283" />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute inset-y-0 left-[6px] w-[2px] bg-black/25" />
      <div className="relative flex h-full flex-col items-center px-5 pb-6 pt-8 text-center" style={{ color: "#e3c676" }}>
        <div className="text-[11px] font-bold uppercase tracking-[0.32em] opacity-90">knack</div>
        <div className="mt-1 text-[10px] font-semibold uppercase tracking-[0.24em] opacity-70">country daily</div>
        <div className="mt-auto"><Emblem /></div>
        <div className="mt-auto font-display text-[22px] font-bold uppercase tracking-[0.18em]">passport</div>
        <div className="mt-1 text-[10px] font-semibold uppercase tracking-[0.2em] opacity-70">{count} {count === 1 ? "stamp" : "stamps"}</div>
      </div>
    </div>
  );
}

/** Leather of the inside covers and the back cover. */
const LEATHER = "linear-gradient(90deg, #4a1220, #5a1626 30%, #5a1626 70%, #4a1220)";
/** How far the cover sticks out around the pages. */
const LIP = 5;

/** The inside cover: who this is, and how far they've got. */
function InfoPage({ count, of }: { count: number; of: number }) {
  return (
    <Paper seed="info" className="h-full" label="knack · passport">
      <div className="flex h-full flex-col px-7 pb-6 pt-6 pl-8">
        <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#2b4a7a]/70">passport · passeport · reisepass</div>
        <div className="mt-3 font-display text-[26px] font-bold leading-none tracking-[-0.02em] text-[#1b2c44]">country collection</div>
        <div className="mt-auto">
          <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#2b4a7a]/70">countries stamped</div>
          <div className="mt-1 font-display text-[44px] font-bold leading-none text-[#1b2c44] tnum">{count}<span className="text-[20px] text-[#1b2c44]/50"> / {of}</span></div>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#1b2c44]/10">
            <div className="h-full rounded-full bg-[#1d3f8f]/70" style={{ width: `${(100 * count) / Math.max(1, of)}%` }} />
          </div>
          <p className="mt-3 text-[11.5px] leading-snug text-[#1b2c44]/60">One stamp per country daily you finish, with your best score out of 50.</p>
        </div>
      </div>
    </Paper>
  );
}

/** `pop`: stamps thump down as the page is first revealed (only under the opening cover). */
function StampPage({ entries, page, pop }: { entries: Entry[]; page: number; pop: boolean }) {
  const reduce = useReducedMotion();
  const at = spots(`page-${page}`);
  return (
    <Paper seed={`page-${page}`} className="h-full" page={page}>
      <div className="relative h-full">
        {entries.map((e, i) => (
          <motion.div
            key={e.cc}
            className="absolute w-[46%]"
            style={at[i]}
            initial={reduce || !pop ? false : { opacity: 0, scale: 1.6 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.45 + i * 0.12, type: "spring", stiffness: 500, damping: 22 }}
          >
            <Stamp title={e.name} score={e.total.toFixed(1)} outOf="50" sub={formatDateShort(e.date)} seed={`${e.cc}${e.date}`} size={200} className="h-auto w-full" />
          </motion.div>
        ))}
        {entries.length === 0 && page === 1 && <p className="absolute inset-x-8 top-1/2 -translate-y-1/2 text-center text-[13px] font-semibold text-[#1b2c44]/45">Play the country daily to get your first stamp.</p>}
      </div>
    </Paper>
  );
}

type Side = "left" | "right";
type Flip = { kind: "open" | "close" | "next" | "prev"; id: number };

/** A page sitting in the book: inset from the cover's edges, flush at the spine. */
function Sheet({ side, children }: { side: Side; children: React.ReactNode }) {
  return (
    <div className="absolute" style={side === "right" ? { top: LIP, bottom: LIP, left: 0, right: LIP } : { top: LIP, bottom: LIP, left: LIP, right: 0 }}>
      <div className="h-full" style={{ boxShadow: side === "right" ? "inset 16px 0 18px -16px rgba(0,0,0,0.4)" : "inset -16px 0 18px -16px rgba(0,0,0,0.4)" }}>{children}</div>
    </div>
  );
}

/**
 * One leaf of the book turning on the spine. A right-hand leaf turns from 0° to −180° (landing on the
 * left); a left-hand leaf the other way. Two faces with hidden backs, and a shade that deepens as the
 * leaf stands up, so it reads as paper catching less light mid-turn.
 */
function Leaf({ side, from, to, front, back, fade, duration, onDone }: { side: Side; from: number; to: number; front: React.ReactNode; back: React.ReactNode; fade?: boolean; duration: number; onDone?: () => void }) {
  const rot = useMotionValue(from);
  const shade = useTransform(rot, (r) => Math.abs(Math.sin((r * Math.PI) / 180)) * 0.38);
  // In a one-page book the leaf leaves the frame, so it fades out (or in) past the upright.
  const opacity = useTransform(rot, (r) => (fade ? Math.max(0, Math.min(1, 1 - (Math.abs(r) - 75) / 60)) : 1));
  useEffect(() => {
    if (from === to) return;
    const c = animate(rot, to, { duration, ease: [0.65, 0.05, 0.36, 1], onComplete: onDone });
    return () => c.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const face = "absolute inset-0 [backface-visibility:hidden] [-webkit-backface-visibility:hidden]";
  return (
    <motion.div
      className="absolute inset-y-0 z-10"
      style={{ left: side === "right" ? "50%" : 0, width: "50%", transformOrigin: side === "right" ? "left center" : "right center", transformStyle: "preserve-3d", rotateY: rot, opacity }}
    >
      <div className={face}>
        {front}
        <motion.div aria-hidden className="pointer-events-none absolute inset-0" style={{ opacity: shade, background: side === "right" ? "linear-gradient(90deg, rgba(0,0,0,0.55), rgba(0,0,0,0.1))" : "linear-gradient(270deg, rgba(0,0,0,0.55), rgba(0,0,0,0.1))" }} />
      </div>
      <div className={face} style={{ transform: "rotateY(180deg)" }}>
        {back}
        <motion.div aria-hidden className="pointer-events-none absolute inset-0" style={{ opacity: shade, background: side === "right" ? "linear-gradient(270deg, rgba(0,0,0,0.55), rgba(0,0,0,0.1))" : "linear-gradient(90deg, rgba(0,0,0,0.55), rgba(0,0,0,0.1))" }} />
      </div>
    </motion.div>
  );
}

/**
 * The player's passport on the streak page: a closed cover that swings open on its spine into a
 * spread of stamp pages, which turn like real leaves. On narrow screens it is a one-page book.
 * The book keeps one size throughout, so nothing around it jumps when it opens or turns.
 */
export function PassportBook() {
  const [data, setData] = useState<{ countries: Entry[]; of: number } | null>(null);
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  const [flip, setFlip] = useState<Flip | null>(null);
  const reduce = useReducedMotion();
  const [box, { width: w }] = useSize<HTMLDivElement>();
  const spread = w >= 520;
  const pw = Math.floor(spread ? Math.min(300, w / 2) : Math.min(300, w || 300));
  const ph = Math.round((pw * 125) / 88);
  useEffect(() => {
    fetch("/api/geo/collection").then((r) => r.json()).then(setData).catch(() => setData({ countries: [], of: 195 }));
  }, []);
  const list = data?.countries ?? [];
  // Page 0 is the inside cover; then stamp pages. Always at least one (empty) stamp page.
  const pages = useMemo(() => {
    const out: Entry[][] = [];
    for (let i = 0; i < Math.max(1, list.length); i += PER_PAGE) out.push(list.slice(i, i + PER_PAGE));
    if (out.length % 2 === 0) out.push([]); // spreads stay full
    return out;
  }, [list]);
  const total = pages.length + 1; // with the inside cover
  const step = spread ? 2 : 1;
  // A page turns the other way if the layout switches mid-book: keep the left page even in a spread.
  useEffect(() => {
    if (spread && at % 2) setAt(at - 1);
  }, [spread, at]);
  const page = (i: number, pop = false) => (i === 0 ? <InfoPage count={list.length} of={data?.of ?? 195} /> : i < total ? <StampPage entries={pages[i - 1]!} page={i} pop={pop} /> : <Paper className="h-full" />);
  const blank = <Paper className="h-full" seed="back" label=" " />;
  const duration = reduce ? 0.01 : spread ? 0.85 : 0.7;

  const start = useCallback(
    (kind: Flip["kind"]) => {
      if (flip || !data) return;
      if (kind === "next" && (!open || at + step >= total)) return;
      if (kind === "prev" && (!open || at === 0)) return;
      if (kind === "open" && open) return;
      if (kind === "close" && !open) return;
      setFlip({ kind, id: Date.now() });
    },
    [flip, data, open, at, step, total],
  );
  const done = () => {
    if (!flip) return;
    if (flip.kind === "open") (setOpen(true), setAt(0));
    if (flip.kind === "close") (setOpen(false), setAt(0));
    if (flip.kind === "next") setAt((a) => a + step);
    if (flip.kind === "prev") setAt((a) => a - step);
    setFlip(null);
  };
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest("input, textarea, select")) return;
      if (e.key === "ArrowRight") start("next");
      if (e.key === "ArrowLeft") start("prev");
      if (e.key === "Escape") start("close");
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [open, start]);

  // What lies still on each side, and the leaf in motion (if any).
  const cover = <Cover count={list.length} />;
  const coverBack = (i: number) => (
    <div className="absolute inset-0 rounded-[14px_4px_4px_14px]" style={{ background: LEATHER }}>
      <Sheet side="left">{page(i)}</Sheet>
    </div>
  );
  let left: React.ReactNode = null;
  let right: React.ReactNode = null;
  let leaf: React.ReactNode = null;
  const k = flip?.kind;
  if (spread) {
    const L = (i: number) => <Sheet side="left">{page(i)}</Sheet>;
    const R = (i: number, pop = false) => <Sheet side="right">{page(i, pop)}</Sheet>;
    if (!open && !k) leaf = <Leaf key="cover" side="right" from={0} to={0} front={cover} back={coverBack(0)} duration={0} />;
    else if (k === "open") (right = R(1, true), (leaf = <Leaf key={flip!.id} side="right" from={0} to={-180} front={cover} back={coverBack(0)} duration={duration * 1.15} onDone={done} />));
    else if (k === "close") (right = R(at + 1), (leaf = <Leaf key={flip!.id} side="right" from={-180} to={0} front={cover} back={coverBack(at)} duration={duration * 1.15} onDone={done} />));
    else if (k === "next") (left = L(at), (right = R(at + 3)), (leaf = <Leaf key={flip!.id} side="right" from={0} to={-180} front={R(at + 1)} back={L(at + 2)} duration={duration} onDone={done} />));
    else if (k === "prev") (left = L(at - 2), (right = R(at + 1)), (leaf = <Leaf key={flip!.id} side="left" from={0} to={180} front={L(at)} back={R(at - 1)} duration={duration} onDone={done} />));
    else (left = L(at), (right = R(at + 1)));
  } else {
    const P = (i: number, pop = false) => <Sheet side="right">{page(i, pop)}</Sheet>;
    const back = <Sheet side="left">{blank}</Sheet>;
    if (!open && !k) leaf = <Leaf key="cover" side="right" from={0} to={0} front={cover} back={back} duration={0} />;
    else if (k === "open") (right = P(0), (leaf = <Leaf key={flip!.id} side="right" from={0} to={-180} front={cover} back={back} fade duration={duration} onDone={done} />));
    else if (k === "close") (right = P(at), (leaf = <Leaf key={flip!.id} side="right" from={-180} to={0} front={cover} back={back} fade duration={duration} onDone={done} />));
    else if (k === "next") (right = P(at + 1), (leaf = <Leaf key={flip!.id} side="right" from={0} to={-180} front={P(at)} back={back} fade duration={duration} onDone={done} />));
    else if (k === "prev") (right = P(at), (leaf = <Leaf key={flip!.id} side="right" from={-180} to={0} front={P(at - 1)} back={back} fade duration={duration} onDone={done} />));
    else right = P(at);
  }
  // The open book sits centred; the closed one centres its cover (the right half).
  const shut = (!open && k !== "open") || k === "close";
  const leftCoverShown = open && k !== "close";
  // A one-page book uses only the right half of the frame; the left stays empty.
  const bookW = 2 * pw;
  const canNext = open && at + step < total;
  const canPrev = open && at > 0;

  return (
    <div ref={box} className="relative">
      <div className="relative mx-auto overflow-visible" style={{ width: spread ? 2 * pw : pw, height: ph }}>
        {!data ? (
          <div className="mx-auto h-full animate-pulse rounded-[14px] bg-[var(--chip)]" style={{ width: pw }} />
        ) : (
          <motion.div
            className="absolute top-0 touch-pan-y select-none"
            style={{ width: bookW, height: ph, left: spread ? 0 : -pw, perspective: 2000 }}
            initial={false}
            animate={{ x: spread && shut ? -pw / 2 : 0 }}
            transition={{ duration: reduce ? 0 : duration * 1.15, ease: [0.65, 0.05, 0.36, 1] }}
            onPanEnd={(_, info) => {
              if (Math.abs(info.offset.x) < 40 || Math.abs(info.offset.y) > Math.abs(info.offset.x)) return;
              start(info.offset.x < 0 ? (open ? "next" : "open") : open && at === 0 ? "close" : "prev");
            }}
          >
            {/* Back cover, and the front cover lying open on the left. */}
            <div aria-hidden className="absolute inset-y-0 right-0 w-1/2 rounded-[4px_14px_14px_4px]" style={{ background: LEATHER, boxShadow: "0 30px 50px -24px rgba(40,10,20,0.55)" }} />
            {spread && leftCoverShown && <div aria-hidden className="absolute inset-y-0 left-0 w-1/2 rounded-[14px_4px_4px_14px]" style={{ background: LEATHER, boxShadow: "0 30px 50px -24px rgba(40,10,20,0.55)" }} />}
            <div className="absolute inset-y-0 left-0 w-1/2">{left}</div>
            <div className="absolute inset-y-0 right-0 w-1/2">{right}</div>
            {leaf}
            {spread && open && !k && <div aria-hidden className="pointer-events-none absolute inset-y-[5px] left-1/2 w-px -translate-x-1/2 bg-black/20" />}
            {/* Tap zones: the cover opens; the outer halves of the pages turn them. */}
            {!open && !k && <button type="button" className="absolute inset-y-0 right-0 z-20 w-1/2 rounded-[4px_14px_14px_4px] outline-none focus-visible:ring-2 focus-visible:ring-[var(--ink)]" onClick={() => start("open")} aria-label={`Open your passport: ${list.length} ${list.length === 1 ? "stamp" : "stamps"}`} />}
            {open && canPrev && <button type="button" tabIndex={-1} aria-hidden className="absolute inset-y-0 z-20 cursor-[w-resize]" style={spread ? { left: 0, width: "25%" } : { left: "50%", width: "15%" }} onClick={() => start("prev")} />}
            {open && canNext && <button type="button" tabIndex={-1} aria-hidden className="absolute inset-y-0 right-0 z-20 cursor-[e-resize]" style={{ width: spread ? "25%" : "15%" }} onClick={() => start("next")} />}
          </motion.div>
        )}
      </div>
      <div className="mx-auto mt-3 flex h-10 items-center justify-between" style={{ maxWidth: spread ? 2 * pw : Math.max(pw, 280) }}>
        <button type="button" className={`icon-btn ${open ? "" : "invisible"}`} onClick={() => start("prev")} disabled={!canPrev || !!flip} aria-label="Previous page"><ChevronLeft size={20} /></button>
        {open ? (
          <button type="button" className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[var(--ink-2)] hover:text-[var(--ink)]" onClick={() => start("close")}>
            <X size={15} /> close passport
          </button>
        ) : (
          <button type="button" className="text-[13px] font-semibold text-[var(--ink-2)] hover:text-[var(--ink)]" onClick={() => start("open")} disabled={!data}>
            open passport
          </button>
        )}
        <button type="button" className={`icon-btn ${open ? "" : "invisible"}`} onClick={() => start("next")} disabled={!canNext || !!flip} aria-label="Next page"><ChevronRight size={20} /></button>
      </div>
    </div>
  );
}
