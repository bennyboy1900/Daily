import { addDays, daysBetween } from "@/lib/daily";

export interface StreakState {
  current: number;
  longest: number;
  lastDate: string | null;
}

/** A day counts once any official daily (or the mix) is completed. Missing a day resets to 1. */
export function applyCompletion(s: StreakState, date: string): { state: StreakState; extended: boolean } {
  if (s.lastDate === date) return { state: s, extended: false };
  if (s.lastDate && date < s.lastDate) return { state: s, extended: false };
  const current = s.lastDate && daysBetween(s.lastDate, date) === 1 ? s.current + 1 : 1;
  return { state: { current, longest: Math.max(s.longest, current), lastDate: date }, extended: true };
}

/** The streak as displayed today: still alive if the last completion was today or yesterday. */
export function effectiveStreak(s: StreakState, today: string): number {
  if (!s.lastDate) return 0;
  return s.lastDate === today || s.lastDate === addDays(today, -1) ? s.current : 0;
}
