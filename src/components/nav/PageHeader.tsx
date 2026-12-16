import { BackLink } from "./BackLink";

/** The shared head of the streak, archive and leaderboard pages: back link, title, one line of intro. */
export function PageHeader({ title, body }: { title: string; body: string }) {
  return (
    <header>
      <BackLink />
      <h1 className="title-lg mt-1 px-1">{title}</h1>
      <p className="mt-2 max-w-[60ch] px-1 text-[16px] text-[var(--ink-2)]">{body}</p>
    </header>
  );
}
