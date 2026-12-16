/**
 * Content loading: the static starter set merged with everything saved through the
 * admin (imports, edits, status changes), which lives in Redis and therefore
 * survives reloads and redeploys. Edits never overwrite: each save is a new
 * version, and the newest version wins in the pool.
 */
import { ContentPool } from "@/content/pool";
import { STATIC_CONTENT } from "@/content/static";
import type { ContentItem } from "@/content/types";
import { K } from "./keys";
import type { Store } from "./store";

const g = globalThis as unknown as { __knackPool?: { rev: string; at: number; pool: ContentPool } };
const CACHE_MS = 30_000;

export async function overlayItems(store: Store): Promise<ContentItem[]> {
  const head = await store.hgetall(K.contentHead());
  const out: ContentItem[] = [];
  for (const v of Object.values(head)) {
    try {
      out.push(JSON.parse(v) as ContentItem);
    } catch {
      /* skip corrupt entries */
    }
  }
  return out;
}

/** Static + overlay, newest version per id. Cached per instance for 30 s or until content changes. */
export async function loadPool(store: Store, opts: { fresh?: boolean } = {}): Promise<ContentPool> {
  const rev = String((await store.get<number>(K.contentRev())) ?? 0);
  const c = g.__knackPool;
  if (!opts.fresh && c && c.rev === rev && Date.now() - c.at < CACHE_MS) return c.pool;
  const byId = new Map<string, ContentItem>();
  for (const it of STATIC_CONTENT) byId.set(it.id, it);
  for (const it of await overlayItems(store)) {
    const cur = byId.get(it.id);
    if (!cur || it.v >= cur.v) byId.set(it.id, it);
  }
  const pool = new ContentPool([...byId.values()]);
  g.__knackPool = { rev, at: Date.now(), pool };
  return pool;
}

/** Saves a new version of an item (never mutates an existing version). */
export async function saveItem(store: Store, item: ContentItem, base?: ContentItem): Promise<ContentItem> {
  const v = Math.max(item.v, (base?.v ?? 0) + 1);
  const next = { ...item, v } as ContentItem;
  await store.batch([
    { op: "hset", key: K.contentVersions(item.id), values: { [String(v)]: JSON.stringify(next) } },
    { op: "hset", key: K.contentHead(), values: { [item.id]: JSON.stringify(next) } },
  ]);
  await store.incr(K.contentRev());
  return next;
}

export async function itemVersions(store: Store, id: string): Promise<ContentItem[]> {
  const h = await store.hgetall(K.contentVersions(id));
  const fromStore = Object.values(h).map((x) => JSON.parse(x) as ContentItem);
  const base = STATIC_CONTENT.find((x) => x.id === id);
  return [...(base ? [base] : []), ...fromStore].sort((a, b) => a.v - b.v);
}
