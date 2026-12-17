import type { AuctionItem, PriceItem } from "@/content/types";
import { moneyCore } from "../money";

export type { MoneyAnswer as PriceAnswer, MoneyChallenge as PriceChallenge, MoneyDetail as PriceDetail } from "../money";

const KIND: Record<PriceItem["priceKind"], string> = {
  retail: "Retail price",
  construction: "Construction cost",
  average: "Average price",
  budget: "Production budget",
  transaction: "Sale price",
  ticket: "Ticket price",
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const QUESTION = {
  premium: "What did it sell for, including the buyer's premium?",
  hammer: "What was the hammer price?",
  reported: "What did it sell for?",
} as const;
const KIND_NOTE = {
  premium: "Price includes the buyer's premium.",
  hammer: "Hammer price, without fees.",
  reported: "Sale price as reported by the cited source.",
} as const;
/** Auction lot ids look like "auction:<category>:<hash>". */
const LOT_LABEL: Record<string, string> = {
  painting: "Painting",
  car: "Car",
  sculpture: "Sculpture",
  watch: "Watch",
  coin: "Coin",
  "sports-card": "Sports card",
  photograph: "Photograph",
};
/** Everyday price ids look like "price:<kind>:…". */
const PRICE_LABEL: Record<string, string> = { bigmac: "Big Mac", gas: "Fuel", budget: "Film budget", gold: "Gold" };
/** The hand-written catalogue (price:q:…) names its category in tags[0]. */
const CATEGORY_LABEL: Record<string, string> = {
  gadget: "Gadgets", deal: "Big deals", history: "History", sport: "Sport", space: "Space",
  collectible: "Collectibles", build: "Megaprojects", fortune: "Jackpots",
};

const saleLabel = (d: string) => `${MONTHS[Number(d.slice(5, 7)) - 1] ?? ""} ${d.slice(0, 4)}`.trim();

export const priceCore = moneyCore(
  "price",
  (item: PriceItem) => ({
    ref: `${item.id}@${item.v}`,
    title: item.title,
    question: item.question,
    facts: [
      { label: "When", value: item.when },
      { label: "Market", value: item.market },
      { label: "Price", value: KIND[item.priceKind] },
    ],
    definition: item.priceNote,
    currency: item.currency,
    image: item.image,
    category: { kind: "price", label: PRICE_LABEL[item.id.split(":")[1] ?? ""] ?? CATEGORY_LABEL[item.tags?.[0] ?? ""] ?? KIND[item.priceKind] },
  }),
  (item: AuctionItem) => ({
    ref: `${item.id}@${item.v}`,
    title: item.title,
    question: QUESTION[item.priceKind] ?? QUESTION.reported,
    facts: [
      { label: "Sold", value: saleLabel(item.saleDate) },
      { label: "House", value: item.house },
      ...(item.location ? [{ label: "Where", value: item.location }] : []),
      ...(item.condition ? [{ label: "Condition", value: item.condition }] : []),
    ],
    definition: `${item.lot} ${KIND_NOTE[item.priceKind] ?? KIND_NOTE.reported}`,
    currency: item.currency,
    image: item.image,
    category: { kind: "auction", label: `Auction · ${LOT_LABEL[item.id.split(":")[1] ?? ""] ?? "Lot"}` },
  }),
);
