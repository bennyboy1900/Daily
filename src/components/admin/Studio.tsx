"use client";

import { AlertTriangle, BarChart3, CalendarDays, Check, Database, Download, Gamepad2, Globe2, Image as ImageIcon, LayoutDashboard, LogOut, MessageSquare, RefreshCw, Settings, ShieldCheck, Upload, Users, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";

/* ------------------------------------------------------------------ api */

let CSRF = "";
class AdminError extends Error {}

async function call<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch(`/api/admin/${path}`, {
    method: init.method ?? "GET",
    headers: { "Content-Type": "application/json", ...(CSRF ? { "x-knack-csrf": CSRF } : {}) },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    cache: "no-store",
  });
  const body = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (res.status === 401) throw new AdminError("unauthorized");
  // Structured refusals ({ ok: false, … }) are returned to the caller; anything else throws.
  if (!res.ok && (body as { ok?: boolean }).ok !== false) throw new AdminError(body.error ?? `HTTP ${res.status}`);
  return body;
}

/* ------------------------------------------------------------------ ui atoms */

const card = "rounded-2xl border border-white/10 bg-white/[0.03] p-5";
const btn = "inline-flex h-9 items-center gap-2 rounded-xl bg-white/10 px-3.5 text-[13px] font-semibold hover:bg-white/15 disabled:opacity-40";
const btnPrimary = "inline-flex h-9 items-center gap-2 rounded-xl bg-white px-3.5 text-[13px] font-semibold text-black hover:bg-white/90 disabled:opacity-40";
const input = "h-9 rounded-xl border border-white/10 bg-black/40 px-3 text-[13px] outline-none focus:border-white/40";

function H({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <h2 className="font-display text-[26px] font-bold tracking-[-0.03em]">{children}</h2>
      {right}
    </div>
  );
}

function Stat({ label, value, note }: { label: string; value: ReactNode; note?: string }) {
  return (
    <div className={card}>
      <div className="text-[12px] font-semibold uppercase tracking-wider text-white/45">{label}</div>
      <div className="mt-1 font-display text-[30px] font-bold tracking-[-0.03em] tnum">{value}</div>
      {note && <div className="text-[12px] text-white/40">{note}</div>}
    </div>
  );
}

function Bars({ values, labels, height = 80, color = "#6CB8FF" }: { values: number[]; labels?: string[]; height?: number; color?: string }) {
  const max = Math.max(1, ...values);
  return (
    <div className="flex items-end gap-[3px]" style={{ height }}>
      {values.map((v, i) => (
        <div key={i} className="group relative flex-1 rounded-t" style={{ height: `${(100 * v) / max}%`, minHeight: v ? 2 : 0, background: color }} title={`${labels?.[i] ?? i}: ${v}`} />
      ))}
    </div>
  );
}

const pct = (x: number | null) => (x === null ? "–" : `${Math.round(x * 100)}%`);
const fix = (x: number | null, d = 1) => (x === null ? "–" : x.toFixed(d));
const today = () => new Date().toISOString().slice(0, 10);
const shift = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

function useLoad<T>(path: string | null, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!path) return;
    let live = true;
    setErr(null);
    call<T>(path).then((d) => live && setData(d)).catch((e: Error) => live && setErr(e.message));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, n, ...deps]);
  return { data, err, reload: () => setN((x) => x + 1) };
}

/* ------------------------------------------------------------------ types */

interface PoolHealth { game: string; approved: number; pending: number; flagged: number; usedRecently: number; fresh: number; daysLeft: number; target: number | null; level: string }
interface RunStats { run: string; starts: number; done: number; completion: number | null; avgTotal: number | null; avgMinutes: number | null; reach: number[]; buckets: number[] }
interface Analytics { perDay: { date: string; players: number; new: number; returning: number; starts: number; done: number }[]; runs: RunStats[]; totals: { starts: number; done: number; new: number; players: number }; flags?: { date: string; run: string; round: number; n: number; avg: number; flag: string }[] }
interface Item { id: string; v: number; type: string; games: string[]; topic: string; difficulty: number; status: string; source?: { name: string; url: string; license: string }; explain?: string; addedAt: string; image?: { src: string; credit: string; license: string; sourceUrl: string; kind: string }; review?: { by: string; at: string; note?: string }; [k: string]: unknown }

/* ------------------------------------------------------------------ sections */

function PoolTable({ pools }: { pools: PoolHealth[] }) {
  const color = { ok: "text-emerald-300", low: "text-amber-300", critical: "text-red-300", empty: "text-red-400" } as Record<string, string>;
  return (
    <table className="w-full text-[13px]">
      <thead className="text-left text-white/45">
        <tr><th className="py-1.5">Game</th><th>Approved</th><th>Target</th><th>Pending</th><th>Flagged</th><th>Fresh</th><th>Days left</th><th>Status</th></tr>
      </thead>
      <tbody>
        {pools.map((p) => (
          <tr key={p.game} className="border-t border-white/5 tnum">
            <td className="py-1.5 font-semibold">{p.game}</td>
            <td>{p.approved}</td>
            <td className="text-white/45">{p.target ?? "–"}</td>
            <td>{p.pending}</td>
            <td>{p.flagged}</td>
            <td>{p.fresh}</td>
            <td>{p.daysLeft}</td>
            <td className={`font-semibold ${color[p.level]}`}>{p.level}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Overview() {
  const { data, err } = useLoad<{ today: string; analytics: Analytics; health: PoolHealth[]; missing: string[] }>("overview");
  if (err) return <p className="text-red-300">{err}</p>;
  if (!data) return <p className="text-white/40">Loading…</p>;
  const a = data.analytics;
  const warn = data.health.filter((p) => p.level !== "ok");
  return (
    <div className="flex flex-col gap-5">
      <H>Overview</H>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Players (all time)" value={a.totals.players} note="pseudonymous browsers" />
        <Stat label="New, last 7 days" value={a.totals.new} />
        <Stat label="Daily starts, 7 days" value={a.totals.starts} />
        <Stat label="Completed" value={a.totals.done} note={a.totals.starts ? `${Math.round((100 * a.totals.done) / a.totals.starts)}% completion` : undefined} />
      </div>
      <div className={card}>
        <div className="mb-3 text-[13px] font-semibold text-white/60">Active players per day</div>
        <Bars values={a.perDay.map((d) => d.players)} labels={a.perDay.map((d) => d.date)} />
        <div className="mt-1 flex justify-between text-[11px] text-white/35"><span>{a.perDay[0]?.date}</span><span>{a.perDay.at(-1)?.date}</span></div>
      </div>
      {(warn.length > 0 || data.missing.length > 0) && (
        <div className={`${card} border-amber-400/30`}>
          <div className="mb-2 flex items-center gap-2 font-semibold text-amber-200"><AlertTriangle size={16} /> Content warnings</div>
          <ul className="list-disc pl-5 text-[13px] text-white/75">
            {warn.map((p) => <li key={p.game}>{p.game}: {p.level === "empty" ? "no playable content — dailies cannot be built" : `${p.daysLeft} days of fresh content left (${p.approved} approved)`}</li>)}
            {data.missing.length > 0 && <li>{data.missing.length} upcoming dailies not prepared yet (they are built automatically on first access).</li>}
          </ul>
        </div>
      )}
      <div className={card}>
        <div className="mb-3 text-[13px] font-semibold text-white/60">Content pools</div>
        <PoolTable pools={data.health} />
      </div>
    </div>
  );
}

function AnalyticsView() {
  const [from, setFrom] = useState(shift(today(), -29));
  const [to, setTo] = useState(today());
  const [mode, setMode] = useState("daily");
  const { data, err } = useLoad<Analytics>(`analytics?from=${from}&to=${to}&mode=${mode}`);
  const [run, setRun] = useState("mix");
  const [day, setDay] = useState(today());
  return (
    <div className="flex flex-col gap-5">
      <H right={
        <div className="flex flex-wrap items-center gap-2">
          <input type="date" className={input} value={from} onChange={(e) => setFrom(e.target.value)} />
          <input type="date" className={input} value={to} onChange={(e) => setTo(e.target.value)} />
          <select className={input} value={mode} onChange={(e) => setMode(e.target.value)}>
            {["daily", "random", "archive", "all"].map((m) => <option key={m}>{m}</option>)}
          </select>
          {[7, 30, 90].map((n) => <button key={n} className={btn} onClick={() => (setFrom(shift(today(), -(n - 1))), setTo(today()))}>{n}d</button>)}
        </div>
      }>Analytics</H>
      {err && <p className="text-red-300">{err}</p>}
      {data && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Starts" value={data.totals.starts} />
            <Stat label="Completed" value={data.totals.done} note={pct(data.totals.starts ? data.totals.done / data.totals.starts : null)} />
            <Stat label="New players" value={data.totals.new} />
            <Stat label="Returning (sum of days)" value={data.perDay.reduce((s, d) => s + d.returning, 0)} />
          </div>
          <div className={card}>
            <div className="mb-3 text-[13px] font-semibold text-white/60">Players per day (new vs returning)</div>
            <div className="flex items-end gap-[3px]" style={{ height: 90 }}>
              {data.perDay.map((d) => {
                const max = Math.max(1, ...data.perDay.map((x) => x.players));
                return (
                  <div key={d.date} className="flex flex-1 flex-col justify-end" style={{ height: "100%" }} title={`${d.date}: ${d.players} (${d.new} new)`}>
                    <div style={{ height: `${(100 * d.returning) / max}%`, background: "#6CB8FF" }} />
                    <div style={{ height: `${(100 * d.new) / max}%`, background: "#86EFAC" }} />
                  </div>
                );
              })}
            </div>
          </div>
          <div className={`${card} overflow-x-auto`}>
            <div className="mb-3 text-[13px] font-semibold text-white/60">Per game</div>
            <table className="w-full min-w-[720px] text-[13px]">
              <thead className="text-left text-white/45"><tr><th className="py-1.5">Run</th><th>Starts</th><th>Done</th><th>Completion</th><th>Avg score</th><th>Avg min</th><th>Reached round 1–5</th><th>Score distribution</th></tr></thead>
              <tbody>
                {data.runs.filter((r) => r.starts > 0).map((r) => (
                  <tr key={r.run} className="border-t border-white/5 tnum">
                    <td className="py-1.5 font-semibold">{r.run}</td><td>{r.starts}</td><td>{r.done}</td><td>{pct(r.completion)}</td><td>{fix(r.avgTotal, 2)}</td><td>{fix(r.avgMinutes)}</td>
                    <td className="w-40"><Bars values={r.reach.map((x) => Math.round(x * 100))} height={24} color="#C4B5FD" /></td>
                    <td className="w-40"><Bars values={r.buckets} height={24} color="#FDBA74" /></td>
                  </tr>
                ))}
                {!data.runs.some((r) => r.starts) && <tr><td colSpan={8} className="py-4 text-white/40">No plays in this range yet.</td></tr>}
              </tbody>
            </table>
          </div>
          <div className={card}>
            <div className="mb-2 text-[13px] font-semibold text-white/60">Difficulty flags (official rounds, ≥ 5 players)</div>
            {data.flags?.length ? (
              <ul className="text-[13px]">{data.flags.map((f, i) => <li key={i} className="tnum">{f.date} · {f.run} · round {f.round + 1}: avg {f.avg.toFixed(2)} from {f.n} players — <b>{f.flag}</b></li>)}</ul>
            ) : <p className="text-[13px] text-white/40">Nothing unusual.</p>}
          </div>
          <div className={`${card} flex flex-wrap items-center gap-2`}>
            <span className="mr-2 text-[13px] font-semibold text-white/60">Export</span>
            <a className={btn} href={`/api/admin/export?kind=analytics&format=csv&from=${from}&to=${to}`}><Download size={14} /> Analytics CSV</a>
            <a className={btn} href={`/api/admin/export?kind=analytics&format=json&from=${from}&to=${to}`}><Download size={14} /> JSON</a>
            <span className="mx-2 h-5 w-px bg-white/10" />
            <input className={`${input} w-28`} value={run} onChange={(e) => setRun(e.target.value)} aria-label="run" />
            <input type="date" className={input} value={day} onChange={(e) => setDay(e.target.value)} />
            <a className={btn} href={`/api/admin/export?kind=answers&format=csv&run=${run}&date=${day}`}><Download size={14} /> Answers CSV</a>
            <a className={btn} href={`/api/admin/export?kind=answers&format=json&run=${run}&date=${day}`}><Download size={14} /> JSON</a>
          </div>
        </>
      )}
    </div>
  );
}

function Games() {
  const { data } = useLoad<{ games: { id: string; name: string; category: string; content: boolean; mixable: boolean; bundle: boolean; since: string }[]; health: PoolHealth[] }>("overview");
  if (!data) return <p className="text-white/40">Loading…</p>;
  const pool = new Map(data.health.map((p) => [p.game, p]));
  return (
    <div>
      <H>Games</H>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {data.games.map((g) => (
          <div key={g.id} className={card}>
            <div className="flex items-center justify-between">
              <span className="font-display text-[20px] font-bold">{g.name}</span>
              <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-white/60">{g.category}</span>
            </div>
            <div className="mt-2 text-[13px] text-white/60">
              {g.content ? `Content game · ${pool.get(g.id)?.approved ?? 0} approved items` : "Generated from the date (no content)"}
              {!g.mixable && " · not in the daily mix (board game: five rounds on one board)"}
            </div>
            <div className="mt-1 text-[12px] text-white/40">Dailies since {g.since}</div>
            <div className="mt-3 flex gap-2">
              <a className={btn} href={`/play/${g.id}`} target="_blank" rel="noreferrer">Open</a>
              <a className={btn} href={`/play/${g.id}?mode=random`} target="_blank" rel="noreferrer">Test random</a>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function ItemEditor({ item, onClose, onSaved }: { item: Item; onClose: () => void; onSaved: () => void }) {
  const [text, setText] = useState(JSON.stringify(item, null, 2));
  const [msg, setMsg] = useState<string | null>(null);
  const { data: versions } = useLoad<{ versions: Item[] }>(`versions?id=${encodeURIComponent(item.id)}`);
  const save = async () => {
    try {
      const parsed = JSON.parse(text) as Item;
      const res = await call<{ ok: boolean; errors?: string[]; warnings?: string[]; item?: Item }>("save", { method: "POST", body: { item: parsed } });
      if (!res.ok) setMsg(`Not saved: ${(res.errors ?? []).join("; ")}`);
      else {
        setMsg(`Saved as v${res.item?.v}${res.warnings?.length ? ` · ${res.warnings.join("; ")}` : ""}`);
        onSaved();
      }
    } catch (e) {
      setMsg((e as Error).message);
    }
  };
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60" onClick={onClose}>
      <div className="flex h-full w-full max-w-[720px] flex-col gap-3 overflow-y-auto bg-[#111] p-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <div className="font-mono text-[13px] text-white/70">{item.id}</div>
          <button className={btn} onClick={onClose} aria-label="Close"><X size={16} /></button>
        </div>
        {item.image && <img src={item.image.src} alt="" className="max-h-56 rounded-xl object-cover" />}
        {item.source && <a className="text-[13px] text-sky-300 underline" href={item.source.url} target="_blank" rel="noreferrer">{item.source.name} · {item.source.license}</a>}
        <textarea className="min-h-[380px] flex-1 rounded-xl border border-white/10 bg-black/50 p-3 font-mono text-[12px]" value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} />
        <div className="flex items-center gap-2">
          <button className={btnPrimary} onClick={save}>Save new version</button>
          {msg && <span className="text-[13px] text-white/70">{msg}</span>}
        </div>
        <div className="text-[12px] text-white/45">Edits never change published dailies: they keep the snapshot they were built with.</div>
        <div>
          <div className="mb-1 text-[13px] font-semibold text-white/60">Versions</div>
          {versions?.versions.map((v) => (
            <button key={v.v} className="mr-2 mb-2 rounded-lg bg-white/5 px-2 py-1 text-[12px] hover:bg-white/10" onClick={() => setText(JSON.stringify(v, null, 2))}>
              v{v.v} · {v.status} · {v.review?.by} {v.review?.at}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

const STATUS_COLOR: Record<string, string> = { approved: "bg-emerald-500/20 text-emerald-200", pending: "bg-amber-500/20 text-amber-200", flagged: "bg-red-500/20 text-red-200", rejected: "bg-white/10 text-white/50", archived: "bg-white/10 text-white/40" };

function summary(it: Item): string {
  const f = it as Record<string, unknown>;
  return String(f.question ?? f.title ?? f.label ?? f.country ?? it.id);
}

function Library({ image }: { image?: "yes" | "no" }) {
  const [type, setType] = useState("");
  const [game, setGame] = useState("");
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState<Item | null>(null);
  const path = `content?type=${type}&game=${game}&status=${status}&q=${encodeURIComponent(q)}&page=${page}${image ? `&image=${image}` : ""}`;
  const { data, reload } = useLoad<{ total: number; items: Item[]; dupes: Record<string, string[]>; counts: Record<string, number> }>(path);
  return (
    <div>
      <H right={<button className={btn} onClick={() => setOpen({ id: `fact:custom:${Date.now().toString(36)}`, v: 1, type: "fact", games: ["match"], topic: "everyday", difficulty: 3, status: "pending", addedAt: today(), source: { name: "", url: "", license: "", retrieved: today() } as Item["source"], question: "", value: 0, unit: "", precision: 1, scale: "linear" } as Item)}>+ New item</button>}>
        {image === "yes" ? "Images" : "Content library"}
      </H>
      <div className="mb-4 flex flex-wrap gap-2">
        <input className={`${input} w-64`} placeholder="Search…" value={q} onChange={(e) => (setQ(e.target.value), setPage(0))} />
        <select className={input} value={type} onChange={(e) => (setType(e.target.value), setPage(0))}><option value="">all types</option>{["fact", "event", "price", "auction", "series", "group", "distribution"].map((x) => <option key={x}>{x}</option>)}</select>
        <select className={input} value={game} onChange={(e) => (setGame(e.target.value), setPage(0))}><option value="">all games</option>{["price", "match", "when", "higher", "trend", "bars", "slice", "percent"].map((x) => <option key={x}>{x}</option>)}</select>
        <select className={input} value={status} onChange={(e) => (setStatus(e.target.value), setPage(0))}><option value="">all statuses</option>{Object.keys(STATUS_COLOR).map((x) => <option key={x}>{x}</option>)}</select>
        {data && <span className="self-center text-[13px] text-white/45">{data.total} items · {Object.entries(data.counts).map(([k, v]) => `${v} ${k}`).join(" · ")}</span>}
      </div>
      {image === "yes" ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
          {data?.items.map((it) => (
            <button key={it.id} className="overflow-hidden rounded-2xl border border-white/10 text-left" onClick={() => setOpen(it)}>
              <img src={it.image!.src} alt="" className="h-40 w-full object-cover" loading="lazy" />
              <div className="p-3 text-[12px]">
                <div className="truncate font-semibold">{summary(it)}</div>
                <div className="truncate text-white/50">{it.image!.credit} · {it.image!.license} · {it.image!.kind}</div>
              </div>
            </button>
          ))}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-white/10">
          <table className="w-full min-w-[820px] text-[13px]">
            <thead className="bg-white/[0.03] text-left text-white/45"><tr><th className="px-3 py-2">Item</th><th>Type</th><th>Games</th><th>Diff.</th><th>Status</th><th>Source</th><th>Added</th></tr></thead>
            <tbody>
              {data?.items.map((it) => (
                <tr key={it.id} className="cursor-pointer border-t border-white/5 hover:bg-white/[0.03]" onClick={() => setOpen(it)}>
                  <td className="max-w-[360px] px-3 py-2">
                    <div className="truncate">{summary(it)}</div>
                    <div className="truncate font-mono text-[11px] text-white/35">{it.id} · v{it.v}{data.dupes[it.id] ? ` · possible duplicate of ${data.dupes[it.id]!.join(", ")}` : ""}</div>
                  </td>
                  <td>{it.type}</td><td>{it.games.join(", ")}</td><td className="tnum">{it.difficulty}</td>
                  <td><span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${STATUS_COLOR[it.status]}`}>{it.status}</span></td>
                  <td className="max-w-[180px] truncate text-white/55">{it.source?.name ?? <span className="text-red-300">missing</span>}</td>
                  <td className="tnum text-white/55">{it.addedAt}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {data && data.total > 40 && (
        <div className="mt-3 flex items-center gap-2">
          <button className={btn} disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</button>
          <span className="text-[13px] text-white/50">Page {page + 1} of {Math.ceil(data.total / 40)}</span>
          <button className={btn} disabled={(page + 1) * 40 >= data.total} onClick={() => setPage(page + 1)}>Next</button>
        </div>
      )}
      {open && <ItemEditor item={open} onClose={() => setOpen(null)} onSaved={reload} />}
    </div>
  );
}

function Import() {
  const [format, setFormat] = useState<"json" | "csv">("json");
  const [text, setText] = useState("");
  const [preview, setPreview] = useState<{ preview: { row: number; id: string | null; type: string | null; status: string | null; errors: string[]; warnings: string[]; duplicateOf: string | null; valid: boolean }[]; valid: number; total: number } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const { data: history, reload } = useLoad<{ imports: { id: string; at: number; format: string; total: number; saved: number; skipped: number }[] }>("imports");
  const run = async (commit: boolean) => {
    setMsg(null);
    try {
      const res = await call<{ ok: boolean; error?: string; preview?: never; import?: { saved: number; skipped: number } }>("import", { method: "POST", body: { format, text, commit } });
      if (!res.ok) return setMsg(res.error ?? "failed");
      if (commit) {
        setMsg(`Saved ${res.import?.saved} items (${res.import?.skipped} skipped). New items wait in the review queue.`);
        setPreview(null);
        reload();
      } else setPreview(res as never);
    } catch (e) {
      setMsg((e as Error).message);
    }
  };
  return (
    <div className="flex flex-col gap-4">
      <H>Import</H>
      <div className={`${card} text-[13px] leading-relaxed text-white/65`}>
        JSON: an array of items in the content model. CSV: one row per item with columns <code>id, type, games</code> (separated by |), <code>topic, difficulty, status</code>, the type&apos;s fields (e.g. <code>question, value, unit, precision</code>) and <code>source_name, source_url, source_license, source_retrieved</code>. Items without a complete source stay pending and can never be approved. Imports never overwrite: an existing id gets a new version.
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {(["json", "csv"] as const).map((f) => <button key={f} className={format === f ? btnPrimary : btn} onClick={() => setFormat(f)}>{f.toUpperCase()}</button>)}
        <label className={btn}><Upload size={14} /> Load file<input type="file" accept=".json,.csv,text/csv,application/json" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) { setText(await f.text()); setFormat(f.name.endsWith(".csv") ? "csv" : "json"); } }} /></label>
      </div>
      <textarea className="min-h-[220px] rounded-xl border border-white/10 bg-black/50 p-3 font-mono text-[12px]" value={text} onChange={(e) => setText(e.target.value)} placeholder={format === "json" ? '[{"id": "fact:…", "type": "fact", …}]' : "id,type,games,topic,difficulty,question,value,unit,precision,source_name,source_url,source_license"} />
      <div className="flex items-center gap-2">
        <button className={btn} onClick={() => run(false)} disabled={!text.trim()}>Validate &amp; preview</button>
        <button className={btnPrimary} onClick={() => run(true)} disabled={!preview || preview.valid === 0}>Import {preview?.valid ?? 0} valid items</button>
        {msg && <span className="text-[13px] text-white/70">{msg}</span>}
      </div>
      {preview && (
        <div className="overflow-x-auto rounded-2xl border border-white/10">
          <table className="w-full text-[12px]">
            <thead className="bg-white/[0.03] text-left text-white/45"><tr><th className="px-3 py-2">Row</th><th>Id</th><th>Type</th><th>Status</th><th>Result</th></tr></thead>
            <tbody>
              {preview.preview.map((r) => (
                <tr key={r.row} className="border-t border-white/5 align-top">
                  <td className="px-3 py-1.5 tnum">{r.row}</td><td className="font-mono">{r.id}</td><td>{r.type}</td><td>{r.status}</td>
                  <td className="py-1.5">
                    {r.valid && !r.duplicateOf ? <span className="text-emerald-300">ok</span> : null}
                    {r.duplicateOf && <div className="text-amber-300">duplicate of {r.duplicateOf}</div>}
                    {r.errors.map((e) => <div key={e} className="text-red-300">{e}</div>)}
                    {r.warnings.map((e) => <div key={e} className="text-white/50">{e}</div>)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className={card}>
        <div className="mb-2 text-[13px] font-semibold text-white/60">Import history</div>
        {history?.imports.length ? history.imports.map((h) => <div key={h.id} className="text-[13px] tnum">{new Date(h.at).toLocaleString()} · {h.format} · {h.saved} saved · {h.skipped} skipped · <span className="font-mono text-white/40">{h.id}</span></div>) : <p className="text-[13px] text-white/40">No imports yet.</p>}
      </div>
    </div>
  );
}

function Review() {
  const [filter, setFilter] = useState("pending");
  const [skip, setSkip] = useState<string[]>([]);
  const { data, reload } = useLoad<{ total: number; items: Item[] }>(`content?status=${filter}&size=100`);
  const [editing, setEditing] = useState<Item | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const queue = useMemo(() => (data?.items ?? []).filter((x) => !skip.includes(x.id)), [data, skip]);
  const cur = queue[0];
  const act = useCallback(async (status: string) => {
    if (!cur) return;
    const res = await call<{ done: string[]; refused: { id: string; reason: string }[] }>("review", { method: "POST", body: { ids: [cur.id], status } });
    setMsg(res.refused.length ? `Refused: ${res.refused[0]!.reason}` : `${cur.id} → ${status}`);
    if (!res.refused.length) reload();
  }, [cur, reload]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (editing || (e.target as HTMLElement).closest("input,textarea,select")) return;
      const k = e.key.toLowerCase();
      if (k === "a") void act("approved");
      if (k === "r") void act("rejected");
      if (k === "f") void act("flagged");
      if (k === "s" && cur) setSkip((s) => [...s, cur.id]);
      if (k === "e" && cur) setEditing(cur);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [act, cur, editing]);
  return (
    <div>
      <H right={<select className={input} value={filter} onChange={(e) => (setFilter(e.target.value), setSkip([]))}><option value="pending">pending</option><option value="flagged">flagged</option></select>}>Review queue</H>
      <p className="mb-4 text-[13px] text-white/50">Keyboard: <b>A</b> approve · <b>E</b> edit · <b>R</b> reject · <b>S</b> skip · <b>F</b> flag. Approval needs a complete source; approved items only reach dailies from today on.</p>
      {msg && <p className="mb-3 text-[13px] text-white/70">{msg}</p>}
      {!cur ? <div className={card}>Queue is empty.</div> : (
        <div className={card}>
          <div className="text-[12px] text-white/45">{queue.length} in queue · {cur.type} · {cur.games.join(", ")} · difficulty {cur.difficulty}</div>
          <div className="mt-2 font-display text-[22px] font-bold leading-tight">{summary(cur)}</div>
          {cur.image && <img src={cur.image.src} alt="" className="mt-3 max-h-64 rounded-xl object-cover" />}
          <pre className="mt-3 max-h-72 overflow-auto rounded-xl bg-black/40 p-3 text-[12px] text-white/75">{JSON.stringify(Object.fromEntries(Object.entries(cur).filter(([k]) => !["id", "type", "games", "review", "source", "image"].includes(k))), null, 2)}</pre>
          {cur.source?.url ? <a className="mt-2 inline-block text-[13px] text-sky-300 underline" href={cur.source.url} target="_blank" rel="noreferrer">Check source: {cur.source.name} · {cur.source.license}</a> : <p className="mt-2 text-[13px] text-red-300">No source: cannot be approved.</p>}
          <div className="mt-4 flex flex-wrap gap-2">
            <button className={btnPrimary} onClick={() => act("approved")}><Check size={14} /> Approve (A)</button>
            <button className={btn} onClick={() => setEditing(cur)}>Edit (E)</button>
            <button className={btn} onClick={() => act("rejected")}>Reject (R)</button>
            <button className={btn} onClick={() => setSkip((s) => [...s, cur.id])}>Skip (S)</button>
            <button className={btn} onClick={() => act("flagged")}>Flag (F)</button>
          </div>
        </div>
      )}
      {editing && <ItemEditor item={editing} onClose={() => setEditing(null)} onSaved={reload} />}
    </div>
  );
}

const STATUS_BG: Record<string, string> = { published: "#22c55e", prepared: "#60a5fa", missing: "#f59e0b", generated: "rgba(255,255,255,0.18)", "not-launched": "transparent" };

function CalendarView() {
  const [from, setFrom] = useState(shift(today(), -3));
  const [days, setDays] = useState(7);
  const { data, reload } = useLoad<{ today: string; days: { date: string; runs: Record<string, { status: string; refs?: number; salt?: number }> }[] }>(`calendar?from=${from}&days=${days}`);
  const [sel, setSel] = useState<{ date: string; run: string } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const runs = data ? Object.keys(data.days[0]?.runs ?? {}) : [];
  const op = async (o: "prepare" | "recompose") => {
    if (!sel) return;
    const res = await call<{ ok: boolean; error?: string }>("calendar", { method: "POST", body: { ...sel, op: o } });
    setMsg(res.ok ? `${o} done for ${sel.run} ${sel.date}` : res.error ?? "failed");
    reload();
  };
  const week = async () => {
    const res = await call<{ results: { ok: boolean; run: string; date: string; error?: string }[] }>("prepare-week", { method: "POST", body: {} });
    const bad = res.results.filter((r) => !r.ok);
    setMsg(bad.length ? `${bad.length} could not be built: ${bad.slice(0, 4).map((b) => `${b.run} ${b.date} (${b.error})`).join(", ")}` : `Next ${res.results.length ? new Set(res.results.map((r) => r.date)).size : 0} days planned.`);
    reload();
  };
  return (
    <div>
      <H right={
        <div className="flex flex-wrap gap-2">
          <button className={btn} onClick={() => setFrom(shift(from, -days))}>←</button>
          <input type="date" className={input} value={from} onChange={(e) => setFrom(e.target.value)} />
          <button className={btn} onClick={() => setFrom(shift(from, days))}>→</button>
          {[7, 30].map((n) => <button key={n} className={days === n ? btnPrimary : btn} onClick={() => setDays(n)}>{n} days</button>)}
          <button className={btn} onClick={week}><RefreshCw size={14} /> Plan next 30 days</button>
        </div>
      }>Daily calendar</H>
      <div className="mb-3 flex flex-wrap gap-3 text-[12px] text-white/60">
        {Object.entries(STATUS_BG).map(([k, c]) => <span key={k} className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-sm border border-white/20" style={{ background: c }} />{k}</span>)}
      </div>
      {data && (
        <div className="overflow-x-auto rounded-2xl border border-white/10">
          <table className="text-[12px]">
            <thead><tr><th className="sticky left-0 bg-[#0b0b0b] px-3 py-2 text-left text-white/45">Run</th>{data.days.map((d) => <th key={d.date} className={`px-1 py-2 text-white/45 ${d.date === data.today ? "text-white" : ""}`}>{d.date.slice(5)}</th>)}</tr></thead>
            <tbody>
              {runs.map((run) => (
                <tr key={run}>
                  <td className="sticky left-0 bg-[#0b0b0b] px-3 py-1 font-semibold">{run}</td>
                  {data.days.map((d) => {
                    const s = d.runs[run]!;
                    const active = sel?.date === d.date && sel.run === run;
                    return (
                      <td key={d.date} className="px-1 py-1">
                        <button className={`h-6 w-full min-w-[34px] rounded ${active ? "ring-2 ring-white" : ""}`} style={{ background: STATUS_BG[s.status] }} title={`${run} ${d.date}: ${s.status}${s.salt ? ` (recomposed ×${s.salt})` : ""}`} onClick={() => setSel({ date: d.date, run })} />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {sel && data && (
        <div className={`${card} mt-4`}>
          <div className="font-semibold">{sel.run} · {sel.date} · {data.days.find((d) => d.date === sel.date)?.runs[sel.run]?.status}</div>
          <div className="mt-3 flex gap-2">
            <button className={btn} onClick={() => op("prepare")}>Prepare</button>
            <button className={btn} disabled={sel.date <= data.today} onClick={() => op("recompose")}>Recompose (future, unplayed only)</button>
          </div>
          <DailyDetail date={sel.date} run={sel.run} />
        </div>
      )}
      {msg && <p className="mt-3 text-[13px] text-white/70">{msg}</p>}
    </div>
  );
}

function DailyDetail({ date, run }: { date: string; run: string }) {
  const { data } = useLoad<{ manifest: { rounds?: { gameId: string; challenge: unknown }[]; refs?: string[] } | null; stats: Record<string, string>[]; final: Record<string, string> }>(`daily?date=${date}&run=${run}`);
  if (!data) return null;
  return (
    <div className="mt-4 text-[13px]">
      <div className="text-white/50">Players: {data.final.n ?? 0}{data.final.n ? ` · avg ${(Number(data.final.total) / Number(data.final.n)).toFixed(2)}` : ""}</div>
      <div className="mt-2 grid gap-2 md:grid-cols-5">
        {data.stats.map((s, i) => (
          <div key={i} className="rounded-xl bg-black/30 p-2">
            <div className="text-white/45">Round {i + 1} · {data.manifest?.rounds?.[i]?.gameId ?? ""}</div>
            <div className="tnum">{s.n ?? 0} answers{s.n ? ` · avg ${(Number(s.score) / Number(s.n)).toFixed(2)}` : ""}</div>
          </div>
        ))}
      </div>
      {data.manifest?.refs && <div className="mt-2 break-all font-mono text-[11px] text-white/35">{data.manifest.refs.join(" · ")}</div>}
    </div>
  );
}

function Players() {
  const { data } = useLoad<{ total: number; active: { date: string; players: number }[] }>("players");
  const [pid, setPid] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const del = async () => {
    if (!window.confirm(`Delete all data of player ${pid}? This cannot be undone.`)) return;
    const res = await call<{ ok: boolean; days?: number; error?: string }>("player-delete", { method: "POST", body: { pid } });
    setMsg(res.ok ? `Deleted (${res.days} days of results).` : res.error ?? "failed");
  };
  return (
    <div className="flex flex-col gap-4">
      <H>Players</H>
      <p className="text-[13px] text-white/55">Players are pseudonymous browser ids. No emails, IP addresses or device fingerprints are stored.</p>
      {data && (
        <>
          <Stat label="Players seen" value={data.total} />
          <div className={card}>
            <div className="mb-3 text-[13px] font-semibold text-white/60">Active per day, last 30 days</div>
            <Bars values={data.active.map((d) => d.players)} labels={data.active.map((d) => d.date)} />
          </div>
        </>
      )}
      <div className={card}>
        <div className="mb-2 text-[13px] font-semibold text-white/60">Delete a player&apos;s data</div>
        <p className="mb-3 text-[12px] text-white/45">Players can do this themselves on the privacy page. Use this when someone sends you their player id.</p>
        <div className="flex gap-2">
          <input className={`${input} w-80 font-mono`} value={pid} onChange={(e) => setPid(e.target.value.trim())} placeholder="player id" />
          <button className={btn} disabled={pid.length < 8} onClick={del}>Delete</button>
        </div>
        {msg && <p className="mt-2 text-[13px] text-white/70">{msg}</p>}
      </div>
    </div>
  );
}

type FeedbackItem = { id: string; at: number; kind: string; text: string; contact?: string; status: "new" | "read" | "done"; from: string };

function FeedbackView() {
  const { data, reload } = useLoad<{ items: FeedbackItem[] }>("feedback");
  const [filter, setFilter] = useState<"open" | "all" | "done">("open");
  const [kind, setKind] = useState("");
  const items = (data?.items ?? []).filter((f) => (filter === "open" ? f.status !== "done" : filter === "done" ? f.status === "done" : true) && (!kind || f.kind === kind));
  const setStatus = async (id: string, status: FeedbackItem["status"]) => {
    await call("feedback-status", { method: "POST", body: { id, status } });
    reload();
  };
  const del = async (id: string) => {
    if (!window.confirm("Delete this message?")) return;
    await call("feedback-delete", { method: "POST", body: { id } });
    reload();
  };
  const counts = (data?.items ?? []).reduce<Record<string, number>>((a, f) => ((a[f.status] = (a[f.status] ?? 0) + 1), a), {});
  return (
    <div className="flex flex-col gap-4">
      <H right={<button className={btn} onClick={reload}><RefreshCw size={14} /> Refresh</button>}>Feedback & suggestions</H>
      <div className="flex flex-wrap gap-3">
        <Stat label="New" value={counts.new ?? 0} />
        <Stat label="Read" value={counts.read ?? 0} />
        <Stat label="Done" value={counts.done ?? 0} />
      </div>
      <div className="flex flex-wrap gap-2">
        <select className={input} value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)}>
          <option value="open">open</option>
          <option value="all">all</option>
          <option value="done">done</option>
        </select>
        <select className={input} value={kind} onChange={(e) => setKind(e.target.value)}>
          <option value="">all kinds</option>
          {["idea", "game", "bug", "other"].map((k) => <option key={k}>{k}</option>)}
        </select>
      </div>
      {!data && <p className="text-white/40">Loading…</p>}
      {data && !items.length && <p className="text-white/40">Nothing here.</p>}
      <div className="flex flex-col gap-2">
        {items.map((f) => (
          <div key={f.id} className={`${card} ${f.status === "new" ? "ring-1 ring-sky-400/40" : ""}`}>
            <div className="mb-2 flex flex-wrap items-center gap-2 text-[12px] text-white/50">
              <span className="rounded-full bg-white/10 px-2 py-0.5 font-semibold uppercase tracking-wider text-white/70">{f.kind}</span>
              <span>{new Date(f.at).toISOString().slice(0, 16).replace("T", " ")} UTC</span>
              <span className="font-mono">#{f.from}</span>
              <span className={f.status === "new" ? "text-sky-300" : f.status === "done" ? "text-emerald-300" : ""}>{f.status}</span>
            </div>
            <p className="whitespace-pre-wrap text-[14px] leading-relaxed text-white/90">{f.text}</p>
            {f.contact && <p className="mt-2 text-[13px] text-white/60">Contact: {f.contact}</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              {f.status !== "read" && <button className={btn} onClick={() => setStatus(f.id, "read")}>Mark read</button>}
              {f.status !== "done" && <button className={btn} onClick={() => setStatus(f.id, "done")}><Check size={14} /> Done</button>}
              {f.status === "done" && <button className={btn} onClick={() => setStatus(f.id, "new")}>Reopen</button>}
              <button className={btn} onClick={() => del(f.id)}><X size={14} /> Delete</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Health() {
  const { data } = useLoad<{ today: string; pools: PoolHealth[]; persistent: boolean; namespace: string; adminConfigured: boolean }>("health");
  if (!data) return <p className="text-white/40">Loading…</p>;
  const ok = (b: boolean, t: string, f: string) => <span className={b ? "text-emerald-300" : "text-amber-300"}>{b ? t : f}</span>;
  return (
    <div className="flex flex-col gap-4">
      <H>System health</H>
      <div className={`${card} grid gap-2 text-[14px]`}>
        <div>Storage: {ok(data.persistent, "Upstash Redis (persistent)", "in-memory (development only, resets on restart)")}</div>
        <div>Key namespace: <code>{data.namespace}</code> {data.namespace.startsWith("pv:") ? "(preview, separate from production)" : ""}</div>
        <div>Admin password: {ok(data.adminConfigured, "configured (scrypt hash)", "not configured")}</div>
        <div>Server date (UTC): {data.today}</div>
      </div>
      <div className={card}><PoolTable pools={data.pools} /></div>
    </div>
  );
}

function SettingsView() {
  const { data, reload } = useLoad<{ settings: Record<string, string> }>("settings");
  const [warn, setWarn] = useState("");
  const [note, setNote] = useState("");
  useEffect(() => {
    if (data) {
      setWarn(data.settings.warnDays ?? "45");
      setNote(data.settings.note ?? "");
    }
  }, [data]);
  const save = async () => {
    await call("settings", { method: "POST", body: { settings: { warnDays: Number(warn), note } } });
    reload();
  };
  return (
    <div className="flex max-w-xl flex-col gap-4">
      <H>Settings</H>
      <label className="flex flex-col gap-1 text-[13px]">Warn when a pool has fewer fresh days than<input className={input} type="number" min={1} max={365} value={warn} onChange={(e) => setWarn(e.target.value)} /></label>
      <label className="flex flex-col gap-1 text-[13px]">Internal note (only visible here)<textarea className="min-h-[100px] rounded-xl border border-white/10 bg-black/40 p-3 text-[13px]" value={note} onChange={(e) => setNote(e.target.value)} /></label>
      <div><button className={btnPrimary} onClick={save}>Save</button></div>
      <div className={`${card} text-[13px] text-white/55`}>Community thresholds, cooldowns and game rules live in code (see README) so that every change is reviewed and versioned.</div>
    </div>
  );
}

/* ------------------------------------------------------------------ geography */

type GeoCov = import("@/server/admin/geo").GeoCoverage;

function GeoView() {
  const { data } = useLoad<GeoCov>("geo");
  if (!data) return <div className="shimmer h-40 rounded-2xl" />;
  const c = data.countries;
  return (
    <div className="flex flex-col gap-4">
      <H>Geography content</H>
      <div className="flex flex-wrap gap-3">
        <Stat label="Countries (core)" value={c.core} />
        <Stat label="Territories (extra)" value={c.extra} />
        <Stat label="Outlines" value={c.withShape} />
        <Stat label="Flags" value={c.withFlag} />
        <Stat label="Drawable to scale" value={c.drawableOutline} />
        <Stat label="With population" value={c.withPopulation} />
        <Stat label="With capital" value={c.withCapital} />
        <Stat label="With land borders" value={c.withNeighbours} />
      </div>
      {data.missing.length > 0 && <div className={`${card} text-[13px] text-amber-200`}>Missing: {data.missing.join(" · ")}</div>}
      <div className={card}>
        <div className="mb-2 text-[13px] font-semibold text-white/60">Tasks per game</div>
        <ul className="grid gap-1 text-[13px]">{Object.entries(data.tasks).map(([g, v]) => <li key={g}><b className="inline-block w-20">{g}</b>{v}</li>)}</ul>
        <div className="mt-3 text-[13px] text-white/55">Country rounds possible: {Object.entries(data.roundKinds).map(([k, n]) => `${k} ${n}`).join(" · ")}</div>
        <div className="mt-1 text-[13px] text-white/55">Flags never shown together: {data.lookAlikeFlags.join(", ")}</div>
      </div>
      <div className={card}>
        <div className="mb-2 text-[13px] font-semibold text-white/60">Statistics (countries with data, of {c.core})</div>
        <table className="w-full text-[13px]"><tbody>
          {data.indicators.map((i) => <tr key={i.key} className="border-t border-white/5"><td className="py-1">{i.label}</td><td className="text-white/50">{i.unit}</td><td className="tnum">{i.year ?? "–"}</td><td className="text-right tnum">{i.countries}</td><td className="pl-3 text-white/40">{i.source}</td></tr>)}
          {data.series.map((i) => <tr key={i.key} className="border-t border-white/5"><td className="py-1">{i.label} (series)</td><td /><td className="tnum">{i.years}</td><td className="text-right tnum">{i.countries}</td><td /></tr>)}
          {data.mixes.map((i) => <tr key={i.key} className="border-t border-white/5"><td className="py-1">{i.label} (mix)</td><td /><td className="tnum">{i.year}</td><td className="text-right tnum">{i.countries}</td><td /></tr>)}
        </tbody></table>
      </div>
      <div className={card}>
        <div className="mb-2 text-[13px] font-semibold text-white/60">Country of the day, next 14 days</div>
        <ul className="grid gap-1 text-[13px]">{data.rotation.map((r) => <li key={r.date} className="flex gap-3"><span className="w-24 tnum text-white/50">{r.date}</span><img src={`/flags/${r.cc}.svg`} alt="" className="h-4" /><b className="w-40">{r.name}</b><span className="text-white/50">{r.kinds.join(" · ")}</span></li>)}</ul>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ shell */

const SECTIONS = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "analytics", label: "Analytics", icon: BarChart3 },
  { id: "games", label: "Games", icon: Gamepad2 },
  { id: "library", label: "Content library", icon: Database },
  { id: "import", label: "Import", icon: Upload },
  { id: "review", label: "Review queue", icon: Check },
  { id: "calendar", label: "Daily calendar", icon: CalendarDays },
  { id: "geo", label: "Geography content", icon: Globe2 },
  { id: "images", label: "Images", icon: ImageIcon },
  { id: "feedback", label: "Feedback", icon: MessageSquare },
  { id: "players", label: "Players", icon: Users },
  { id: "health", label: "System health", icon: ShieldCheck },
  { id: "settings", label: "Settings", icon: Settings },
] as const;

function Login({ configured, onDone }: { configured: boolean; onDone: () => void }) {
  const [pw, setPw] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const res = await fetch("/api/admin/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password: pw }) });
      const body = (await res.json()) as { csrf?: string; error?: string };
      if (!res.ok) setErr(body.error === "rate_limited" ? "Too many attempts. Try again later." : body.error === "not_configured" ? "Admin is not configured." : "Wrong password.");
      else {
        CSRF = body.csrf ?? "";
        onDone();
      }
    } finally {
      setBusy(false);
      setPw("");
    }
  };
  return (
    <div className="grid min-h-[100dvh] place-items-center p-6">
      <form onSubmit={submit} className="w-full max-w-sm rounded-3xl border border-white/10 bg-white/[0.03] p-7">
        <div className="font-display text-[28px] font-bold tracking-[-0.04em]">Content Studio</div>
        {configured ? (
          <>
            <input type="password" autoComplete="current-password" className={`${input} mt-6 h-11 w-full`} placeholder="Password" value={pw} onChange={(e) => setPw(e.target.value)} autoFocus />
            <button className={`${btnPrimary} mt-3 h-11 w-full justify-center`} disabled={busy || !pw}>Sign in</button>
            {err && <p className="mt-3 text-[13px] text-red-300">{err}</p>}
          </>
        ) : (
          <p className="mt-4 text-[14px] leading-relaxed text-white/65">Not configured. Run <code>npm run admin:setup</code> and set <code>ADMIN_PASSWORD_HASH</code> in the environment, then redeploy.</p>
        )}
      </form>
    </div>
  );
}

export function Studio() {
  const [session, setSession] = useState<{ configured: boolean; authenticated: boolean; csrf: string | null; persistent: boolean; namespace: string } | null>(null);
  const [section, setSection] = useState<(typeof SECTIONS)[number]["id"]>("overview");
  const load = useCallback(async () => {
    const s = await call<NonNullable<typeof session>>("session");
    CSRF = s.csrf ?? "";
    setSession(s);
  }, []);
  useEffect(() => {
    void load();
    const h = window.location.hash.slice(1);
    if (SECTIONS.some((s) => s.id === h)) setSection(h as typeof section);
  }, [load]);
  if (!session) return <div className="grid min-h-[100dvh] place-items-center text-white/40">…</div>;
  if (!session.authenticated) return <Login configured={session.configured} onDone={load} />;
  const go = (id: typeof section) => {
    setSection(id);
    history.replaceState(null, "", `#${id}`);
  };
  const logout = async () => {
    await call("logout", { method: "POST", body: {} });
    CSRF = "";
    void load();
  };
  return (
    <div className="flex min-h-[100dvh] flex-col md:flex-row">
      <aside className="border-b border-white/10 p-4 md:sticky md:top-0 md:h-[100dvh] md:w-60 md:shrink-0 md:border-b-0 md:border-r">
        <div className="mb-4 px-2 font-display text-[20px] font-bold tracking-[-0.03em]">knack studio</div>
        {!session.persistent && <div className="mb-3 rounded-xl bg-amber-500/15 px-3 py-2 text-[12px] text-amber-200">In-memory store: data resets on restart.</div>}
        <nav className="flex gap-1 overflow-x-auto md:flex-col">
          {SECTIONS.map(({ id, label, icon: Icon }) => (
            <button key={id} onClick={() => go(id)} className={`flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[14px] font-medium ${section === id ? "bg-white text-black" : "text-white/70 hover:bg-white/10"}`}>
              <Icon size={16} /> {label}
            </button>
          ))}
        </nav>
        <button className="mt-4 flex items-center gap-2 px-3 py-2 text-[13px] text-white/50 hover:text-white" onClick={logout}><LogOut size={15} /> Sign out</button>
      </aside>
      <main className="min-w-0 flex-1 p-5 md:p-8">
        {section === "overview" && <Overview />}
        {section === "analytics" && <AnalyticsView />}
        {section === "games" && <Games />}
        {section === "library" && <Library />}
        {section === "import" && <Import />}
        {section === "review" && <Review />}
        {section === "calendar" && <CalendarView />}
        {section === "images" && <Library image="yes" />}
        {section === "feedback" && <FeedbackView />}
        {section === "geo" && <GeoView />}
        {section === "players" && <Players />}
        {section === "health" && <Health />}
        {section === "settings" && <SettingsView />}
      </main>
    </div>
  );
}
