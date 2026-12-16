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
  /** What changes with the difficulty, shown under the preview. */
  levels?: Record<"easy" | "normal" | "hard", string>;
}

export const gamesEn: Record<GameId, GameCopy> = {
  difference: {
    name: "difference",
    card: "Two shapes, one bigger. By how many percent?",
    question: "How much bigger is it, really?",
    intro: "Two shapes appear side by side. Estimate how many percent larger the big one is than the small one, by area.",
    howTo: ["Two shapes, one larger.", "Slide to how many percent bigger it is.", "Area counts, not width."],
    mixHint: "How many percent bigger is the large shape?",
    prompt: "how much bigger?",
    levels: { easy: "same shapes, side by side", normal: "turned and shifted", hard: "different shapes, small gaps" },
  },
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
  price: {
    name: "price",
    card: "Everything had a price. Guess what it cost back then.",
    question: "Everything had a price. Can you guess it?",
    intro: "Five real price tags from history: gadgets, buildings, films, groceries. Slide to the price you think it had, in money of that time.",
    howTo: ["Look at the item, the year and the kind of price asked for.", "Drag the price slider. It's logarithmic, so small prices stay precise.", "Being 10% off is great. Twice the price is not."],
    mixHint: "Guess the historical price. Nominal money of that time.",
    prompt: "what did it cost?",
  },
  match: {
    name: "match",
    card: "Five facts. Eight numbers. Find the right connections.",
    question: "Five facts. Eight numbers. Which belong together?",
    intro: "Match each fact to its number. Three numbers are decoys. Your first two mistakes are flagged. After that, you're on your own.",
    howTo: ["Tap a fact, then tap a number to place it.", "Two wrong placements get flagged and bounce back. Then the board goes blind.", "Submit when every fact has a number. Mistakes before the blind phase cost points."],
    mixHint: "Match the facts to their numbers.",
    prompt: "find the pairs",
  },
  when: {
    name: "when",
    card: "Somewhere in time. Spin the timeline to the right year.",
    question: "Somewhere in time. Which year was it?",
    intro: "Five events, inventions and releases. Scroll the timeline to the year you think it happened.",
    howTo: ["Read the event.", "Flick the timeline left or right. It snaps to whole years.", "The further back in time, the more forgiving the score."],
    mixHint: "Spin the timeline to the right year.",
    prompt: "which year?",
  },
  higher: {
    name: "higher",
    card: "Two things, one number. Which is higher, and by how much?",
    question: "Which one is higher?",
    intro: "Pick the one with the higher value. Then judge how big the gap is for bonus points.",
    howTo: ["Tap the card you think is higher.", "Slide how many times higher it is.", "The right pick earns most of the points, a good gap estimate the rest."],
    mixHint: "Pick the higher one, then judge the gap.",
    prompt: "which is higher?",
  },
  trend: {
    name: "trend",
    card: "The graph stops. You draw what happened next.",
    question: "The graph stops. What happened next?",
    intro: "Real historical data. The line breaks off and you draw how it really continued. Then the truth draws itself.",
    howTo: ["Study the line so far.", "Draw the rest with your finger or mouse. Redraw any part to fix it.", "Every year counts, not just the last one."],
    mixHint: "Draw how the real line continued.",
    prompt: "draw the rest",
  },
  bars: {
    name: "bars",
    card: "Give every bar its height. One is shown as a reference.",
    question: "How tall is every bar?",
    intro: "Real data, missing bars. Drag each bar to the height you think is right. One bar is given to anchor you.",
    howTo: ["Drag the bars up and down.", "Use the reference bar and the axis.", "Some rounds split a fixed 100%: then the bars must add up."],
    mixHint: "Drag every bar to its real height.",
    prompt: "set the heights",
  },
  slice: {
    name: "slice",
    card: "Guess how the world is divided, slice by slice.",
    question: "How is the whole divided?",
    intro: "Drag the edges of the pie until every slice has the share you think it really has. It always adds up to 100%.",
    howTo: ["Drag the handles between slices.", "Or use the +/− buttons next to each category.", "Closer to the real split scores higher."],
    mixHint: "Drag the pie into the real shares.",
    prompt: "divide the pie",
  },
  percent: {
    name: "percent",
    card: "How much of the world? Dial in the real percentage.",
    question: "How much of the world?",
    intro: "Five surprising real-world percentages. Turn the dial to your estimate.",
    howTo: ["Read the question carefully: country, year, what's counted.", "Turn the dial or drag along the ring.", "2 points off is excellent, 10 points off costs a lot."],
    mixHint: "Dial in the real percentage.",
    prompt: "how many percent?",
  },
};
