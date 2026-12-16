import type { RunId } from "@/games/types";

/** Custom glyphs, drawn on a 24×24 grid in the game's ink color. */
export function GameGlyph({ id, size = 24 }: { id: RunId; size?: number }) {
  const common = { width: size, height: size, viewBox: "0 0 24 24", fill: "none", "aria-hidden": true } as const;
  switch (id) {
    case "color":
      return (
        <svg {...common}>
          <rect x="4" y="3.5" width="3.6" height="17" rx="1.8" fill="currentColor" opacity=".35" />
          <rect x="10.2" y="3.5" width="3.6" height="17" rx="1.8" fill="currentColor" opacity=".35" />
          <rect x="16.4" y="3.5" width="3.6" height="17" rx="1.8" fill="currentColor" opacity=".35" />
          <circle cx="5.8" cy="8" r="2.9" fill="currentColor" />
          <circle cx="12" cy="15" r="2.9" fill="currentColor" />
          <circle cx="18.2" cy="10.5" r="2.9" fill="currentColor" />
        </svg>
      );
    case "time":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8.2" stroke="currentColor" strokeWidth="2.4" />
          <circle cx="12" cy="12" r="4.2" stroke="currentColor" strokeWidth="2.2" opacity=".5" />
          <path d="M12 3.8a8.2 8.2 0 0 1 8.2 8.2H12z" fill="currentColor" />
        </svg>
      );
    case "pattern":
      return (
        <svg {...common}>
          {[0, 1, 2].flatMap((y) =>
            [0, 1, 2].map((x) => {
              const odd = (x === 2 && y === 0) || (x === 0 && y === 2);
              return (
                <rect key={`${x}${y}`} x={3.2 + x * 6.2} y={3.2 + y * 6.2} width="5" height="5" rx="1.6"
                  fill={odd ? "none" : "currentColor"} stroke={odd ? "currentColor" : "none"} strokeWidth="1.6" opacity={odd ? 1 : 0.35 + 0.22 * ((x + y) % 3)} />
              );
            }),
          )}
        </svg>
      );
    case "dots":
      return (
        <svg {...common} fill="currentColor">
          <circle cx="6" cy="7" r="2.2" /><circle cx="12.5" cy="5.4" r="1.7" /><circle cx="18" cy="8.2" r="2.4" />
          <circle cx="9.2" cy="12.4" r="2" /><circle cx="15.4" cy="13.2" r="1.6" /><circle cx="5.4" cy="17.6" r="1.7" />
          <circle cx="11.6" cy="18.6" r="2.3" /><circle cx="18.2" cy="17.8" r="1.9" />
        </svg>
      );
    case "flash":
      return (
        <svg {...common}>
          {[0, 1, 2].flatMap((y) =>
            [0, 1, 2].map((x) => {
              const lit = [0, 4, 5, 6].includes(y * 3 + x);
              return <rect key={`${x}${y}`} x={3.2 + x * 6.2} y={3.2 + y * 6.2} width="5" height="5" rx="1.6" fill="currentColor" opacity={lit ? 1 : 0.28} />;
            }),
          )}
        </svg>
      );
    case "spot":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="7.6" stroke="currentColor" strokeWidth="2.2" />
          <path d="M12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="12" cy="12" r="2.6" fill="currentColor" />
        </svg>
      );
    case "speed":
      return (
        <svg {...common}>
          <path d="M2.5 8.5h6M1.5 12h5.5M2.5 15.5h6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" opacity=".45" />
          <circle cx="15" cy="12" r="6.5" fill="currentColor" />
        </svg>
      );
    case "ratio":
      return (
        <svg {...common}>
          <rect x="3.5" y="3.5" width="17" height="17" rx="4" stroke="currentColor" strokeWidth="2.2" />
          <path d="M5.8 4.6h9.2L6.2 18.4H5.6a1.1 1.1 0 0 1-1.1-1.1V5.9a1.3 1.3 0 0 1 1.3-1.3z" fill="currentColor" />
        </svg>
      );
    case "mix":
      return (
        <svg {...common}>
          <rect x="3" y="3" width="8" height="8" rx="2.6" fill="#FF5470" />
          <circle cx="17" cy="7" r="4" fill="#3DA9FC" />
          <circle cx="7" cy="17" r="4" fill="#FFC93C" />
          <rect x="13" y="13" width="8" height="8" rx="2.6" fill="#4ADE80" transform="rotate(12 17 17)" />
        </svg>
      );
  }
}
