export type PipMood = "study" | "productive" | "distraction" | "idle" | "neutral" | "paused" | "celebrate";

// Body colours per mood (highlight, body, shadow) and the LED colour on the face screen. Same as the desktop app.
const BODY: Record<PipMood, [string, string, string]> = {
  study: ["#DDFBE3", "#8FE3A4", "#3DBB5C"],
  productive: ["#E1F0FF", "#9CCBF5", "#3D92E0"],
  distraction: ["#FFE3EE", "#F7A8C6", "#EF5A93"],
  idle: ["#FFF7D6", "#F7DD84", "#E0A800"],
  neutral: ["#F4F6FA", "#D4DAE5", "#9AA3B5"],
  paused: ["#F4F5F8", "#D9DDE5", "#A9B0BE"],
  celebrate: ["#EEE9FF", "#BBAEFB", "#8270F0"],
};
const LED: Record<PipMood, string> = {
  study: "#7CF29A",
  productive: "#8CC8FF",
  distraction: "#FF8FB8",
  idle: "#FFE07A",
  neutral: "#DCE3F0",
  paused: "#B9C0CE",
  celebrate: "#C9BBFF",
};
const ink = "#1C2340";

/** Studdy: a tiny round robot with an antenna, a screen face with LED eyes, and blush. Same character as the desktop app. */
export function Pip({ mood = "study", size = 96, className = "", title }: { mood?: PipMood; size?: number; className?: string; title?: string }) {
  const [hi, mid, lo] = BODY[mood];
  const led = LED[mood];
  const id = `studdy-${mood}`;
  const glow = `url(#${id}-glow)`;
  const closed = mood === "idle" || mood === "paused";
  const happy = mood === "celebrate";
  const ry = mood === "distraction" ? 6.5 : 9;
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
        <radialGradient id={id} cx="35%" cy="28%" r="80%">
          <stop offset="0" stopColor={hi} />
          <stop offset="0.55" stopColor={mid} />
          <stop offset="1" stopColor={lo} />
        </radialGradient>
        <filter id={`${id}-glow`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="1.2" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <ellipse cx="60" cy="114" rx="30" ry="4" fill={ink} opacity="0.14" />
      <g style={{ transformOrigin: "60px 24px", animation: "sprout 2.8s ease-in-out infinite" }}>
        <path d="M60 25 V11" stroke={ink} strokeWidth="3.2" strokeLinecap="round" />
        <circle cx="60" cy="8" r="5.5" fill={led} stroke={ink} strokeWidth="2.2" filter={glow} />
      </g>
      <rect x="4" y="54" width="10" height="20" rx="5" fill={lo} stroke={ink} strokeWidth="2.2" />
      <rect x="106" y="54" width="10" height="20" rx="5" fill={lo} stroke={ink} strokeWidth="2.2" />
      <rect x="12" y="24" width="96" height="84" rx="34" fill={`url(#${id})`} stroke={ink} strokeWidth="2.6" />
      <ellipse cx="38" cy="36" rx="14" ry="6" fill="#fff" opacity="0.5" transform="rotate(-18 38 36)" />
      <rect x="25" y="42" width="70" height="52" rx="20" fill={ink} />
      <ellipse cx="22" cy="88" rx="6.5" ry="4" fill="#FF7FA8" opacity="0.55" />
      <ellipse cx="98" cy="88" rx="6.5" ry="4" fill="#FF7FA8" opacity="0.55" />
      {mood === "distraction" && (
        <g stroke={led} strokeWidth="3.5" strokeLinecap="round" filter={glow}>
          <path d="M36 48 L50 52" />
          <path d="M84 48 L70 52" />
        </g>
      )}
      <g style={closed ? undefined : { transformOrigin: "60px 62px", animation: "pip-blink 4.5s infinite" }}>
        {closed ? (
          <g stroke={led} strokeWidth="4.5" fill="none" strokeLinecap="round" filter={glow}>
            <path d="M37 63 Q44 69 51 63" />
            <path d="M69 63 Q76 69 83 63" />
          </g>
        ) : happy ? (
          <g stroke={led} strokeWidth="5" fill="none" strokeLinecap="round" filter={glow}>
            <path d="M36 66 Q44 54 52 66" />
            <path d="M68 66 Q76 54 84 66" />
          </g>
        ) : (
          <g>
            <rect x="37" y={62 - ry} width="14" height={ry * 2} rx="6" fill={led} filter={glow} />
            <rect x="69" y={62 - ry} width="14" height={ry * 2} rx="6" fill={led} filter={glow} />
            <circle cx="47" cy={58 - ry / 3} r="2.6" fill="#fff" />
            <circle cx="79" cy={58 - ry / 3} r="2.6" fill="#fff" />
          </g>
        )}
      </g>
      {mood === "distraction" ? (
        <rect x="55" y="76" width="10" height="8" rx="4" fill={led} filter={glow} />
      ) : happy ? (
        <path d="M50 77 Q60 91 70 77 Z" fill={led} filter={glow} />
      ) : mood === "paused" ? (
        <path d="M55 80 H65" stroke={led} strokeWidth="3" strokeLinecap="round" />
      ) : mood === "neutral" ? (
        <path d="M53 80 h4 m3 0 h4 m3 0 h4" stroke={led} strokeWidth="3" strokeLinecap="round" filter={glow} />
      ) : (
        <path d="M53 79 Q60 85 67 79" stroke={led} strokeWidth="3.2" fill="none" strokeLinecap="round" filter={glow} />
      )}
      {mood === "idle" && (
        <g fill={ink} fontWeight="700" fontFamily="Menlo, monospace">
          <text x="96" y="30" fontSize="15">
            z
          </text>
          <text x="106" y="18" fontSize="11">
            z
          </text>
        </g>
      )}
      {mood === "celebrate" && (
        <g>
          <path d="M8 34 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3z" fill="#F2BE2C" />
          <path d="M106 26 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z" fill="#EF5A93" />
          <path d="M110 80 l2 4 4 2 -4 2 -2 4 -2 -4 -4 -2 4 -2z" fill="#3DBB5C" />
        </g>
      )}
    </svg>
  );
}
