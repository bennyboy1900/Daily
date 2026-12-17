/**
 * Every basic round is introduced under ready · set · go: a short name for its round type and
 * one line on what to do. Client-safe: reads only the public challenge.
 */
import { DOT_COLOR_NAMES, DOT_COLORS, shapeName, type DotsChallenge } from "./dots/core";
import type { GameId } from "./types";

export interface Modifier {
  /** One or two words, shown as the chip. */
  name: string;
  /** What to do, a few words. Replaces the game's generic prompt in the countdown. */
  hint: string;
}

type Any = Record<string, unknown> & { variant?: string; mode?: string; twist?: string; kind?: string; peekMs?: number; groups?: unknown[]; factor?: number };
type Table = Record<string, [string, string]>;

const COLOR: Table = {
  classic: ["classic", "Remember the color, then mix it"],
  glimpse: ["glimpse", "It shows only briefly"],
  gradient: ["gradient", "Rebuild both ends of the fade"],
  patch: ["small swatch", "Ignore the loud background"],
  duo: ["two colors", "Remember both, one gets asked"],
  blend: ["blend", "Mix the color halfway between"],
  lineup: ["lineup", "Pick it from nine close shades"],
};
const TIME: Table = {
  classic: ["classic", "Watch how long it stays, then hold"],
  silent: ["no motion", "Nothing moves, just feel it"],
  tempo: ["fake tempo", "The pulse lies, trust the time"],
  gap: ["gap", "Time the pause between two flashes"],
  target: ["no clock", "Hold for the number shown"],
  pair: ["two in a row", "Remember both, one gets asked"],
};
const FLASH: Table = {
  all: ["classic", "Remember the lit tiles"],
  waves: ["waves", "Tiles light up in bursts"],
  trail: ["one by one", "Tiles light up one after another"],
  decoy: ["decoys", "Ignore the grey tiles"],
  order: ["in order", "Tap them in the order they lit"],
  reverse: ["backwards", "Tap them in reverse order"],
  mirror: ["mirror", "Tap the mirror image"],
  rotate: ["turning board", "The board turns before you tap"],
  missing: ["missing", "Look twice, tap what vanished"],
  added: ["new tiles", "Look twice, tap what's new"],
  colors: ["two colors", "Remember both, one color gets asked"],
};
const SPOT: Table = {
  classic: ["classic", "Remember where the dot was"],
  pair: ["two dots", "Remember both spots"],
  trio: ["three dots", "Remember all three spots"],
  move: ["moving", "It drifts, tap where it ended"],
  turn: ["turning field", "The field turns, follow it"],
  mirror: ["mirror", "The field flips over"],
  midpoint: ["midpoint", "Tap halfway between the two"],
  bounce: ["bounce", "Tap where it comes to rest"],
  zoom: ["zoom", "The field zooms in"],
  crowd: ["crowd", "Only the yellow dot counts"],
  echo: ["echo", "Only the first blink counts"],
};
const SPEED: Table = {
  classic: ["classic", "Match the ball's speed"],
  vertical: ["up and down", "Match the speed, vertical"],
  circle: ["circle", "Match the speed around the ring"],
  diagonal: ["diagonal", "Match the speed on a slant"],
  spiral: ["spiral", "Match the speed on a spiral"],
  eight: ["figure eight", "Match the speed on a loop"],
  wave: ["snake", "Match the speed on a winding path"],
  strobe: ["strobe", "You only see flashes of it"],
  tunnel: ["tunnel", "Part of the track is hidden"],
  shrink: ["new size", "The ball changes size, not speed"],
  crowd: ["crowd", "Only the colored ball counts"],
  duo: ["two balls", "Match both speeds"],
};
const PATTERN: Table = {
  classic: ["classic", "Swap tiles back into the picture"],
  wide: ["tall grid", "More rows to sort"],
  radial: ["radial", "Colors spread from the middle"],
  peek: ["picture first", "Memorise it before it scrambles"],
  cross: ["fixed cross", "The marked tiles never move"],
  pastel: ["pastel", "Soft colors, small steps"],
  neighbours: ["neighbours", "Only nearby tiles were swapped"],
};
const DOTS: Table = {
  plain: ["classic", "Estimate how many dots"],
  waves: ["waves", "Count across all the bursts"],
  spin: ["spin", "The cloud turns while you look"],
  rain: ["rain", "Dots fall in one by one"],
  sizes: ["big ones", "Count only the big dots"],
  drift: ["drift", "Dots float around"],
  inside: ["ring", "Count only inside the ring"],
  swarm: ["swarm", "Hundreds of dots, ballpark it"],
  blink: ["blink", "It's only there for a blink"],
};
const RATIO: Table = {
  bar: ["bar", "How much is colored?"],
  pie: ["pie", "How much of the pie is colored?"],
  ring: ["ring", "How much of the ring?"],
  split: ["split", "How much is colored?"],
  hex: ["hexagon", "How much is colored?"],
  triangle: ["triangle", "How much is colored?"],
  blocks: ["blocks", "Add up the colored blocks"],
  composition: ["composition", "Add up the colored shapes"],
  nested: ["nested", "How much of the whole is colored?"],
  blob: ["blob", "How much does the blob cover?"],
  scatter: ["scatter", "Add up all the pieces"],
  stripes: ["stripes", "How much do the stripes cover?"],
  grid: ["grid", "What share of the cells is colored?"],
  wave: ["wave", "How much is under the wave?"],
  glyph: ["symbol", "How much does the symbol cover?"],
  star: ["star", "How much is the star?"],
};
const TABLES: Partial<Record<GameId, Table>> = { color: COLOR, time: TIME, flash: FLASH, spot: SPOT, speed: SPEED, pattern: PATTERN, dots: DOTS, ratio: RATIO };

const pair = ([name, hint]: [string, string]): Modifier => ({ name, hint });

export function modifierFor(game: GameId, challenge: unknown): Modifier | null {
  const c = (challenge ?? {}) as Any;
  if (game === "dots") {
    const d = challenge as DotsChallenge;
    if ((d.mode === "color" || d.mode === "combo") && d.palette && d.target !== undefined) {
      const col = DOT_COLOR_NAMES[DOT_COLORS.indexOf(d.palette[d.target] as (typeof DOT_COLORS)[number])] ?? "one color";
      return { name: d.mode === "combo" ? `${col}, spinning` : `only ${col}`, hint: `Count just the ${col} dots` };
    }
    if (d.mode === "shapes" && d.shapes && d.target !== undefined) {
      const s = shapeName(d.shapes[d.target]!);
      return { name: `only ${s}`, hint: `Count just the ${s}` };
    }
  }
  if (game === "time" && c.variant === "scale") return c.factor === 2 ? { name: "double", hint: "Hold twice as long as shown" } : { name: "half", hint: "Hold half as long as shown" };
  if (game === "ratio") {
    if (c.groups) return { name: c.peekMs ? "quick look · colors" : "colors", hint: "Split 100% between the colors" };
    const base = RATIO[c.kind ?? ""];
    if (c.peekMs) return { name: "quick look", hint: "Gone in a moment, remember the share" };
    return base ? pair(base) : null;
  }
  const table = TABLES[game];
  if (!table) return null;
  const key = c.variant ?? c.mode ?? c.twist ?? (game === "flash" ? "all" : game === "dots" ? "plain" : "classic");
  const row = table[key] ?? table[game === "flash" ? "all" : game === "dots" ? "plain" : "classic"];
  return row ? pair(row) : null;
}
