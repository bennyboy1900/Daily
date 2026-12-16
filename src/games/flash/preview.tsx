import { MiniChrome, MiniScore } from "@/components/ui/Mini";
import type { PreviewPanels } from "../ui-types";

const LIT = [1, 4, 6, 11, 13, 14];

export const flashPreview: PreviewPanels = (accent) => [
  <MiniChrome key="a" label="3 / 5">
    <div className="absolute inset-x-4 bottom-4 top-11 grid grid-cols-4 gap-1.5" style={{ ["--accent" as string]: accent }}>
      {Array.from({ length: 16 }, (_, i) => (
        <span
          key={i}
          className="pv aspect-square rounded-[9px]"
          style={{ background: "var(--mini-2)", animation: LIT.includes(i) ? `pv-flash 3.2s ${(LIT.indexOf(i) % 3) * 60}ms ease-in-out infinite` : undefined }}
        />
      ))}
    </div>
  </MiniChrome>,
  <MiniChrome key="b" label="3 / 5" button="check">
    <div className="absolute inset-x-4 bottom-16 top-11 grid grid-cols-4 gap-1.5">
      {Array.from({ length: 16 }, (_, i) => (
        <span key={i} className="aspect-square rounded-[9px]" style={{ background: [1, 6, 11, 14].includes(i) ? "#f4f4f0" : "var(--mini-2)" }} />
      ))}
    </div>
  </MiniChrome>,
  <MiniChrome key="c" label="result" button="arrow" bg="#121212">
    <MiniScore value="8.10" line="5 of 6 remembered." />
    <div className="absolute bottom-4 left-4 grid w-[100px] grid-cols-4 gap-1">
      {Array.from({ length: 16 }, (_, i) => {
        const hit = [1, 4, 6, 11, 14].includes(i), miss = i === 13, wrong = i === 9;
        return <span key={i} className="aspect-square rounded-[5px]" style={{ background: hit ? accent : "var(--mini-2)", outline: miss ? "1.5px dashed #FFC93C" : wrong ? "1.5px solid #FF5D5D" : undefined, outlineOffset: -1.5 }} />;
      })}
    </div>
  </MiniChrome>,
];
