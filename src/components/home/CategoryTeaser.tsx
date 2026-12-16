import { Globe2, Percent } from "lucide-react";
import { t } from "@/i18n";

/** Future categories: present and honest, but compact. */
export function CategoryTeaser({ id }: { id: "geography" | "trivia" }) {
  const geo = id === "geography";
  return (
    <section id={id} className="relative scroll-mt-24 overflow-hidden rounded-[var(--r-lg)] bg-[var(--page-2)] p-7 sm:p-8">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="title-md">{geo ? t.home.geographyTitle : t.home.triviaTitle}</h2>
          <p className="mt-2 max-w-[42ch] text-[15px] leading-relaxed text-[var(--ink-2)]">{geo ? t.home.geographyBody : t.home.triviaBody}</p>
        </div>
        <span className="shrink-0 rounded-full border border-[var(--line)] px-3 py-1 text-[12px] font-semibold uppercase tracking-wider text-[var(--ink-3)]">{t.home.comingSoon}</span>
      </div>
      <div className="pointer-events-none absolute -bottom-6 -right-4 flex gap-3 opacity-[0.12]" aria-hidden>
        {geo ? <Globe2 size={120} strokeWidth={1.2} /> : <Percent size={120} strokeWidth={1.2} />}
      </div>
    </section>
  );
}
