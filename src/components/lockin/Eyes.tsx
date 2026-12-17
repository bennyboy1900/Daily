"use client";

/**
 * The Lock In signature: two drawn, determined eyes. Outer corners high, the top edge cut
 * down towards the nose, pupils low and inward. `glance` makes them look to the centre once.
 */
export function Eyes({ size = 48, color = "#fff", pupil = "#0b0b0c", glance = false, className = "" }: { size?: number; color?: string; pupil?: string; glance?: boolean; className?: string }) {
  return (
    <svg width={size} height={size * 0.5} viewBox="0 0 100 50" className={`lockin-eyes ${glance ? "is-glancing" : ""} ${className}`} aria-hidden focusable="false">
      <path d="M3 6 L46 22 C47 38 38 47 25 47 C11 47 3 38 3 24 Z" fill={color} />
      <path d="M97 6 L54 22 C53 38 62 47 75 47 C89 47 97 38 97 24 Z" fill={color} />
      <g className="lockin-pupils" fill={pupil}>
        <circle cx="31" cy="33" r="7.5" />
        <circle cx="69" cy="33" r="7.5" />
      </g>
    </svg>
  );
}
