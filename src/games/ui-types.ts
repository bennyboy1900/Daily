import type { ReactNode } from "react";
import type { CheckResponse, RoundOutcome } from "@/lib/api-types";
import type { Level } from "./types";
import type { MysteryGuessResponse } from "./mystery/types";

export interface PlayProps<C = unknown, A = unknown> {
  challenge: C;
  round: number;
  accent: string;
  level: Level;
  busy: boolean;
  onSubmit: (answer: A) => void;
  /** The run being played and the rounds already scored in it (lean carries its bank over). */
  run?: string;
  previous?: readonly RoundOutcome[];
  /** Live placement check (match only). Resolves null when unavailable. */
  check?: (fact: number, num: number) => Promise<CheckResponse | null>;
  /** Live mystery guess (null reads the state). Resolves null when unavailable. */
  guess?: (cc: string | null) => Promise<MysteryGuessResponse | null>;
}

export interface ResultProps<C = unknown, A = unknown, D = unknown> {
  outcome: RoundOutcome<C, A, D>;
  accent: string;
  /** All outcomes of a bundled run (match), in round order. */
  siblings?: RoundOutcome<C, A, D>[];
}

export interface GameUIModule {
  Play: (p: PlayProps<never, never>) => ReactNode;
  Result: (p: ResultProps<never, never, never>) => ReactNode;
  Mini: (p: ResultProps<never, never, never>) => ReactNode;
}

/** Three stacked mini panels: front, middle, back. */
/** Three demo panels: play, result, final. `level` lets a preview show what difficulty changes. */
export type PreviewPanels = (accent: string, level?: "easy" | "normal" | "hard") => [ReactNode, ReactNode, ReactNode];
