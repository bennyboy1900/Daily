import type { Metadata } from "next";
import { Studio } from "@/components/admin/Studio";

export const metadata: Metadata = { title: "Content Studio", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default function AdminPage() {
  return (
    <div className="min-h-[100dvh] bg-[#0b0b0b] text-[#f4f4f0]">
      <Studio />
    </div>
  );
}
