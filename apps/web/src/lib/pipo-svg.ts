// @ts-nocheck
/* Generated from apps/agent/src/ui/pip.js so the website and the desktop app draw the same Pipo.
   Regenerate after changing the drawing there. */
const TINT = {
  study: "#5BD27A",
  happy: "#5BD27A",
  productive: "#5AA9F0",
  distraction: "#FF7EAE",
  idle: "#F2C94C",
  neutral: "#C3CAD8",
  paused: "#B9C0CE",
  celebrate: "#9C8CF5",
  pouty: "#FF9FB8",
  annoyed: "#FF6B6B",
};
const ink = "#1C2340";
const heart = (x, y, s, fill) =>
  `<path d="M${x} ${y + s * 0.9} C ${x - s * 1.4} ${y - s * 0.1}, ${x - s * 0.7} ${y - s * 1.2}, ${x} ${y - s * 0.35} C ${x + s * 0.7} ${y - s * 1.2}, ${x + s * 1.4} ${y - s * 0.1}, ${x} ${y + s * 0.9} Z" fill="${fill}"/>`;
const arc = (d, w = 4.5) => `<path d="${d}" stroke="${ink}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
export function pipoSVG(mood, size) {
  const m = TINT[mood] ? mood : "neutral";
  const tint = TINT[m];
  const id = `pipo-${mood}-${size}`;
  const still = m === "idle" || m === "paused" || m === "annoyed" || m === "happy" || m === "celebrate";
  // Eyes: big, glossy, low on the face, wide apart.
  const big = (rx, ry, shine = 1) => `<g class="pupils" style="transition:transform .12s ease-out">
      <ellipse cx="43" cy="64" rx="${rx}" ry="${ry}" fill="${ink}"/><ellipse cx="77" cy="64" rx="${rx}" ry="${ry}" fill="${ink}"/>
      <circle cx="47.5" cy="${64 - ry * 0.42}" r="${4.4 * shine}" fill="#fff"/><circle cx="81.5" cy="${64 - ry * 0.42}" r="${4.4 * shine}" fill="#fff"/>
      <circle cx="39.5" cy="${64 + ry * 0.38}" r="${2.1 * shine}" fill="#fff"/><circle cx="73.5" cy="${64 + ry * 0.38}" r="${2.1 * shine}" fill="#fff"/>
      ${shine > 1 ? `<circle cx="45" cy="${64 + ry * 0.05}" r="1.4" fill="#fff"/><circle cx="79" cy="${64 + ry * 0.05}" r="1.4" fill="#fff"/>` : ""}</g>`;
  const eyes = {
    idle: arc("M34 64 Q43 71 52 64") + arc("M68 64 Q77 71 86 64"),
    paused: arc("M35 64 H51") + arc("M69 64 H85"),
    happy: arc("M34 67 Q43 55 52 67", 5) + arc("M68 67 Q77 55 86 67", 5),
    celebrate: arc("M34 67 Q43 55 52 67", 5) + arc("M68 67 Q77 55 86 67", 5),
    annoyed: arc("M36 58 L49 64 L36 70", 4.5) + arc("M84 58 L71 64 L84 70", 4.5),
    pouty: `<g class="pupils" style="transition:transform .12s ease-out"><path d="M33 62 Q43 56 53 62 Q53 73 43 73 Q33 73 33 62Z" fill="${ink}"/><path d="M67 62 Q77 56 87 62 Q87 73 77 73 Q67 73 67 62Z" fill="${ink}"/><circle cx="47" cy="65" r="2.6" fill="#fff"/><circle cx="81" cy="65" r="2.6" fill="#fff"/></g>` +
      arc("M33 61 H53", 3.5) + arc("M67 61 H87", 3.5),
    distraction: big(12, 14, 1.25),
  }[m] ?? big(11, 13);
  const mouth = {
    happy: `<path d="M53 78 Q60 88 67 78 Z" fill="${ink}"/><path d="M56.5 83 Q60 86 63.5 83" fill="#FF8FA8"/>`,
    celebrate: `<path d="M52 77 Q60 91 68 77 Z" fill="${ink}"/><path d="M56 84 Q60 88 64 84" fill="#FF8FA8"/>`,
    distraction: arc("M55 82 Q60 78 65 82", 3),
    idle: `<ellipse cx="60" cy="81" rx="2.6" ry="3" fill="${ink}"/>`,
    paused: arc("M56 81 H64", 3),
    pouty: arc("M57 79 Q61 80.5 57 82 Q61 83.5 57 85", 2.8),
    annoyed: arc("M53 82 Q55.5 79 58 82 Q60.5 85 63 82 Q65.5 79 68 82", 2.8),
  }[m] ?? arc("M54 79 Q57 82.5 60 79 Q63 82.5 66 79", 3);
  const cheeks = m === "pouty" || m === "annoyed"
    ? `<ellipse cx="27" cy="78" rx="10" ry="6.5" fill="#FF8FB8" opacity=".75"/><ellipse cx="93" cy="78" rx="10" ry="6.5" fill="#FF8FB8" opacity=".75"/>`
    : `<ellipse cx="29" cy="78" rx="7.5" ry="4.8" fill="#FF8FB8" opacity=".6"/><ellipse cx="91" cy="78" rx="7.5" ry="4.8" fill="#FF8FB8" opacity=".6"/>`;
  const tear = m === "distraction" ? `<path d="M33 74 Q31 79 33 81 Q35 79 33 74Z" fill="#8CC8FF" stroke="${ink}" stroke-width="1"/>` : "";
  const extra =
    m === "idle"
      ? `<text x="96" y="22" font-size="15" font-weight="700" fill="${ink}" font-family="Chalkboard SE, Comic Sans MS, sans-serif">z</text><text x="106" y="11" font-size="11" font-weight="700" fill="${ink}" font-family="Chalkboard SE, Comic Sans MS, sans-serif">z</text><circle cx="66" cy="86" r="3" fill="#BFE3FF" stroke="${ink}" stroke-width="1"/>`
      : m === "celebrate"
        ? `<path d="M6 30 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3z" fill="#F2BE2C"/><path d="M108 22 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z" fill="#EF5A93"/><path d="M110 70 l2 4 4 2 -4 2 -2 4 -2 -4 -4 -2 4 -2z" fill="#3DBB5C"/>`
        : m === "annoyed"
          ? `<g transform="translate(96 18)" stroke="#E5484D" stroke-width="3" stroke-linecap="round" fill="none"><path d="M-6 -2 Q-2 -2 -2 -6"/><path d="M6 -2 Q2 -2 2 -6"/><path d="M-6 2 Q-2 2 -2 6"/><path d="M6 2 Q2 2 2 6"/></g>`
          : "";
  const arms = m === "celebrate"
    ? `<ellipse cx="34" cy="90" rx="5.5" ry="8" fill="url(#${id})" stroke="${ink}" stroke-width="2.2" transform="rotate(35 34 90)"/><ellipse cx="86" cy="90" rx="5.5" ry="8" fill="url(#${id})" stroke="${ink}" stroke-width="2.2" transform="rotate(-35 86 90)"/>`
    : `<ellipse cx="41" cy="101" rx="5" ry="7" fill="url(#${id})" stroke="${ink}" stroke-width="2.2" transform="rotate(25 41 101)"/><ellipse cx="79" cy="101" rx="5" ry="7" fill="url(#${id})" stroke="${ink}" stroke-width="2.2" transform="rotate(-25 79 101)"/>`;
  const blink = still ? "" : ' style="transform-origin:60px 64px;animation:pip-blink 4.5s infinite"';
  const motion = m === "distraction" || m === "annoyed" ? "pip-shake .6s ease-in-out 2" : m === "celebrate" || m === "happy" ? "pip-pop .7s ease-out 2" : "pip-float 3.6s ease-in-out infinite";
  return `<svg viewBox="0 0 120 120" width="${size}" height="${size}" style="animation:${motion};overflow:visible" aria-hidden="true">
    <defs><radialGradient id="${id}" cx="38%" cy="30%" r="80%"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".6" stop-color="#FFF5EA"/><stop offset="1" stop-color="#F3DCC6"/></radialGradient></defs>
    <ellipse cx="60" cy="116" rx="26" ry="3.5" fill="${ink}" opacity=".13"/>
    <ellipse cx="50" cy="111" rx="7.5" ry="4.5" fill="url(#${id})" stroke="${ink}" stroke-width="2.2"/><ellipse cx="70" cy="111" rx="7.5" ry="4.5" fill="url(#${id})" stroke="${ink}" stroke-width="2.2"/>
    <ellipse cx="60" cy="99" rx="21" ry="14" fill="url(#${id})" stroke="${ink}" stroke-width="2.2"/>
    ${heart(60, 103, 4.2, tint)}
    ${arms}
    <circle cx="25" cy="28" r="12" fill="url(#${id})" stroke="${ink}" stroke-width="2.4"/><circle cx="25" cy="28" r="6" fill="${tint}" opacity=".85"/>
    <circle cx="95" cy="28" r="12" fill="url(#${id})" stroke="${ink}" stroke-width="2.4"/><circle cx="95" cy="28" r="6" fill="${tint}" opacity=".85"/>
    <ellipse cx="60" cy="58" rx="45" ry="40" fill="url(#${id})" stroke="${ink}" stroke-width="2.6"/>
    <g class="sprout" style="transform-origin:60px 19px;animation:sprout 2.8s ease-in-out infinite">
      <path d="M60 19 C 55 9, 67 4, 67 11 C 67 16, 60 16, 61.5 11.5" stroke="${tint}" stroke-width="3.6" fill="none" stroke-linecap="round"/>
    </g>
    <ellipse cx="44" cy="34" rx="12" ry="5.5" fill="#fff" opacity=".85" transform="rotate(-18 44 34)"/>
    ${cheeks}<g${blink}>${eyes}</g>
    <ellipse cx="60" cy="74.5" rx="2.4" ry="1.7" fill="${ink}"/>
    ${mouth}${tear}${extra}
  </svg>`;
}
