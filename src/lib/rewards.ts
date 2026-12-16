/**
 * Streak rewards. Unlocked by the player's best streak (longest run of days with at
 * least one official daily). Themes are cosmetic; reward games are also checked
 * on the server when a run starts.
 */
export type ThemeId = "classic" | "ember" | "ocean" | "aurora" | "gold";

export interface Reward {
  streak: number;
  kind: "theme" | "game";
  id: string;
  name: string;
  line: string;
  /** Swatch colors shown on the reward card. */
  swatch: string[];
}

export const REWARDS: Reward[] = [
  { streak: 3, kind: "theme", id: "ember", name: "Ember", line: "Warm glow across the site.", swatch: ["#FF7A45", "#FFB86B", "#3A1408"] },
  { streak: 7, kind: "game", id: "difference", name: "Difference", line: "A bonus game for loyal players.", swatch: ["#C084FC", "#F0ABFC", "#22073A"] },
  { streak: 14, kind: "theme", id: "ocean", name: "Ocean", line: "Deep blue panels and cool accents.", swatch: ["#38BDF8", "#7DD3FC", "#062033"] },
  { streak: 30, kind: "theme", id: "aurora", name: "Aurora", line: "Northern-light gradients.", swatch: ["#34D399", "#A78BFA", "#0B1A22"] },
  { streak: 60, kind: "theme", id: "gold", name: "Gold", line: "For the truly devoted.", swatch: ["#FACC15", "#FDE68A", "#2A1E02"] },
];

export const THEMES: { id: ThemeId; name: string; need: number }[] = [
  { id: "classic", name: "Classic", need: 0 },
  ...REWARDS.filter((r) => r.kind === "theme").map((r) => ({ id: r.id as ThemeId, name: r.name, need: r.streak })),
];

export const unlocked = (longest: number, need: number) => longest >= need;
