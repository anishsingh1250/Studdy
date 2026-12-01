/* Studdy, drawn as SVG: a cute white robot with a heart antenna, ear pods, a dark face screen,
   big sparkly LED eyes that follow the mouse, pink blush and a tiny cat smile. The mood shows in the eye colour. */
(function () {
  // Per mood: ear-pod and body-tint colour, and the LED colour of the eyes, heart and mouth.
  const MOOD = {
    study: ["#93E6A9", "#6EF59A"],
    happy: ["#93E6A9", "#6EF59A"],
    productive: ["#9CCBF5", "#8CC8FF"],
    distraction: ["#F8A9C7", "#FF8FBA"],
    idle: ["#F8DE86", "#FFE27A"],
    neutral: ["#D5DBE6", "#DCE4F2"],
    paused: ["#D9DDE5", "#B9C0CE"],
    celebrate: ["#BDB0FC", "#CDBEFF"],
  };
  const ink = "#1C2340";
  const heart = (x, y, s, fill) =>
    `<path d="M${x} ${y + s * 0.9} C ${x - s * 1.4} ${y - s * 0.1}, ${x - s * 0.7} ${y - s * 1.2}, ${x} ${y - s * 0.35} C ${x + s * 0.7} ${y - s * 1.2}, ${x + s * 1.4} ${y - s * 0.1}, ${x} ${y + s * 0.9} Z" fill="${fill}" stroke="${ink}" stroke-width="2"/>`;
  window.pipSVG = function (mood, size) {
    const m = MOOD[mood] ? mood : "neutral";
    const [pod, led] = MOOD[m];
    const id = "g" + Math.random().toString(36).slice(2, 8);
    const closed = m === "idle" || m === "paused";
    let eyes;
    if (m === "paused") {
      eyes = `<path d="M37 63 H51" stroke="${led}" stroke-width="5" stroke-linecap="round"/><path d="M69 63 H83" stroke="${led}" stroke-width="5" stroke-linecap="round"/>`;
    } else if (closed) {
      eyes = `<path d="M36 64 Q44 71 52 64" stroke="${led}" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M68 64 Q76 71 84 64" stroke="${led}" stroke-width="5" fill="none" stroke-linecap="round"/>`;
    } else if (m === "celebrate" || m === "happy") {
      eyes = `<path d="M35 67 Q44 53 53 67" stroke="${led}" stroke-width="5.5" fill="none" stroke-linecap="round"/><path d="M67 67 Q76 53 85 67" stroke="${led}" stroke-width="5.5" fill="none" stroke-linecap="round"/>`;
    } else {
      const ry = m === "distraction" ? 9 : 13;
      eyes = `<g class="pupils" style="transition:transform .12s ease-out">
        <ellipse cx="44" cy="62" rx="10" ry="${ry}" fill="${led}"/><ellipse cx="76" cy="62" rx="10" ry="${ry}" fill="${led}"/>
        <circle cx="48" cy="${62 - ry * 0.45}" r="3.6" fill="#fff"/><circle cx="80" cy="${62 - ry * 0.45}" r="3.6" fill="#fff"/>
        <circle cx="41" cy="${62 + ry * 0.4}" r="1.8" fill="#fff" opacity=".9"/><circle cx="73" cy="${62 + ry * 0.4}" r="1.8" fill="#fff" opacity=".9"/></g>`;
    }
    const mouth = {
      distraction: `<ellipse cx="60" cy="82" rx="4" ry="5" fill="${led}"/>`,
      celebrate: `<path d="M51 78 Q60 90 69 78 Z" fill="${led}"/>`,
      happy: `<path d="M52 78 Q60 88 68 78 Z" fill="${led}"/>`,
      paused: `<path d="M55 81 H65" stroke="${led}" stroke-width="3" stroke-linecap="round"/>`,
      idle: `<path d="M56 81 Q60 84 64 81" stroke="${led}" stroke-width="3" fill="none" stroke-linecap="round"/>`,
    }[m] ?? `<path d="M53 80 Q56.5 84 60 80 Q63.5 84 67 80" stroke="${led}" stroke-width="3" fill="none" stroke-linecap="round"/>`;
    const brows =
      m === "distraction"
        ? `<path d="M35 46 L50 50" stroke="${led}" stroke-width="3.5" stroke-linecap="round"/><path d="M85 46 L70 50" stroke="${led}" stroke-width="3.5" stroke-linecap="round"/>`
        : "";
    const extra =
      m === "idle"
        ? `<text x="98" y="30" font-size="15" font-weight="700" fill="${ink}" font-family="Menlo, monospace">z</text><text x="108" y="18" font-size="11" font-weight="700" fill="${ink}" font-family="Menlo, monospace">z</text>`
        : m === "celebrate"
          ? `<path d="M6 34 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3z" fill="#F2BE2C"/><path d="M108 24 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z" fill="#EF5A93"/><path d="M112 86 l2 4 4 2 -4 2 -2 4 -2 -4 -4 -2 4 -2z" fill="#3DBB5C"/>`
          : "";
    const blink = closed ? "" : ' style="transform-origin:60px 62px;animation:pip-blink 4.5s infinite"';
    const motion = m === "distraction" ? "pip-shake .6s ease-in-out 2" : m === "celebrate" || m === "happy" ? "pip-pop .7s ease-out 2" : "pip-float 3.6s ease-in-out infinite";
    return `<svg viewBox="0 0 120 120" width="${size}" height="${size}" style="animation:${motion};overflow:visible" aria-hidden="true">
      <defs><radialGradient id="${id}" cx="35%" cy="25%" r="85%"><stop offset="0" stop-color="#fff"/><stop offset=".7" stop-color="#F1F3F8"/><stop offset="1" stop-color="${pod}"/></radialGradient></defs>
      <ellipse cx="60" cy="114" rx="30" ry="4" fill="${ink}" opacity=".13"/>
      <g class="sprout" style="transform-origin:60px 22px;animation:sprout 2.8s ease-in-out infinite">
        <path d="M60 22 V12" stroke="${ink}" stroke-width="3" stroke-linecap="round"/>${heart(60, 9, 6, led)}
      </g>
      <ellipse cx="11" cy="64" rx="7" ry="12" fill="${pod}" stroke="${ink}" stroke-width="2.2"/><ellipse cx="109" cy="64" rx="7" ry="12" fill="${pod}" stroke="${ink}" stroke-width="2.2"/>
      <ellipse cx="60" cy="64" rx="50" ry="45" fill="url(#${id})" stroke="${ink}" stroke-width="2.6"/>
      <ellipse cx="38" cy="33" rx="13" ry="6" fill="#fff" opacity=".9" transform="rotate(-20 38 33)"/>
      <rect x="22" y="38" width="76" height="56" rx="26" fill="${ink}"/>
      ${brows}<g${blink}>${eyes}</g>
      <ellipse cx="33" cy="80" rx="6" ry="3.5" fill="#FF8FB8" opacity=".75"/><ellipse cx="87" cy="80" rx="6" ry="3.5" fill="#FF8FB8" opacity=".75"/>
      ${mouth}${extra}
    </svg>`;
  };
  window.moodOf = function (s) {
    if (!s) return "neutral";
    if (s.celebrating) return "celebrate";
    if (s.state === "paused") return "paused";
    return ["study", "productive", "distraction", "idle", "neutral"].includes(s.state) ? s.state : "neutral";
  };
  window.fmtDur = function (sec, withSec) {
    const s = Math.max(0, Math.floor(sec || 0));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const r = s % 60;
    if (h) return `${h}h ${String(m).padStart(2, "0")}m` + (withSec ? ` ${String(r).padStart(2, "0")}s` : "");
    if (m) return `${m}m` + (withSec ? ` ${String(r).padStart(2, "0")}s` : "");
    return `${r}s`;
  };
  window.fmtClock = function (sec) {
    const s = Math.max(0, Math.floor(sec || 0));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const r = s % 60;
    return (h ? `${h}:${String(m).padStart(2, "0")}` : `${m}`) + `:${String(r).padStart(2, "0")}`;
  };
  window.esc = function (t) {
    return String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  };

  /* Tiny synthesized sounds: no audio files, nothing to download. */
  let ctx = null;
  function tone(freq, start, dur, type = "sine", vol = 0.18, slideTo) {
    ctx ??= new AudioContext();
    const t0 = ctx.currentTime + start;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(ctx.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.05);
  }
  window.studdySound = function (name) {
    try {
      // Cute robot voice: short square and triangle bleeps with pitch slides.
      if (name === "pop") return tone(900, 0, 0.07, "square", 0.05, 1500);
      if (name === "chirp") {
        tone(1300, 0, 0.07, "square", 0.05);
        return tone(820, 0.09, 0.09, "square", 0.05); // beep-boop
      }
      if (name === "hello") return [880, 1175, 1568].forEach((f, i) => tone(f, i * 0.08, 0.07, "square", 0.045)); // beep-bop-boop
      if (name === "giggle") return [1000, 1300, 1100, 1500].forEach((f, i) => tone(f, i * 0.06, 0.05, "triangle", 0.12, f * 1.15));
      if (name === "think") return [660, 990, 740, 1110, 820].forEach((f, i) => tone(f, i * 0.05, 0.04, "square", 0.035)); // processing warble
      if (name === "ping") {
        tone(1568, 0, 0.12, "triangle", 0.12);
        return tone(2093, 0.1, 0.22, "sine", 0.08);
      }
      if (name === "nudge") {
        tone(520, 0, 0.12, "square", 0.05, 640);
        return tone(700, 0.16, 0.2, "square", 0.05, 1050); // boop-beep?
      }
      if (name === "alert") {
        tone(440, 0, 0.12, "square", 0.05);
        tone(440, 0.16, 0.12, "square", 0.05);
        return tone(330, 0.32, 0.22, "square", 0.05, 260);
      }
      if (name === "fanfare") {
        [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.1, i === 3 ? 0.35 : 0.1, "square", 0.045));
        return [1568, 1760, 1568, 2093].forEach((f, i) => tone(f, 0.5 + i * 0.05, 0.05, "triangle", 0.08));
      }
      if (name === "right") return [988, 1319].forEach((f, i) => tone(f, i * 0.09, 0.1, "square", 0.05)); // bee-deep!
      if (name === "wrong") return tone(420, 0, 0.32, "sawtooth", 0.04, 180); // bwooop
    } catch {
      /* audio not available */
    }
  };
})();
