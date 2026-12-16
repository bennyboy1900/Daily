/**
 * Admin authentication for the Content Studio.
 *
 * - The password is never stored: ADMIN_PASSWORD_HASH holds an scrypt hash
 *   (format scrypt$N$r$p$salt$hash, base64url), made by `npm run admin:setup`.
 * - A login creates a random 256-bit session token. Only its SHA-256 is stored
 *   in Redis (12 h TTL); the token lives in an httpOnly, SameSite=Strict cookie
 *   (Secure in production).
 * - Every state-changing request must come from this origin (Origin header) and
 *   carry the per-session CSRF token in `x-knack-csrf`.
 * - Login attempts are rate limited without storing IP addresses.
 */
import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual, type ScryptOptions } from "node:crypto";
import { cookies } from "next/headers";
import { K, TTL } from "../keys";
import type { Store } from "../store";

export const ADMIN_COOKIE = "knack_admin";
export const CSRF_HEADER = "x-knack-csrf";

function scrypt(password: string, salt: Buffer, keylen: number, opts: ScryptOptions): Promise<Buffer> {
  return new Promise((res, rej) => scryptCb(password, salt, keylen, opts, (e, k) => (e ? rej(e) : res(k))));
}

export async function hashPassword(password: string, N = 2 ** 15, r = 8, p = 1): Promise<string> {
  const salt = randomBytes(16);
  const key = await scrypt(password, salt, 64, { N, r, p, maxmem: 256 * N * r });
  return `scrypt$${N}$${r}$${p}$${salt.toString("base64url")}$${key.toString("base64url")}`;
}

export async function verifyPassword(password: string, stored: string | undefined): Promise<boolean> {
  if (!stored || password.length === 0 || password.length > 256) return false;
  const [alg, n, r, p, salt, hash] = stored.split("$");
  if (alg !== "scrypt" || !salt || !hash) return false;
  const N = Number(n), R = Number(r), P = Number(p);
  if (!(N >= 2 ** 14 && N <= 2 ** 20 && R >= 1 && R <= 32 && P >= 1 && P <= 4)) return false;
  const expected = Buffer.from(hash, "base64url");
  const got = await scrypt(password, Buffer.from(salt, "base64url"), expected.length, { N, r: R, p: P, maxmem: 256 * N * R });
  return got.length === expected.length && timingSafeEqual(got, expected);
}

export const adminConfigured = () => !!process.env.ADMIN_PASSWORD_HASH;

export interface AdminSession {
  csrf: string;
  createdAt: number;
}

const tokenKey = (token: string) => K.adminSession(createHash("sha256").update(token).digest("hex"));

export async function login(store: Store, password: string): Promise<{ ok: true; csrf: string } | { ok: false; code: "rate_limited" | "invalid" | "not_configured" }> {
  if (!adminConfigured()) return { ok: false, code: "not_configured" };
  // Global limits on failed attempts (no IPs stored): 10 per 15 minutes, 50 per day.
  const now = Math.floor(Date.now() / 1000);
  const short = K.rate("admin-fail", "all", Math.floor(now / 900));
  const day = K.rate("admin-fail-day", "all", Math.floor(now / 86_400));
  const [a, b] = await Promise.all([store.get<number>(short), store.get<number>(day)]);
  if (Number(a ?? 0) >= 10 || Number(b ?? 0) >= 50) return { ok: false, code: "rate_limited" };
  if (!(await verifyPassword(password, process.env.ADMIN_PASSWORD_HASH))) {
    if ((await store.incr(short)) === 1) await store.expire(short, 905);
    if ((await store.incr(day)) === 1) await store.expire(day, 86_405);
    return { ok: false, code: "invalid" };
  }
  const token = randomBytes(32).toString("base64url");
  const s: AdminSession = { csrf: randomBytes(24).toString("base64url"), createdAt: Date.now() };
  await store.set(tokenKey(token), s, { ex: TTL.adminSession });
  (await cookies()).set(ADMIN_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: TTL.adminSession,
  });
  return { ok: true, csrf: s.csrf };
}

export async function logout(store: Store): Promise<void> {
  const jar = await cookies();
  const token = jar.get(ADMIN_COOKIE)?.value;
  if (token) await store.del(tokenKey(token));
  jar.set(ADMIN_COOKIE, "", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/", maxAge: 0 });
}

export async function currentSession(store: Store): Promise<AdminSession | null> {
  const token = (await cookies()).get(ADMIN_COOKIE)?.value;
  if (!token || token.length > 100) return null;
  return store.get<AdminSession>(tokenKey(token));
}

/** Same-origin check for any state-changing request. */
export function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return false;
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/** Returns the session, or the reason to refuse. Mutations also need origin + CSRF token. */
export async function requireAdmin(store: Store, req: Request): Promise<{ ok: true; session: AdminSession } | { ok: false; status: number; code: string }> {
  const session = await currentSession(store);
  if (!session) return { ok: false, status: 401, code: "unauthorized" };
  if (req.method !== "GET" && req.method !== "HEAD") {
    if (!sameOrigin(req)) return { ok: false, status: 403, code: "bad_origin" };
    const sent = req.headers.get(CSRF_HEADER) ?? "";
    const a = Buffer.from(sent), b = Buffer.from(session.csrf);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return { ok: false, status: 403, code: "bad_csrf" };
  }
  return { ok: true, session };
}
