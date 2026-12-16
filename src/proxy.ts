import { NextResponse, type NextRequest } from "next/server";
import { cookieOptions, decodePlayer, encodePlayer, newPlayerId, PLAYER_COOKIE } from "@/lib/player-cookie";

/** Issues the anonymous player identity on the first page view, before the app makes API calls. */
export async function proxy(request: NextRequest) {
  const current = request.cookies.get(PLAYER_COOKIE)?.value;
  if (await decodePlayer(current)) return NextResponse.next();
  const value = await encodePlayer(newPlayerId());
  request.cookies.set(PLAYER_COOKIE, value);
  const res = NextResponse.next({ request: { headers: request.headers } });
  res.cookies.set(PLAYER_COOKIE, value, cookieOptions);
  return res;
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|icon.svg|.*\\.(?:png|jpg|svg|ico|webp)$).*)"],
};
