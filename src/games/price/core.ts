import type { PriceItem } from "@/content/types";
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

export const priceCore = moneyCore<PriceItem>("price", "price", (item) => ({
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
}));
