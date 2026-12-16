import Link from "next/link";
import { BRAND } from "@/lib/brand";

/**
 * The knack mark: a lowercase k whose arm reaches for a spark. Dark tile, so it reads
 * the same on light and dark pages; drawn on a 32 px grid with round joins for crisp edges.
 */
export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden className="logo-mark shrink-0">
      <defs>
        <radialGradient id="knack-spark" cx="35%" cy="30%" r="75%">
          <stop offset="0" stopColor="#FFE38A" />
          <stop offset="1" stopColor="#FFB020" />
        </radialGradient>
      </defs>
      <rect x="0.5" y="0.5" width="31" height="31" rx="9.5" fill="#121212" stroke="rgba(255,255,255,0.14)" />
      <path d="M11.4 8.2v15.6" stroke="#fff" strokeWidth="3.9" strokeLinecap="round" />
      <path d="M11.4 18 18.2 11.4M13.6 16.1l6.6 7.7" stroke="#fff" strokeWidth="3.9" strokeLinecap="round" strokeLinejoin="round" />
      <circle className="logo-spark" cx="23.4" cy="8.6" r="3.1" fill="url(#knack-spark)" />
    </svg>
  );
}

export function Logo({ href = "/", className = "" }: { href?: string; className?: string }) {
  return (
    <Link href={href} className={`group inline-flex items-center gap-2.5 ${className}`} aria-label={`${BRAND.name} home`}>
      <LogoMark />
      <span className="font-display text-[24px] font-bold leading-none tracking-[-0.055em]">{BRAND.name}</span>
    </Link>
  );
}
