"use client";

import { geoEqualEarth, geoPath, type GeoPermissibleObjects } from "d3-geo";
import { motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { feature } from "topojson-client";
import type { Topology } from "topojson-specification";
import { Flag } from "./Flag";

interface Entry {
  cc: string;
  num: string;
  name: string;
  date: string;
  total: number;
}

type World = { features: (GeoPermissibleObjects & { id?: string })[] };
let worldP: Promise<World> | null = null;
const loadWorld = () =>
  (worldP ??= fetch("/geo/countries-110m.json")
    .then((r) => r.json())
    .then((t: Topology) => feature(t, t.objects.countries!) as unknown as World));

/** World map of the countries this player has explored in the country game. */
export function CountryCollection({ accent = "#5EEAD4" }: { accent?: string }) {
  const [data, setData] = useState<{ countries: Entry[]; of: number } | null>(null);
  const [world, setWorld] = useState<World | null>(null);
  useEffect(() => {
    fetch("/api/geo/collection").then((r) => r.json()).then(setData).catch(() => setData({ countries: [], of: 195 }));
    loadWorld().then(setWorld).catch(() => {});
  }, []);
  const got = useMemo(() => new Set((data?.countries ?? []).map((c) => c.num)), [data]);
  const path = useMemo(() => geoPath(geoEqualEarth().scale(150).translate([400, 205])), []);
  const n = data?.countries.length ?? 0;
  return (
    <div className="panel mt-5 p-4 sm:p-6">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-display text-[22px] font-bold tracking-[-0.02em]">country collection</h2>
        <span className="text-[15px] font-semibold text-white/60 tnum">
          <b className="text-white">{n}</b> of {data?.of ?? 195} countries explored
        </span>
      </div>
      <div className="mt-3 overflow-hidden rounded-2xl bg-[#0b1624]">
        <svg viewBox="0 0 800 410" className="block h-auto w-full" role="img" aria-label={`World map: ${n} countries explored`}>
          {world?.features.map((f, i) => {
            const on = got.has(String(f.id));
            return (
              <motion.path key={i} d={path(f) ?? ""} fill={on ? accent : "#d9d3c4"} fillOpacity={on ? 0.95 : 0.16} stroke="#0b1624" strokeWidth={0.5} initial={on ? { fillOpacity: 0.16 } : false} animate={{ fillOpacity: on ? 0.95 : 0.16 }} transition={{ delay: 0.2 + (i % 20) * 0.02 }} />
            );
          })}
        </svg>
      </div>
      {n > 0 ? (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {data!.countries.map((c) => (
            <span key={c.cc} className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.06] py-1 pl-1.5 pr-2.5 text-[12.5px] font-semibold" title={`${c.date} · ${c.total.toFixed(2)}`}>
              <Flag cc={c.cc} size={13} rounded={2} shadow={false} /> {c.name}
            </span>
          ))}
        </div>
      ) : (
        <p className="mt-3 text-[14px] text-white/50">Play the country daily to stamp your first country.</p>
      )}
    </div>
  );
}
