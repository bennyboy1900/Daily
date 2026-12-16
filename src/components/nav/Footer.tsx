"use client";

import Link from "next/link";
import { useApp } from "@/components/providers/AppProviders";
import { BRAND } from "@/lib/brand";
import { t } from "@/i18n";

export function Footer() {
  const { me } = useApp();
  return (
    <footer className="mx-auto mt-20 w-full max-w-[1240px] px-5 pb-10 text-[13px] leading-relaxed text-[var(--ink-3)] sm:px-8" style={{ paddingBottom: "max(40px, env(safe-area-inset-bottom))" }}>
      <div className="flex flex-col gap-2 border-t border-[var(--line)] pt-6 sm:flex-row sm:justify-between">
        <span className="font-display text-[15px] font-bold tracking-tight text-[var(--ink-2)]">{BRAND.name}</span>
        <span className="max-w-[70ch]">{t.home.footer}</span>
      </div>
      <nav className="mt-4 flex flex-wrap gap-x-5 gap-y-1" aria-label="Footer">
        <Link href="/privacy" className="hover:text-[var(--ink)]">Privacy &amp; your data</Link>
        <Link href="/privacy#sources" className="hover:text-[var(--ink)]">Sources &amp; licenses</Link>
        <Link href="/admin" className="opacity-50 hover:text-[var(--ink)] hover:opacity-100" rel="nofollow">Studio</Link>
      </nav>
      {me && !me.persistent && <p className="mt-3 font-medium text-[#C2410C]">{t.home.devMode}</p>}
    </footer>
  );
}
