"use client";

import { ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { canGoBack } from "@/lib/nav-history";

/**
 * Back to wherever the player came from inside the site; home when the page was
 * opened directly (a shared link, a new tab).
 */
export function BackLink({ label = "Back", className = "" }: { label?: string; className?: string }) {
  const router = useRouter();
  const back = () => {
    if (canGoBack()) router.back();
    else router.push("/");
  };
  return (
    <button type="button" onClick={back} className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full pr-3 text-[15px] font-semibold text-[var(--ink-2)] transition-colors hover:text-[var(--ink)] ${className}`}>
      <ArrowLeft size={18} aria-hidden />
      {label ? label : <span className="sr-only">Back</span>}
    </button>
  );
}
