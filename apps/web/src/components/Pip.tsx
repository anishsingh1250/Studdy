export type PipMood = "study" | "productive" | "distraction" | "idle" | "neutral" | "paused" | "celebrate";

// Per mood: ear-pod and body-tint colour, and the LED colour of the eyes, heart and mouth. Same as the desktop app.
const MOOD: Record<PipMood, [string, string]> = {
  study: ["#93E6A9", "#6EF59A"],
  productive: ["#9CCBF5", "#8CC8FF"],
  distraction: ["#F8A9C7", "#FF8FBA"],
  idle: ["#F8DE86", "#FFE27A"],
  neutral: ["#D5DBE6", "#DCE4F2"],
  paused: ["#D9DDE5", "#B9C0CE"],
  celebrate: ["#BDB0FC", "#CDBEFF"],
};
const ink = "#1C2340";

function heart(x: number, y: number, s: number) {
  return `M${x} ${y + s * 0.9} C ${x - s * 1.4} ${y - s * 0.1}, ${x - s * 0.7} ${y - s * 1.2}, ${x} ${y - s * 0.35} C ${x + s * 0.7} ${y - s * 1.2}, ${x + s * 1.4} ${y - s * 0.1}, ${x} ${y + s * 0.9} Z`;
}

/** Studdy: a cute white robot with a heart antenna, a dark face screen, big sparkly LED eyes, blush and a cat smile. */
export function Pip({ mood = "study", size = 96, className = "", title }: { mood?: PipMood; size?: number; className?: string; title?: string }) {
  const [pod, led] = MOOD[mood];
  const id = `studdy-${mood}`;
  const ry = mood === "distraction" ? 9 : 13;
  const line = { stroke: led, strokeLinecap: "round" as const, fill: "none" };
  return (
    <svg
      viewBox="0 0 120 120"
      width={size}
      height={size}
      role="img"
      aria-label={title ?? `Studdy looks ${mood}`}
      className={className}
      style={{ overflow: "visible", animation: mood === "distraction" ? "pip-shake 0.6s ease-in-out 2" : "pip-float 3.6s ease-in-out infinite" }}
    >
      <defs>
        <radialGradient id={id} cx="35%" cy="25%" r="85%">
          <stop offset="0" stopColor="#fff" />
          <stop offset="0.7" stopColor="#F1F3F8" />
          <stop offset="1" stopColor={pod} />
        </radialGradient>
      </defs>
      <ellipse cx="60" cy="114" rx="30" ry="4" fill={ink} opacity="0.13" />
      <g style={{ transformOrigin: "60px 22px", animation: "sprout 2.8s ease-in-out infinite" }}>
        <path d="M60 22 V12" stroke={ink} strokeWidth="3" strokeLinecap="round" />
        <path d={heart(60, 9, 6)} fill={led} stroke={ink} strokeWidth="2" />
      </g>
      <ellipse cx="11" cy="64" rx="7" ry="12" fill={pod} stroke={ink} strokeWidth="2.2" />
      <ellipse cx="109" cy="64" rx="7" ry="12" fill={pod} stroke={ink} strokeWidth="2.2" />
      <ellipse cx="60" cy="64" rx="50" ry="45" fill={`url(#${id})`} stroke={ink} strokeWidth="2.6" />
      <ellipse cx="38" cy="33" rx="13" ry="6" fill="#fff" opacity="0.9" transform="rotate(-20 38 33)" />
      <rect x="22" y="38" width="76" height="56" rx="26" fill={ink} />
      {mood === "distraction" && (
        <g {...line} strokeWidth="3.5">
          <path d="M35 46 L50 50" />
          <path d="M85 46 L70 50" />
        </g>
      )}
      <g style={mood === "idle" || mood === "paused" ? undefined : { transformOrigin: "60px 62px", animation: "pip-blink 4.5s infinite" }}>
        {mood === "paused" ? (
          <g {...line} strokeWidth="5">
            <path d="M37 63 H51" />
            <path d="M69 63 H83" />
          </g>
        ) : mood === "idle" ? (
          <g {...line} strokeWidth="5">
            <path d="M36 64 Q44 71 52 64" />
            <path d="M68 64 Q76 71 84 64" />
          </g>
        ) : mood === "celebrate" ? (
          <g {...line} strokeWidth="5.5">
            <path d="M35 67 Q44 53 53 67" />
            <path d="M67 67 Q76 53 85 67" />
          </g>
        ) : (
          <g>
            <ellipse cx="44" cy="62" rx="10" ry={ry} fill={led} />
            <ellipse cx="76" cy="62" rx="10" ry={ry} fill={led} />
            <circle cx="48" cy={62 - ry * 0.45} r="3.6" fill="#fff" />
            <circle cx="80" cy={62 - ry * 0.45} r="3.6" fill="#fff" />
            <circle cx="41" cy={62 + ry * 0.4} r="1.8" fill="#fff" opacity="0.9" />
            <circle cx="73" cy={62 + ry * 0.4} r="1.8" fill="#fff" opacity="0.9" />
          </g>
        )}
      </g>
      <ellipse cx="33" cy="80" rx="6" ry="3.5" fill="#FF8FB8" opacity="0.75" />
      <ellipse cx="87" cy="80" rx="6" ry="3.5" fill="#FF8FB8" opacity="0.75" />
      {mood === "distraction" ? (
        <ellipse cx="60" cy="82" rx="4" ry="5" fill={led} />
      ) : mood === "celebrate" ? (
        <path d="M51 78 Q60 90 69 78 Z" fill={led} />
      ) : mood === "paused" ? (
        <path d="M55 81 H65" {...line} strokeWidth="3" />
      ) : mood === "idle" ? (
        <path d="M56 81 Q60 84 64 81" {...line} strokeWidth="3" />
      ) : (
        <path d="M53 80 Q56.5 84 60 80 Q63.5 84 67 80" {...line} strokeWidth="3" />
      )}
      {mood === "idle" && (
        <g fill={ink} fontWeight="700" fontFamily="Menlo, monospace">
          <text x="98" y="30" fontSize="15">
            z
          </text>
          <text x="108" y="18" fontSize="11">
            z
          </text>
        </g>
      )}
      {mood === "celebrate" && (
        <g>
          <path d="M6 34 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3z" fill="#F2BE2C" />
          <path d="M108 24 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z" fill="#EF5A93" />
          <path d="M112 86 l2 4 4 2 -4 2 -2 4 -2 -4 -4 -2 4 -2z" fill="#3DBB5C" />
        </g>
      )}
    </svg>
  );
}
