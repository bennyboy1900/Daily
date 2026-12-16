/**
 * Content Studio API. Every action except `login` and `session` requires an admin
 * session; every POST additionally requires same-origin + CSRF token (see auth.ts).
 */
import { REVIEW_STATES, type ContentItem, type ReviewState } from "@/content/types";
import { csvToItems, dedupeKey, parseCsv, validateItem } from "@/content/validate";
import { dailyRounds, isContentGame } from "@/games/cores";
import { GAME_IDS, type RunId } from "@/games/types";
import { addDays, isValidDate, utcDate } from "@/lib/daily";
import { adminConfigured, currentSession, login, logout, requireAdmin, sameOrigin } from "@/server/admin/auth";
import { analytics, calendar, contentQuery, difficultyFlags, gameSummaries, players, poolHealth } from "@/server/admin/data";
import { itemVersions, loadPool, saveItem } from "@/server/content";
import { error, isRunId, json, readJson } from "@/server/http";
import { K, KEY_PREFIX } from "@/server/keys";
import { getManifest, needsManifest, recompose } from "@/server/manifest";
import { deleteFeedback, FEEDBACK_STATES, listFeedback, setFeedbackStatus } from "@/server/feedback";
import { deletePlayerData } from "@/server/privacy";
import { getStore, type Store } from "@/server/store";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ action: string }> };

const dateParam = (url: URL, name: string, fallback: string) => {
  const v = url.searchParams.get(name);
  return v && isValidDate(v) ? v : fallback;
};

async function readBody(req: Request, limit = 2_000_000): Promise<Record<string, unknown> | null> {
  try {
    const text = await req.text();
    if (text.length > limit) return null;
    const v = JSON.parse(text) as unknown;
    return typeof v === "object" && v && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

async function allItems(store: Store): Promise<ContentItem[]> {
  return (await loadPool(store, { fresh: true })).all();
}

function csv(rows: (string | number | null)[][]): string {
  const cell = (x: string | number | null) => {
    const s = x === null ? "" : String(x);
    // Neutralise spreadsheet formulas in exported text.
    const safe = /^[=+\-@\t\r]/.test(s) && !/^-?\d/.test(s) ? `'${s}` : s;
    return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  return rows.map((r) => r.map(cell).join(",")).join("\n");
}

export async function GET(req: Request, ctx: Ctx) {
  const { action } = await ctx.params;
  const store = getStore();
  const url = new URL(req.url);
  const today = utcDate();

  if (action === "session") {
    const s = await currentSession(store);
    return json({ configured: adminConfigured(), authenticated: !!s, csrf: s?.csrf ?? null, persistent: store.persistent, namespace: KEY_PREFIX });
  }
  const auth = await requireAdmin(store, req);
  if (!auth.ok) return error(auth.code, auth.status);

  switch (action) {
    case "overview": {
      const [an, health, cal] = await Promise.all([analytics(store, addDays(today, -6), today), poolHealth(store, today), calendar(store, today, 8)]);
      const missing = cal.flatMap((d) => Object.entries(d.runs).filter(([, v]) => v.status === "missing").map(([r]) => `${d.date} ${r}`));
      return json({ today, analytics: an, health, missing, games: gameSummaries() });
    }
    case "analytics": {
      const from = dateParam(url, "from", addDays(today, -29));
      const to = dateParam(url, "to", today);
      const mode = (["daily", "random", "archive", "all"] as const).find((m) => m === url.searchParams.get("mode")) ?? "daily";
      return json({ ...(await analytics(store, from, to, mode)), flags: await difficultyFlags(store, from, to) });
    }
    case "feedback":
      return json({ items: await listFeedback(store) });
    case "health":
      return json({ today, pools: await poolHealth(store, today), persistent: store.persistent, namespace: KEY_PREFIX, adminConfigured: adminConfigured() });
    case "calendar": {
      const from = dateParam(url, "from", today);
      const days = Math.min(60, Math.max(1, Number(url.searchParams.get("days") ?? 7)));
      return json({ today, days: await calendar(store, from, days) });
    }
    case "daily": {
      const date = dateParam(url, "date", today);
      const run = url.searchParams.get("run");
      if (!isRunId(run)) return error("bad_request", 400);
      const key = K.manifest(date, run);
      const manifest = needsManifest(run) ? await store.get(key) : { date, run, rounds: dailyRounds(date, run as never), generated: true };
      const stats = await store.hgetallMany([0, 1, 2, 3, 4].map((r) => K.roundStats(date, run, r)));
      const final = await store.hgetall(K.finalStats(date, run));
      return json({ manifest, stats, final });
    }
    case "content": {
      const items = await allItems(store);
      const page = contentQuery(items, {
        type: url.searchParams.get("type") ?? undefined,
        game: url.searchParams.get("game") ?? undefined,
        status: url.searchParams.get("status") ?? undefined,
        text: url.searchParams.get("q") ?? undefined,
        image: (["yes", "no"] as const).find((x) => x === url.searchParams.get("image")),
        page: Number(url.searchParams.get("page") ?? 0),
        size: Number(url.searchParams.get("size") ?? 40),
      });
      // Duplicate hints: same dedupe key, different id.
      const keys = new Map<string, string[]>();
      for (const it of items) keys.set(dedupeKey(it), [...(keys.get(dedupeKey(it)) ?? []), it.id]);
      const dupes = Object.fromEntries(page.items.map((it) => [it.id, (keys.get(dedupeKey(it)) ?? []).filter((x) => x !== it.id)]).filter(([, v]) => (v as string[]).length));
      const counts = Object.fromEntries(REVIEW_STATES.map((s) => [s, items.filter((x) => x.status === s).length]));
      return json({ ...page, dupes, counts });
    }
    case "versions": {
      const id = url.searchParams.get("id") ?? "";
      return json({ versions: await itemVersions(store, id) });
    }
    case "imports": {
      const h = await store.hgetall(K.imports());
      return json({ imports: Object.values(h).map((x) => JSON.parse(x) as unknown).sort((a, b) => ((b as { at: number }).at ?? 0) - ((a as { at: number }).at ?? 0)) });
    }
    case "players":
      return json(await players(store, today));
    case "settings":
      return json({ settings: await store.hgetall(K.adminSettings()) });
    case "export": {
      const kind = url.searchParams.get("kind") ?? "analytics";
      const format = url.searchParams.get("format") === "json" ? "json" : "csv";
      const from = dateParam(url, "from", addDays(today, -29));
      const to = dateParam(url, "to", today);
      let data: unknown;
      let rows: (string | number | null)[][];
      if (kind === "answers") {
        const run = url.searchParams.get("run");
        if (!isRunId(run)) return error("bad_request", 400);
        const date = dateParam(url, "date", today);
        const hs = await store.hgetallMany([0, 1, 2, 3, 4].map((r) => K.answers(date, run, r)));
        // Player ids are replaced by per-export aliases.
        const alias = new Map<string, string>();
        const list = hs.flatMap((h, round) =>
          Object.entries(h).map(([pid, raw]) => {
            if (!alias.has(pid)) alias.set(pid, `p${alias.size + 1}`);
            const v = JSON.parse(raw) as { a: unknown; s: number; t: number; g?: string; cv?: string[] };
            return { player: alias.get(pid)!, date, run, round, game: v.g ?? null, score: v.s, time: new Date(v.t).toISOString(), content: (v.cv ?? []).join(" "), answer: JSON.stringify(v.a) };
          }),
        );
        data = list;
        rows = [["player", "date", "run", "round", "game", "score", "time", "content", "answer"], ...list.map((x) => [x.player, x.date, x.run, x.round, x.game, x.score, x.time, x.content, x.answer])];
      } else if (kind === "content") {
        const items = await allItems(store);
        data = items;
        rows = [["id", "v", "type", "games", "topic", "difficulty", "status", "source", "license", "addedAt"], ...items.map((x) => [x.id, x.v, x.type, x.games.join("|"), x.topic, x.difficulty, x.status, x.source?.url ?? "", x.source?.license ?? "", x.addedAt])];
      } else {
        const an = await analytics(store, from, to, "all");
        data = an;
        rows = [["date", "players", "new", "returning", "starts", "done"], ...an.perDay.map((d) => [d.date, d.players, d.new, d.returning, d.starts, d.done])];
      }
      const name = `knack-${kind}-${today}.${format}`;
      const body = format === "json" ? JSON.stringify(data, null, 2) : csv(rows);
      return new Response(body, { headers: { "Content-Type": format === "json" ? "application/json" : "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${name}"`, "Cache-Control": "no-store" } });
    }
  }
  return error("not_found", 404);
}

export async function POST(req: Request, ctx: Ctx) {
  const { action } = await ctx.params;
  const store = getStore();
  const today = utcDate();

  if (action === "login") {
    if (!sameOrigin(req)) return error("bad_origin", 403);
    const body = await readJson(req);
    const res = await login(store, typeof body?.password === "string" ? body.password : "");
    if (!res.ok) return error(res.code, res.code === "rate_limited" ? 429 : res.code === "not_configured" ? 503 : 401);
    return json({ ok: true, csrf: res.csrf });
  }
  const auth = await requireAdmin(store, req);
  if (!auth.ok) return error(auth.code, auth.status);
  const body = await readBody(req);
  if (!body) return error("bad_request", 400);

  switch (action) {
    case "logout":
      await logout(store);
      return json({ ok: true });

    case "save": {
      // Create or edit: always a new version; approval needs a complete source.
      const check = validateItem(body.item);
      if (!check.item) return json({ ok: false, ...check }, { status: 422 });
      const base = (await loadPool(store, { fresh: true })).get(check.item.id);
      const item = { ...check.item, review: { by: "admin" as const, at: today, note: typeof body.note === "string" ? body.note.slice(0, 300) : base ? "edited" : "created" } };
      const saved = await saveItem(store, item, base);
      return json({ ok: true, item: saved, warnings: check.warnings });
    }

    case "review": {
      const ids = Array.isArray(body.ids) ? (body.ids as unknown[]).filter((x): x is string => typeof x === "string").slice(0, 200) : [];
      const status = body.status as ReviewState;
      if (!ids.length || !REVIEW_STATES.includes(status)) return error("bad_request", 400);
      const pool = await loadPool(store, { fresh: true });
      const done: string[] = [], refused: { id: string; reason: string }[] = [];
      for (const id of ids) {
        const cur = pool.get(id);
        if (!cur) {
          refused.push({ id, reason: "not found" });
          continue;
        }
        const next = { ...cur, status, review: { by: "admin" as const, at: today, note: typeof body.note === "string" ? body.note.slice(0, 300) : undefined } } as ContentItem;
        // Items only reach future dailies: approval moves addedAt to today if it was in the future of the pool.
        if (status === "approved") {
          const check = validateItem(next);
          if (!check.item) {
            refused.push({ id, reason: check.errors.join("; ") });
            continue;
          }
          if (cur.status !== "approved") next.addedAt = today;
        }
        await saveItem(store, next, cur);
        done.push(id);
      }
      return json({ ok: true, done, refused });
    }

    case "import": {
      const format = body.format === "csv" ? "csv" : "json";
      const text = typeof body.text === "string" ? body.text : "";
      const commit = body.commit === true;
      let raw: unknown[];
      try {
        raw = format === "csv" ? csvToItems(parseCsv(text), today) : (JSON.parse(text) as unknown[]);
        if (!Array.isArray(raw)) throw new Error("expected an array");
      } catch (e) {
        return json({ ok: false, error: `parse error: ${(e as Error).message}` }, { status: 422 });
      }
      if (raw.length > 2000) return json({ ok: false, error: "at most 2000 items per import" }, { status: 422 });
      const pool = await loadPool(store, { fresh: true });
      const existingKeys = new Map(pool.all().map((x) => [dedupeKey(x), x.id]));
      const seen = new Set<string>();
      const rows = raw.map((r, i) => {
        // Imports never publish directly: approved only if explicitly requested and fully sourced.
        const candidate = { status: "pending", ...(r as object) } as Record<string, unknown>;
        const check = validateItem(candidate);
        const warnings = [...check.warnings];
        let duplicateOf: string | null = null;
        if (check.item) {
          const k = dedupeKey(check.item);
          const other = existingKeys.get(k);
          if (other && other !== check.item.id) duplicateOf = other;
          if (seen.has(k)) duplicateOf = duplicateOf ?? "(same file)";
          seen.add(k);
          if (pool.get(check.item.id)) warnings.push("id exists: saved as a new version");
        }
        return { row: i + 1, id: (candidate.id as string) ?? null, type: (candidate.type as string) ?? null, status: (candidate.status as string) ?? null, errors: check.errors, warnings, duplicateOf, item: check.item };
      });
      const valid = rows.filter((r) => r.item && !r.duplicateOf);
      if (!commit) return json({ ok: true, preview: rows.map(({ item, ...r }) => ({ ...r, valid: !!item })), valid: valid.length, total: rows.length });
      const id = `imp-${Date.now().toString(36)}`;
      for (const r of valid) await saveItem(store, { ...r.item!, review: { by: "admin", at: today, note: `import ${id}` } }, pool.get(r.item!.id));
      const log = { id, at: Date.now(), format, total: rows.length, saved: valid.length, skipped: rows.length - valid.length, ids: valid.map((r) => r.item!.id).slice(0, 500) };
      await store.batch([{ op: "hset", key: K.imports(), values: { [id]: JSON.stringify(log) } }]);
      return json({ ok: true, import: log });
    }

    case "calendar": {
      const date = typeof body.date === "string" && isValidDate(body.date) ? body.date : null;
      const run = body.run as RunId;
      if (!date || !isRunId(run) || !needsManifest(run)) return error("bad_request", 400);
      try {
        if (body.op === "prepare") return json({ ok: true, manifest: await getManifest(store, date, run) });
        if (body.op === "recompose") return json({ ok: true, manifest: await recompose(store, date, run, today) });
      } catch (e) {
        return json({ ok: false, error: (e as Error).message }, { status: 409 });
      }
      return error("bad_request", 400);
    }

    case "prepare-week": {
      // Builds the manifests for the next days ahead of time (optional; first access also builds them).
      const out: { date: string; run: string; ok: boolean; error?: string }[] = [];
      for (let i = 0; i < 7; i++) {
        const date = addDays(today, i);
        for (const run of [...GAME_IDS.filter(isContentGame), "mix" as const]) {
          try {
            await getManifest(store, date, run);
            out.push({ date, run, ok: true });
          } catch (e) {
            out.push({ date, run, ok: false, error: (e as Error).message });
          }
        }
      }
      return json({ ok: true, results: out });
    }

    case "feedback-status": {
      const id = typeof body.id === "string" ? body.id.slice(0, 40) : "";
      const status = FEEDBACK_STATES.find((x) => x === body.status);
      if (!id || !status) return error("bad_request", 400);
      if (!(await setFeedbackStatus(store, id, status))) return error("not_found", 404);
      return json({ ok: true });
    }

    case "feedback-delete": {
      const id = typeof body.id === "string" ? body.id.slice(0, 40) : "";
      if (!id) return error("bad_request", 400);
      await deleteFeedback(store, id);
      return json({ ok: true });
    }

    case "player-delete": {
      const pid = typeof body.pid === "string" && /^[a-zA-Z0-9_-]{8,64}$/.test(body.pid) ? body.pid : null;
      if (!pid) return error("bad_request", 400);
      return json({ ok: true, ...(await deletePlayerData(store, pid)) });
    }

    case "settings": {
      const s = body.settings as Record<string, unknown> | undefined;
      if (!s) return error("bad_request", 400);
      const values: Record<string, string> = {};
      if (typeof s.warnDays === "number" && s.warnDays >= 1 && s.warnDays <= 365) values.warnDays = String(Math.round(s.warnDays));
      if (typeof s.note === "string") values.note = s.note.slice(0, 500);
      if (Object.keys(values).length) await store.batch([{ op: "hset", key: K.adminSettings(), values }]);
      return json({ ok: true, settings: await store.hgetall(K.adminSettings()) });
    }
  }
  return error("not_found", 404);
}
