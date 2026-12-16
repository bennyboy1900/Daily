import { GAMES, MIX_META } from "@/games/meta";
import type { RunId } from "@/games/types";
import { GameGlyph } from "./GameGlyph";

export function GameIcon({ id, size = 48, className = "" }: { id: RunId; size?: number; className?: string }) {
  const accent = id === "mix" ? "#1d1d1d" : GAMES[id].accent;
  const ink = id === "mix" ? MIX_META.ink : GAMES[id].ink;
  return (
    <span
      className={`game-icon ${className}`}
      style={{ width: size, height: size, ["--accent" as string]: accent, ["--accent-ink" as string]: ink, ...(id === "mix" ? { background: "#f5f5f0" } : {}) }}
    >
      <GameGlyph id={id} size={Math.round(size * 0.56)} />
    </span>
  );
}
