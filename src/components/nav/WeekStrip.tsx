"use client";

import { Check } from "@/components/icons/Check";
import { addDays } from "@/lib/daily";

export function WeekStrip({ today, active }: { today: string; active: string[] }) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const set = new Set(active);
  return (
    <div className="flex justify-between gap-1.5">
      {days.map((d) => {
        const isToday = d === today;
        const done = set.has(d);
        return (
          <span
            key={d}
            className="relative grid aspect-square w-full max-w-[44px] place-items-center rounded-full text-[15px] font-semibold tnum"
            style={{
              background: isToday ? (done ? "#FFC93C" : "#f4f4f0") : done ? "rgba(255,201,60,0.18)" : "var(--nav-hover, rgba(255,255,255,0.06))",
              color: isToday ? "#111" : done ? "#D99A00" : "var(--ink-3, rgba(255,255,255,0.4))",
            }}
            title={d}
          >
            {done && !isToday ? <Check size={16} animate={false} /> : Number(d.slice(8))}
          </span>
        );
      })}
    </div>
  );
}
