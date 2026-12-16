/** Chrome shared by every preview mini panel: label row and optional round button. */
/**
 * Frame of a preview panel. Previews show only the game's main element: no round
 * counter, no brand, no buttons (the old props are accepted and ignored).
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function MiniChrome({ children, bg }: { label?: string; brand?: boolean; dark?: boolean; button?: "arrow" | "check" | null; children?: React.ReactNode; bg?: string }) {
  return (
    <div className="absolute inset-0" style={{ background: bg }}>
      {children}
    </div>
  );
}

export function MiniScore({ value, line, color = "#fff" }: { value: string; line?: string; color?: string }) {
  return (
    <div className="absolute left-4 right-4 top-10" style={{ color }}>
      <div className="font-display text-[56px] font-bold leading-none tracking-[-0.05em] tnum">{value}</div>
      {line && <div className="mt-2 text-[13px] font-semibold leading-snug opacity-75">{line}</div>}
    </div>
  );
}
