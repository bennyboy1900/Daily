/** Lightweight, client-safe game metadata. Everything that lists games reads from here. */
import { gameCopy, type GameCopy } from "@/i18n";
import { LAUNCH_DATE } from "@/lib/daily";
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
  /** Also relevant to another category. Never listed twice. */
  alsoIn?: Category;
  /** A reward game: unlocked by the player's best streak. */
  locked?: { streak: number };
}

export const GAMES: Record<GameId, GameMeta> = {
  color: { id: "color", category: "basic", accent: "#FF5470", ink: "#2A0710", glow: "#FF8A5B", copy: gameCopy.color, mixable: true },
  time: { id: "time", category: "basic", accent: "#8B7CFF", ink: "#140F3A", glow: "#B08CFF", copy: gameCopy.time, mixable: true },
  pattern: { id: "pattern", category: "basic", accent: "#FFC93C", ink: "#2E2200", glow: "#FF9F43", copy: gameCopy.pattern, mixable: true },
  dots: { id: "dots", category: "basic", accent: "#3DA9FC", ink: "#04223A", glow: "#5BE7E1", copy: gameCopy.dots, mixable: true },
  flash: { id: "flash", category: "basic", accent: "#4ADE80", ink: "#04280F", glow: "#B6F36B", copy: gameCopy.flash, mixable: true },
  spot: { id: "spot", category: "basic", accent: "#FF8A3D", ink: "#311300", glow: "#FFB86B", copy: gameCopy.spot, mixable: true },
  speed: { id: "speed", category: "basic", accent: "#2DD4BF", ink: "#022B26", glow: "#3DA9FC", copy: gameCopy.speed, mixable: true },
  difference: { id: "difference", category: "basic", accent: "#C084FC", ink: "#22073A", glow: "#F0ABFC", copy: gameCopy.difference, mixable: false },
  ratio: { id: "ratio", category: "basic", accent: "#E7F35A", ink: "#252800", glow: "#9BE15D", copy: gameCopy.ratio, mixable: true },
  price: { id: "price", category: "trivia", accent: "#6CB8FF", ink: "#04223A", glow: "#7CF2D0", copy: gameCopy.price, mixable: true },
  match: { id: "match", category: "trivia", accent: "#F472B6", ink: "#33061C", glow: "#B78CFF", copy: gameCopy.match, mixable: false },
  when: { id: "when", category: "trivia", accent: "#C4B5FD", ink: "#1C1240", glow: "#7DD3FC", copy: gameCopy.when, mixable: true },
  higher: { id: "higher", category: "trivia", accent: "#FB7185", ink: "#330510", glow: "#FDBA74", copy: gameCopy.higher, mixable: true },
  lean: { id: "lean", category: "trivia", accent: "#FFB547", ink: "#2E1A00", glow: "#FF7A59", copy: gameCopy.lean, mixable: true },
  trend: { id: "trend", category: "data", accent: "#22D3EE", ink: "#022A33", glow: "#818CF8", copy: gameCopy.trend, mixable: true },
  bars: { id: "bars", category: "data", accent: "#818CF8", ink: "#0E1240", glow: "#F472B6", copy: gameCopy.bars, mixable: true },
  slice: { id: "slice", category: "data", accent: "#FF8F6B", ink: "#331006", glow: "#FACC15", copy: gameCopy.slice, mixable: true },
  percent: { id: "percent", category: "data", accent: "#86EFAC", ink: "#052E14", glow: "#22D3EE", copy: gameCopy.percent, mixable: true },
  country: { id: "country", category: "geography", accent: "#5EEAD4", ink: "#032B26", glow: "#60A5FA", copy: gameCopy.country, mixable: false },
  flags: { id: "flags", category: "geography", accent: "#F87171", ink: "#330808", glow: "#FBBF24", copy: gameCopy.flags, mixable: true },
  scale: { id: "scale", category: "geography", accent: "#A3E635", ink: "#1A2B02", glow: "#34D399", copy: gameCopy.scale, mixable: true },
  versus: { id: "versus", category: "geography", accent: "#F9A8D4", ink: "#3A0A24", glow: "#C084FC", copy: gameCopy.versus, mixable: true },
  mystery: { id: "mystery", category: "geography", accent: "#FCD34D", ink: "#2E2000", glow: "#FB923C", copy: gameCopy.mystery, mixable: true },
  rankings: { id: "rankings", category: "geography", accent: "#7DD3FC", ink: "#04263A", glow: "#A78BFA", copy: gameCopy.rankings, mixable: true },
  where: { id: "where", category: "geography", accent: "#A5B4FC", ink: "#11163F", glow: "#F0ABFC", copy: gameCopy.where, mixable: true },
};

export interface CategoryMeta {
  id: Category;
  title: string;
  body: string;
  games: GameId[];
}

export const CATEGORIES: CategoryMeta[] = [
  { id: "basic", title: "basic games", body: "Quick tests of perception, memory and intuition.", games: [] },
  { id: "trivia", title: "trivia", body: "Prices, auctions, dates and comparisons. Real facts, every one with a source.", games: [] },
  { id: "data", title: "numbers & data", body: "Draw the curve, size the bars, slice the pie. Real statistics, beautifully guessed.", games: [] },
  { id: "geography", title: "geography", body: "Find countries on the globe, know their flags, sizes and numbers, and pinpoint where things happened.", games: [] },
];
for (const c of CATEGORIES) c.games = GAME_IDS.filter((g) => GAMES[g].category === c.id);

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

/** Games whose single answer scores several rounds at once (one board). Mirrors `core.bundle`. */
export const GAME_BUNDLE: ReadonlySet<GameId> = new Set<GameId>(["match"]);

/** First day each run has dailies (content games arrived with phase 2). */
export const CONTENT_LAUNCH = "2026-12-16";
/** Games that arrived later than their category. */
const GAME_SINCE: Partial<Record<GameId, string>> = { lean: "2026-12-17", where: "2026-12-17" };
export function runSince(run: RunId): string {
  if (run !== "mix" && GAME_SINCE[run]) return GAME_SINCE[run]!;
  return run !== "mix" && GAMES[run].category !== "basic" ? CONTENT_LAUNCH : LAUNCH_DATE;
}
