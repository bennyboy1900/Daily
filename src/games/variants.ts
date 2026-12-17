/** Variant ids per basic game (lab and tests). */
import { COLOR_VARIANTS } from "./color/core";
import { DOTS_VARIANTS } from "./dots/core";
import { RATIO_VARIANTS } from "./ratio/core";
import { TIME_VARIANTS } from "./time/core";
import type { GameId } from "./types";
import { variantIds } from "./variety";

export const VARIANTS: Partial<Record<GameId, string[]>> = {
  color: variantIds(COLOR_VARIANTS),
  dots: variantIds(DOTS_VARIANTS),
  time: variantIds(TIME_VARIANTS),
  ratio: [...variantIds(RATIO_VARIANTS), "glimpse"],
};
