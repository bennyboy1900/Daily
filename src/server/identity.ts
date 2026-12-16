import { cookies } from "next/headers";
import { cookieOptions, decodePlayer, encodePlayer, newPlayerId, PLAYER_COOKIE } from "@/lib/player-cookie";

/**
 * Reads the signed player cookie. Pages get it from the Proxy before any API call,
 * so parallel first requests never race into two identities.
 */
export async function getPlayer(create = true): Promise<{ pid: string; isNew: boolean } | null> {
  const jar = await cookies();
  const pid = await decodePlayer(jar.get(PLAYER_COOKIE)?.value);
  if (pid) return { pid, isNew: false };
  if (!create) return null;
  const fresh = newPlayerId();
  jar.set(PLAYER_COOKIE, await encodePlayer(fresh), cookieOptions);
  return { pid: fresh, isNew: true };
}
