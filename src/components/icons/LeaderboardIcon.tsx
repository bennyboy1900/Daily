/** Crisp podium glyph drawn on a 24px grid so it stays sharp at any size. */
export function LeaderboardIcon({ size = 24, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden shapeRendering="geometricPrecision">
      <path d="M9 9.5h6V21H9z" fill="currentColor" />
      <path d="M2.75 13.5H9V21H2.75z" fill="currentColor" opacity=".55" />
      <path d="M15 15.5h6.25V21H15z" fill="currentColor" opacity=".35" />
      <path d="M12 2.6l1.06 2.15 2.37.35-1.71 1.67.4 2.36L12 8.02l-2.12 1.11.4-2.36-1.71-1.67 2.37-.35z" fill="currentColor" />
    </svg>
  );
}
