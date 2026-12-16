import { NextResponse } from "next/server";
import { SHAPES } from "@/games/geo/data";

/** One country's simplified outline (GeoJSON MultiPolygon), to highlight it after a round. */
export async function GET(_req: Request, ctx: { params: Promise<{ cc: string }> }) {
  const { cc } = await ctx.params;
  const s = /^[a-z]{2}$/.test(cc) ? SHAPES[cc] : undefined;
  if (!s) return NextResponse.json({ error: "unknown country" }, { status: 404 });
  return NextResponse.json({ type: "MultiPolygon", coordinates: s.geo }, { headers: { "Cache-Control": "public, max-age=86400, s-maxage=31536000, immutable" } });
}
