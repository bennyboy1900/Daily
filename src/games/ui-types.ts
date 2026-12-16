import type { ReactNode } from "react";
import type { RoundOutcome } from "@/lib/api-types";
import type { Level } from "./types";

export interface PlayProps<C = unknown, A = unknown> {
  challenge: C;
  round: number;
  accent: string;
  level: Level;
  busy: boolean;
  onSubmit: (answer: A) => void;
}

export interface ResultProps<C = unknown, A = unknown, D = unknown> {
  outcome: RoundOutcome<C, A, D>;
  accent: string;
}

export interface GameUIModule {
  Play: (p: PlayProps<never, never>) => ReactNode;
  Result: (p: ResultProps<never, never, never>) => ReactNode;
  Mini: (p: ResultProps<never, never, never>) => ReactNode;
}

/** Three stacked mini panels: front, middle, back. */
export type PreviewPanels = (accent: string) => [ReactNode, ReactNode, ReactNode];
