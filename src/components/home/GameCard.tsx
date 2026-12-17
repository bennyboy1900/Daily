"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Check } from "@/components/icons/Check";
import { GameIcon } from "@/components/icons/GameIcon";
import { useApp } from "@/components/providers/AppProviders";
import { GAMES } from "@/games/meta";
import { PREVIEWS } from "@/games/previews";
import type { GameId } from "@/games/types";
import { useInView } from "@/lib/hooks/useInView";
import { t } from "@/i18n";
import { LockOverlay } from "./LockOverlay";
import { PreviewStack } from "./PreviewStack";

/**
 * Hover (mouse) or first tap (touch) activates the card and deals the preview stack.
 * A second tap, or the play button at any time, opens the game.
 */
export function GameCard({ id, index }: { id: GameId; index: number }) {
  const meta = GAMES[id];
  const router = useRouter();
  const { me } = useApp();
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, "80px");
  const [active, setActive] = useState(false);
  const [shift, setShift] = useState(0);
  const panels = useMemo(() => PREVIEWS[id](meta.accent), [id, meta.accent]);
  const result = me?.results[id];
  const locked = !!meta.locked && (me?.streak.longest ?? 0) < meta.locked.streak;
  const href = locked ? "/streak" : `/play/${id}`;

  const activate = () => {
    if (active) return;
    setActive(true);
    setShift((s) => s + 1);
  };

  // A touch-activated card deactivates when tapping elsewhere.
  useEffect(() => {
    if (!active) return;
    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" && ref.current && !ref.current.contains(e.target as Node)) setActive(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [active]);

  useEffect(() => {
    router.prefetch(href);
  }, [router, href]);

  return (
    <div
      ref={ref}
      className="game-card home-card group flex min-h-[520px] cursor-pointer flex-col p-7 sm:min-h-[560px] sm:p-9"
      data-active={active && inView}
      style={{ ["--glow" as string]: meta.glow }}
      onPointerEnter={(e) => e.pointerType === "mouse" && activate()}
      onPointerLeave={(e) => e.pointerType === "mouse" && setActive(false)}
      onFocus={activate}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setActive(false)}
      onClick={(e) => {
        if ((e.target as HTMLElement).closest("a")) return;
        if (!active) activate();
        else router.push(href);
      }}
    >
      <div className="card-glow" />
      {locked && <LockOverlay streak={meta.locked!.streak} />}
      <div className="flex min-w-0 items-center gap-4">
        <span className="home-card-icon transition-transform duration-500 [transition-timing-function:var(--ease-out)] group-data-[active=true]:-rotate-6 group-data-[active=true]:scale-105">
          <GameIcon id={id} size={56} />
        </span>
        <h3
          className="home-card-title title-lg min-w-0 truncate"
          style={{ ["--len" as string]: (meta.copy.name.length * 0.53 + 0.06).toFixed(2), ["--reserve" as string]: result ? "176px" : meta.isNew && !locked ? "calc(74px + var(--badge, 64px))" : "74px" }}
        >{meta.copy.name}</h3>
        {meta.isNew && !result && !locked && <span className="home-card-badge ml-auto rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider" style={{ background: `${meta.accent}26`, color: meta.accent }}>new</span>}
        {result && (
          <span className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-[13px] font-semibold tnum" title="Today's daily">
            <Check size={14} color={meta.accent} />
            {result.total.toFixed(2)}
          </span>
        )}
      </div>
      <p className="home-card-text mt-5 max-w-[30ch] text-[17px] leading-[1.45] text-[var(--on-card-2)]">{meta.copy.card}</p>
      <div className="mt-7">
        <Link href={href} className="btn" data-active={active} onClick={(e) => e.stopPropagation()}>
          {t.home.play(meta.copy.name)}
          <ArrowRight className="arrow" size={18} strokeWidth={2.4} />
        </Link>
      </div>
      <div className="home-card-art pointer-events-none relative mt-auto h-[250px] sm:h-[270px]">
        <div className="absolute -bottom-[86px] left-0 origin-bottom-left sm:-bottom-[96px] md:scale-[1.12] xl:scale-[1.06]" style={{ animationDelay: `${index * 40}ms` }}>
          <PreviewStack panels={panels} shift={shift} active={active} />
        </div>
      </div>
    </div>
  );
}
