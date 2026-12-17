import { colorPreview } from "./color/preview";
import { differencePreview } from "./difference/preview";
import { dotsPreview } from "./dots/preview";
import { flashPreview } from "./flash/preview";
import { patternPreview } from "./pattern/preview";
import { ratioPreview } from "./ratio/preview";
import { speedPreview } from "./speed/preview";
import { spotPreview } from "./spot/preview";
import { timePreview } from "./time/preview";
import { pricePreview, matchPreview, whenPreview, higherPreview, trendPreview, barsPreview, slicePreview, percentPreview } from "./knowledge-previews";
import { countryPreview, flagsPreview, mysteryPreview, rankingsPreview, scalePreview, versusPreview, wherePreview } from "./geo-previews";
import { leanPreview } from "./lean/preview";
import type { GameId } from "./types";
import type { PreviewPanels } from "./ui-types";

export const PREVIEWS: Record<GameId, PreviewPanels> = {
  color: colorPreview,
  time: timePreview,
  pattern: patternPreview,
  dots: dotsPreview,
  flash: flashPreview,
  spot: spotPreview,
  speed: speedPreview,
  ratio: ratioPreview,
  difference: differencePreview,
  price: pricePreview,
  match: matchPreview,
  when: whenPreview,
  higher: higherPreview,
  lean: leanPreview,
  trend: trendPreview,
  bars: barsPreview,
  slice: slicePreview,
  percent: percentPreview,
  country: countryPreview,
  flags: flagsPreview,
  scale: scalePreview,
  versus: versusPreview,
  mystery: mysteryPreview,
  rankings: rankingsPreview,
  where: wherePreview,
};
