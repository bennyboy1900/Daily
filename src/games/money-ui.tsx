"use client";

import { Gavel, Tag } from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import { DigitRoller } from "@/components/knowledge/DigitRoller";
import { ItemImage } from "@/components/knowledge/ItemImage";
import { SubmitButton } from "@/components/shell/Paused";
import { StatRow } from "@/components/results/Stats";
import { Histogram } from "@/components/ui/Histogram";
import { Slider } from "@/components/ui/Slider";
import { compact, currencySymbol, formatMoney, signedPct } from "@/lib/format";
import { t } from "@/i18n";
import type { PlayProps, ResultProps } from "./ui-types";
import { MONEY_BUCKET, type MoneyAnswer, type MoneyChallenge, type MoneyDetail } from "./money";

type Variant = "price" | "auction";

/** Log slider position ↔ money, rounded to three significant digits so values look like prices. */
export const toMoney = (c: Pick<MoneyChallenge, "min" | "max">, t01: number) => {
  const v = c.min * (c.max / c.min) ** t01;
  const p = 10 ** Math.max(-2, Math.floor(Math.log10(v)) - 2);
  return Math.round(v / p) * p;
};
export const fromMoney = (c: Pick<MoneyChallenge, "min" | "max">, v: number) => Math.log(v / c.min) / Math.log(c.max / c.min);

/** Ruler ticks along the slider: one major tick per decade, minor ticks between. */
function Ruler({ min, max, vertical = true }: { min: number; max: number; vertical?: boolean }) {
  const ticks = useMemo(() => {
    const out: { at: number; major: boolean; label?: string }[] = [];
    const lmin = Math.log10(min), lmax = Math.log10(max);
    for (let e = Math.floor(lmin); e <= Math.ceil(lmax); e++) {
      for (const m of [1, 2, 3, 4, 5, 6, 7, 8, 9]) {
        const v = m * 10 ** e;
        const at = (Math.log10(v) - lmin) / (lmax - lmin);
        if (at < -0.001 || at > 1.001) continue;
        out.push({ at, major: m === 1, label: m === 1 ? compact(v) : undefined });
      }
    }
    return out;
  }, [min, max]);
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden>
      {ticks.map((tk, i) => (
        <span
          key={i}
          className="absolute bg-white"
          style={
            vertical
              ? { left: 0, bottom: `calc(${tk.at * 100}% )`, width: tk.major ? 22 : 11, height: 1.5, opacity: tk.major ? 0.55 : 0.22 }
              : { bottom: 0, left: `${tk.at * 100}%`, height: tk.major ? 16 : 8, width: 1.5, opacity: tk.major ? 0.55 : 0.22 }
          }
        />
      ))}
    </div>
  );
}

function Poster({ c, accent, variant }: { c: MoneyChallenge; accent: string; variant: Variant }) {
  // Used when no licensed photo exists: a typographic card, never a fake photo.
  return (
    <div className="absolute inset-0 flex flex-col justify-between p-5" style={{ background: `radial-gradient(120% 90% at 85% 0%, ${accent}38, transparent 60%), linear-gradient(160deg, #1d1d1f, #121213)` }}>
      <span className="grid h-12 w-12 place-items-center rounded-2xl" style={{ background: `${accent}26`, color: accent }}>
        {variant === "auction" ? <Gavel size={24} /> : <Tag size={24} />}
      </span>
      <div className="font-display text-[clamp(26px,7vw,40px)] font-bold leading-[1.02] tracking-[-0.04em] text-white/90">{c.title}</div>
    </div>
  );
}

export function MoneyPlay({ challenge: c, accent, onSubmit, busy, variant }: PlayProps<MoneyChallenge, MoneyAnswer> & { variant: Variant }) {
  const [pos, setPos] = useState(0.5);
  const value = toMoney(c, pos);
  const sym = currencySymbol(c.currency);
  const digits = value >= 1000 ? Math.round(value).toLocaleString("en-US") : value.toFixed(value < 100 ? 2 : 0);
  return (
    <div className="absolute inset-0 flex game-surface">
      {/* Vertical log slider along the left edge, like a ruler. */}
      <div className="relative ml-2 mt-16 mb-6 w-[68px] shrink-0 sm:ml-4 sm:w-[78px]">
        <div className="absolute bottom-[22px] left-2 top-[22px] w-[26px]">
          <Ruler min={c.min} max={c.max} />
        </div>
        <Slider
          value={pos}
          onChange={setPos}
          orientation="vertical"
          label="Your price"
          valueText={formatMoney(value, c.currency)}
          track="transparent"
          thickness={56}
          knob={44}
          className="!absolute inset-y-0 left-0 !w-[60px]"
          hitSlop={10}
        />
        <span className="pointer-events-none absolute -top-5 left-1 text-[10px] font-semibold text-white/45 tnum">{sym}{compact(c.max)}</span>
        <span className="pointer-events-none absolute -bottom-5 left-1 text-[10px] font-semibold text-white/45 tnum">{sym}{compact(c.min)}</span>
      </div>

      <div className="flex min-w-0 flex-1 flex-col pb-5 pl-2 pr-4 pt-14 sm:pb-7 sm:pr-7">
        <motion.div
          className={`relative min-h-[150px] flex-1 overflow-hidden ${variant === "auction" ? "rounded-[26px] ring-1" : "rounded-[26px]"}`}
          style={variant === "auction" ? { boxShadow: `0 0 0 1px ${accent}55, 0 24px 60px -30px ${accent}` } : undefined}
          initial={{ opacity: 0, y: 14, rotate: variant === "auction" ? -0.6 : 0.6 }}
          animate={{ opacity: 1, y: 0, rotate: 0 }}
          transition={{ type: "spring", stiffness: 220, damping: 26 }}
        >
          <ItemImage image={c.image} className="absolute inset-0" rounded={26} fallback={<Poster c={c} accent={accent} variant={variant} />}>
            {variant === "auction" && (
              <span className="absolute right-3 top-3 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.1em]" style={{ background: accent, color: "#1a1200" }}>
                lot
              </span>
            )}
          </ItemImage>
        </motion.div>

        <div className="mt-4">
          {c.image && <h2 className="font-display text-[clamp(22px,5.2vw,30px)] font-bold leading-[1.05] tracking-[-0.035em]">{c.title}</h2>}
          <p className="mt-1.5 text-[15px] leading-snug text-white/65">{c.question}</p>
          <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-[13px] sm:grid-cols-3">
            {c.facts.map((f) => (
              <div key={f.label} className="min-w-0">
                <span className="text-white/40">{f.label} </span>
                <span className="font-semibold text-white/85">{f.value}</span>
              </div>
            ))}
          </div>
          <p className="mt-2 text-[12px] leading-snug text-white/40">{c.definition}</p>
        </div>

        <div className="mt-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-1 rounded-2xl bg-white/[0.06] px-3 py-2 font-display text-[clamp(26px,7vw,38px)] font-bold leading-none tracking-[-0.03em]">
            <span className="mr-0.5 text-white/50">{sym}</span>
            <DigitRoller text={digits} />
          </div>
          <SubmitButton onClick={() => onSubmit({ value })} disabled={busy} label={t.play.submit} className="!h-16 !w-16 shrink-0" />
        </div>
      </div>
    </div>
  );
}

/** Log scale strip with the actual price, your guess and the community median. */
function Scale({ c, actual, guess, median, accent }: { c: MoneyChallenge; actual: number; guess: number; median: number | null; accent: string }) {
  const lo = Math.min(actual, guess, median ?? actual) / 2.2;
  const hi = Math.max(actual, guess, median ?? actual) * 2.2;
  const pos = (v: number) => `${(100 * Math.log(v / lo)) / Math.log(hi / lo)}%`;
  return (
    <div className="relative mt-2 h-[58px]">
      <div className="absolute inset-x-0 top-[34px] h-[6px] rounded-full bg-white/10" />
      <motion.div className="absolute top-[34px] h-[6px] rounded-full" style={{ background: `${accent}88`, left: pos(Math.min(actual, guess)), width: `calc(${pos(Math.max(actual, guess))} - ${pos(Math.min(actual, guess))})` }} initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ delay: 0.3, duration: 0.6 }} />
      {[
        { v: actual, color: "#fff", label: formatMoney(actual, c.currency, { compact: true }), top: 0 },
        { v: guess, color: accent, label: t.play.you, top: 0 },
        ...(median ? [{ v: median, color: "rgba(255,255,255,0.45)", label: "median", top: 0 }] : []),
      ].map((m, i) => (
        <motion.div key={i} className="absolute top-0 flex -translate-x-1/2 flex-col items-center" style={{ left: pos(m.v) }} initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 + i * 0.12 }}>
          <span className="whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-bold" style={{ background: m.color, color: "#111" }}>{m.label}</span>
          <span className="mt-1 h-[22px] w-[3px] rounded-full" style={{ background: m.color }} />
        </motion.div>
      ))}
    </div>
  );
}

export function MoneyResult({ outcome, accent }: ResultProps<MoneyChallenge, MoneyAnswer, MoneyDetail>) {
  const c = outcome.challenge;
  const actual = outcome.detail.actual;
  const guess = outcome.answer.value;
  const median = (outcome.community?.extra?.median as number | null | undefined) ?? null;
  const buckets = outcome.community?.buckets ?? null;
  const hist = Array.from({ length: 25 }, (_, i) => buckets?.[`r:${i - 12}`] ?? 0);
  const bucketPos = (v: number) => Math.log(v / actual) / MONEY_BUCKET + 12.5;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-4">
        <ItemImage image={c.image} className="h-[84px] w-[112px] shrink-0" rounded={16} fallback={<div className="absolute inset-0" style={{ background: `linear-gradient(150deg, ${accent}40, #161616)` }} />} />
        <div className="min-w-0">
          <div className="font-display text-[19px] font-bold leading-tight tracking-[-0.02em]">{c.title}</div>
          <div className="mt-0.5 text-[13px] text-white/50">{c.facts.map((f) => f.value).join(" · ")}</div>
        </div>
      </div>
      <StatRow
        stats={[
          { label: t.play.actual, value: formatMoney(actual, c.currency, { compact: true }), color: "#fff" },
          { label: "your guess", value: formatMoney(guess, c.currency, { compact: true }), color: accent },
          { label: "off by", value: signedPct(guess / actual) },
        ]}
      />
      <Scale c={c} actual={actual} guess={guess} median={median} accent={accent} />
      {buckets && (
        <Histogram
          values={hist}
          accent="rgba(255,255,255,0.3)"
          markers={[{ at: 12.5, color: "#fff", label: "actual" }, { at: Math.max(0, Math.min(25, bucketPos(guess))), color: accent, label: t.play.you }]}
          labels={["½× or less", "2× or more"]}
          height={60}
        />
      )}
    </div>
  );
}

export function MoneyMini({ outcome, accent }: ResultProps<MoneyChallenge, MoneyAnswer, MoneyDetail>) {
  const c = outcome.challenge;
  return (
    <div className="absolute inset-0">
      <ItemImage image={c.image} className="absolute inset-0" rounded={0} fallback={<div className="absolute inset-0" style={{ background: `linear-gradient(150deg, ${accent}55, #141414)` }} />} />
      <div className="absolute inset-x-3 bottom-3 font-display text-[15px] font-bold leading-tight text-white drop-shadow">{formatMoney(outcome.detail.actual, c.currency, { compact: true })}</div>
    </div>
  );
}
