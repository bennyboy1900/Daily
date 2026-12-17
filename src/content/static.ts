/**
 * The verified starter content, built by scripts/content/build.py from pinned
 * public datasets plus the hand-curated files in scripts/content/curated/.
 * Server-only: never import this from client components.
 */
import type { ContentItem } from "./types";
import series from "./data/series.json";
import groups from "./data/groups.json";
import distributions from "./data/distributions.json";
import facts from "./data/facts.json";
import events from "./data/events.json";
import prices from "./data/prices.json";
import curated from "./data/curated.json";
import fun from "./data/fun.json";
import { retire } from "./retired";

export const STATIC_CONTENT: ContentItem[] = [
  ...(fun as unknown as ContentItem[]),
  ...retire([
  ...(series as unknown as ContentItem[]),
  ...(groups as unknown as ContentItem[]),
  ...(distributions as unknown as ContentItem[]),
  ...(facts as unknown as ContentItem[]),
  ...(events as unknown as ContentItem[]),
  ...(prices as unknown as ContentItem[]),
  ...(curated as unknown as ContentItem[]),
  ]),
];
