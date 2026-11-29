export type PipMood = "study" | "productive" | "distraction" | "idle" | "neutral" | "paused" | "celebrate";

const ORB: Record<PipMood, [string, string, string]> = {
  study: ["#B8F5C4", "#3DBB5C", "#1E7A38"],
  productive: ["#BFE0FF", "#3D92E0", "#1D5C9E"],
  distraction: ["#FFC2D9", "#EF5A93", "#A82C61"],
  idle: ["#FFF0B0", "#F2BE2C", "#A7800F"],
  neutral: ["#E9ECF3", "#B7BFCE", "#7C8496"],
  paused: ["#EEF0F4", "#C9CED8", "#959CAA"],
  celebrate: ["#DCD3FF", "#8270F0", "#4636B8"],
};
const ink = "#1C2340";

/** Studdy: a round study buddy with a sprout, sparkly eyes and blush. Same character as the desktop app. */
export function Pip({ mood = "study", size = 96, className = "", title }: { mood?: PipMood; size?: number; className?: string; title?: string }) {
  const [hi, mid, lo] = ORB[mood];
  const id = `studdy-${mood}`;
  const closed = mood === "idle" || mood === "paused";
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
        <radialGradient id={id} cx="38%" cy="32%" r="78%">
          <stop offset="0" stopColor={hi} />
          <stop offset="0.6" stopColor={mid} />
          <stop offset="1" stopColor={lo} />
        </radialGradient>
      </defs>
      <ellipse cx="60" cy="114" rx="28" ry="4" fill={ink} opacity="0.14" />
      <g style={{ transformOrigin: "60px 22px", animation: "sprout 2.8s ease-in-out infinite" }}>
        <path d="M60 24 Q60 14 60 10" stroke="#2E8B47" strokeWidth="3.5" fill="none" strokeLinecap="round" />
        <path d="M60 13 Q50 2 41 8 Q49 17 60 13Z" fill="#5BD27A" />
        <path d="M60 11 Q69 0 79 5 Q71 15 60 11Z" fill="#46C068" />
      </g>
      <ellipse cx="60" cy="64" rx="49" ry="46" fill={`url(#${id})`} />
      <ellipse cx="44" cy="40" rx="15" ry="8" fill="#fff" opacity="0.38" transform="rotate(-22 44 40)" />
      <ellipse cx="31" cy="76" rx="8" ry="5" fill="#FF7FA8" opacity="0.45" />
      <ellipse cx="89" cy="76" rx="8" ry="5" fill="#FF7FA8" opacity="0.45" />
      {mood === "distraction" && (
        <>
          <path d="M32 42 Q42 38 52 44" stroke={ink} strokeWidth="4" fill="none" strokeLinecap="round" />
          <path d="M88 42 Q78 38 68 44" stroke={ink} strokeWidth="4" fill="none" strokeLinecap="round" />
        </>
      )}
      <g style={closed ? undefined : { transformOrigin: "60px 60px", animation: "pip-blink 4.5s infinite" }}>
        {closed ? (
          <>
            <path d="M34 62 Q43 70 52 62" stroke={ink} strokeWidth="5" fill="none" strokeLinecap="round" />
            <path d="M68 62 Q77 70 86 62" stroke={ink} strokeWidth="5" fill="none" strokeLinecap="round" />
          </>
        ) : mood === "celebrate" ? (
          <>
            <path d="M33 64 Q43 50 53 64" stroke={ink} strokeWidth="5.5" fill="none" strokeLinecap="round" />
            <path d="M67 64 Q77 50 87 64" stroke={ink} strokeWidth="5.5" fill="none" strokeLinecap="round" />
          </>
        ) : (
          <>
            <ellipse cx="43" cy="60" rx="10.5" ry={mood === "distraction" ? 9 : 13} fill={ink} />
            <ellipse cx="77" cy="60" rx="10.5" ry={mood === "distraction" ? 9 : 13} fill={ink} />
            <circle cx="47" cy="54" r="4.2" fill="#fff" />
            <circle cx="81" cy="54" r="4.2" fill="#fff" />
            <circle cx="40" cy="65" r="2" fill="#fff" opacity="0.9" />
            <circle cx="74" cy="65" r="2" fill="#fff" opacity="0.9" />
          </>
        )}
      </g>
      {(mood === "study" || mood === "productive") && <path d="M53 80 Q60 88 67 80" stroke={ink} strokeWidth="4" fill="none" strokeLinecap="round" />}
      {mood === "neutral" && <path d="M54 82 Q57 85 60 82 Q63 85 66 82" stroke={ink} strokeWidth="3.5" fill="none" strokeLinecap="round" />}
      {mood === "distraction" && <ellipse cx="60" cy="84" rx="5" ry="6" fill={ink} />}
      {mood === "idle" && <path d="M55 83 Q60 86 65 83" stroke={ink} strokeWidth="3.5" fill="none" strokeLinecap="round" />}
      {mood === "paused" && <path d="M55 83 H65" stroke={ink} strokeWidth="3.5" strokeLinecap="round" />}
      {mood === "celebrate" && (
        <>
          <path d="M48 78 Q60 96 72 78 Z" fill={ink} />
          <path d="M10 30 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3z" fill="#F2BE2C" />
          <path d="M104 22 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z" fill="#EF5A93" />
        </>
      )}
      {mood === "idle" && (
        <text x="94" y="30" fontSize="16" fontWeight="700" fill={ink} fontFamily="var(--font-kalam)">
          z
        </text>
      )}
    </svg>
  );
}
