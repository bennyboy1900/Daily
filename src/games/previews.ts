import { colorPreview } from "./color/preview";
import { dotsPreview } from "./dots/preview";
import { flashPreview } from "./flash/preview";
import { patternPreview } from "./pattern/preview";
import { ratioPreview } from "./ratio/preview";
import { speedPreview } from "./speed/preview";
import { spotPreview } from "./spot/preview";
import { timePreview } from "./time/preview";
import { pricePreview, auctionPreview, matchPreview, whenPreview, higherPreview, orderPreview, trendPreview, barsPreview, slicePreview, percentPreview, rangePreview, pyramidPreview } from "./knowledge-previews";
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
  price: pricePreview,
  auction: auctionPreview,
  match: matchPreview,
  when: whenPreview,
  higher: higherPreview,
  order: orderPreview,
  trend: trendPreview,
  bars: barsPreview,
  slice: slicePreview,
  percent: percentPreview,
  range: rangePreview,
  pyramid: pyramidPreview,
};
