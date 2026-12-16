/**
 * Suggestions and feedback from players. Stored as one hash (id → JSON), read and
 * managed in the admin panel. No account is involved; a contact is optional.
 */
import { createHash, randomUUID } from "node:crypto";
import { K } from "./keys";
import type { Store } from "./store";

export const FEEDBACK_KINDS = ["idea", "game", "bug", "other"] as const;
export type FeedbackKind = (typeof FEEDBACK_KINDS)[number];
export const FEEDBACK_STATES = ["new", "read", "done"] as const;
export type FeedbackState = (typeof FEEDBACK_STATES)[number];

export interface Feedback {
  id: string;
  at: number;
  kind: FeedbackKind;
  text: string;
  contact?: string;
  status: FeedbackState;
  /** Hash of the player id, only to spot repeated posts; never the id itself. */
  from: string;
}

const MAX_STORED = 5000;
const clean = (s: string, max: number) =>
  s
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim()
    .slice(0, max);

export type FeedbackCheck = { ok: true; kind: FeedbackKind; text: string; contact?: string } | { ok: false; reason: "kind" | "length" };

export function checkFeedback(body: unknown): FeedbackCheck {
  const b = (body ?? {}) as Record<string, unknown>;
  const kind = FEEDBACK_KINDS.find((k) => k === b.kind);
  if (!kind) return { ok: false, reason: "kind" };
  const text = typeof b.text === "string" ? clean(b.text, 2000) : "";
  if (text.length < 3) return { ok: false, reason: "length" };
  const contact = typeof b.contact === "string" ? clean(b.contact, 120) : "";
  return { ok: true, kind, text, ...(contact ? { contact } : {}) };
}

export function feedbackFingerprint(pid: string) {
  return createHash("sha256").update(`fb:${pid}`).digest("hex").slice(0, 12);
}

export async function addFeedback(store: Store, pid: string, input: { kind: FeedbackKind; text: string; contact?: string }, now = Date.now()): Promise<Feedback | null> {
  if ((await store.hlen(K.feedback())) >= MAX_STORED) return null;
  const fb: Feedback = { id: randomUUID().slice(0, 12), at: now, status: "new", from: feedbackFingerprint(pid), ...input };
  await store.batch([{ op: "hset", key: K.feedback(), values: { [fb.id]: JSON.stringify(fb) } }]);
  return fb;
}

export async function listFeedback(store: Store): Promise<Feedback[]> {
  const all = await store.hgetall(K.feedback());
  return Object.values(all)
    .map((x) => JSON.parse(x) as Feedback)
    .sort((a, b) => b.at - a.at);
}

export async function setFeedbackStatus(store: Store, id: string, status: FeedbackState): Promise<boolean> {
  const raw = await store.hget(K.feedback(), id);
  if (!raw) return false;
  const fb = { ...(JSON.parse(raw) as Feedback), status };
  await store.batch([{ op: "hset", key: K.feedback(), values: { [id]: JSON.stringify(fb) } }]);
  return true;
}

export async function deleteFeedback(store: Store, id: string): Promise<void> {
  await store.batch([{ op: "hdel", key: K.feedback(), fields: [id] }]);
}
