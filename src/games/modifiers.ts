/**
 * Every basic round is introduced under ready · set · go: a short name for its round type and
 * one line on what to do. Client-safe: reads only the public challenge.
 */
import { DOT_COLOR_NAMES, DOT_COLORS, shapeName, type DotsChallenge } from "./dots/core";
import type { GameId } from "./types";

export interface Modifier {
  /** One or two words, shown as the chip. */
  name: string;
  /** What to do, one short sentence. Replaces the game's generic prompt in the countdown. */
  hint: string;
  /** Stable id of the round type (game:type), to remember which ones a player already knows. */
  key: string;
}

type Any = Record<string, unknown> & { variant?: string; mode?: string; twist?: string; kind?: string; peekMs?: number; groups?: unknown[]; factor?: number };
type Table = Record<string, [string, string]>;

// Each hint says what to do in one short sentence, so it can be read at a glance.
const COLOR: Table = {
  classic: ["classic", "Remember the color, then mix it again"],
  glimpse: ["glimpse", "The color flashes briefly. Remember it"],
  gradient: ["gradient", "Remember the fade, then set both ends"],
  patch: ["small swatch", "Remember the small swatch, not the rest"],
  duo: ["two colors", "Remember both. You rebuild one of them"],
  blend: ["blend", "Mix the color halfway between the two"],
  lineup: ["lineup", "Remember it, then pick it from nine"],
};
const TIME: Table = {
  classic: ["classic", "Watch how long it lasts, then hold as long"],
  silent: ["no motion", "Nothing moves. Hold as long as it lasts"],
  gap: ["gap", "Hold as long as the pause between flashes"],
  target: ["no clock", "Hold for exactly the time shown"],
  pair: ["two in a row", "Remember both times. One gets asked"],
  // Retired in v4, kept so older runs still read right.
  tempo: ["fake tempo", "Ignore the speed. Hold as long as it lasts"],
};
const FLASH: Table = {
  all: ["classic", "Remember the lit tiles, then tap them"],
  waves: ["waves", "Tiles light in bursts. Tap all of them"],
  trail: ["one by one", "Tiles light one by one. Tap all of them"],
  decoy: ["decoys", "Tap only the colored tiles, not the grey"],
  order: ["in order", "Tap the tiles in the order they lit"],
  reverse: ["backwards", "Tap the tiles from last to first"],
  mirror: ["mirror", "Tap the tiles mirrored left to right"],
  rotate: ["turning board", "The board turns. Tap where tiles end up"],
  missing: ["missing", "Two looks. Tap the tiles that vanished"],
  added: ["new tiles", "Two looks. Tap the tiles that are new"],
  colors: ["two colors", "Remember both colors. One gets asked"],
};
const SPOT: Table = {
  classic: ["classic", "Remember where the dot was, then tap it"],
  pair: ["two dots", "Remember both dots. One gets asked"],
  trio: ["three dots", "Remember all three. One gets asked"],
  move: ["moving", "The dot keeps moving. Tap where it is now"],
  turn: ["turning field", "The field turns. Tap where the dot went"],
  mirror: ["mirror", "The field flips. Tap the dot's new place"],
  midpoint: ["midpoint", "Tap exactly halfway between the two dots"],
  bounce: ["bounce", "Tap where the bouncing dot disappeared"],
  crowd: ["crowd", "Remember only the yellow dot"],
  echo: ["echo", "Three blinks. Tap where the first was"],
  // Retired in v4, kept so older runs still read right.
  zoom: ["zoom", "The field zooms in. Tap the dot's place"],
};
const SPEED: Table = {
  classic: ["classic", "Copy the ball's speed with your ball"],
  vertical: ["up and down", "Copy the ball's speed, moving up and down"],
  circle: ["circle", "Copy the ball's speed around the ring"],
  diagonal: ["diagonal", "Copy the ball's speed on a slant"],
  spiral: ["spiral", "Copy the ball's speed along the spiral"],
  eight: ["figure eight", "Copy the ball's speed along the eight"],
  wave: ["snake", "Copy the ball's speed along the snake"],
  strobe: ["strobe", "You only see flashes. Copy the speed"],
  tunnel: ["tunnel", "Part of the track is hidden. Copy speed"],
  crowd: ["crowd", "Copy the speed of the colored ball only"],
  duo: ["two balls", "Copy the speeds of both balls"],
  // Retired in v4, kept so older runs still read right.
  shrink: ["new size", "The size changes, copy only the speed"],
};
const DOTS: Table = {
  plain: ["classic", "Guess how many dots there are"],
  waves: ["waves", "Dots come in bursts. Guess the total"],
  spin: ["spin", "The cloud spins. Guess how many dots"],
  rain: ["rain", "Dots fall in one by one. Guess the total"],
  sizes: ["big ones", "Count only the big dots"],
  drift: ["drift", "The dots float. Guess how many there are"],
  inside: ["ring", "Count only the dots inside the ring"],
  swarm: ["swarm", "Hundreds of dots. Guess roughly how many"],
  blink: ["blink", "The dots flash briefly. Guess how many"],
};
const RATIO: Table = {
  bar: ["bar", "What percent of the bar is colored?"],
  pie: ["pie", "What percent of the pie is colored?"],
  ring: ["ring", "What percent of the ring is colored?"],
  split: ["split", "What percent of the shape is colored?"],
  hex: ["hexagon", "What percent of the hexagon is colored?"],
  triangle: ["triangle", "What percent of the triangle is colored?"],
  blocks: ["blocks", "Add up the colored blocks, in percent"],
  composition: ["composition", "Add up all the colored shapes, in percent"],
  nested: ["nested", "What percent of the whole is colored?"],
  blob: ["blob", "What percent does the blob cover?"],
  scatter: ["scatter", "Add up all the colored pieces, in percent"],
  stripes: ["stripes", "What percent do the stripes cover?"],
  grid: ["grid", "What percent of the cells is colored?"],
  wave: ["wave", "What percent is below the wave?"],
  glyph: ["symbol", "What percent does the symbol cover?"],
  star: ["star", "What percent of the square is the star?"],
};
// pattern has no round types (v4): it gets no modifier and uses its normal prompt.
const TABLES: Partial<Record<GameId, Table>> = { color: COLOR, time: TIME, flash: FLASH, spot: SPOT, speed: SPEED, dots: DOTS, ratio: RATIO };

const pair = (game: GameId, type: string, [name, hint]: [string, string]): Modifier => ({ name, hint, key: `${game}:${type}` });

export function modifierFor(game: GameId, challenge: unknown): Modifier | null {
  const c = (challenge ?? {}) as Any;
  if (game === "dots") {
    const d = challenge as DotsChallenge;
    if ((d.mode === "color" || d.mode === "combo") && d.palette && d.target !== undefined) {
      const col = DOT_COLOR_NAMES[DOT_COLORS.indexOf(d.palette[d.target] as (typeof DOT_COLORS)[number])] ?? "one color";
      return { name: d.mode === "combo" ? `${col}, spinning` : `only ${col}`, hint: d.mode === "combo" ? `It spins. Count only the ${col} dots` : `Count only the ${col} dots`, key: `dots:${d.mode}` };
    }
    if (d.mode === "shapes" && d.shapes && d.target !== undefined) {
      const s = shapeName(d.shapes[d.target]!);
      return { name: `only ${s}`, hint: `Count only the ${s}`, key: "dots:shapes" };
    }
  }
  if (game === "time" && c.variant === "scale") return c.factor === 2 ? { name: "double", hint: "Hold twice as long as it lasts", key: "time:double" } : { name: "half", hint: "Hold half as long as it lasts", key: "time:half" };
  if (game === "ratio") {
    if (c.groups) return { name: c.peekMs ? "quick look · colors" : "colors", hint: "Split 100% between the colors", key: c.peekMs ? "ratio:quick-colors" : "ratio:colors" };
    if (c.peekMs) return { name: "quick look", hint: "It shows briefly. Guess the colored share", key: "ratio:quick" };
    const kind = c.kind === "tri" ? "triangle" : (c.kind ?? "");
    const base = RATIO[kind];
    return base ? pair(game, kind, base) : null;
  }
  const table = TABLES[game];
  if (!table) return null;
  const key = c.variant ?? c.mode ?? c.twist ?? (game === "flash" ? "all" : game === "dots" ? "plain" : "classic");
  const fallback = game === "flash" ? "all" : game === "dots" ? "plain" : "classic";
  const type = table[key] ? key : fallback;
  const row = table[type];
  return row ? pair(game, type, row) : null;
}
