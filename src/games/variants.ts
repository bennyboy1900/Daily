/** Variant ids per basic game (lab and tests). */
import { COLOR_VARIANTS } from "./color/core";
import { DIFF_VARIANTS } from "./difference/core";
import { DOTS_VARIANTS } from "./dots/core";
import { FLASH_VARIANTS } from "./flash/core";
import { PATTERN_VARIANTS } from "./pattern/core";
import { RATIO_VARIANTS } from "./ratio/core";
import { SPEED_VARIANTS } from "./speed/core";
import { SPOT_VARIANTS } from "./spot/core";
import { TIME_VARIANTS } from "./time/core";
import type { GameId } from "./types";
import { variantIds } from "./variety";

export const VARIANTS: Partial<Record<GameId, string[]>> = {
  color: variantIds(COLOR_VARIANTS),
  dots: variantIds(DOTS_VARIANTS),
  flash: variantIds(FLASH_VARIANTS),
  time: variantIds(TIME_VARIANTS),
  pattern: variantIds(PATTERN_VARIANTS),
  spot: variantIds(SPOT_VARIANTS),
  speed: variantIds(SPEED_VARIANTS),
  difference: variantIds(DIFF_VARIANTS),
  ratio: [...variantIds(RATIO_VARIANTS), "glimpse"],
};
