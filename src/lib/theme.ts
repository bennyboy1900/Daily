/** "series:tt_stocks:tsla:…@1" → "tt_stocks:tsla"; "event:nobel:…" → "nobel". */
export function themeOfRef(ref: string): string | null {
  const parts = ref.split("@")[0]!.split(":");
  if (parts.length < 2) return null;
  return parts[1] === "tt_stocks" || parts[1] === "tt_steam" ? `${parts[1]}:${parts[2]}` : parts[1]!;
}
