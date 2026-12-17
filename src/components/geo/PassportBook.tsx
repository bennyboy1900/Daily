"use client";

import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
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

function Cover({ count, onOpen }: { count: number; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="group relative mx-auto block aspect-[88/125] w-[min(260px,70vw)] overflow-hidden rounded-[10px_16px_16px_10px] text-left outline-none focus-visible:ring-2 focus-visible:ring-[var(--ink)]"
      style={{ background: "radial-gradient(120% 90% at 30% 20%, #7a2236 0%, #5a1626 60%, #45101d 100%)", boxShadow: "0 30px 50px -24px rgba(40,10,20,0.6), inset 6px 0 10px -6px rgba(0,0,0,0.6), inset 0 0 0 1px rgba(255,255,255,0.05)" }}
      aria-label={`Open your passport: ${count} ${count === 1 ? "stamp" : "stamps"}`}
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
        <div className="mt-auto transition-transform duration-500 group-hover:scale-105"><Emblem /></div>
        <div className="mt-auto font-display text-[22px] font-bold uppercase tracking-[0.18em]">passport</div>
        <div className="mt-1 text-[10px] font-semibold uppercase tracking-[0.2em] opacity-70">{count} {count === 1 ? "stamp" : "stamps"}</div>
      </div>
    </button>
  );
}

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

function StampPage({ entries, page }: { entries: Entry[]; page: number }) {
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
            initial={reduce ? false : { opacity: 0, scale: 1.6 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.25 + i * 0.12, type: "spring", stiffness: 500, damping: 22 }}
          >
            <Stamp title={e.name} score={e.total.toFixed(1)} outOf="50" sub={formatDateShort(e.date)} seed={`${e.cc}${e.date}`} size={200} className="h-auto w-full" />
          </motion.div>
        ))}
        {entries.length === 0 && page === 1 && <p className="absolute inset-x-8 top-1/2 -translate-y-1/2 text-center text-[13px] font-semibold text-[#1b2c44]/45">Play the country daily to get your first stamp.</p>}
      </div>
    </Paper>
  );
}

/** The player's passport on the streak page: a closed cover that opens into stamp pages. */
export function PassportBook() {
  const [data, setData] = useState<{ countries: Entry[]; of: number } | null>(null);
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  const [dir, setDir] = useState(1);
  const reduce = useReducedMotion();
  const [box, { width: w }] = useSize<HTMLDivElement>();
  const spread = w >= 520;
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
  const view = spread ? [at, at + 1] : [at];
  const go = (d: number) => {
    const next = at + d * step;
    if (next < 0 || next >= total) return;
    setDir(d);
    setAt(next);
  };
  const page = (i: number) => (i === 0 ? <InfoPage count={list.length} of={data?.of ?? 195} /> : i < total ? <StampPage entries={pages[i - 1]!} page={i} /> : <Paper className="h-full" />);

  return (
    <div ref={box} className="relative">
      <AnimatePresence mode="wait" initial={false}>
        {!open ? (
          <motion.div key="closed" initial={{ opacity: 0, rotateY: -40 }} animate={{ opacity: 1, rotateY: 0 }} exit={reduce ? { opacity: 0 } : { rotateY: -100, opacity: 0, transition: { duration: 0.45, ease: [0.65, 0, 0.35, 1] } }} style={{ transformOrigin: "left center", perspective: 1200 }}>
            {data ? <Cover count={list.length} onOpen={() => (setAt(0), setOpen(true))} /> : <div className="mx-auto aspect-[88/125] w-[min(260px,70vw)] animate-pulse rounded-[14px] bg-[var(--chip)]" />}
          </motion.div>
        ) : (
          <motion.div key="open" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }} transition={{ duration: 0.35 }}>
            <div className="relative mx-auto rounded-[14px] p-[6px]" style={{ maxWidth: spread ? 640 : 340, background: "#5a1626", boxShadow: "0 30px 50px -24px rgba(40,10,20,0.55)" }}>
              <div className="relative grid overflow-hidden rounded-[9px]" style={{ gridTemplateColumns: spread ? "1fr 1fr" : "1fr", perspective: 1400 }}>
                {view.map((i, k) => (
                  <AnimatePresence key={k} mode="popLayout" initial={false}>
                    <motion.div
                      key={i}
                      className="aspect-[88/125]"
                      style={{ transformOrigin: k === 0 && spread ? "right center" : "left center", boxShadow: spread ? (k === 0 ? "inset -14px 0 18px -14px rgba(0,0,0,0.35)" : "inset 14px 0 18px -14px rgba(0,0,0,0.35)") : undefined }}
                      initial={reduce ? false : { rotateY: dir > 0 ? (k === 0 && spread ? 0 : 70) : k === 0 && spread ? -70 : 0, opacity: 0.4 }}
                      animate={{ rotateY: 0, opacity: 1 }}
                      exit={reduce ? undefined : { opacity: 0 }}
                      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                    >
                      {page(i)}
                    </motion.div>
                  </AnimatePresence>
                ))}
                {spread && <div aria-hidden className="pointer-events-none absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-black/15" />}
              </div>
            </div>
            <div className="mx-auto mt-3 flex items-center justify-between" style={{ maxWidth: spread ? 640 : 340 }}>
              <button type="button" className="icon-btn" onClick={() => go(-1)} disabled={at === 0} aria-label="Previous page"><ChevronLeft size={20} /></button>
              <button type="button" className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[var(--ink-2)] hover:text-[var(--ink)]" onClick={() => setOpen(false)}>
                <X size={15} /> close passport
              </button>
              <button type="button" className="icon-btn" onClick={() => go(1)} disabled={at + step >= total} aria-label="Next page"><ChevronRight size={20} /></button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
