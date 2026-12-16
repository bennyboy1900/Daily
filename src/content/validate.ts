/**
 * Validation for imported and edited content. The rule that matters most:
 * nothing without a verifiable source and license can be approved. Items that
 * fail hard checks are rejected from the import; soft problems become warnings
 * and keep the item in review.
 */
import { GAME_IDS, RETIRED_GAMES, type GameId } from "@/games/types";
import { CONTENT_TYPES, REVIEW_STATES, TOPICS, type ContentItem, type ContentType } from "./types";

export interface Check {
  errors: string[];
  warnings: string[];
}

const isStr = (x: unknown): x is string => typeof x === "string" && x.trim().length > 0;
const isNum = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);
const isDate = (x: unknown) => typeof x === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x);
const isUrl = (x: unknown) => {
  if (!isStr(x)) return false;
  try {
    const u = new URL(x);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
};

/** Which games each type can feed. */
export const TYPE_GAMES: Record<ContentType, GameId[]> = {
  fact: ["match", "percent"],
  event: ["when", "match"],
  price: ["price"],
  auction: ["price"],
  series: ["trend"],
  group: ["bars", "higher"],
  distribution: ["slice", "bars"],
  pyramid: [],
};

const REQUIRED: Record<ContentType, [string, "str" | "num" | "arr"][]> = {
  fact: [["question", "str"], ["value", "num"], ["unit", "str"], ["precision", "num"]],
  event: [["question", "str"], ["label", "str"], ["year", "num"]],
  price: [["title", "str"], ["question", "str"], ["when", "str"], ["year", "num"], ["market", "str"], ["currency", "str"], ["priceKind", "str"], ["priceNote", "str"], ["value", "num"]],
  auction: [["title", "str"], ["lot", "str"], ["house", "str"], ["saleDate", "str"], ["currency", "str"], ["priceKind", "str"], ["value", "num"]],
  series: [["title", "str"], ["unit", "str"], ["region", "str"], ["indicator", "str"], ["points", "arr"], ["cut", "num"]],
  group: [["title", "str"], ["property", "str"], ["unit", "str"], ["items", "arr"], ["scale", "str"]],
  distribution: [["title", "str"], ["subtitle", "str"], ["total", "num"], ["totalUnit", "str"], ["categories", "arr"]],
  pyramid: [["country", "str"], ["iso", "str"], ["year", "num"], ["bins", "arr"], ["male", "arr"], ["female", "arr"], ["region", "str"]],
};

export function validateItem(raw: unknown): Check & { item: ContentItem | null } {
  const errors: string[] = [];
  const warnings: string[] = [];
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return { errors: ["not an object"], warnings, item: null };
  const it = { ...(raw as Record<string, unknown>) };
  // Content written before a game was retired still validates against the live games.
  if (Array.isArray(it.games) && it.games.every((g) => typeof g === "string")) {
    const games = it.games as string[];
    it.games = [...new Set(games.flatMap((g) => (g in RETIRED_GAMES ? (RETIRED_GAMES[g] ? [RETIRED_GAMES[g]] : []) : [g])))];
  }
  if (!isStr(it.id) || it.id.length > 160) errors.push("id missing or too long");
  if (!CONTENT_TYPES.includes(it.type as ContentType)) errors.push(`unknown type "${String(it.type)}"`);
  const type = it.type as ContentType;
  if (!Array.isArray(it.games) || !it.games.length || !it.games.every((g) => GAME_IDS.includes(g as GameId))) errors.push("games must list known game ids");
  else if (CONTENT_TYPES.includes(type) && !(it.games as GameId[]).every((g) => TYPE_GAMES[type].includes(g))) errors.push(`a ${type} can only feed ${TYPE_GAMES[type].join(", ")}`);
  if (!TOPICS.includes(it.topic as never)) errors.push("unknown topic");
  if (!isNum(it.difficulty) || it.difficulty < 1 || it.difficulty > 5) errors.push("difficulty must be 1–5");
  if (!REVIEW_STATES.includes(it.status as never)) errors.push("unknown status");
  if (!isDate(it.addedAt)) errors.push("addedAt must be YYYY-MM-DD");

  // Sources: the non-negotiable part.
  const s = it.source as Record<string, unknown> | undefined;
  const sourced = !!s && isStr(s.name) && isUrl(s.url) && isStr(s.license) && isDate(s.retrieved);
  if (!sourced) {
    if (it.status === "approved") errors.push("approved items need a source with name, url, license and retrieved date");
    else warnings.push("no complete source yet: stays unpublished until one is added");
  }

  if (CONTENT_TYPES.includes(type)) {
    for (const [f, kind] of REQUIRED[type]) {
      const v = it[f];
      const ok = kind === "str" ? isStr(v) : kind === "num" ? isNum(v) : Array.isArray(v) && v.length > 0;
      if (!ok) errors.push(`${f} is required`);
    }
    if (type === "price" || type === "auction") {
      if (isNum(it.value) && it.value <= 0) errors.push("price must be positive");
      if (!["USD", "EUR", "GBP"].includes(it.currency as string)) errors.push("currency must be USD, EUR or GBP");
      if (type === "auction" && !["hammer", "premium", "reported"].includes(it.priceKind as string)) errors.push("auction priceKind must be hammer, premium or reported");
      if (type === "auction" && !(isDate(it.saleDate) || /^\d{4}-(0[1-9]|1[0-2])$/.test(String(it.saleDate)))) errors.push("saleDate must be YYYY-MM-DD or YYYY-MM");
    }
    if (type === "series" && Array.isArray(it.points)) {
      const pts = it.points as unknown[];
      if (!pts.every((p) => Array.isArray(p) && p.length === 2 && isNum(p[0]) && isNum(p[1]))) errors.push("points must be [x, y] numbers");
      if (isNum(it.cut) && (it.cut < 2 || it.cut >= pts.length - 2)) errors.push("cut must leave at least 3 visible and 2 hidden points");
    }
    if (type === "group" && Array.isArray(it.items) && it.items.length < 4) errors.push("a group needs at least 4 items");
    if (type === "distribution" && Array.isArray(it.categories) && it.categories.length < 3) errors.push("a distribution needs at least 3 categories");
    if (type === "pyramid" && Array.isArray(it.bins) && (!Array.isArray(it.male) || (it.male as unknown[]).length !== it.bins.length)) errors.push("male/female must match bins");
  }
  const img = it.image as Record<string, unknown> | undefined;
  if (img) {
    if (!isUrl(img.src) || !isStr(img.credit) || !isStr(img.license) || !isUrl(img.sourceUrl) || !isStr(img.alt)) errors.push("image needs src, alt, credit, license and sourceUrl");
    if (img.kind !== "object" && img.kind !== "reference" && img.kind !== "illustration") errors.push("image kind must be object, reference or illustration");
  }
  if (!isStr(it.explain)) warnings.push("no explanation text");
  return { errors, warnings, item: errors.length ? null : (it as unknown as ContentItem) };
}

/** Text used to find likely duplicates across ids. */
export function dedupeKey(it: ContentItem): string {
  const t = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  switch (it.type) {
    case "fact":
    case "event":
      return `${it.type}:${t(it.question)}`;
    case "price":
    case "auction":
      return `${it.type}:${t(it.title)}:${it.type === "auction" ? it.saleDate : it.year}`;
    case "series":
      return `series:${t(it.indicator)}:${t(it.region)}`;
    case "group":
    case "distribution":
      return `${it.type}:${t(it.title)}`;
    case "pyramid":
      return `pyramid:${it.iso}:${it.year}`;
  }
}

/** Minimal CSV parser (RFC 4180 quotes). */
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (q) {
      if (ch === '"' && text[i + 1] === '"') (cell += '"'), i++;
      else if (ch === '"') q = false;
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === ",") row.push(cell), (cell = "");
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell), rows.push(row), (row = []), (cell = "");
    } else cell += ch;
  }
  if (cell || row.length) row.push(cell), rows.push(row);
  const [head, ...body] = rows.filter((r) => r.some((c) => c.trim()));
  if (!head) return [];
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h.trim(), (r[i] ?? "").trim()])));
}

/**
 * CSV rows → items. Columns: id, type, games (|-separated), topic, difficulty, status,
 * source_name, source_url, source_license, source_retrieved, source_version, explain,
 * plus the type's own fields by name (numbers are parsed where the model expects them).
 */
export function csvToItems(rows: Record<string, string>[], today: string): unknown[] {
  const NUM = new Set(["value", "precision", "year", "difficulty", "cut", "total"]);
  const SKIP = new Set(["source_name", "source_url", "source_license", "source_retrieved", "source_version", "source_note", "games", "tags", "image_src", "image_alt", "image_credit", "image_license", "image_source", "image_kind"]);
  return rows.map((r) => {
    const o: Record<string, unknown> = { v: 1, status: r.status || "pending", addedAt: r.addedAt || today, review: { by: "admin", at: today, note: "csv import" } };
    for (const [k, v] of Object.entries(r)) {
      if (SKIP.has(k) || v === "") continue;
      o[k] = NUM.has(k) ? Number(v) : v;
    }
    o.games = (r.games ?? "").split("|").map((g) => g.trim()).filter(Boolean);
    if (r.tags) o.tags = r.tags.split("|").map((x) => x.trim());
    if (r.source_name || r.source_url) o.source = { name: r.source_name, url: r.source_url, license: r.source_license, retrieved: r.source_retrieved || today, ...(r.source_version ? { version: r.source_version } : {}), ...(r.source_note ? { note: r.source_note } : {}) };
    if (r.image_src) o.image = { src: r.image_src, alt: r.image_alt, credit: r.image_credit, license: r.image_license, sourceUrl: r.image_source, kind: r.image_kind || "object" };
    if (o.type === "fact" && !o.scale) o.scale = "linear";
    return o;
  });
}
