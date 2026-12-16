"use client";

import type { PlayProps, ResultProps } from "../ui-types";
import type { MoneyAnswer, MoneyChallenge, MoneyDetail } from "../money";
import { MoneyMini, MoneyPlay, MoneyResult } from "../money-ui";

export function Play(p: PlayProps<MoneyChallenge, MoneyAnswer>) {
  return <MoneyPlay {...p} variant="auction" />;
}
export function Result(p: ResultProps<MoneyChallenge, MoneyAnswer, MoneyDetail>) {
  return <MoneyResult {...p} />;
}
export function Mini(p: ResultProps<MoneyChallenge, MoneyAnswer, MoneyDetail>) {
  return <MoneyMini {...p} />;
}
