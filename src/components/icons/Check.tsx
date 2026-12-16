/** Self-drawing check mark. */
export function Check({ size = 16, color = "currentColor", animate = true }: { size?: number; color?: string; animate?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden>
      <path
        d="M3.5 8.5l3 3 6-7"
        stroke={color}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        style={animate ? { strokeDasharray: 24, strokeDashoffset: 24, animation: "check-draw 520ms 120ms var(--ease-out) forwards" } : undefined}
      />
    </svg>
  );
}
