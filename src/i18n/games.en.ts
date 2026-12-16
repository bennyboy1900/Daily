import type { GameId } from "@/games/types";

export interface GameCopy {
  name: string;
  card: string;
  question: string;
  intro: string;
  howTo: string[];
  /** One-liner shown before this game's round in the daily mix. */
  mixHint: string;
  prompt: string;
}

export const gamesEn: Record<GameId, GameCopy> = {
  color: {
    name: "color",
    card: "See a color for a moment, then recreate it from memory.",
    question: "How accurately can you remember a color?",
    intro: "You'll see five colors, one at a time. Recreate each one as closely as you can from memory.",
    howTo: ["A color fills the screen for a moment.", "Drag the three sliders: hue, saturation, brightness.", "Lock it in when it feels right."],
    mixHint: "Remember the color. Rebuild it with three sliders.",
    prompt: "remember this color",
  },
  time: {
    name: "time",
    card: "Feel how long a moment lasts, then recreate it. No counting.",
    question: "How long does a moment really feel?",
    intro: "Experience five different durations and recreate each one without a clock.",
    howTo: ["Watch the shapes move. Feel how long it lasts.", "Then press and hold the circle.", "Let go when the same time has passed."],
    mixHint: "Feel the duration. Then hold for just as long.",
    prompt: "feel the duration",
  },
  pattern: {
    name: "pattern",
    card: "Spot the misplaced colors and restore the gradient.",
    question: "How fast can you fix a broken gradient?",
    intro: "Some tiles swapped places. Tap two tiles to swap them back until the gradient flows again.",
    howTo: ["Find the tiles that don't belong.", "Tap one, then tap where it should go.", "Fast and few moves score best. Corners never move."],
    mixHint: "Swap the misplaced tiles back. Speed counts.",
    prompt: "swap the misfits",
  },
  dots: {
    name: "dots",
    card: "How many dots did you see? Trust your first instinct.",
    question: "How many was that?",
    intro: "A cloud of dots flashes up for a second. Estimate how many there were.",
    howTo: ["Dots appear for about a second.", "Don't count. Just look.", "Slide to your guess and submit."],
    mixHint: "Dots flash briefly. Estimate how many.",
    prompt: "how many dots?",
  },
  flash: {
    name: "flash",
    card: "Remember the pattern before it disappears.",
    question: "Can you hold a pattern in your head?",
    intro: "Some tiles light up for a moment. Tap every one of them once they go dark.",
    howTo: ["Watch which tiles light up.", "Tap them from memory. Tap again to undo.", "Wrong taps cost as much as missed ones."],
    mixHint: "Tiles light up. Tap the same ones from memory.",
    prompt: "tap the tiles that lit up",
  },
  spot: {
    name: "spot",
    card: "A dot appears and vanishes. Remember exactly where.",
    question: "Remember exactly where.",
    intro: "A tiny dot flashes somewhere on the field. Put your marker right where it was.",
    howTo: ["Keep your eyes on the field.", "A dot blinks once. Remember its spot.", "Tap to place your marker, adjust, then submit."],
    mixHint: "A dot blinks once. Tap exactly where it was.",
    prompt: "where was it?",
  },
  speed: {
    name: "speed",
    card: "Watch the movement. Recreate the speed.",
    question: "Can you feel how fast something moves?",
    intro: "A ball glides across the field. Afterwards, tune a second ball until it moves at exactly the same speed.",
    howTo: ["Watch the ball's speed.", "Slide to make the new ball faster or slower.", "Submit when they feel identical."],
    mixHint: "Watch the ball. Match its speed with the slider.",
    prompt: "match the speed",
  },
  ratio: {
    name: "ratio",
    card: "How good are you at judging proportions?",
    question: "How good is your eye for proportions?",
    intro: "Each shape is split into two colors. Estimate what share of the whole the bright part covers.",
    howTo: ["Look at the shape.", "Estimate the bright share in percent.", "Bars, pies, cuts and collages. All exact."],
    mixHint: "Estimate what share of the shape is bright.",
    prompt: "how much is bright?",
  },
};
