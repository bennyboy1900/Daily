"use client";

import { Fit } from "@/components/ui/Fit";
import { Check, Lightbulb, Loader2, Search, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Flag } from "@/components/geo/Flag";
import { Aurora, Radar } from "@/components/geo/GeoBackdrop";
import { SubmitButton } from "@/components/shell/Paused";
import { StatRow } from "@/components/results/Stats";
import INDEX from "@/content/geo/country-index.json";
import { t } from "@/i18n";
import type { PlayProps, ResultProps } from "../ui-types";
import { isV2, type MysteryAnswer, type MysteryChallenge, type MysteryDetail, type MysteryGuessResponse, type MysteryV1, type MysteryV2 } from "./types";
import type { CountryCard } from "../geo/common";

const MAX = [10, 8.5, 7, 5.5, 4];

/* ───────────── country search ───────────── */

const plain = (s: string) => s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
const ENTRIES = (INDEX as [string, string, string[]][]).map(([cc, name, alias]) => ({ cc, name, keys: [plain(name), ...alias] }));

/** Best matches for what was typed: name starts with it, then a word or alias starts with it, then contains it. */
export function suggest(q: string, exclude: ReadonlySet<string>, n = 5): CountryCard[] {
  const s = plain(q);
  if (!s) return [];
  const rank = (keys: string[]) => {
    let best = 9;
    for (const k of keys) {
      if (k === s) best = Math.min(best, 0);
      else if (k.startsWith(s)) best = Math.min(best, k === keys[0] ? 1 : 2);
      else if (k.split(/[\s-]+/).some((w) => w.startsWith(s))) best = Math.min(best, 3);
      else if (s.length >= 3 && k.includes(s)) best = Math.min(best, 4);
    }
    return best;
  };
  return ENTRIES.filter((e) => !exclude.has(e.cc))
    .map((e) => ({ e, r: rank(e.keys) }))
    .filter((x) => x.r < 9)
    .sort((a, b) => a.r - b.r || a.e.name.localeCompare(b.e.name))
    .slice(0, n)
    .map((x) => ({ cc: x.e.cc, name: x.e.name }));
}

/* ───────────── play ───────────── */

export function Play(p: PlayProps<MysteryChallenge, MysteryAnswer>) {
  return isV2(p.challenge) ? <PlayV2 {...p} challenge={p.challenge} /> : <PlayV1 {...p} challenge={p.challenge} />;
}

function PlayV2({ challenge: c, accent, onSubmit, busy, guess }: PlayProps<MysteryV2, MysteryAnswer>) {
  const [state, setState] = useState<MysteryGuessResponse>({ correct: false, guesses: [], clues: c.clues.slice(0, 1), done: false });
  const [q, setQ] = useState("");
  const [hi, setHi] = useState(0);
  const [pending, setPending] = useState<CountryCard | null>(null);
  const [err, setErr] = useState(false);
  const [open, setOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const sent = useRef(false);
  const submitRef = useRef(onSubmit);
  submitRef.current = onSubmit;

  // Resume after a reload: the server knows the guesses of this round.
  useEffect(() => {
    let live = true;
    guess?.(null).then((r) => live && r && setState(r));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Solved or out of guesses: hand the round in (the server scores its own record of the guesses).
  useEffect(() => {
    if (!state.done || sent.current) return;
    sent.current = true;
    window.setTimeout(() => submitRef.current({ guesses: state.guesses.map((g) => g.cc) }), state.correct ? 900 : 1300);
  }, [state]);

  const guessed = useMemo(() => new Set(state.guesses.map((g) => g.cc)), [state.guesses]);
  const list = useMemo(() => suggest(q, guessed), [q, guessed]);
  const shown = state.clues.length;
  const left = c.total - state.guesses.length;
  const wrong = state.guesses.filter((_, i) => !(state.correct && i === state.guesses.length - 1));

  const lock = async (card: CountryCard) => {
    if (pending || state.done || busy) return;
    setPending(card);
    setErr(false);
    setQ("");
    setOpen(false);
    const r = guess ? await guess(card.cc) : null;
    setPending(null);
    if (!r) {
      setErr(true);
      return;
    }
    setState(r);
    if (!r.done) input.current?.focus();
  };

  return (
    <div className="absolute inset-0 isolate flex flex-col px-5 pb-6 pt-16 game-surface sm:px-10 sm:pb-8">
      <Aurora accent={accent} />
      <Radar accent={accent} className="left-1/2 top-[52%] w-[78%] max-w-[420px] -translate-x-1/2 -translate-y-1/2 opacity-70" />
      <div className="flex items-center justify-between">
        <span className="text-[12px] font-semibold uppercase tracking-[0.08em]" style={{ color: accent }}>mystery country</span>
        <span className="text-[13px] font-semibold text-white/55">
          worth up to <b className="font-display text-[24px] leading-none tracking-[-0.03em] text-white tnum">{MAX[Math.min(shown, 5) - 1]}</b>
        </span>
      </div>

      {/* clues */}
      {/* Clues never scroll: when five long clues do not fit, the list scales down as one piece. */}
      <div className="relative mt-3 min-h-0 flex-1">
      <Fit className="pb-2">
      <ol className="flex flex-col gap-2">
        <AnimatePresence initial={false}>
          {state.clues.map((clue, i) => (
            <motion.li
              key={i}
              initial={{ opacity: 0, y: -8, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ type: "spring", stiffness: 380, damping: 28 }}
              className="flex items-start gap-2.5 rounded-2xl px-3.5 py-2.5"
              style={{ background: i === shown - 1 && i > 0 ? `${accent}1f` : "rgba(255,255,255,0.06)", boxShadow: i === shown - 1 && i > 0 ? `inset 0 0 0 1.5px ${accent}66` : undefined }}
            >
              <span className="mt-[1px] grid h-5 w-5 shrink-0 place-items-center rounded-full text-[11px] font-bold" style={{ background: accent, color: "#111" }}>{i + 1}</span>
              <span className="font-display text-[17px] font-bold leading-snug tracking-[-0.01em] sm:text-[19px]">{clue}</span>
            </motion.li>
          ))}
        </AnimatePresence>
        {!state.done && shown < c.total && (
          <li className="flex items-center gap-2 px-1 text-[13px] text-white/40">
            <Lightbulb size={14} /> A wrong guess uncovers clue {shown + 1}.
          </li>
        )}
      </ol>
      </Fit>
      </div>

      {/* wrong guesses */}
      {wrong.length > 0 && (
        <div className="mt-2 flex shrink-0 flex-wrap gap-1.5">
          <AnimatePresence initial={false}>
            {wrong.map((g) => (
              <motion.span
                key={g.cc}
                initial={{ opacity: 0, scale: 0.8, x: -6 }}
                animate={{ opacity: 1, scale: 1, x: [0, -5, 5, -3, 0] }}
                transition={{ duration: 0.35 }}
                className="flex items-center gap-1.5 rounded-full bg-[#ff5a5a1f] px-2.5 py-1 text-[13px] font-semibold text-[#ff9a9a]"
              >
                <X size={13} />
                <Flag cc={g.cc} size={12} rounded={2} shadow={false} />
                <span className="line-through decoration-[#ff9a9a]/60">{g.name}</span>
              </motion.span>
            ))}
          </AnimatePresence>
        </div>
      )}

      <AnimatePresence>
        {state.done && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-2 flex shrink-0 items-center justify-center gap-2 rounded-2xl py-3 font-display text-[18px] font-bold"
            style={{ background: state.correct ? "#4ade8026" : "#ff5a5a22", color: state.correct ? "#86efac" : "#ff9a9a" }}
          >
            {state.correct ? <Check size={20} /> : <X size={20} />}
            {state.correct ? "Got it!" : "Out of guesses"}
          </motion.div>
        )}
      </AnimatePresence>
      {/* guess box at the bottom, like every other game's input; suggestions open upwards */}
      <div className="relative z-20 mt-3 shrink-0">
        <div
          className="flex h-[54px] items-center gap-2.5 rounded-2xl border bg-black/30 px-4 transition-colors"
          style={{ borderColor: open && q ? accent : "rgba(255,255,255,0.14)", boxShadow: open && q ? `0 0 0 3px ${accent}26` : undefined }}
        >
          {pending ? <Loader2 size={18} className="animate-spin text-white/60" /> : <Search size={18} className="text-white/45" />}
          <input
            ref={input}
            value={pending ? pending.name : q}
            disabled={!!pending || state.done || busy}
            onChange={(e) => {
              setQ(e.target.value);
              setHi(0);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onBlur={() => window.setTimeout(() => setOpen(false), 120)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") (e.preventDefault(), setHi((h) => Math.min(h + 1, list.length - 1)));
              else if (e.key === "ArrowUp") (e.preventDefault(), setHi((h) => Math.max(h - 1, 0)));
              else if (e.key === "Enter" && list[hi]) (e.preventDefault(), void lock(list[hi]!));
              else if (e.key === "Escape") setOpen(false);
            }}
            placeholder={state.done ? "" : "Type a country…"}
            aria-label="Guess a country"
            aria-autocomplete="list"
            aria-expanded={open && list.length > 0}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            autoFocus
            className="h-full min-w-0 flex-1 select-text bg-transparent text-[17px] font-semibold outline-none placeholder:text-white/35"
          />
          <span className="shrink-0 rounded-full bg-white/[0.08] px-2.5 py-1 text-[12px] font-bold text-white/60 tnum">
            {left} {left === 1 ? "guess" : "guesses"}
          </span>
        </div>
        <AnimatePresence>
          {open && list.length > 0 && !pending && (
            <motion.ul
              role="listbox"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 4 }}
              transition={{ duration: 0.12 }}
              className="absolute inset-x-0 bottom-full mb-1.5 overflow-hidden rounded-2xl border border-white/10 bg-[#17140c] shadow-2xl"
            >
              {list.map((o, i) => (
                <li key={o.cc} role="option" aria-selected={i === hi}>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onMouseEnter={() => setHi(i)}
                    onClick={() => void lock(o)}
                    className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-[15.5px] font-semibold"
                    style={i === hi ? { background: `${accent}22` } : undefined}
                  >
                    <Flag cc={o.cc} size={18} rounded={2} shadow={false} />
                    {o.name}
                  </button>
                </li>
              ))}
            </motion.ul>
          )}
        </AnimatePresence>
      </div>

      {err && <p className="mt-2 text-center text-[13px] text-[#ff9a9a]">That guess didn’t go through. Try again.</p>}
    </div>
  );
}

/** v1 rounds (started before the switch): ten options, one guess. */
function PlayV1({ challenge: c, accent, onSubmit, busy }: PlayProps<MysteryV1, MysteryAnswer>) {
  const [shown, setShown] = useState(1);
  const [pick, setPick] = useState<number | null>(null);
  return (
    <div className="absolute inset-0 flex flex-col px-5 pb-6 pt-16 game-surface sm:px-10 sm:pb-8">
      <ol className="mt-3 flex flex-col gap-2">
        {c.clues.slice(0, shown).map((clue, i) => (
          <li key={i} className="flex items-start gap-2.5 rounded-2xl bg-white/[0.06] px-3.5 py-2.5">
            <span className="mt-[1px] grid h-5 w-5 shrink-0 place-items-center rounded-full text-[11px] font-bold" style={{ background: accent, color: "#111" }}>{i + 1}</span>
            <span className="text-[15.5px] font-medium leading-snug">{clue}</span>
          </li>
        ))}
      </ol>
      {shown < 5 && (
        <button onClick={() => setShown(shown + 1)} className="mt-2 inline-flex items-center gap-1.5 self-start rounded-full bg-white/[0.08] px-3.5 py-2 text-[13.5px] font-semibold text-white/80">
          <Lightbulb size={15} /> Next clue
        </button>
      )}
      <div className="flex min-h-0 flex-1 items-end py-3">
        <div className="grid w-full grid-cols-2 gap-2 sm:grid-cols-3">
          {c.options.map((o, i) => (
            <button key={i} onClick={() => setPick(i)} className="flex items-center gap-2 rounded-xl bg-white/[0.05] px-2.5 py-2 text-left" style={pick === i ? { boxShadow: `0 0 0 2px ${accent}` } : undefined}>
              <Flag cc={o.cc} size={16} rounded={2} shadow={false} />
              <span className="truncate text-[14px] font-semibold">{o.name}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="flex justify-end">
        <SubmitButton onClick={() => pick !== null && onSubmit({ index: pick, clues: shown })} disabled={busy || pick === null} label={t.play.submit} className="!h-16 !w-16" />
      </div>
    </div>
  );
}

/* ───────────── result ───────────── */

function targetOf(c: MysteryChallenge, d: MysteryDetail): CountryCard {
  return isV2(c) ? (d.target ?? c.answer!) : c.options[d.index]!;
}

export function Result({ outcome, accent }: ResultProps<MysteryChallenge, MysteryAnswer, MysteryDetail>) {
  const c = outcome.challenge;
  const d = outcome.detail;
  const target = targetOf(c, d);
  const v2 = isV2(c);
  const total = v2 ? c.total : 5;
  const mine = !v2 && "index" in outcome.answer ? c.options[outcome.answer.index] : undefined;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <Flag cc={target.cc} size={44} />
        <div>
          <div className="text-[13px] font-semibold uppercase tracking-[0.06em] text-white/45">{d.correct ? "solved" : "it was"}</div>
          <div className="font-display text-[22px] font-bold leading-tight">{target.name}</div>
        </div>
      </div>
      <ol className="flex flex-col gap-1.5">
        {c.clues.map((clue, i) => (
          <li key={i} className={`flex items-start gap-2 text-[14px] leading-snug ${i < d.clues ? "text-white/85" : "text-white/40"}`}>
            <span className="mt-[2px] grid h-4 w-4 shrink-0 place-items-center rounded-full text-[10px] font-bold" style={{ background: i < d.clues ? accent : "rgba(255,255,255,0.15)", color: "#111" }}>{i + 1}</span>
            {clue}
          </li>
        ))}
      </ol>
      {v2 && (d.guesses?.length ?? 0) > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {d.guesses!.map((g) => {
            const ok = g.cc === target.cc;
            return (
              <span key={g.cc} className="flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[13px] font-semibold" style={{ background: ok ? "#4ade8026" : "#ff5a5a1f", color: ok ? "#86efac" : "#ff9a9a" }}>
                {ok ? <Check size={13} /> : <X size={13} />}
                <Flag cc={g.cc} size={12} rounded={2} shadow={false} />
                {g.name}
              </span>
            );
          })}
        </div>
      )}
      {!v2 && !d.correct && mine && (
        <p className="flex items-center gap-2 text-[14px] text-white/60"><X size={15} style={{ color: accent }} /> Your guess: <Flag cc={mine.cc} size={14} rounded={2} shadow={false} /> {mine.name}</p>
      )}
      <StatRow
        stats={[
          { label: "answer", value: d.correct ? <Check size={24} /> : <X size={24} />, color: d.correct ? "#4ade80" : accent },
          { label: v2 ? "guesses" : "clues used", value: `${v2 ? (d.guesses?.length ?? d.clues) : d.clues}/${total}` },
        ]}
      />
    </div>
  );
}

export function Mini({ outcome }: ResultProps<MysteryChallenge, MysteryAnswer, MysteryDetail>) {
  return (
    <div className="absolute inset-0 grid place-items-center">
      <Flag cc={targetOf(outcome.challenge, outcome.detail).cc} size={40} />
    </div>
  );
}
