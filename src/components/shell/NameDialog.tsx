"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { useApp } from "@/components/providers/AppProviders";
import { api, ApiError } from "@/lib/api";
import { t } from "@/i18n";

const ADJ = ["quiet", "sharp", "lucky", "swift", "keen", "mellow", "bright", "steady", "brave", "clever"];
const NOUN = ["otter", "falcon", "lynx", "heron", "fox", "panda", "koala", "wren", "orca", "gecko"];
const suggestion = () => `${ADJ[Math.floor(Math.random() * ADJ.length)]} ${NOUN[Math.floor(Math.random() * NOUN.length)]}`;

export function NameForm({ initial, onDone, compact = false }: { initial: string; onDone: () => void; compact?: boolean }) {
  const { setMe } = useApp();
  const [value, setValue] = useState(initial || "");
  const [placeholder] = useState(suggestion);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = value.trim() || placeholder;
    setBusy(true);
    setErr(null);
    try {
      setMe(await api.setName(name));
      onDone();
    } catch (x) {
      const reason = x instanceof ApiError ? ((x.body as { reason?: keyof typeof t.name.errors })?.reason ?? "generic") : "generic";
      setErr(t.name.errors[reason] ?? t.name.errors.generic);
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} className="flex flex-col gap-2">
      <div className="flex gap-2">
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          maxLength={20}
          placeholder={placeholder}
          aria-label={t.name.placeholder}
          className={`min-w-0 flex-1 rounded-full bg-white/[0.08] px-5 font-medium text-white outline-none ring-white/30 placeholder:text-white/30 focus:ring-2 ${compact ? "h-11 text-[15px]" : "h-[52px] text-[17px]"}`}
        />
        <button className={`btn ${compact ? "btn-sm" : ""}`} disabled={busy}>
          {t.name.save}
        </button>
      </div>
      {err && <span className="pl-4 text-[13px] text-[#FF8A8A]">{err}</span>}
    </form>
  );
}

export function NameDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="absolute inset-0 z-50 flex items-end justify-center bg-black/55 p-4 sm:items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={t.name.title}
            className="w-full max-w-[420px] rounded-[28px] bg-[#161616] p-6 text-white shadow-2xl"
            initial={{ y: 40, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 30, opacity: 0 }}
            transition={{ type: "spring", stiffness: 380, damping: 34 }}
          >
            <h2 className="font-display text-[30px] font-bold tracking-[-0.04em]">{t.name.title}</h2>
            <p className="mb-5 mt-1.5 text-[15px] text-white/60">{t.name.body}</p>
            <NameForm initial="" onDone={onClose} />
            <div className="mt-4 flex items-center justify-between gap-4">
              <p className="text-[12px] leading-snug text-white/40">{t.name.identityNote}</p>
              <button className="shrink-0 text-[14px] font-semibold text-white/60 hover:text-white" onClick={onClose}>
                {t.name.skip}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
