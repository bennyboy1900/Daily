/* eslint-disable @next/next/no-img-element */
/**
 * A country flag from /public/flags (SVG, public domain, see /sources). The flag keeps
 * its own proportions (Nepal stays a double pennant): it is fitted, never cropped.
 */
export function Flag({ cc, size = 40, className = "", rounded = 6, shadow = true, title }: { cc: string; size?: number; className?: string; rounded?: number; shadow?: boolean; title?: string }) {
  return (
    <img
      src={`/flags/${cc.toLowerCase()}.svg`}
      alt={title ?? ""}
      draggable={false}
      className={`inline-block select-none object-contain ${className}`}
      style={{ height: size, width: "auto", maxWidth: size * 2, borderRadius: rounded, boxShadow: shadow ? "0 0 0 1px rgba(255,255,255,0.12), 0 6px 18px -8px rgba(0,0,0,0.6)" : undefined }}
    />
  );
}
