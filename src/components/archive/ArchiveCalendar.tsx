"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef } from "react";
import { addDays, formatDateLong, LAUNCH_DATE } from "@/lib/daily";
import { t } from "@/i18n";

export type DayProgress = "none" | "partial" | "done";

const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];
const WEEKDAYS_LONG = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export function monthGrid(month: string): (string | null)[] {
  const [y, m] = month.split("-").map(Number) as [number, number];
  const first = new Date(Date.UTC(y, m - 1, 1));
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const lead = (first.getUTCDay() + 6) % 7;
  const cells = [...Array<null>(lead).fill(null), ...Array.from({ length: days }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`)];
  while (cells.length % 7) cells.push(null);
  return cells;
}
export const shiftMonth = (month: string, d: number) => {
  const [y, m] = month.split("-").map(Number) as [number, number];
  return new Date(Date.UTC(y, m - 1 + d, 1)).toISOString().slice(0, 7);
};
export const monthLabel = (month: string) => new Date(`${month}-15T12:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });

/**
 * Progress marker under a day: a ring for "some played", a filled dot for "all played".
 * Shape carries the meaning, so it reads without colour too.
 */
export function ProgressMark({ p, inverted = false }: { p: DayProgress; inverted?: boolean }) {
  if (p === "none") return <span className="block h-[5px] w-[5px]" aria-hidden />;
  const c = inverted ? "var(--page)" : "var(--ink)";
  return p === "done" ? (
    <span className="block h-[5px] w-[5px] rounded-full" style={{ background: c }} aria-hidden />
  ) : (
    <span className="block h-[5px] w-[5px] rounded-full" style={{ boxShadow: `inset 0 0 0 1.25px ${c}` }} aria-hidden />
  );
}

export function progressLabel(p: DayProgress) {
  return p === "done" ? `, ${t.archive.legend.done}` : p === "partial" ? `, ${t.archive.legend.partial}` : "";
}

/**
 * A compact month calendar. Today has an outline, the selected day a filled face,
 * and a small mark below the number shows how much of that day was played.
 * Arrow keys move the selection; the focused day follows it.
 */
export function ArchiveCalendar({
  month, setMonth, selected, onSelect, today, progress, autoFocus = false,
}: {
  month: string;
  setMonth: (m: string) => void;
  selected: string;
  onSelect: (d: string) => void;
  today: string;
  progress: (date: string) => DayProgress;
  autoFocus?: boolean;
}) {
  const grid = useRef<HTMLDivElement>(null);
  const keyNav = useRef(autoFocus);
  const canPrev = month > LAUNCH_DATE.slice(0, 7);
  const canNext = month < today.slice(0, 7);

  // Keyboard navigation (and opening the sheet) puts focus on the selected day.
  useEffect(() => {
    if (!keyNav.current) return;
    keyNav.current = false;
    grid.current?.querySelector<HTMLElement>(`[data-date="${selected}"]`)?.focus();
  }, [selected, month]);

  const onKey = (e: React.KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    let next: string | null = null;
    if (step) next = addDays(selected, step);
    else if (e.key === "Home") next = `${month}-01`;
    else if (e.key === "End") next = addDays(`${shiftMonth(month, 1)}-01`, -1);
    if (!next) return;
    e.preventDefault();
    if (next > today) next = today;
    if (next < LAUNCH_DATE) next = LAUNCH_DATE;
    keyNav.current = true;
    if (next.slice(0, 7) !== month) setMonth(next.slice(0, 7));
    onSelect(next);
  };

  const cells = monthGrid(month);
  const inMonth = selected.slice(0, 7) === month;
  return (
    <div>
      <div className="flex items-center gap-1">
        <h2 className="flex-1 pl-1 font-display text-[19px] font-bold tracking-[-0.03em]" aria-live="polite">
          {monthLabel(month)}
        </h2>
        <button type="button" className="icon-btn !h-9 !w-9 disabled:opacity-25" disabled={!canPrev} onClick={() => setMonth(shiftMonth(month, -1))} aria-label="Previous month">
          <ChevronLeft size={18} />
        </button>
        <button type="button" className="icon-btn !h-9 !w-9 disabled:opacity-25" disabled={!canNext} onClick={() => setMonth(shiftMonth(month, 1))} aria-label="Next month">
          <ChevronRight size={18} />
        </button>
      </div>

      <div ref={grid} role="grid" aria-label={`Dailies in ${monthLabel(month)}`} onKeyDown={onKey} className="mt-3 grid grid-cols-7 gap-y-1">
        <div role="row" className="contents">
          {WEEKDAYS.map((d, i) => (
            <span key={i} role="columnheader" aria-label={WEEKDAYS_LONG[i]} className="pb-1 text-center text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--ink-3)]">
              {d}
            </span>
          ))}
        </div>
        <div role="row" className="contents">
          {cells.map((date, i) => {
            if (!date) return <span key={`e${i}`} role="gridcell" />;
            const future = date > today;
            const before = date < LAUNCH_DATE;
            const disabled = future || before;
            const sel = selected === date;
            const isToday = date === today;
            const p = disabled ? "none" : progress(date);
            const focusable = inMonth ? sel : date === (today.slice(0, 7) === month ? today : `${month}-01`);
            return (
              <span key={date} role="gridcell" aria-selected={sel} className="grid place-items-center">
                <button
                  type="button"
                  data-date={date}
                  tabIndex={focusable ? 0 : -1}
                  aria-disabled={disabled || undefined}
                  aria-current={isToday ? "date" : undefined}
                  aria-label={`${formatDateLong(date)}${isToday ? ", today" : ""}${future ? ", upcoming" : before ? `, ${t.archive.legend.none}` : progressLabel(p)}`}
                  onClick={() => !disabled && onSelect(date)}
                  className={`relative flex h-10 w-10 flex-col items-center justify-center gap-[3px] rounded-full text-[14px] font-semibold tnum transition-colors duration-200 ${
                    disabled ? "cursor-default" : sel ? "" : "hover:bg-[var(--chip)]"
                  }`}
                  style={{
                    background: sel ? "var(--ink)" : undefined,
                    color: sel ? "var(--page)" : disabled ? "var(--ink-3)" : "var(--ink)",
                    opacity: disabled ? (future ? 0.45 : 0.4) : 1,
                    textDecoration: before ? "line-through" : undefined,
                    boxShadow: isToday && !sel ? "inset 0 0 0 1.5px var(--ink)" : undefined,
                  }}
                >
                  <span className="leading-none">{Number(date.slice(8))}</span>
                  <ProgressMark p={p} inverted={sel} />
                </button>
              </span>
            );
          })}
        </div>
      </div>

      <ul className="mt-4 grid grid-cols-2 gap-x-3 gap-y-1.5 text-[12px] text-[var(--ink-2)]" aria-label="Legend">
        <li className="inline-flex items-center gap-1.5">
          <span className="h-3.5 w-3.5 rounded-full" style={{ boxShadow: "inset 0 0 0 1.5px var(--ink)" }} /> {t.archive.legend.today}
        </li>
        <li className="inline-flex items-center gap-1.5">
          <span className="h-3.5 w-3.5 rounded-full bg-[var(--ink)]" /> {t.archive.legend.selected}
        </li>
        <li className="inline-flex items-center gap-1.5">
          <span className="grid h-3.5 w-3.5 place-items-center"><ProgressMark p="partial" /></span> {t.archive.legend.partial}
        </li>
        <li className="inline-flex items-center gap-1.5">
          <span className="grid h-3.5 w-3.5 place-items-center"><ProgressMark p="done" /></span> {t.archive.legend.done}
        </li>
      </ul>
    </div>
  );
}
