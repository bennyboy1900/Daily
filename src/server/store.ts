/**
 * Minimal key-value abstraction over Upstash Redis, with an in-memory
 * implementation for local development and tests (clearly flagged in the UI).
 */
import { Redis } from "@upstash/redis";

export type BatchOp =
  | { op: "hincrby"; key: string; field: string; by: number }
  | { op: "hincrbyfloat"; key: string; field: string; by: number }
  | { op: "hset"; key: string; values: Record<string, string | number> }
  | { op: "zadd"; key: string; score: number; member: string }
  | { op: "sadd"; key: string; member: string }
  | { op: "set"; key: string; value: unknown; ex?: number }
  | { op: "expire"; key: string; seconds: number }
  | { op: "hdel"; key: string; fields: string[] }
  | { op: "zrem"; key: string; member: string }
  | { op: "srem"; key: string; member: string }
  | { op: "del"; key: string };

export interface Store {
  readonly persistent: boolean;
  get<T>(key: string): Promise<T | null>;
  set(key: string, value: unknown, opts?: { ex?: number; px?: number; nx?: boolean }): Promise<boolean>;
  del(key: string): Promise<void>;
  incr(key: string): Promise<number>;
  expire(key: string, seconds: number): Promise<void>;
  hget(key: string, field: string): Promise<string | null>;
  hgetall(key: string): Promise<Record<string, string>>;
  hmgetMany(keys: { key: string; field: string }[]): Promise<(string | null)[]>;
  hgetallMany(keys: string[]): Promise<Record<string, string>[]>;
  hsetnx(key: string, field: string, value: string): Promise<boolean>;
  zrevrange(key: string, start: number, stop: number): Promise<{ member: string; score: number }[]>;
  zrevrank(key: string, member: string): Promise<number | null>;
  zscore(key: string, member: string): Promise<number | null>;
  zcard(key: string): Promise<number>;
  zcount(key: string, min: number, max: number): Promise<number>;
  smembers(key: string): Promise<string[]>;
  /** Adds a member, returns true when it was new. */
  sadd(key: string, member: string): Promise<boolean>;
  scard(key: string): Promise<number>;
  hlen(key: string): Promise<number>;
  /** Total size of many sets / hashes in one round trip. */
  scardMany(keys: string[]): Promise<number[]>;
  /** Executes all operations atomically (MULTI/EXEC). */
  batch(ops: BatchOp[]): Promise<void>;
}

const str = (v: unknown): string => (typeof v === "string" ? v : JSON.stringify(v));
const normHash = (h: Record<string, unknown> | null): Record<string, string> => {
  const out: Record<string, string> = {};
  if (h) for (const [k, v] of Object.entries(h)) out[k] = str(v);
  return out;
};

class UpstashStore implements Store {
  readonly persistent = true;
  constructor(private r: Redis) {}
  get<T>(key: string) {
    return this.r.get<T>(key);
  }
  async set(key: string, value: unknown, opts: { ex?: number; px?: number; nx?: boolean } = {}) {
    const o: Record<string, unknown> = {};
    if (opts.ex) o.ex = opts.ex;
    if (opts.px) o.px = opts.px;
    if (opts.nx) o.nx = true;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const res = await this.r.set(key, value, o as any);
    return res === "OK" || res === (value as unknown);
  }
  async del(key: string) {
    await this.r.del(key);
  }
  incr(key: string) {
    return this.r.incr(key);
  }
  async expire(key: string, seconds: number) {
    await this.r.expire(key, seconds);
  }
  async hget(key: string, field: string) {
    const v = await this.r.hget(key, field);
    return v === null || v === undefined ? null : str(v);
  }
  async hgetall(key: string) {
    return normHash(await this.r.hgetall<Record<string, unknown>>(key));
  }
  async hmgetMany(keys: { key: string; field: string }[]) {
    if (!keys.length) return [];
    const p = this.r.pipeline();
    for (const k of keys) p.hget(k.key, k.field);
    const res = (await p.exec()) as unknown[];
    return res.map((v) => (v === null || v === undefined ? null : str(v)));
  }
  async hgetallMany(keys: string[]) {
    if (!keys.length) return [];
    const p = this.r.pipeline();
    for (const k of keys) p.hgetall(k);
    const res = (await p.exec()) as (Record<string, unknown> | null)[];
    return res.map(normHash);
  }
  async hsetnx(key: string, field: string, value: string) {
    return (await this.r.hsetnx(key, field, value)) === 1;
  }
  async zrevrange(key: string, start: number, stop: number) {
    const flat = (await this.r.zrange(key, start, stop, { rev: true, withScores: true })) as unknown[];
    const out: { member: string; score: number }[] = [];
    for (let i = 0; i < flat.length; i += 2) out.push({ member: str(flat[i]), score: Number(flat[i + 1]) });
    return out;
  }
  zrevrank(key: string, member: string) {
    return this.r.zrevrank(key, member);
  }
  zscore(key: string, member: string) {
    return this.r.zscore(key, member);
  }
  zcard(key: string) {
    return this.r.zcard(key);
  }
  zcount(key: string, min: number, max: number) {
    return this.r.zcount(key, min, max);
  }
  async smembers(key: string) {
    return ((await this.r.smembers(key)) as unknown[]).map(str);
  }
  async sadd(key: string, member: string) {
    return (await this.r.sadd(key, member)) === 1;
  }
  scard(key: string) {
    return this.r.scard(key);
  }
  hlen(key: string) {
    return this.r.hlen(key);
  }
  async scardMany(keys: string[]) {
    if (!keys.length) return [];
    const p = this.r.pipeline();
    for (const k of keys) p.scard(k);
    return ((await p.exec()) as unknown[]).map((v) => Number(v ?? 0));
  }
  async batch(ops: BatchOp[]) {
    if (!ops.length) return;
    const m = this.r.multi();
    for (const o of ops) {
      switch (o.op) {
        case "hincrby": m.hincrby(o.key, o.field, o.by); break;
        case "hincrbyfloat": m.hincrbyfloat(o.key, o.field, o.by); break;
        case "hset": m.hset(o.key, o.values); break;
        case "zadd": m.zadd(o.key, { score: o.score, member: o.member }); break;
        case "sadd": m.sadd(o.key, o.member); break;
        case "set": o.ex ? m.set(o.key, o.value, { ex: o.ex }) : m.set(o.key, o.value); break;
        case "expire": m.expire(o.key, o.seconds); break;
        case "hdel": if (o.fields.length) m.hdel(o.key, ...o.fields); break;
        case "zrem": m.zrem(o.key, o.member); break;
        case "srem": m.srem(o.key, o.member); break;
        case "del": m.del(o.key); break;
      }
    }
    await m.exec();
  }
}

type Entry =
  | { t: "s"; v: string }
  | { t: "h"; v: Map<string, string> }
  | { t: "z"; v: Map<string, number> }
  | { t: "set"; v: Set<string> };

/** Single-process in-memory store. Data disappears on restart. */
export class MemoryStore implements Store {
  readonly persistent = false;
  private data = new Map<string, Entry>();
  private ttl = new Map<string, number>();

  private live(key: string): Entry | undefined {
    const t = this.ttl.get(key);
    if (t !== undefined && t <= Date.now()) {
      this.data.delete(key);
      this.ttl.delete(key);
    }
    return this.data.get(key);
  }
  private hash(key: string) {
    let e = this.live(key);
    if (!e) this.data.set(key, (e = { t: "h", v: new Map() }));
    if (e.t !== "h") throw new Error(`WRONGTYPE ${key}`);
    return e.v;
  }
  private zset(key: string) {
    let e = this.live(key);
    if (!e) this.data.set(key, (e = { t: "z", v: new Map() }));
    if (e.t !== "z") throw new Error(`WRONGTYPE ${key}`);
    return e.v;
  }
  async get<T>(key: string) {
    const e = this.live(key);
    if (!e || e.t !== "s") return null;
    try {
      return JSON.parse(e.v) as T;
    } catch {
      return e.v as unknown as T;
    }
  }
  async set(key: string, value: unknown, opts: { ex?: number; px?: number; nx?: boolean } = {}) {
    if (opts.nx && this.live(key)) return false;
    this.data.set(key, { t: "s", v: JSON.stringify(value) });
    this.ttl.delete(key);
    if (opts.ex) this.ttl.set(key, Date.now() + opts.ex * 1000);
    if (opts.px) this.ttl.set(key, Date.now() + opts.px);
    return true;
  }
  async del(key: string) {
    this.data.delete(key);
    this.ttl.delete(key);
  }
  async incr(key: string) {
    const cur = Number((await this.get<number>(key)) ?? 0) + 1;
    const t = this.ttl.get(key);
    this.data.set(key, { t: "s", v: String(cur) });
    if (t) this.ttl.set(key, t);
    return cur;
  }
  async expire(key: string, seconds: number) {
    if (this.live(key)) this.ttl.set(key, Date.now() + seconds * 1000);
  }
  async hget(key: string, field: string) {
    const e = this.live(key);
    return e?.t === "h" ? (e.v.get(field) ?? null) : null;
  }
  async hgetall(key: string) {
    const e = this.live(key);
    return e?.t === "h" ? Object.fromEntries(e.v) : {};
  }
  async hmgetMany(keys: { key: string; field: string }[]) {
    return Promise.all(keys.map((k) => this.hget(k.key, k.field)));
  }
  async hgetallMany(keys: string[]) {
    return Promise.all(keys.map((k) => this.hgetall(k)));
  }
  async hsetnx(key: string, field: string, value: string) {
    const h = this.hash(key);
    if (h.has(field)) return false;
    h.set(field, value);
    return true;
  }
  private sorted(key: string) {
    const e = this.live(key);
    if (!e || e.t !== "z") return [];
    return [...e.v.entries()]
      .map(([member, score]) => ({ member, score }))
      .sort((a, b) => b.score - a.score || (a.member < b.member ? 1 : -1));
  }
  async zrevrange(key: string, start: number, stop: number) {
    const s = this.sorted(key);
    return s.slice(start, stop < 0 ? s.length + stop + 1 : stop + 1);
  }
  async zrevrank(key: string, member: string) {
    const i = this.sorted(key).findIndex((x) => x.member === member);
    return i < 0 ? null : i;
  }
  async zscore(key: string, member: string) {
    const e = this.live(key);
    return e?.t === "z" ? (e.v.get(member) ?? null) : null;
  }
  async zcard(key: string) {
    const e = this.live(key);
    return e?.t === "z" ? e.v.size : 0;
  }
  async zcount(key: string, min: number, max: number) {
    return this.sorted(key).filter((x) => x.score >= min && x.score <= max).length;
  }
  async smembers(key: string) {
    const e = this.live(key);
    return e?.t === "set" ? [...e.v] : [];
  }
  async sadd(key: string, member: string) {
    let e = this.live(key);
    if (!e) this.data.set(key, (e = { t: "set", v: new Set() }));
    if (e.t !== "set") throw new Error(`WRONGTYPE ${key}`);
    if (e.v.has(member)) return false;
    e.v.add(member);
    return true;
  }
  async scard(key: string) {
    const e = this.live(key);
    return e?.t === "set" ? e.v.size : 0;
  }
  async hlen(key: string) {
    const e = this.live(key);
    return e?.t === "h" ? e.v.size : 0;
  }
  async scardMany(keys: string[]) {
    return Promise.all(keys.map((k) => this.scard(k)));
  }
  async batch(ops: BatchOp[]) {
    for (const o of ops) {
      switch (o.op) {
        case "hincrby":
        case "hincrbyfloat": {
          const h = this.hash(o.key);
          h.set(o.field, String(Number(h.get(o.field) ?? 0) + o.by));
          break;
        }
        case "hset": {
          const h = this.hash(o.key);
          for (const [k, v] of Object.entries(o.values)) h.set(k, String(v));
          break;
        }
        case "zadd":
          this.zset(o.key).set(o.member, o.score);
          break;
        case "sadd": {
          let e = this.live(o.key);
          if (!e) this.data.set(o.key, (e = { t: "set", v: new Set() }));
          if (e.t === "set") e.v.add(o.member);
          break;
        }
        case "set":
          await this.set(o.key, o.value, { ex: o.ex });
          break;
        case "expire":
          await this.expire(o.key, o.seconds);
          break;
        case "hdel": {
          const e = this.live(o.key);
          if (e?.t === "h") for (const f of o.fields) e.v.delete(f);
          break;
        }
        case "zrem": {
          const e = this.live(o.key);
          if (e?.t === "z") e.v.delete(o.member);
          break;
        }
        case "srem": {
          const e = this.live(o.key);
          if (e?.t === "set") e.v.delete(o.member);
          break;
        }
        case "del":
          await this.del(o.key);
          break;
      }
    }
  }
}

const g = globalThis as unknown as { __knackStore?: Store };

export function getStore(): Store {
  if (g.__knackStore) return g.__knackStore;
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  g.__knackStore = url && token ? new UpstashStore(new Redis({ url, token })) : new MemoryStore();
  return g.__knackStore;
}

/** For tests. */
export function setStore(s: Store) {
  g.__knackStore = s;
}
