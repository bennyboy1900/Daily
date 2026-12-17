"use client";

import { useEffect } from "react";

/** While mounted, the page itself cannot scroll or rubber-band: game pages are one fixed screen. */
export function useFixedPage(on = true) {
  useEffect(() => {
    if (!on) return;
    const html = document.documentElement;
    html.classList.add("fixed-page");
    window.scrollTo(0, 0);
    return () => html.classList.remove("fixed-page");
  }, [on]);
}
