import { MiniChrome, MiniScore } from "@/components/ui/Mini";
import type { PreviewPanels } from "../ui-types";

const HUE = "linear-gradient(180deg,#ff3b30,#ff9500,#ffeb3b,#4cd964,#5ac8fa,#3a5bff,#c03bff,#ff3b6b)";

export const colorPreview: PreviewPanels = () => [
  <MiniChrome key="a" label="1 / 5" button="check">
    {/* the recreate screen: the colour you're mixing, and its three sliders */}
    <div className="absolute inset-0 flex items-center justify-center gap-3 px-5 py-9">
      <div className="pv h-full flex-1 rounded-[18px] shadow-[0_10px_30px_-10px_rgba(0,0,0,0.6)]" style={{ background: "#6E9BF0", animation: "pv-hue 5s ease-in-out infinite" }} />
      {[
        [HUE, "52%", "pv-slide-b"],
        ["linear-gradient(180deg,#3a6df0,#c9d3e6)", "30%", "pv-slide-a"],
        ["linear-gradient(180deg,#e4ebff,#0b0b0b)", "18%", "pv-slide-c"],
      ].map(([bg, top, anim]) => (
        <div key={anim} className="relative h-full w-[18px] rounded-full shadow-[inset_0_0_0_1px_rgba(255,255,255,0.12)]" style={{ background: bg }}>
          <span className="pv absolute left-1/2 h-[24px] w-[24px] -translate-x-1/2 rounded-full border-[3px] border-white shadow-[0_3px_10px_rgba(0,0,0,0.45)]" style={{ top, animation: `${anim} 5s ease-in-out infinite` }} />
        </div>
      ))}
    </div>
  </MiniChrome>,
  <MiniChrome key="b" label="1 / 5" button="arrow">
    <div className="absolute inset-x-0 top-0 h-[58%]" style={{ background: "#E8604C" }} />
    <div className="absolute inset-x-0 bottom-0 h-[42%]" style={{ background: "#E2506A" }} />
    <MiniScore value="8.74" line="Your brain took a sharp snapshot." color="#160303" />
  </MiniChrome>,
  <MiniChrome key="c" label="today" button={null}>
    <div className="absolute inset-x-4 bottom-8 top-8 flex flex-col justify-center gap-2">
      {[["#3d7cf0", "#4a86ef"], ["#f2b33d", "#e9a843"], ["#3db68a", "#58b58f"], ["#d04f8d", "#b9578c"], ["#7d6ee8", "#8a83d9"]].map(([a, b], i) => (
        <div key={i} className="flex h-[30px] overflow-hidden rounded-lg">
          <span className="flex-1" style={{ background: a }} />
          <span className="flex-1" style={{ background: b }} />
        </div>
      ))}
    </div>
  </MiniChrome>,
];
