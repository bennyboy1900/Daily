/** Player name validation. Names are shown publicly on leaderboards. */

const BLOCKED = [
  "nigger", "nigga", "faggot", "retard", "hitler", "nazi", "rape", "whore", "cunt",
  "hure", "fotze", "schwuchtel", "admin", "moderator", "knack",
];

export const NAME_MIN = 2;
export const NAME_MAX = 20;

export type NameCheck = { ok: true; name: string } | { ok: false; reason: "length" | "chars" | "blocked" };

export function normalizeName(raw: string): string {
  return raw.normalize("NFKC").replace(/\s+/g, " ").trim();
}

export function checkName(raw: unknown): NameCheck {
  if (typeof raw !== "string") return { ok: false, reason: "chars" };
  const name = normalizeName(raw);
  if ([...name].length < NAME_MIN || [...name].length > NAME_MAX) return { ok: false, reason: "length" };
  if (!/^[\p{L}\p{N}][\p{L}\p{N} ._'-]*$/u.test(name)) return { ok: false, reason: "chars" };
  const flat = name.toLowerCase().replace(/[^a-z0-9]/g, "").replace(/0/g, "o").replace(/1/g, "i").replace(/3/g, "e").replace(/4/g, "a").replace(/5/g, "s");
  if (BLOCKED.some((b) => flat.includes(b))) return { ok: false, reason: "blocked" };
  return { ok: true, name };
}

export function fallbackName(pid: string): string {
  return `player-${pid.slice(0, 4).toLowerCase()}`;
}
