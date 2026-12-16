import { NextResponse } from "next/server";
import { RUN_IDS, type RunId } from "@/games/types";
import { RunError } from "./runs";

export function json<T>(data: T, init?: ResponseInit) {
  return NextResponse.json(data, { ...init, headers: { "Cache-Control": "no-store", ...(init?.headers ?? {}) } });
}

export function error(code: string, status: number) {
  return json({ error: code }, { status });
}

export function isRunId(x: unknown): x is RunId {
  return typeof x === "string" && (RUN_IDS as readonly string[]).includes(x);
}

export function handleError(e: unknown) {
  if (e instanceof RunError) {
    const status = { not_found: 404, forbidden: 403, bad_round: 409, bad_answer: 422, busy: 429, bad_request: 400, locked: 403 }[e.code];
    return error(e.code, status);
  }
  console.error(e);
  return error("internal", 500);
}

export async function readJson(req: Request): Promise<Record<string, unknown> | null> {
  try {
    const text = await req.text();
    if (text.length > 64_000) return null;
    const v = JSON.parse(text) as unknown;
    return typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}
