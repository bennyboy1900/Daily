"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Check } from "@/components/icons/Check";
import { GameIcon } from "@/components/icons/GameIcon";
import { useApp } from "@/components/providers/AppProviders";
import { GAMES } from "@/games/meta";
import { PREVIEWS } from "@/games/previews";
import type { GameId } from "@/games/types";
import { t } from "@/i18n";
import { PreviewStack } from "./PreviewStack";

export function MixCard({ games }: { games: GameId[] }) {
  const { me } = useApp();
  const [active, setActive] = useState(false);
  const [shift, setShift] = useState(0);
  const panels = useMemo(() => {
    const [a, b, c] = games;
    return [
      PREVIEWS[a ?? "color"](GAMES[a ?? "color"].accent)[0],
      PREVIEWS[b ?? "pattern"](GAMES[b ?? "pattern"].accent)[0],
      PREVIEWS[c ?? "dots"](GAMES[c ?? "dots"].accent)[0],
    ];
  }, [games]);
  const done = me?.results.mix;
  const activate = () => {
    if (!active) {
      setActive(true);
      setShift((s) => s + 1);
    }
  };

  return (
    <section
      className="game-card grid min-h-[460px] grid-cols-1 overflow-hidden md:min-h-[440px] md:grid-cols-[1.05fr_1fr]"
      data-active={active}
      style={{ ["--glow" as string]: "#8B7CFF" }}
      onPointerEnter={(e) => e.pointerType === "mouse" && activate()}
      onPointerLeave={(e) => e.pointerType === "mouse" && setActive(false)}
      onPointerDown={(e) => e.pointerType !== "mouse" && activate()}
    >
      <div className="card-glow" style={{ background: "radial-gradient(40% 50% at 70% 50%, #FF5470 0%, transparent 70%), radial-gradient(40% 50% at 30% 50%, #3DA9FC 0%, transparent 70%)" }} />
      <div className="relative z-10 flex flex-col justify-center p-8 sm:p-12">
        <div className="flex items-center gap-4">
          <GameIcon id="mix" size={60} />
          <h2 className="title-lg !text-[clamp(40px,6vw,58px)]">{t.home.mixTitle}</h2>
        </div>
        <p className="mt-6 font-display text-[22px] font-semibold tracking-[-0.02em] text-white">{t.home.mixKicker}</p>
        <p className="mt-1.5 max-w-[34ch] text-[17px] leading-relaxed text-[var(--on-card-2)]">{t.home.mixBody}</p>
        <div className="mt-6 flex items-center gap-2" aria-label="Today's mix">
          {games.map((g, i) => (
            <span key={g} className="transition-transform duration-500" style={{ transform: active ? `translateY(${i % 2 ? -3 : 3}px) rotate(${(i - 2) * 4}deg)` : undefined, transitionDelay: `${i * 30}ms` }}>
              <GameIcon id={g} size={34} />
            </span>
          ))}
        </div>
        <div className="mt-8 flex flex-wrap items-center gap-3">
          {done ? (
            <Link href="/play/mix" className="btn" data-active={active}>
              <Check size={16} color="#111" /> {t.home.mixDone} · <span className="tnum">{done.total.toFixed(2)}</span>
            </Link>
          ) : (
            <Link href="/play/mix" className="btn" data-active={active}>
              {t.home.mixPlay}
              <ArrowRight className="arrow" size={18} strokeWidth={2.4} />
            </Link>
          )}
        </div>
      </div>
      <div className="pointer-events-none relative hidden h-full md:block">
        <div className="absolute -bottom-[70px] left-[6%]">
          <PreviewStack panels={panels} shift={shift} active={active} scale={1.18} />
        </div>
      </div>
      <div className="pointer-events-none relative -mt-6 h-[230px] md:hidden">
        <div className="absolute -bottom-[90px] left-8">
          <PreviewStack panels={panels} shift={shift} active={active} />
        </div>
      </div>
    </section>
  );
}
