"use client";

import { usePathname } from "next/navigation";
import { markView } from "@/lib/nav-history";
import { MotionConfig } from "motion/react";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import type { MeResponse } from "@/lib/api-types";
import { utcDate } from "@/lib/daily";
import { AllGamesDrawer } from "@/components/nav/AllGamesDrawer";
import { LockInWipeProvider } from "@/components/lockin/LockInWipe";

interface AppState {
  me: MeResponse | null;
  refreshMe: () => Promise<MeResponse | null>;
  setMe: (m: MeResponse) => void;
  drawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
  theme: "light" | "dark";
  toggleTheme: () => void;
}

const Ctx = createContext<AppState | null>(null);

export function useApp(): AppState {
  const c = useContext(Ctx);
  if (!c) throw new Error("useApp outside provider");
  return c;
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [me, setMe] = useState<MeResponse | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const pathname = usePathname();
  useEffect(() => markView(), [pathname]);

  const refreshMe = useCallback(async () => {
    try {
      const m = await api.me();
      setMe(m);
      return m;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    void refreshMe();
    setTheme((document.documentElement.dataset.theme as "light" | "dark") ?? "light");
    // Refresh when the daily rolls over or the tab comes back.
    const onVis = () => {
      if (document.visibilityState === "visible") void refreshMe();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [refreshMe]);

  useEffect(() => {
    if (!me) return;
    const id = window.setInterval(() => {
      if (utcDate() !== me.today) void refreshMe();
    }, 30_000);
    return () => window.clearInterval(id);
  }, [me, refreshMe]);

  const toggleTheme = useCallback(() => {
    setTheme((t) => {
      const next = t === "dark" ? "light" : "dark";
      document.documentElement.dataset.theme = next;
      try {
        localStorage.setItem("knack:theme", next);
      } catch {}
      return next;
    });
  }, []);

  const value = useMemo(
    () => ({ me, refreshMe, setMe, drawerOpen, setDrawerOpen, theme, toggleTheme }),
    [me, refreshMe, drawerOpen, theme, toggleTheme],
  );

  return (
    <Ctx.Provider value={value}>
      <MotionConfig reducedMotion="user">
        <LockInWipeProvider>
          {children}
          <AllGamesDrawer />
        </LockInWipeProvider>
      </MotionConfig>
    </Ctx.Provider>
  );
}
