import Link from "next/link";
import { BRAND } from "@/lib/brand";

export function LogoMark({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <circle cx="16" cy="16" r="11.5" fill="none" stroke="currentColor" strokeWidth="3.4" />
      <circle cx="19.6" cy="12.6" r="4" fill="#FFC93C" />
    </svg>
  );
}

export function Logo({ href = "/", className = "" }: { href?: string; className?: string }) {
  return (
    <Link href={href} className={`inline-flex items-center gap-2 ${className}`} aria-label={`${BRAND.name} home`}>
      <LogoMark />
      <span className="font-display text-[23px] font-bold tracking-[-0.045em]">{BRAND.name}</span>
    </Link>
  );
}
