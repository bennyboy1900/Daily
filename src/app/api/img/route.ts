import { NextResponse, type NextRequest } from "next/server";

/**
 * Image relay for Wikimedia photos. Browsers that hotlink upload.wikimedia.org get
 * throttled (HTTP 429), so photos come through here once and then from the CDN cache.
 * Only upload.wikimedia.org files are relayed: this is no open proxy.
 */
const ALLOWED = /^https:\/\/upload\.wikimedia\.org\/wikipedia\/[\w-]+\/[\w%().,'!~*-/]+$/;
const UA = "knack-daily-games/1.0 (image cache for a small game site; fetches each file once)";

export async function GET(req: NextRequest) {
  const u = req.nextUrl.searchParams.get("u") ?? "";
  if (!ALLOWED.test(u) || u.includes("..")) return new NextResponse("not allowed", { status: 400 });
  let res: Response | null = null;
  for (let i = 0; i < 2; i++) {
    res = await fetch(u, { headers: { "User-Agent": UA, Accept: "image/*" }, redirect: "follow" }).catch(() => null);
    if (res && res.status !== 429 && res.status < 500) break;
    await new Promise((r) => setTimeout(r, 600));
  }
  const type = res?.headers.get("content-type") ?? "";
  if (!res || !res.ok || !type.startsWith("image/")) {
    return new NextResponse("unavailable", { status: res?.status === 404 ? 404 : 502, headers: { "Cache-Control": "no-store" } });
  }
  return new NextResponse(res.body, {
    headers: {
      "Content-Type": type,
      // Files on Wikimedia never change under the same name: cache for good at the edge.
      "Cache-Control": "public, max-age=604800, s-maxage=31536000, immutable",
    },
  });
}
