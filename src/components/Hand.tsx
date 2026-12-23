// A cursor hand. Every part is drawn once in black and again, thinner, in white,
// which leaves one clean outline around the joined shape.
const OPEN = ["M17 12V32", "M24.2 8V32", "M31.4 11V32", "M38.4 17V34", "M9 28 18 39"];
const FIST = ["M17 25V32", "M24.2 23V32", "M31.4 24V32", "M38.4 27V34", "M13 33 20 38"];

export default function Hand({ closed, flip }: { closed: boolean; flip?: boolean }) {
  const parts = closed ? FIST : OPEN;
  return (
    <svg viewBox="0 0 50 56" width="50" height="56" aria-hidden style={flip ? { transform: "scaleX(-1)" } : undefined}>
      {[
        { color: "#111", grow: 4 },
        { color: "#fff", grow: 0 },
      ].map(({ color, grow }) => (
        <g key={color} stroke={color} fill={color} strokeLinecap="round" strokeLinejoin="round">
          {parts.map((d) => (
            <path key={d} d={d} fill="none" strokeWidth={6 + grow} />
          ))}
          <rect x="16" y="32" width="23.5" height="14" rx="6" strokeWidth={4 + grow} />
        </g>
      ))}
    </svg>
  );
}
