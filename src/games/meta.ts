/** Lightweight, client-safe game metadata. Everything that lists games reads from here. */
import { gameCopy, type GameCopy } from "@/i18n";
import { GAME_IDS, type Category, type GameId, type RunId } from "./types";

export interface GameMeta {
  id: GameId;
  category: Category;
  accent: string;
  /** Readable foreground on the accent. */
  ink: string;
  /** Softer companion tone for glows and gradients. */
  glow: string;
  copy: GameCopy;
  /** Can this game appear in the daily mix? */
  mixable: boolean;
}

export const GAMES: Record<GameId, GameMeta> = {
  color: { id: "color", category: "basic", accent: "#FF5470", ink: "#2A0710", glow: "#FF8A5B", copy: gameCopy.color, mixable: true },
  time: { id: "time", category: "basic", accent: "#8B7CFF", ink: "#140F3A", glow: "#B08CFF", copy: gameCopy.time, mixable: true },
  pattern: { id: "pattern", category: "basic", accent: "#FFC93C", ink: "#2E2200", glow: "#FF9F43", copy: gameCopy.pattern, mixable: true },
  dots: { id: "dots", category: "basic", accent: "#3DA9FC", ink: "#04223A", glow: "#5BE7E1", copy: gameCopy.dots, mixable: true },
  flash: { id: "flash", category: "basic", accent: "#4ADE80", ink: "#04280F", glow: "#B6F36B", copy: gameCopy.flash, mixable: true },
  spot: { id: "spot", category: "basic", accent: "#FF8A3D", ink: "#311300", glow: "#FFB86B", copy: gameCopy.spot, mixable: true },
  speed: { id: "speed", category: "basic", accent: "#2DD4BF", ink: "#022B26", glow: "#3DA9FC", copy: gameCopy.speed, mixable: true },
  ratio: { id: "ratio", category: "basic", accent: "#E7F35A", ink: "#252800", glow: "#9BE15D", copy: gameCopy.ratio, mixable: true },
};

export const MIX_META = {
  accent: "#F5F5F0",
  ink: "#111111",
};

export const ORDERED_GAMES: GameMeta[] = GAME_IDS.map((id) => GAMES[id]);

export function runAccent(run: RunId): string {
  return run === "mix" ? MIX_META.accent : GAMES[run].accent;
}

export function runName(run: RunId): string {
  return run === "mix" ? "daily mix" : GAMES[run].copy.name;
}
