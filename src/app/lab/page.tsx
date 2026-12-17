import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Lab } from "./Lab";

export const metadata: Metadata = { title: "Variant lab", robots: { index: false } };

/** Dev and preview deployments only: play any basic game with one variant forced. */
export default function LabPage() {
  if (process.env.NODE_ENV === "production" && process.env.VERCEL_ENV !== "preview") notFound();
  return <Lab />;
}
