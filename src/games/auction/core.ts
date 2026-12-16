import type { AuctionItem } from "@/content/types";
import { moneyCore } from "../money";

export type { MoneyAnswer as AuctionAnswer, MoneyChallenge as AuctionChallenge, MoneyDetail as AuctionDetail } from "../money";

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

const saleLabel = (d: string) => `${MONTHS[Number(d.slice(5, 7)) - 1] ?? ""} ${d.slice(0, 4)}`.trim();

export const auctionCore = moneyCore<AuctionItem>("auction", "auction", (item) => ({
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
}));
