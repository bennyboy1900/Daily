"use client";

import { BackLink } from "@/components/nav/BackLink";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { RunPicker } from "@/components/nav/RunPicker";
import { runAccent, runSince } from "@/games/meta";
import type { RunId } from "@/games/types";
import { api } from "@/lib/api";
import type { ArchiveDay, ArchiveDayDetail } from "@/lib/api-types";
import { formatDateLong, LAUNCH_DATE } from "@/lib/daily";
import { t } from "@/i18n";

const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];

function monthGrid(month: string): (string | null)[] {
  const [y, m] = month.split("-").map(Number) as [number, number];
  const first = new Date(Date.UTC(y, m - 1, 1));
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const lead = (first.getUTCDay() + 6) % 7;
  return [...Array<null>(lead).fill(null), ...Array.from({ length: days }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`)];
}
const shiftMonth = (month: string, d: number) => {
  const [y, m] = month.split("-").map(Number) as [number, number];
  const dt = new Date(Date.UTC(y, m - 1 + d, 1));
  return dt.toISOString().slice(0, 7);
};

export function ArchiveView({ initialRun, today }: { initialRun: RunId; today: string }) {
  const router = useRouter();
  const [run, setRun] = useState<RunId>(initialRun);
  const [month, setMonth] = useState(today.slice(0, 7));
  const [days, setDays] = useState<Record<string, ArchiveDay>>({});
  const [selected, setSelected] = useState<string | null>(null);
  const [detail, setDetail] = useState<ArchiveDayDetail | null>(null);
  const accent = run === "mix" ? "#FFC93C" : runAccent(run);

  useEffect(() => {
    let live = true;
    api.archive(run, month).then((r) => live && setDays(Object.fromEntries(r.days.map((d) => [d.date, d]))), () => {});
    router.replace(`/archive?run=${run}`, { scroll: false });
    return () => {
      live = false;
    };
  }, [run, month, router]);

  useEffect(() => {
    setDetail(null);
    if (!selected) return;
    let live = true;
    api.archiveDay(run, selected).then((d) => live && setDetail(d), () => {});
    return () => {
      live = false;
    };
  }, [run, selected]);

  const cells = monthGrid(month);
  const canPrev = month > runSince(run).slice(0, 7);
  const canNext = month < today.slice(0, 7);

  return (
    <div className="mx-auto w-full max-w-[760px]">
      <BackLink />
      <h1 className="title-lg mt-1 px-1">{t.archive.title}</h1>
      <p className="mt-2 max-w-[60ch] px-1 text-[16px] text-[var(--ink-2)]">{t.archive.body}</p>
      <div className="mt-6">
        <RunPicker value={run} onChange={(r) => (setRun(r), setSelected(null))} />
      </div>
      <div className="panel mt-5 p-5 sm:p-8">
        <div className="flex items-center justify-between">
          <span className="font-display text-[26px] font-bold tracking-[-0.03em]">
            {new Date(`${month}-15T12:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" })}
          </span>
          <div className="flex gap-1">
            <button className="icon-btn hover:!bg-white/10 disabled:opacity-25" disabled={!canPrev} onClick={() => setMonth(shiftMonth(month, -1))} aria-label="Previous month">
              <ChevronLeft size={20} />
            </button>
            <button className="icon-btn hover:!bg-white/10 disabled:opacity-25" disabled={!canNext} onClick={() => setMonth(shiftMonth(month, 1))} aria-label="Next month">
              <ChevronRight size={20} />
            </button>
          </div>
        </div>
        <div className="mt-5 grid grid-cols-7 gap-1.5 sm:gap-2">
          {WEEKDAYS.map((d, i) => (
            <span key={i} className="pb-1 text-center text-[12px] font-semibold text-white/35">
              {d}
            </span>
          ))}
          {cells.map((date, i) => {
            if (!date) return <span key={`e${i}`} />;
            const future = date > today, before = date < runSince(run);
            const disabled = future || before;
            const d = days[date];
            const score = d?.total ?? d?.replay ?? null;
            const great = d?.total != null && d.total >= 40;
            const isToday = date === today;
            const sel = selected === date;
            return (
              <motion.button
                key={date}
                disabled={disabled}
                onClick={() => setSelected(sel ? null : date)}
                whileTap={{ scale: 0.94 }}
                className="relative flex aspect-square flex-col items-center justify-center rounded-2xl text-[15px] font-semibold tnum disabled:cursor-default"
                style={{
                  background: sel ? "#fff" : d?.total != null ? `${accent}${great ? "3d" : "1f"}` : "rgba(255,255,255,0.05)",
                  color: sel ? "#111" : disabled ? "rgba(255,255,255,0.18)" : "#fff",
                  boxShadow: isToday && !sel ? `inset 0 0 0 2px ${accent}` : undefined,
                }}
                aria-label={`${date}${score != null ? `, score ${score}` : ""}`}
              >
                {Number(date.slice(8))}
                {score != null && (
                  <span className="mt-0.5 text-[10px] font-semibold opacity-80 sm:text-[11px]" style={{ color: sel ? "#111" : d?.total != null ? accent : "rgba(255,255,255,0.5)" }}>
                    {score.toFixed(1)}
                  </span>
                )}
              </motion.button>
            );
          })}
        </div>
        <AnimatePresence>
          {selected && (
            <motion.div className="mt-5 overflow-hidden rounded-[22px] bg-white/[0.06]" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ type: "spring", stiffness: 300, damping: 32 }}>
              <div className="p-5">
                <div className="font-display text-[22px] font-bold tracking-[-0.03em]">{formatDateLong(selected)}</div>
                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {[
                    [t.archive.yourScore, detail?.total != null ? detail.total.toFixed(2) : t.archive.notPlayed],
                    [t.archive.replayScore, detail?.replay != null ? detail.replay.toFixed(2) : "—"],
                    [t.archive.average, detail?.avgTotal != null ? detail.avgTotal.toFixed(2) : "—"],
                    [t.archive.rank, detail?.rank != null ? `#${detail.rank} of ${detail.players}` : detail ? `${detail.players} players` : "—"],
                  ].map(([l, v]) => (
                    <div key={l}>
                      <div className="text-[12px] font-semibold uppercase tracking-[0.06em] text-white/45">{l}</div>
                      <div className="mt-1 font-display text-[20px] font-bold tnum">{detail ? v : "…"}</div>
                    </div>
                  ))}
                </div>
                <Link href={selected === today ? `/play/${run}` : `/play/${run}?date=${selected}`} className="btn mt-5">
                  {selected === today ? t.archive.today : detail?.total != null ? t.archive.replay : t.archive.play} <ArrowRight size={18} />
                </Link>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
