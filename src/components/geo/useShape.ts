"use client";

import type { GeoPermissibleObjects } from "d3-geo";
import { useEffect, useState } from "react";

const shapeCache = new Map<string, Promise<GeoPermissibleObjects | null>>();

/** A country's outline (GeoJSON), fetched once per page. Null while loading or if missing. */
export function useShape(cc: string): GeoPermissibleObjects | null {
  const [shape, setShape] = useState<GeoPermissibleObjects | null>(null);
  useEffect(() => {
    let live = true;
    if (!shapeCache.has(cc)) shapeCache.set(cc, fetch(`/api/geo/shape/${cc}`).then((r) => (r.ok ? r.json() : null)).catch(() => null));
    shapeCache.get(cc)!.then((s) => live && setShape(s));
    return () => {
      live = false;
    };
  }, [cc]);
  return shape;
}
