/** Chrome shared by every preview mini panel: label row and optional round button. */
/**
 * Frame of a preview panel. Previews show only the game's main element: no round
 * counter, no brand, no buttons (the old props are accepted and ignored).
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function MiniChrome({ children, bg }: { label?: string; brand?: boolean; dark?: boolean; button?: "arrow" | "check" | null; children?: React.ReactNode; bg?: string }) {
  return (
    <div className="absolute inset-0" style={{ background: bg }}>
      {/* The art is drawn for a 220 × 272 card; full-bleed views scale it as one piece (see .immersive). */}
      <div className="mini-stage">{children}</div>
    </div>
  );
}

/** Retired: previews show no score text any more (Ben, 17.12.). Kept so old callers compile. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function MiniScore(_: { value: string; line?: string; color?: string }) {
  return null;
}

/**
 * A number as a recap picture: sized to its tile (container units), so a four-digit year or
 * "7/10" never runs over the edge, with an optional small line under it (how far off).
 */
export function MiniNumber({ value, sub, color, subColor }: { value: string; sub?: string; color: string; subColor?: string }) {
  return (
    <div className="absolute inset-0 grid place-items-center p-[8%]" style={{ containerType: "inline-size" }}>
      <div className="flex w-full flex-col items-center text-center leading-none">
        <span className="font-display font-bold tracking-[-0.05em] tnum" style={{ color, fontSize: `min(${value.length > 4 ? 22 : 27}cqw, 40px)` }}>{value}</span>
        {sub && (
          <span className="mt-[6cqw] whitespace-nowrap font-semibold tnum" style={{ color: subColor ?? "rgba(255,255,255,0.55)", fontSize: "min(12cqw, 13px)" }}>
            {sub}
          </span>
        )}
      </div>
    </div>
  );
}
