/** Chrome shared by every preview mini panel: label row and optional round button. */
export function MiniChrome({ label, brand = true, dark = true, button, children, bg }: { label?: string; brand?: boolean; dark?: boolean; button?: "arrow" | "check" | null; children?: React.ReactNode; bg?: string }) {
  const fg = dark ? "rgba(255,255,255,0.6)" : "rgba(0,0,0,0.55)";
  return (
    <div className="absolute inset-0" style={{ background: bg }}>
      {children}
      {label && (
        <span className="absolute left-4 top-3.5 text-[12px] font-semibold tracking-wide" style={{ color: fg }}>
          {label}
        </span>
      )}
      {brand && (
        <span className="mini-brand absolute right-4 top-3.5 font-display text-[12px] font-bold tracking-tight" style={{ color: fg, opacity: 0.7 }}>
          knack
        </span>
      )}
      {button && (
        <span className="absolute bottom-3.5 right-3.5 grid h-9 w-9 place-items-center rounded-full bg-white text-black shadow-lg">
          {button === "arrow" ? (
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M3 8h10m-4-4 4 4-4 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          ) : (
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M3.5 8.5l3 3 6-7" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          )}
        </span>
      )}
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
