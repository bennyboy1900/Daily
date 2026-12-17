/** Tiny typed fetch helpers for the client. */
import type { AnswerResponse, ArchiveDay, CheckResponse, ArchiveDayDetail, ArchiveIssue, ArchiveOverview, LeaderboardResponse, MeResponse, RunView, StreakStats } from "./api-types";
import type { Level, RunId, RunMode } from "@/games/types";
import type { MysteryGuessResponse } from "@/games/mystery/types";

export class ApiError extends Error {
  constructor(public status: number, public code: string, public body?: unknown) {
    super(code);
  }
}

async function call<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { ...init, headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) }, cache: "no-store" });
  const body = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw new ApiError(res.status, body.error ?? "error", body);
  return body as T;
}

export const api = {
  me: () => call<MeResponse>("/api/me"),
  streak: () => call<StreakStats>("/api/me/streak"),
  feedback: (body: { kind: string; text: string; contact?: string }) => call<{ ok: true }>("/api/feedback", { method: "POST", body: JSON.stringify(body) }),
  setName: (name: string) => call<MeResponse>("/api/me", { method: "POST", body: JSON.stringify({ name }) }),
  start: (run: RunId, mode: RunMode, opts: { date?: string; level?: Level; region?: string } = {}) =>
    call<RunView>("/api/run/start", { method: "POST", body: JSON.stringify({ run, mode, ...opts }) }),
  answer: (runId: string, round: number, answer: unknown) =>
    call<AnswerResponse>("/api/run/answer", { method: "POST", body: JSON.stringify({ runId, round, answer }) }),
  seen: (runId: string, round: number) => call<{ ok: true }>("/api/run/seen", { method: "POST", body: JSON.stringify({ runId, round }) }),
  check: (runId: string, fact: number, num: number) =>
    call<CheckResponse>("/api/run/check", { method: "POST", body: JSON.stringify({ runId, fact, num }) }),
  guess: (runId: string, cc: string | null) =>
    call<MysteryGuessResponse>("/api/run/guess", { method: "POST", body: JSON.stringify({ runId, cc }) }),
  leaderboard: (run: RunId, view: "daily" | "alltime", date?: string) =>
    call<LeaderboardResponse>(`/api/leaderboard?run=${run}&view=${view}${date ? `&date=${date}` : ""}`),
  archive: (run: RunId, month: string) => call<{ days: ArchiveDay[] }>(`/api/archive?run=${run}&month=${month}`),
  archiveAll: (month: string) => call<ArchiveOverview>(`/api/archive?run=all&month=${month}`),
  archiveIssue: (date: string) => call<ArchiveIssue>(`/api/archive/issue?date=${date}`),
  archiveDay: (run: RunId, date: string) => call<ArchiveDayDetail>(`/api/archive/day?run=${run}&date=${date}`),
};
