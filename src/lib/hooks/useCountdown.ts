"use client";

import { useEffect, useState } from "react";
import { formatCountdown, msUntilNextDaily } from "@/lib/daily";

/** Live HH:MM:SS until the next UTC daily. Empty on the server to avoid hydration mismatch. */
export function useCountdown(): string {
  const [text, setText] = useState("");
  useEffect(() => {
    const tick = () => setText(formatCountdown(msUntilNextDaily()));
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, []);
  return text;
}
