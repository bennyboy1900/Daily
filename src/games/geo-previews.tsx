/**
 * Preview stacks for the geography games: illustrations only, never a real daily
 * task or a community result. Outlines here are simple hand-drawn shapes.
 */
import { Flag } from "@/components/geo/Flag";
import { MiniChrome, MiniScore } from "@/components/ui/Mini";
import type { PreviewPanels } from "./ui-types";

function Bars({ accent }: { accent: string }) {
  return (
    <MiniChrome>
      <div className="absolute inset-x-4 top-10 font-display text-[30px] font-bold tracking-[-0.04em] tnum">38.4<span className="text-white/40">/50</span></div>
      <div className="absolute inset-x-4 bottom-5 flex flex-col gap-1.5">
        {[0.9, 0.62, 0.8, 0.45, 0.74].map((w, i) => (
          <div key={i} className="h-[22px] overflow-hidden rounded-md bg-white/[0.07]">
            <span className="pv block h-full origin-left rounded-md" style={{ width: `${w * 100}%`, background: accent, opacity: 0.55 + w * 0.45, animation: `pv-fill 0.9s ${i * 0.08}s both` }} />
          </div>
        ))}
      </div>
    </MiniChrome>
  );
}

/** A stylised globe: sea, a few land blobs, a pin. */
function MiniGlobe({ accent, pin = true }: { accent: string; pin?: boolean }) {
  return (
    <svg viewBox="0 0 160 160" className="h-full w-full">
      <defs>
        <radialGradient id="pvsea" cx="38%" cy="32%" r="75%"><stop offset="0%" stopColor="#1d3550" /><stop offset="100%" stopColor="#0b1624" /></radialGradient>
        <clipPath id="pvclip"><circle cx="80" cy="80" r="74" /></clipPath>
      </defs>
      <circle cx="80" cy="80" r="74" fill="url(#pvsea)" />
      <g clipPath="url(#pvclip)" fill="#d9d3c4" opacity=".9" className="pv" style={{ animation: "pv-drift 9s linear infinite" }}>
        <path d="M30 40c14-10 34-8 44 2s4 22-6 26-10 14-22 12-26-12-24-22 2-12 8-18z" />
        <path d="M92 28c12-4 30 2 38 12s0 18-10 18-14 8-24 4-12-14-10-20 0-12 6-14z" />
        <path d="M70 92c10-2 18 6 18 16s-6 24-14 28-12-8-12-18-2-24 8-26z" />
        <path d="M112 96c10 0 22 6 22 14s-10 12-18 10-14-6-14-12 2-12 10-12z" />
      </g>
      {pin && (
        <g transform="translate(98 64)">
          <circle r="11" fill={accent} opacity=".25" className="pv" style={{ animation: "pv-breathe 2.2s ease-in-out infinite" }} />
          <circle r="5" fill={accent} stroke="#111" strokeWidth="2" />
        </g>
      )}
    </svg>
  );
}

export const countryPreview: PreviewPanels = (accent) => [
  <MiniChrome key="a" bg="#0d1420">
    <div className="absolute left-4 top-9 flex items-center gap-2"><Flag cc="pt" size={16} rounded={2} /><span className="font-display text-[14px] font-bold">Portugal</span></div>
    <div className="absolute inset-x-6 top-[60px] aspect-square"><MiniGlobe accent={accent} /></div>
  </MiniChrome>,
  <MiniChrome key="b" bg="#101826">
    <MiniScore value="9.40" line="Right on the coast." />
  </MiniChrome>,
  <MiniChrome key="c" bg="#0f1521">
    <div className="absolute inset-4 top-9 rounded-2xl border-2 border-dashed p-3" style={{ borderColor: `${accent}88` }}>
      <div className="flex items-center gap-2"><Flag cc="pt" size={20} rounded={3} /><span className="font-display text-[15px] font-bold">Portugal</span></div>
      <div className="mt-3 grid grid-cols-5 gap-1">{[1, 1, 1, 0.6, 0.9].map((o, i) => <span key={i} className="h-6 rounded" style={{ background: accent, opacity: o }} />)}</div>
      <div className="absolute bottom-4 right-3 -rotate-12 rounded-lg border-[3px] px-2 py-0.5 font-display text-[13px] font-bold uppercase" style={{ borderColor: accent, color: accent }}>explored</div>
    </div>
  </MiniChrome>,
];

export const flagsPreview: PreviewPanels = (accent) => [
  <MiniChrome key="a" bg="#111521">
    <p className="absolute inset-x-4 top-9 font-display text-[15px] font-bold leading-tight">Which is the flag of Ireland?</p>
    <div className="absolute inset-x-3 top-[86px] grid grid-cols-3 gap-1.5">
      {["it", "ie", "ci", "mx", "ng", "hu", "in", "ne", "sn"].map((cc) => (
        <div key={cc} className="grid aspect-[4/3] place-items-center rounded-lg bg-white/[0.06] p-1" style={cc === "ie" ? { boxShadow: `0 0 0 2px ${accent}` } : undefined}>
          <Flag cc={cc} size={24} rounded={2} shadow={false} />
        </div>
      ))}
    </div>
  </MiniChrome>,
  <MiniChrome key="b" bg="#141a28"><MiniScore value="9.70" line="Right, in 3.4 s." /></MiniChrome>,
  <Bars key="c" accent={accent} />,
];

export const scalePreview: PreviewPanels = (accent) => [
  <MiniChrome key="a" bg="#12131c">
    <p className="absolute inset-x-4 top-9 font-display text-[14px] font-bold leading-tight">Resize it to its true size.</p>
    <svg viewBox="0 0 200 140" className="absolute inset-x-2 top-[70px] h-[140px] w-[204px]">
      <path d="M20 40 70 30 95 60 80 110 40 115 15 80z" fill="rgba(255,255,255,0.16)" stroke="rgba(255,255,255,0.75)" strokeWidth="1.5" />
      <path className="pv" d="M120 50 160 40 185 70 170 100 130 105 112 78z" fill={accent} fillOpacity=".55" stroke={accent} strokeWidth="1.5" style={{ transformOrigin: "150px 72px", animation: "pv-breathe 2.6s ease-in-out infinite" }} />
    </svg>
    <div className="absolute inset-x-4 bottom-8 h-2 rounded-full" style={{ background: `linear-gradient(90deg, rgba(255,255,255,0.12), ${accent})` }} />
  </MiniChrome>,
  <MiniChrome key="b" bg="#171826"><MiniScore value="8.20" line="Only 9% too big." /></MiniChrome>,
  <Bars key="c" accent={accent} />,
];

export const versusPreview: PreviewPanels = (accent) => [
  <MiniChrome key="a" bg="#16121c">
    <div className="absolute inset-x-4 top-10 flex justify-between">
      {[["ca", "Canada"], ["mx", "Mexico"]].map(([cc, n]) => (
        <div key={cc} className="flex w-[44%] flex-col items-center gap-1.5"><Flag cc={cc!} size={26} /><span className="font-display text-[13px] font-bold">{n}</span></div>
      ))}
    </div>
    <div className="pv absolute inset-x-6 top-[120px] h-[5px] rounded-full" style={{ background: `linear-gradient(90deg, rgba(255,255,255,0.4), ${accent})`, animation: "pv-tilt 3s ease-in-out infinite" }} />
    <div className="absolute left-1/2 top-[126px] h-0 w-0 -translate-x-1/2 border-x-[9px] border-b-[16px] border-x-transparent border-b-white/30" />
    <p className="absolute inset-x-4 bottom-10 text-center font-display text-[16px] font-bold">Mexico: 3.2×</p>
  </MiniChrome>,
  <MiniChrome key="b" bg="#1b1522"><MiniScore value="8.60" line="Right side, close ratio." /></MiniChrome>,
  <Bars key="c" accent={accent} />,
];

export const rankingsPreview: PreviewPanels = (accent) => [
  <MiniChrome key="a" bg="#101a17">
    <p className="absolute inset-x-4 top-9 font-display text-[14px] font-bold">Sort from highest to lowest.</p>
    <div className="absolute inset-x-3 top-[66px] flex flex-col gap-1.5">
      {[["in", "India"], ["ng", "Nigeria"], ["de", "Germany"], ["pe", "Peru"], ["is", "Iceland"]].map(([cc, n], i) => (
        <div key={cc} className="flex items-center gap-2 rounded-lg bg-white/[0.07] px-2 py-1.5" style={i === 2 ? { boxShadow: `0 0 0 2px ${accent}` } : undefined}>
          <span className="w-3 text-[11px] font-bold text-white/45">{i + 1}</span><Flag cc={cc!} size={13} rounded={2} shadow={false} /><span className="text-[12px] font-semibold">{n}</span>
        </div>
      ))}
    </div>
  </MiniChrome>,
  <MiniChrome key="b" bg="#13201c"><MiniScore value="9/10" line="One pair swapped." /></MiniChrome>,
  <Bars key="c" accent={accent} />,
];

export const mysteryPreview: PreviewPanels = (accent) => [
  <MiniChrome key="a" bg="#1a1512">
    <div className="absolute inset-x-3 top-9 flex flex-col gap-1.5">
      {["It is in Europe.", "It has no coastline.", "It borders 8 countries."].map((c, i) => (
        <div key={c} className="flex items-center gap-2 rounded-lg bg-white/[0.07] px-2 py-1.5 text-[12px] font-medium">
          <span className="grid h-4 w-4 shrink-0 place-items-center rounded-full text-[9px] font-bold text-black" style={{ background: accent }}>{i + 1}</span>{c}
        </div>
      ))}
    </div>
    <div className="absolute inset-x-3 bottom-6 grid grid-cols-2 gap-1.5">
      {[["at", "Austria"], ["hu", "Hungary"], ["ch", "Switzerland"], ["cz", "Czechia"]].map(([cc, n]) => (
        <div key={cc} className="flex items-center gap-1.5 rounded-lg bg-white/[0.06] px-2 py-1.5 text-[11px] font-semibold"><Flag cc={cc!} size={11} rounded={2} shadow={false} />{n}</div>
      ))}
    </div>
  </MiniChrome>,
  <MiniChrome key="b" bg="#201a15"><MiniScore value="7.00" line="Solved with three clues." /></MiniChrome>,
  <Bars key="c" accent={accent} />,
];
