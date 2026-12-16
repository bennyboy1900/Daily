import type { AuctionItem } from "@/content/types";
import { moneyCore } from "../money";

export type { MoneyAnswer as AuctionAnswer, MoneyChallenge as AuctionChallenge, MoneyDetail as AuctionDetail } from "../money";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const saleLabel = (d: string) => `${MONTHS[Number(d.slice(5, 7)) - 1] ?? ""} ${d.slice(0, 4)}`.trim();

export const auctionCore = moneyCore<AuctionItem>("auction", "auction", (item) => ({
  ref: `${item.id}@${item.v}`,
  title: item.title,
  question: item.priceKind === "premium" ? "What did it sell for, including the buyer's premium?" : "What was the hammer price?",
  facts: [
    { label: "Sold", value: saleLabel(item.saleDate) },
    { label: "House", value: item.house },
    ...(item.location ? [{ label: "Where", value: item.location }] : []),
    ...(item.condition ? [{ label: "Condition", value: item.condition }] : []),
  ],
  definition: `${item.lot} ${item.priceKind === "premium" ? "Price includes the buyer's premium." : "Hammer price, without fees."}`,
  currency: item.currency,
  image: item.image,
}));
