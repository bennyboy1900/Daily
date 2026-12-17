/**
 * The short "twist" line under ready · set · go, so a new round type is clear before it starts.
 * Null for the plain version of a game. Client-safe: reads only the public challenge.
 */
import { DOT_COLOR_NAMES, DOT_COLORS, shapeName, type DotsChallenge } from "./dots/core";
import type { GameId } from "./types";

type Any = Record<string, unknown> & { variant?: string; mode?: string; twist?: string; kind?: string; peekMs?: number; groups?: unknown[] };

const FIXED: Partial<Record<GameId, Record<string, string>>> = {
  color: { glimpse: "just a glimpse", gradient: "two-color gradient", patch: "small swatch, loud background", duo: "two colors", blend: "mix the middle", lineup: "pick from nine" },
  time: { silent: "no motion", tempo: "fake tempo", gap: "time between two flashes", target: "target time, no clock", pair: "two in a row" },
  flash: { waves: "in waves", trail: "one by one", decoy: "ignore the grey ones", order: "tap in order", reverse: "tap them backwards", mirror: "tap the mirror image", rotate: "the board turns", missing: "what vanished?", added: "what's new?", colors: "two colors" },
  spot: { pair: "two dots", trio: "three dots", move: "it keeps moving", turn: "the field turns", mirror: "the field flips", midpoint: "find the middle", bounce: "where does it stop?", zoom: "the field zooms in", crowd: "find the yellow one", echo: "the first blink counts" },
  speed: { vertical: "up and down", circle: "in circles", spiral: "a spiral", eight: "figure eight", wave: "snaking path", strobe: "strobe light", tunnel: "behind a curtain", shrink: "the size changes", crowd: "ignore the grey balls", duo: "two balls" },
  pattern: { wide: "tall grid", radial: "radial colors", peek: "picture first", cross: "the cross stays put", pastel: "soft colors", neighbours: "only neighbours swapped" },
  difference: { mixed: "two different objects", nested: "one inside the other", squash: "stretched shapes", outline: "outlines only", glimpse: "quick look" },
  dots: { waves: "in waves", spin: "it spins", combo: "one color, spinning", swarm: "a huge swarm", sizes: "only the big dots", drift: "floating dots", inside: "only inside the ring", rain: "one by one", blink: "just a blink" },
};

export function modifierFor(game: GameId, challenge: unknown): string | null {
  const c = (challenge ?? {}) as Any;
  if (game === "dots") {
    const d = challenge as DotsChallenge;
    if (d.mode === "color" && d.palette && d.target !== undefined) return `only ${DOT_COLOR_NAMES[DOT_COLORS.indexOf(d.palette[d.target] as (typeof DOT_COLORS)[number])] ?? "one color"}`;
    if (d.mode === "shapes" && d.shapes && d.target !== undefined) return `only ${shapeName(d.shapes[d.target]!)}`;
  }
  if (game === "time" && c.variant === "scale") return c.factor === 2 ? "hold twice as long" : "hold half as long";
  if (game === "ratio") return c.peekMs ? "quick look" : c.groups ? "split between colors" : null;
  const key = c.variant ?? c.mode ?? c.twist;
  return (key && FIXED[game]?.[key]) || null;
}
