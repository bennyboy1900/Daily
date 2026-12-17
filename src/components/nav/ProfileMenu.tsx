"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { NameForm } from "@/components/shell/NameDialog";
import { t } from "@/i18n";

export function Avatar({ name, size = 36 }: { name: string; size?: number }) {
  const initial = name.trim().charAt(0).toUpperCase() || "?";
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) % 360;
  return (
    <span className="grid place-items-center rounded-full font-display font-bold text-[#111]" style={{ width: size, height: size, background: `oklch(0.84 0.12 ${h})`, fontSize: size * 0.45 }}>
      {initial}
    </span>
  );
}

export function ProfileMenu() {
  const { me, theme, toggleTheme } = useApp();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  if (!me) return <span className="h-11 w-11" />;
  return (
    <div ref={ref} className="relative">
      <button className="icon-btn" aria-label={t.nav.profile} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <Avatar name={me.displayName} size={34} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            className="absolute right-0 top-[52px] z-50 w-[300px] rounded-[22px] bg-[var(--card)] p-5 text-[var(--on-card)] shadow-[var(--shadow-card-hover)]"
            initial={{ opacity: 0, y: -8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 420, damping: 32 }}
            style={{ transformOrigin: "top right" }}
          >
            <div className="flex items-center gap-3">
              <Avatar name={me.displayName} size={44} />
              <div className="min-w-0">
                <div className="truncate font-display text-[20px] font-bold tracking-tight">{me.displayName}</div>
                <div className="text-[13px] text-[var(--on-card-2)]">
                  {t.final.streak}: {t.final.days(me.streak.current)} · best {me.streak.longest}
                </div>
              </div>
            </div>
            <div className="mt-4">
              <NameForm initial={me.name ?? ""} compact onDone={() => setOpen(false)} />
            </div>
            <p className="mt-3 text-[12px] leading-snug text-[var(--on-card-3)]">{t.name.identityNote}</p>
            {/* The theme switch lives here since the header's eyes button took its place. */}
            <button className="mt-4 flex w-full items-center justify-between rounded-2xl bg-white/[0.06] px-4 py-3 text-[15px] font-semibold transition-colors hover:bg-white/[0.1]" onClick={toggleTheme} aria-label={t.nav.theme}>
              <span>{theme === "dark" ? "Dark mode" : "Light mode"}</span>
              {theme === "dark" ? <Moon size={18} /> : <Sun size={18} />}
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
