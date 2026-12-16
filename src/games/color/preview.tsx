import { MiniChrome, MiniScore } from "@/components/ui/Mini";
import type { PreviewPanels } from "../ui-types";

const HUE = "linear-gradient(180deg,#ff3b30,#ff9500,#ffeb3b,#4cd964,#5ac8fa,#3a5bff,#c03bff,#ff3b6b)";

export const colorPreview: PreviewPanels = () => [
  <MiniChrome key="a" label="1 / 5" dark={false} button="check" bg="#6E9BF0">
    <div className="pv absolute inset-0" style={{ background: "#6E9BF0", animation: "pv-hue 5s ease-in-out infinite" }} />
    <div className="absolute inset-y-0 left-0 flex">
      <div className="relative h-full w-[26px]" style={{ background: HUE }}>
        <span className="pv absolute left-1/2 top-[52%] h-[22px] w-[22px] -translate-x-1/2 rounded-full bg-white shadow-md" style={{ animation: "pv-slide-b 5s ease-in-out infinite" }} />
      </div>
      <div className="relative h-full w-[26px]" style={{ background: "linear-gradient(180deg,#3a6df0,#c9d3e6)" }}>
        <span className="pv absolute left-1/2 top-[30%] h-[22px] w-[22px] -translate-x-1/2 rounded-full bg-white shadow-md" style={{ animation: "pv-slide-a 5s ease-in-out infinite" }} />
      </div>
      <div className="relative h-full w-[26px]" style={{ background: "linear-gradient(180deg,#e4ebff,#0b0b0b)" }}>
        <span className="pv absolute left-1/2 top-[18%] h-[22px] w-[22px] -translate-x-1/2 rounded-full bg-white shadow-md" style={{ animation: "pv-slide-c 5s ease-in-out infinite" }} />
      </div>
    </div>
  </MiniChrome>,
  <MiniChrome key="b" label="1 / 5" button="arrow">
    <div className="absolute inset-x-0 top-0 h-[58%]" style={{ background: "#E8604C" }} />
    <div className="absolute inset-x-0 bottom-0 h-[42%]" style={{ background: "#E2506A" }} />
    <MiniScore value="8.74" line="Your brain took a sharp snapshot." color="#160303" />
  </MiniChrome>,
  <MiniChrome key="c" label="today" button={null}>
    <div className="absolute inset-x-4 top-10 font-display text-[30px] font-bold tracking-[-0.04em] tnum">41.20<span className="text-white/40">/50</span></div>
    <div className="absolute inset-x-4 bottom-5 flex flex-col gap-1.5">
      {[["#3d7cf0", "#4a86ef"], ["#f2b33d", "#e9a843"], ["#3db68a", "#58b58f"], ["#d04f8d", "#b9578c"], ["#7d6ee8", "#8a83d9"]].map(([a, b], i) => (
        <div key={i} className="flex h-[22px] overflow-hidden rounded-md">
          <span className="flex-1" style={{ background: a }} />
          <span className="flex-1" style={{ background: b }} />
        </div>
      ))}
    </div>
  </MiniChrome>,
];
