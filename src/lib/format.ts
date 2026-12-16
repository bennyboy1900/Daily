/** Number formatting shared by server explanations and the client UI. */

const CURRENCY_SYMBOL: Record<string, string> = { USD: "$", EUR: "€", GBP: "£" };

/** Regional-indicator flag emoji for an ISO alpha-2 code. */
export const flagOf = (cc?: string) => (cc && /^[A-Z]{2}$/.test(cc) ? String.fromCodePoint(...[...cc].map((ch) => 0x1f1e6 + ch.charCodeAt(0) - 65)) : "");

export function currencySymbol(c: string): string {
  return CURRENCY_SYMBOL[c] ?? `${c} `;
}

/** Full money string: $232,371.83, $1.5 million for very large values. */
export function formatMoney(v: number, currency = "USD", opts: { compact?: boolean } = {}): string {
  const sym = currencySymbol(currency);
  if (opts.compact && Math.abs(v) >= 1e6) return `${sym}${compact(v)}`;
  const decimals = Math.abs(v) < 10 ? 2 : Math.abs(v) < 1000 && v % 1 !== 0 ? 2 : 0;
  return `${sym}${v.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}`;
}

/** 1.2K, 3.4M, 5.6B. */
export function compact(v: number): string {
  const a = Math.abs(v);
  const f = (x: number, u: string) => `${x >= 100 ? Math.round(x) : x >= 10 ? x.toFixed(1).replace(/\.0$/, "") : x.toFixed(2).replace(/\.?0+$/, "")}${u}`;
  const s = a >= 1e12 ? f(a / 1e12, "T") : a >= 1e9 ? f(a / 1e9, "B") : a >= 1e6 ? f(a / 1e6, "M") : a >= 1e4 ? f(a / 1e3, "K") : formatNumber(a);
  return v < 0 ? `−${s}` : s;
}

/** Thousands separators, sensible decimals. */
export function formatNumber(v: number, precision?: number): string {
  const a = Math.abs(v);
  const d = precision !== undefined ? Math.max(0, -Math.floor(Math.log10(precision) + 1e-9)) : a >= 100 ? 0 : a >= 10 ? 1 : a >= 1 ? 2 : 3;
  return v.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: Math.min(d, 3) });
}

export function formatValue(v: number, unit: string, precision?: number): string {
  if (unit === "%") return `${formatNumber(v, precision ?? 0.1)}%`;
  if (unit === "USD" || unit === "EUR" || unit === "GBP") return formatMoney(v, unit);
  return `${formatNumber(v, precision)} ${unit}`.trim();
}

/** Signed percentage difference, e.g. "+24%" / "−12%". */
export function signedPct(ratio: number): string {
  const p = Math.round((ratio - 1) * 100);
  return `${p >= 0 ? "+" : "−"}${Math.abs(p)}%`;
}
