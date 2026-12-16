import type { Metadata } from "next";
import { Footer } from "@/components/nav/Footer";
import { Header } from "@/components/nav/Header";
import themeImages from "@/content/data/theme-images.json";
import topicImages from "@/content/data/topic-images.json";
import { SOURCES } from "@/content/sources";
import { STATIC_CONTENT } from "@/content/static";

export const metadata: Metadata = { title: "Sources & photo credits" };

type Credit = { src: string; alt: string; credit: string; license: string; sourceUrl: string };

/** Every photo the games can show, once each, with author, licence and file page. */
function allPhotos(): Credit[] {
  const seen = new Map<string, Credit>();
  const add = (c: Credit | undefined) => c && !seen.has(c.sourceUrl) && seen.set(c.sourceUrl, c);
  for (const it of STATIC_CONTENT) add(it.image);
  Object.values(themeImages as Record<string, Credit>).forEach(add);
  Object.values(topicImages as Record<string, Credit>).forEach(add);
  return [...seen.values()].sort((a, b) => a.alt.localeCompare(b.alt));
}

const fileName = (url: string) => decodeURIComponent(url.split("File:")[1] ?? url).replace(/_/g, " ");

export default function SourcesPage() {
  const photos = allPhotos();
  return (
    <>
      <Header />
      <main className="mx-auto w-full max-w-[860px] px-5 pb-10 pt-6 sm:px-8">
        <h1 className="title-lg">sources &amp; credits</h1>
        <div className="mt-6 flex flex-col gap-8 text-[16px] leading-relaxed text-[var(--ink-2)]">
          <section>
            <h2 className="title-md mb-2 text-[var(--ink)]">Data</h2>
            <p>Every trivia and data question comes from a published dataset or a cited list. The exact source of a question is behind the ⓘ after each answer.</p>
            <ul className="mt-3 list-disc pl-5 text-[15px]">
              {SOURCES.map((s) => (
                <li key={s.name}>
                  <a className="underline decoration-[var(--line)] underline-offset-2 hover:text-[var(--ink)]" href={s.url} target="_blank" rel="noreferrer">{s.name}</a> · {s.license}
                </li>
              ))}
            </ul>
          </section>
          <section id="photos" className="scroll-mt-24">
            <h2 className="title-md mb-2 text-[var(--ink)]">Photos ({photos.length})</h2>
            <p className="text-[15px]">All photos come from Wikimedia Commons under a free licence (public domain, CC0, CC BY or CC BY-SA) and are used unchanged apart from cropping and fading. Background photos illustrate a question&apos;s subject; photos of a similar object are marked &quot;reference photo&quot; and stand-ins for a kind of thing &quot;symbol image&quot; in the game.</p>
            <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {photos.map((p) => (
                <li key={p.sourceUrl} className="flex gap-3 rounded-2xl bg-[var(--chip)] p-2.5 text-[13px] leading-snug">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.src} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" className="h-14 w-14 shrink-0 rounded-xl object-cover" />
                  <span className="min-w-0">
                    <a href={p.sourceUrl} target="_blank" rel="noreferrer" className="line-clamp-1 font-semibold text-[var(--ink)] underline decoration-[var(--line)] underline-offset-2">{fileName(p.sourceUrl)}</a>
                    <span className="line-clamp-1">{p.credit}</span>
                    <span className="text-[var(--ink-3)]">{p.license}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
}
