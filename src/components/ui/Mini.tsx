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
