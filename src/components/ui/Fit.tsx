"use client";

import { useLayoutEffect, useRef } from "react";

/**
 * A screen inside the game panel that never scrolls: it fills the panel, and when its content is
 * taller than the panel (small phones, short laptop windows, an opened accordion) the whole screen
 * scales down as one piece until it fits. Layout inside works as usual (flex column, mt-auto …).
 */
export function Fit({ className = "", children }: { className?: string; children: React.ReactNode }) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const o = outer.current;
    const i = inner.current;
    if (!o || !i) return;
    let raf = 0;
    let last = "";
    const fit = () => {
      raf = 0;
      const W = o.clientWidth;
      const H = o.clientHeight;
      if (!W || !H) return;
      // Does the content fit at this scale? Lay it out at width W/scale with auto height and compare.
      // offsetHeight, not scrollHeight: entrance animations (translate/scale) and glows must not count.
      i.style.transform = "";
      const fits = (s: number) => {
        i.style.width = `${W / s}px`;
        i.style.height = "auto";
        return i.offsetHeight * s <= H + 0.5;
      };
      let scale = 1;
      if (!fits(1)) {
        // Text reflows when the content gets wider, so search for the largest scale that fits.
        let lo = 0.5;
        let hi = 1;
        for (let k = 0; k < 8; k++) {
          const mid = (lo + hi) / 2;
          if (fits(mid)) lo = mid;
          else hi = mid;
        }
        scale = lo;
      }
      i.style.width = `${W / scale}px`;
      i.style.height = `${H / scale}px`;
      i.style.transform = scale < 1 ? `scale(${scale})` : "";
      const key = `${W}x${H}@${scale.toFixed(3)}`;
      if (key !== last) {
        last = key;
        o.dataset.scale = scale.toFixed(3);
      }
    };
    const schedule = () => {
      if (!raf) raf = window.requestAnimationFrame(fit);
    };
    fit();
    // Entrance animations settle within a second or so: fit again once they have.
    const timers = [250, 700, 1400].map((ms) => window.setTimeout(schedule, ms));
    // Re-fit when the panel changes size or anything inside grows or shrinks (count-ups, accordions, late images, fonts).
    const ro = new ResizeObserver(schedule);
    ro.observe(o);
    const watchChildren = () => {
      for (const c of Array.from(i.children)) ro.observe(c);
    };
    watchChildren();
    const mo = new MutationObserver(() => {
      watchChildren();
      schedule();
    });
    mo.observe(i, { childList: true, subtree: true, characterData: false });
    document.fonts?.ready.then(schedule).catch(() => {});
    return () => {
      timers.forEach((t) => window.clearTimeout(t));
      ro.disconnect();
      mo.disconnect();
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div ref={outer} className="fit-outer absolute inset-0 overflow-hidden">
      <div ref={inner} className={`fit-inner absolute left-0 top-0 origin-top-left ${className}`}>
        {children}
      </div>
    </div>
  );
}
