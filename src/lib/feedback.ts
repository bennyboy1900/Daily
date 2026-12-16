import { t } from "@/i18n";

/** Picks a short feedback line for a round score, varied but stable per round. */
export function feedbackFor(score: number, salt: number): string {
  const pool = score >= 9.95 ? t.feedback.perfect : score >= 8.6 ? t.feedback.great : score >= 7 ? t.feedback.good : score >= 4.5 ? t.feedback.ok : t.feedback.poor;
  return pool[Math.abs(Math.floor(salt * 7919)) % pool.length] as string;
}
