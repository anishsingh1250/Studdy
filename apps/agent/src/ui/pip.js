/* Studdy, drawn as SVG: a tiny round robot with an antenna, a screen face with LED eyes that follow the mouse, and blush. */
(function () {
  // Body colours per mood (highlight, body, shadow) and the matching LED colour on the face screen.
  const BODY = {
    study: ["#DDFBE3", "#8FE3A4", "#3DBB5C"],
    productive: ["#E1F0FF", "#9CCBF5", "#3D92E0"],
    distraction: ["#FFE3EE", "#F7A8C6", "#EF5A93"],
    idle: ["#FFF7D6", "#F7DD84", "#E0A800"],
    neutral: ["#F4F6FA", "#D4DAE5", "#9AA3B5"],
    paused: ["#F4F5F8", "#D9DDE5", "#A9B0BE"],
    celebrate: ["#EEE9FF", "#BBAEFB", "#8270F0"],
    happy: ["#DDFBE3", "#8FE3A4", "#3DBB5C"],
  };
  const LED = {
    study: "#7CF29A",
    productive: "#8CC8FF",
    distraction: "#FF8FB8",
    idle: "#FFE07A",
    neutral: "#DCE3F0",
    paused: "#B9C0CE",
    celebrate: "#C9BBFF",
    happy: "#7CF29A",
  };
  const ink = "#1C2340";
  window.pipSVG = function (mood, size) {
    const m = BODY[mood] ? mood : "neutral";
    const [hi, mid, lo] = BODY[m];
    const led = LED[m];
    const id = "g" + Math.random().toString(36).slice(2, 8);
    const glow = `filter="url(#${id}f)"`;
    const closed = m === "idle" || m === "paused";
    let eyes;
    if (closed) {
      eyes = `<path d="M37 63 Q44 69 51 63" stroke="${led}" stroke-width="4.5" fill="none" stroke-linecap="round" ${glow}/><path d="M69 63 Q76 69 83 63" stroke="${led}" stroke-width="4.5" fill="none" stroke-linecap="round" ${glow}/>`;
    } else if (m === "celebrate" || m === "happy") {
      eyes = `<path d="M36 66 Q44 54 52 66" stroke="${led}" stroke-width="5" fill="none" stroke-linecap="round" ${glow}/><path d="M68 66 Q76 54 84 66" stroke="${led}" stroke-width="5" fill="none" stroke-linecap="round" ${glow}/>`;
    } else {
      const ry = m === "distraction" ? 6.5 : 9;
      eyes = `<g class="pupils" style="transition:transform .12s ease-out">
        <rect x="37" y="${62 - ry}" width="14" height="${ry * 2}" rx="6" fill="${led}" ${glow}/><rect x="69" y="${62 - ry}" width="14" height="${ry * 2}" rx="6" fill="${led}" ${glow}/>
        <circle cx="47" cy="${58 - ry / 3}" r="2.6" fill="#fff"/><circle cx="79" cy="${58 - ry / 3}" r="2.6" fill="#fff"/></g>`;
    }
    const mouth = {
      study: `<path d="M53 79 Q60 85 67 79" stroke="${led}" stroke-width="3.2" fill="none" stroke-linecap="round" ${glow}/>`,
      productive: `<path d="M53 79 Q60 84 67 79" stroke="${led}" stroke-width="3.2" fill="none" stroke-linecap="round" ${glow}/>`,
      neutral: `<path d="M53 80 h4 m3 0 h4 m3 0 h4" stroke="${led}" stroke-width="3" stroke-linecap="round" ${glow}/>`,
      distraction: `<rect x="55" y="76" width="10" height="8" rx="4" fill="${led}" ${glow}/>`,
      idle: `<path d="M55 80 Q60 83 65 80" stroke="${led}" stroke-width="3" fill="none" stroke-linecap="round" ${glow}/>`,
      paused: `<path d="M55 80 H65" stroke="${led}" stroke-width="3" stroke-linecap="round"/>`,
      celebrate: `<path d="M50 77 Q60 91 70 77 Z" fill="${led}" ${glow}/>`,
      happy: `<path d="M51 77 Q60 88 69 77 Z" fill="${led}" ${glow}/>`,
    }[m];
    const brows =
      m === "distraction"
        ? `<path d="M36 48 L50 52" stroke="${led}" stroke-width="3.5" stroke-linecap="round" ${glow}/><path d="M84 48 L70 52" stroke="${led}" stroke-width="3.5" stroke-linecap="round" ${glow}/>`
        : "";
    const extra =
      m === "idle"
        ? `<text x="96" y="30" font-size="15" font-weight="700" fill="${ink}" font-family="Menlo, monospace">z</text><text x="106" y="18" font-size="11" font-weight="700" fill="${ink}" font-family="Menlo, monospace">z</text>`
        : m === "celebrate"
          ? `<path d="M8 34 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3z" fill="#F2BE2C"/><path d="M106 26 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z" fill="#EF5A93"/><path d="M110 80 l2 4 4 2 -4 2 -2 4 -2 -4 -4 -2 4 -2z" fill="#3DBB5C"/>`
          : "";
    const blink = closed ? "" : ' style="transform-origin:60px 62px;animation:pip-blink 4.5s infinite"';
    const motion = m === "distraction" ? "pip-shake .6s ease-in-out 2" : m === "celebrate" || m === "happy" ? "pip-pop .7s ease-out 2" : "pip-float 3.6s ease-in-out infinite";
    return `<svg viewBox="0 0 120 120" width="${size}" height="${size}" style="animation:${motion};overflow:visible" aria-hidden="true">
      <defs>
        <radialGradient id="${id}" cx="35%" cy="28%" r="80%"><stop offset="0" stop-color="${hi}"/><stop offset=".55" stop-color="${mid}"/><stop offset="1" stop-color="${lo}"/></radialGradient>
        <filter id="${id}f" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
      </defs>
      <ellipse cx="60" cy="114" rx="30" ry="4" fill="${ink}" opacity=".14"/>
      <g class="sprout" style="transform-origin:60px 24px;animation:sprout 2.8s ease-in-out infinite">
        <path d="M60 25 V11" stroke="${ink}" stroke-width="3.2" stroke-linecap="round"/>
        <circle cx="60" cy="8" r="5.5" fill="${led}" stroke="${ink}" stroke-width="2.2" ${glow}/>
      </g>
      <rect x="4" y="54" width="10" height="20" rx="5" fill="${lo}" stroke="${ink}" stroke-width="2.2"/>
      <rect x="106" y="54" width="10" height="20" rx="5" fill="${lo}" stroke="${ink}" stroke-width="2.2"/>
      <rect x="12" y="24" width="96" height="84" rx="34" fill="url(#${id})" stroke="${ink}" stroke-width="2.6"/>
      <ellipse cx="38" cy="36" rx="14" ry="6" fill="#fff" opacity=".5" transform="rotate(-18 38 36)"/>
      <rect x="25" y="42" width="70" height="52" rx="20" fill="${ink}"/>
      <rect x="29" y="45" width="30" height="6" rx="3" fill="#fff" opacity=".08"/>
      <ellipse cx="22" cy="88" rx="6.5" ry="4" fill="#FF7FA8" opacity=".55"/><ellipse cx="98" cy="88" rx="6.5" ry="4" fill="#FF7FA8" opacity=".55"/>
      ${brows}<g${blink}>${eyes}</g>${mouth}${extra}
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
