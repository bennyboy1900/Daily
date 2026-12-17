import { MiniChrome, MiniScore } from "@/components/ui/Mini";
import type { PreviewPanels } from "../ui-types";

// The "house" outline from objects.data.ts, pre-drawn so the home page does not load every outline.
const HOUSE_SMALL = "M246 125L237 129L233 132L113 252L108 260L106 265L106 416L107 418L111 423L115 425L205 425L207 424L213 419L214 416L214 333L215 332L218 329L282 329L286 333L286 416L288 419L291 423L295 425L385 425L387 424L393 419L394 416L394 265L393 260L387 252L267 132L263 129L254 125Z";
const HOUSE_BIG = "M744 70L732 75L727 79L562 244L555 255L553 261L553 467L554 470L560 477L566 480L688 480L691 479L699 472L701 467L701 355L702 352L707 349L794 349L799 355L799 467L801 472L806 477L812 480L934 480L937 479L945 472L947 467L947 261L945 255L938 244L773 79L768 75L756 70Z";

export const differencePreview: PreviewPanels = (accent) => [
  <MiniChrome key="a" label="1 / 5" button="check">
    <svg className="absolute inset-x-4 top-12 h-[110px]" viewBox="0 0 1000 550">
      <path d={HOUSE_SMALL} fill={accent} />
      <path className="pv" d={HOUSE_BIG} fill="#f4f4f0" style={{ transformOrigin: "750px 275px", animation: "pv-breathe 3s ease-in-out infinite" }} />
    </svg>
    <div className="absolute inset-x-0 bottom-16 text-center font-display text-[34px] font-bold tracking-[-0.05em] tnum">
      <span className="text-white/45">+</span>140<span className="text-[18px] text-white/45">%</span>
    </div>
  </MiniChrome>,
  <MiniChrome key="b" label="1 / 5" button="arrow">
    <MiniScore value="8.62" line="Sharp eye for area." />
  </MiniChrome>,
  <MiniChrome key="c" label="2 / 5" button="check">
    <svg className="absolute inset-x-4 top-12 h-[110px]" viewBox="0 0 200 110">
      <rect x="18" y="32" width="54" height="54" rx="4" fill={accent} />
      <rect className="pv" x="104" y="12" width="84" height="84" rx="5" fill="#f4f4f0" style={{ transformOrigin: "146px 54px", animation: "pv-breathe 3s ease-in-out infinite" }} />
    </svg>
  </MiniChrome>,
];
