"use client";

/**
 * Lock In: today's single dailies one after another, in catalogue order. The scores live on the
 * server like any daily; this keeps only the session around them (its stopwatch and that it was
 * started), per UTC date, in this browser. Another day is another session.
 */
import { GAMES } from "@/games/meta";
import { GAME_IDS, type GameId } from "@/games/types";
import type { MeResponse } from "@/lib/api-types";

export interface LockInSession {
  date: string;
  /** Active session time, ms. Never touches scores or game timers. */
  elapsedMs: number;
  /** Game on screen when the session was last saved. */
  current: GameId | null;
  /** Set when the day's summary was reached. */
  finished?: boolean;
  savedAt: number;
}

const KEY = "knack:lockin";

export function loadSession(today: string): LockInSession | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as LockInSession;
    // A session belongs to its own date: yesterday's run never mixes into today's.
    return s && s.date === today ? s : null;
  } catch {
    return null;
  }
}

export function saveSession(s: LockInSession) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...s, savedAt: Date.now() }));
  } catch {}
}

export function newSession(today: string): LockInSession {
  return { date: today, elapsedMs: 0, current: null, savedAt: Date.now() };
}

/**
 * The games of a Lock In, read from the catalogue order (GAME_IDS). Reward games the player
 * has not unlocked are skipped and do not count. The daily mix is not part of it.
 */
export function lockInGames(me: MeResponse | null): GameId[] {
  const longest = me?.streak.longest ?? 0;
  return (GAME_IDS as readonly GameId[]).filter((g) => !GAMES[g].locked || longest >= GAMES[g].locked!.streak);
}

/** Only a finished single daily counts: a mix round does not tick off a game. */
export const isDone = (me: MeResponse | null, g: GameId) => !!me?.results[g];

export function nextOpen(me: MeResponse | null, after?: GameId | null): GameId | null {
  const list = lockInGames(me);
  return list.find((g) => g !== after && !isDone(me, g)) ?? null;
}

/** "00:48", "12:05", "1:02:33". */
export function formatClock(ms: number): string {
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  const p = (n: number) => String(n).padStart(2, "0");
  return h ? `${h}:${p(m)}:${p(sec)}` : `${p(m)}:${p(sec)}`;
}
