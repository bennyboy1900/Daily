import { K } from "./keys";
import type { Store } from "./store";

/** Fixed-window limiter: at most `limit` hits per `windowSec`. */
export async function rateLimit(store: Store, bucket: string, id: string, limit: number, windowSec: number) {
  const w = Math.floor(Date.now() / 1000 / windowSec);
  const key = K.rate(bucket, id, w);
  const n = await store.incr(key);
  if (n === 1) await store.expire(key, windowSec + 5);
  return n <= limit;
}
