"use client";

import { Bug, Gamepad2, Lightbulb, MessageCircle, Send } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { api, ApiError } from "@/lib/api";

const KINDS = [
  { id: "idea", label: "Idea", icon: Lightbulb },
  { id: "game", label: "Game wish", icon: Gamepad2 },
  { id: "bug", label: "Bug", icon: Bug },
  { id: "other", label: "Other", icon: MessageCircle },
] as const;

/** Suggestions and feedback from the bottom of the home page, read in the admin panel. */
export function FeedbackBox() {
  const [kind, setKind] = useState<(typeof KINDS)[number]["id"]>("idea");
  const [text, setText] = useState("");
  const [contact, setContact] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error" | "limit">("idle");
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (text.trim().length < 3) return;
    setState("sending");
    try {
      await api.feedback({ kind, text, ...(contact.trim() ? { contact } : {}) });
      setState("sent");
      setText("");
      setContact("");
    } catch (err) {
      setState(err instanceof ApiError && err.status === 429 ? "limit" : "error");
    }
  };
  return (
    <section id="feedback" className="scroll-mt-24 overflow-hidden rounded-[32px] bg-[var(--card)] p-6 text-[var(--on-card)] sm:p-10">
      <div className="grid gap-8 md:grid-cols-[1fr_1.3fr]">
        <div>
          <div className="text-[13px] font-semibold uppercase tracking-[0.12em] text-white/45">suggestions & feedback</div>
          <h2 className="title-lg mt-2">What should we build next?</h2>
          <p className="mt-3 max-w-[40ch] text-[16px] leading-relaxed text-[var(--on-card-2)]">A game idea, something that felt off, a bug. Everything lands directly with the people who make this.</p>
        </div>
        <AnimatePresence mode="wait" initial={false}>
          {state === "sent" ? (
            <motion.div key="sent" className="flex flex-col items-start justify-center gap-3" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}>
              <motion.span className="grid h-14 w-14 place-items-center rounded-full bg-[#4ade80] text-black" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 400, damping: 18 }}>
                <Send size={22} />
              </motion.span>
              <div className="font-display text-[26px] font-bold tracking-[-0.03em]">Thank you!</div>
              <button className="text-[14px] font-semibold text-white/55 hover:text-white" onClick={() => setState("idle")}>Send another</button>
            </motion.div>
          ) : (
            <motion.form key="form" onSubmit={send} className="flex flex-col gap-3" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Kind">
                {KINDS.map((k) => (
                  <button
                    key={k.id}
                    type="button"
                    role="radio"
                    aria-checked={kind === k.id}
                    onClick={() => setKind(k.id)}
                    className={`inline-flex h-10 items-center gap-1.5 rounded-full px-3.5 text-[14px] font-semibold transition-colors ${kind === k.id ? "bg-white text-black" : "bg-white/[0.07] text-white/70 hover:bg-white/[0.12]"}`}
                  >
                    <k.icon size={15} /> {k.label}
                  </button>
                ))}
              </div>
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value.slice(0, 2000))}
                rows={4}
                placeholder={kind === "game" ? "Which game would you love to play here?" : kind === "bug" ? "What happened, and where?" : "Tell us…"}
                className="w-full resize-none rounded-[20px] bg-white/[0.06] px-4 py-3 text-[16px] leading-relaxed text-white outline-none ring-1 ring-white/[0.06] placeholder:text-white/30 focus:ring-white/30"
                aria-label="Your message"
                required
                minLength={3}
              />
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <input
                  value={contact}
                  onChange={(e) => setContact(e.target.value.slice(0, 120))}
                  placeholder="Contact (optional)"
                  className="h-12 min-w-0 flex-1 rounded-full bg-white/[0.06] px-4 text-[15px] text-white outline-none ring-1 ring-white/[0.06] placeholder:text-white/30 focus:ring-white/30"
                  aria-label="Contact, optional"
                />
                <button type="submit" className="btn h-12 shrink-0" disabled={state === "sending" || text.trim().length < 3}>
                  {state === "sending" ? "Sending…" : "Send"} <Send size={16} />
                </button>
              </div>
              <p className="text-[12px] text-white/35">
                {state === "error" ? "That didn't go through. Please try again." : state === "limit" ? "That's a lot of messages for now. Try again in an hour." : "Only your message (and a contact if you add one) is stored. See the privacy page."}
              </p>
            </motion.form>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}
