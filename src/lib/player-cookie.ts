/** Signed anonymous player cookie. Web Crypto only, so it runs in Proxy and route handlers alike. */
export const PLAYER_COOKIE = "knack_pid";
export const PLAYER_COOKIE_MAX_AGE = 60 * 60 * 24 * 400;

const enc = new TextEncoder();

function b64url(bytes: ArrayBuffer): string {
  let s = "";
  for (const b of new Uint8Array(bytes)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

let keyPromise: Promise<CryptoKey> | null = null;

async function secret(): Promise<string> {
  const s = process.env.PLAYER_COOKIE_SECRET;
  if (s && s.length >= 16) return s;
  // Fall back to a key derived from the Redis token so a deployment is never left unsigned.
  const t = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (t) return b64url(await crypto.subtle.digest("SHA-256", enc.encode(`knack-cookie:${t}`)));
  return "knack-local-development-secret";
}

function key(): Promise<CryptoKey> {
  keyPromise ??= secret().then((s) => crypto.subtle.importKey("raw", enc.encode(s), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]));
  return keyPromise;
}

async function sign(pid: string): Promise<string> {
  return b64url(await crypto.subtle.sign("HMAC", await key(), enc.encode(pid))).slice(0, 32);
}

export function newPlayerId(): string {
  const bytes = new Uint8Array(15);
  crypto.getRandomValues(bytes);
  return b64url(bytes.buffer);
}

export async function encodePlayer(pid: string): Promise<string> {
  return `${pid}.${await sign(pid)}`;
}

export async function decodePlayer(value: string | undefined): Promise<string | null> {
  if (!value) return null;
  const [pid, sig] = value.split(".");
  if (!pid || !sig || !/^[A-Za-z0-9_-]{16,32}$/.test(pid)) return null;
  const expected = await sign(pid);
  if (expected.length !== sig.length) return null;
  let diff = 0;
  for (let i = 0; i < sig.length; i++) diff |= expected.charCodeAt(i) ^ sig.charCodeAt(i);
  return diff === 0 ? pid : null;
}

export const cookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: PLAYER_COOKIE_MAX_AGE,
};
