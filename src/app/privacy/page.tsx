import type { Metadata } from "next";
import { Footer } from "@/components/nav/Footer";
import { Header } from "@/components/nav/Header";
import { DeleteMyData } from "@/components/privacy/DeleteMyData";
import { SOURCES } from "@/content/sources";

export const metadata: Metadata = { title: "Privacy & your data" };

export default function PrivacyPage() {
  return (
    <>
      <Header />
      <main className="mx-auto w-full max-w-[760px] px-5 pb-10 pt-6 sm:px-8">
        <h1 className="title-lg">privacy &amp; your data</h1>
        <div className="mt-6 flex flex-col gap-5 text-[16px] leading-relaxed text-[var(--ink-2)]">
          <p>knack works without accounts. The first time you open the site, your browser gets a random player id in a cookie. That id is all we know about you.</p>
          <section>
            <h2 className="title-md mb-2 text-[var(--ink)]">What is stored</h2>
            <ul className="list-disc pl-5">
              <li>Your random player id and, if you choose one, a display name for leaderboards.</li>
              <li>Your daily results, streak, personal bests and your answers to official dailies (used for the community statistics after each round).</li>
              <li>Anonymous counters: how many games were started and finished per day.</li>
              <li>Feedback you send from the home page: your message, the kind you picked and a contact only if you add one. Instead of your player id it carries a short one-way hash of it, so repeated posts can be spotted and your feedback is deleted together with your data.</li>
              <li>Your color palette and layout choice stay in your browser only.</li>
            </ul>
          </section>
          <section>
            <h2 className="title-md mb-2 text-[var(--ink)]">What is not stored</h2>
            <p>No email, no password, no IP address, no location, no device fingerprint, no advertising or tracking cookies, no third-party analytics.</p>
          </section>
          <section>
            <h2 className="title-md mb-2 text-[var(--ink)]">How long</h2>
            <p>Results and answers are kept for up to 400 days. Random and archive play never enters community statistics or leaderboards.</p>
          </section>
          <section>
            <h2 className="title-md mb-2 text-[var(--ink)]">Delete your data</h2>
            <p>This removes your results, name, answers and leaderboard entries from the server and forgets your player id. Anonymous totals (like &quot;120 games played today&quot;) stay, because they contain nothing about you.</p>
            <DeleteMyData />
          </section>
          <section id="sources" className="scroll-mt-24">
            <h2 className="title-md mb-2 text-[var(--ink)]">Sources &amp; licenses</h2>
            <p>Every trivia and data question comes from a published source, shown after each answer. The main datasets:</p>
            <ul className="mt-2 list-disc pl-5 text-[15px]">
              {SOURCES.map((s) => (
                <li key={s.name}>
                  <a className="underline decoration-[var(--line)] underline-offset-2 hover:text-[var(--ink)]" href={s.url} target="_blank" rel="noreferrer">{s.name}</a> · {s.license}
                </li>
              ))}
            </ul>
            <p className="mt-2 text-[14px]">Photos are freely licensed files from Wikimedia Commons. Authors, licences and file pages of all of them are listed on <a className="underline" href="/sources#photos">sources &amp; credits</a>.</p>
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
}
