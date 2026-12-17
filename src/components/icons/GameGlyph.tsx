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
    case "difference":
      return (
        <svg {...common}>
          <rect x="2.8" y="7.5" width="9.6" height="9.6" rx="2.2" fill="currentColor" opacity=".45" />
          <rect x="11" y="3.2" width="10.2" height="14" rx="2.6" fill="currentColor" />
          <path d="M3 20.6h18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" opacity=".5" />
          <path d="M12.4 19.4v2.4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case "price":
      return (
        <svg {...common}>
          <path d="M3.5 12.6 11.4 4.7a2 2 0 0 1 1.4-.6h5.1a2 2 0 0 1 2 2v5.1a2 2 0 0 1-.6 1.4l-7.9 7.9a2 2 0 0 1-2.8 0l-5.1-5.1a2 2 0 0 1 0-2.8z" fill="currentColor" />
          <circle cx="16.2" cy="7.8" r="1.7" fill="var(--accent, #fff)" />
        </svg>
      );
    case "match":
      return (
        <svg {...common}>
          <rect x="3" y="3.5" width="8" height="6" rx="2" fill="currentColor" />
          <rect x="3" y="14.5" width="8" height="6" rx="2" fill="currentColor" opacity=".4" />
          <circle cx="17.6" cy="6.5" r="3.1" fill="currentColor" opacity=".4" />
          <circle cx="17.6" cy="17.5" r="3.1" fill="currentColor" />
          <path d="M11 6.6c3 0 3.2 10.9 6.6 10.9" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
        </svg>
      );
    case "when":
      return (
        <svg {...common}>
          <path d="M2.5 15.5h19" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity=".45" />
          {[4, 8, 12, 16, 20].map((x, i) => (
            <path key={x} d={`M${x} ${i === 2 ? 9 : 12.5}v3`} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" opacity={i === 2 ? 1 : 0.55} />
          ))}
          <path d="M12 3.2 15 7H9z" fill="currentColor" />
        </svg>
      );
    case "lean":
      return (
        <svg {...common}>
          <rect x="2.5" y="3.5" width="9" height="11" rx="2.6" fill="currentColor" />
          <rect x="13.5" y="3.5" width="8" height="11" rx="2.6" fill="currentColor" opacity=".38" />
          <rect x="2.5" y="17.6" width="13" height="3" rx="1.5" fill="currentColor" />
          <rect x="17.2" y="17.6" width="4.3" height="3" rx="1.5" fill="currentColor" opacity=".38" />
        </svg>
      );
    case "higher":
      return (
        <svg {...common}>
          <rect x="3.5" y="11" width="7" height="9.5" rx="2" fill="currentColor" opacity=".4" />
          <rect x="13.5" y="5" width="7" height="15.5" rx="2" fill="currentColor" />
          <path d="M17 1.8v1.4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case "trend":
      return (
        <svg {...common}>
          <path d="M3 17.5 8 12l3.6 2.8 4-5.6" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M15.6 9.2 21 4.5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeDasharray="0.1 3.6" />
          <circle cx="15.6" cy="9.2" r="2.1" fill="currentColor" />
        </svg>
      );
    case "bars":
      return (
        <svg {...common}>
          <rect x="3.2" y="11" width="4.4" height="9.6" rx="1.4" fill="currentColor" opacity=".55" />
          <rect x="9.8" y="5" width="4.4" height="15.6" rx="1.4" fill="currentColor" />
          <rect x="16.4" y="13.5" width="4.4" height="7.1" rx="1.4" fill="currentColor" opacity=".55" />
          <rect x="9.4" y="2.6" width="5.2" height="1.8" rx=".9" fill="currentColor" />
        </svg>
      );
    case "slice":
      return (
        <svg {...common}>
          <circle cx="11" cy="13" r="8" fill="currentColor" opacity=".4" />
          <path d="M11 13V5a8 8 0 0 1 7.6 5.5z" fill="currentColor" />
          <path d="M14 10V2.6a8 8 0 0 1 7.3 5.2z" fill="currentColor" transform="translate(-.2 .3)" opacity="0" />
        </svg>
      );
    case "percent":
      return (
        <svg {...common}>
          <path d="M4.2 16.6a8.6 8.6 0 1 1 15.6 0" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" opacity=".38" />
          <path d="M4.2 16.6a8.6 8.6 0 0 1 11.6-11" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
          <circle cx="15.8" cy="5.6" r="2.3" fill="currentColor" />
        </svg>
      );
    case "country":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" opacity=".45" />
          <path d="M3.5 10.5c3 .8 5 .2 6.5-1.6s3.5-2 6-.6M6 18c2-1.5 3.5-1.8 6-1s4.5.5 6-1.4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" opacity=".6" />
          <path d="M14.5 6.2a2.6 2.6 0 0 1 2.6 2.6c0 2-2.6 4.6-2.6 4.6s-2.6-2.6-2.6-4.6a2.6 2.6 0 0 1 2.6-2.6z" fill="currentColor" />
        </svg>
      );
    case "flags":
      return (
        <svg {...common}>
          <path d="M5 21V3.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <path d="M5 4h13.5l-2.5 4.2L18.5 12.5H5z" fill="currentColor" />
        </svg>
      );
    case "scale":
      return (
        <svg {...common}>
          <path d="M3 8.5 8 5l4 3-1 6-5.5 1.5L3 12z" fill="currentColor" opacity=".4" />
          <path d="M11 11.5 17 8l4 4.5-1.5 7-7 .5-2-4z" fill="currentColor" />
        </svg>
      );
    case "versus":
      return (
        <svg {...common}>
          <path d="M3 9.5 21 6.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M12 8v10M8.5 20h7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity=".5" />
          <circle cx="5" cy="13" r="3" fill="currentColor" opacity=".45" />
          <circle cx="19" cy="11" r="3.6" fill="currentColor" />
        </svg>
      );
    case "mystery":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" fill="currentColor" opacity=".3" />
          <path d="M9.3 9.4a2.8 2.8 0 1 1 3.9 2.6c-.8.4-1.2 1-1.2 1.8v.6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="12" cy="17.3" r="1.3" fill="currentColor" />
        </svg>
      );
    case "where":
      return (
        <svg {...common}>
          <circle cx="12" cy="13" r="8.5" stroke="currentColor" strokeWidth="2" opacity=".4" />
          <path d="M5.5 16.5c3-6 7-8.5 11.5-8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeDasharray="0.1 3.2" />
          <circle cx="5.5" cy="16.5" r="2" fill="currentColor" opacity=".6" />
          <path d="M17 2.8a3.2 3.2 0 0 1 3.2 3.2c0 2.4-3.2 5.4-3.2 5.4s-3.2-3-3.2-5.4A3.2 3.2 0 0 1 17 2.8z" fill="currentColor" />
        </svg>
      );
    case "rankings":
      return (
        <svg {...common}>
          <rect x="3" y="4" width="18" height="4" rx="2" fill="currentColor" />
          <rect x="3" y="10" width="13" height="4" rx="2" fill="currentColor" opacity=".7" />
          <rect x="3" y="16" width="8" height="4" rx="2" fill="currentColor" opacity=".4" />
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
