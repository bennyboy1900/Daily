import { MiniChrome, MiniScore } from "@/components/ui/Mini";
import type { PreviewPanels } from "../ui-types";

export const speedPreview: PreviewPanels = (accent) => [
  <MiniChrome key="a" label="1 / 5">
    <div className="absolute inset-x-4 top-1/2 h-px -translate-y-1/2 bg-white/10" />
    <span className="pv absolute left-5 top-1/2 h-8 w-8 -translate-y-1/2 rounded-full" style={{ background: accent, boxShadow: `0 0 24px ${accent}88`, ["--dx" as string]: "150px", animation: "pv-move-x 1.6s var(--ease-in-out) infinite" }} />
  </MiniChrome>,
  <MiniChrome key="b" label="1 / 5" button="check">
    <div className="absolute inset-x-4 top-[38%] h-px bg-white/10" />
    <span className="pv absolute left-5 top-[38%] h-8 w-8 -translate-y-1/2 rounded-full bg-white" style={{ ["--dx" as string]: "150px", animation: "pv-move-x 2.1s var(--ease-in-out) infinite" }} />
    <div className="absolute inset-x-4 top-[62%] h-px bg-white/10" />
    <span className="pv absolute left-5 top-[62%] h-8 w-8 -translate-y-1/2 rounded-full" style={{ background: accent, ["--dx" as string]: "150px", animation: "pv-move-x 1.7s var(--ease-in-out) infinite" }} />
  </MiniChrome>,
  <MiniChrome key="c" label="race" button="arrow" bg="#121212">
    <div className="absolute inset-x-4 top-1/2 flex -translate-y-1/2 flex-col gap-6">
      {[accent, "#fff"].map((c, i) => (
        <div key={c} className="relative h-5">
          <div className="absolute inset-x-0 top-1/2 h-px bg-white/10" />
          <span className="pv absolute left-0 top-0 h-5 w-5 rounded-full" style={{ background: c, ["--dx" as string]: i ? "120px" : "160px", animation: "pv-move-x 2.4s var(--ease-in-out) infinite" }} />
        </div>
      ))}
    </div>
  </MiniChrome>,
];
