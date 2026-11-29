/* Studdy, drawn as SVG: a round buddy with a sprout, sparkly eyes that can follow the mouse, and blush. */
(function () {
  const ORB = {
    study: ["#B8F5C4", "#3DBB5C", "#1E7A38"],
    productive: ["#BFE0FF", "#3D92E0", "#1D5C9E"],
    distraction: ["#FFC2D9", "#EF5A93", "#A82C61"],
    idle: ["#FFF0B0", "#F2BE2C", "#A7800F"],
    neutral: ["#E9ECF3", "#B7BFCE", "#7C8496"],
    paused: ["#EEF0F4", "#C9CED8", "#959CAA"],
    celebrate: ["#DCD3FF", "#8270F0", "#4636B8"],
    happy: ["#B8F5C4", "#3DBB5C", "#1E7A38"],
  };
  const ink = "#1C2340";
  window.pipSVG = function (mood, size) {
    const m = ORB[mood] ? mood : "neutral";
    const [hi, mid, lo] = ORB[m];
    const id = "g" + Math.random().toString(36).slice(2, 8);
    const closed = m === "idle" || m === "paused";
    let eyes;
    if (closed) {
      eyes = `<path d="M34 62 Q43 70 52 62" stroke="${ink}" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M68 62 Q77 70 86 62" stroke="${ink}" stroke-width="5" fill="none" stroke-linecap="round"/>`;
    } else if (m === "celebrate" || m === "happy") {
      eyes = `<path d="M33 64 Q43 50 53 64" stroke="${ink}" stroke-width="5.5" fill="none" stroke-linecap="round"/><path d="M67 64 Q77 50 87 64" stroke="${ink}" stroke-width="5.5" fill="none" stroke-linecap="round"/>`;
    } else {
      const ry = m === "distraction" ? 9 : 13;
      eyes = `<g class="pupils" style="transition:transform .12s ease-out">
        <ellipse cx="43" cy="60" rx="10.5" ry="${ry}" fill="${ink}"/><ellipse cx="77" cy="60" rx="10.5" ry="${ry}" fill="${ink}"/>
        <circle cx="47" cy="54" r="4.2" fill="#fff"/><circle cx="81" cy="54" r="4.2" fill="#fff"/>
        <circle cx="40" cy="65" r="2" fill="#fff" opacity=".9"/><circle cx="74" cy="65" r="2" fill="#fff" opacity=".9"/></g>`;
    }
    const mouth = {
      study: `<path d="M53 80 Q60 88 67 80" stroke="${ink}" stroke-width="4" fill="none" stroke-linecap="round"/>`,
      productive: `<path d="M53 80 Q60 87 67 80" stroke="${ink}" stroke-width="4" fill="none" stroke-linecap="round"/>`,
      neutral: `<path d="M54 82 Q57 85 60 82 Q63 85 66 82" stroke="${ink}" stroke-width="3.5" fill="none" stroke-linecap="round"/>`,
      distraction: `<ellipse cx="60" cy="84" rx="5" ry="6" fill="${ink}"/>`,
      idle: `<path d="M55 83 Q60 86 65 83" stroke="${ink}" stroke-width="3.5" fill="none" stroke-linecap="round"/>`,
      paused: `<path d="M55 83 H65" stroke="${ink}" stroke-width="3.5" stroke-linecap="round"/>`,
      celebrate: `<path d="M48 78 Q60 96 72 78 Z" fill="${ink}"/><path d="M54 86 Q60 92 66 86" fill="#FF8FB1"/>`,
      happy: `<path d="M50 79 Q60 92 70 79 Z" fill="${ink}"/>`,
    }[m];
    const brows =
      m === "distraction"
        ? `<path d="M32 42 Q42 38 52 44" stroke="${ink}" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M88 42 Q78 38 68 44" stroke="${ink}" stroke-width="4" fill="none" stroke-linecap="round"/>`
        : "";
    const extra =
      m === "idle"
        ? `<text x="94" y="30" font-size="16" font-weight="700" fill="${ink}" font-family="Chalkboard SE, Comic Sans MS, sans-serif">z</text><text x="104" y="17" font-size="12" font-weight="700" fill="${ink}" font-family="Chalkboard SE, Comic Sans MS, sans-serif">z</text>`
        : m === "celebrate"
          ? `<path d="M10 30 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3z" fill="#F2BE2C"/><path d="M104 22 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z" fill="#EF5A93"/><path d="M108 76 l2 4 4 2 -4 2 -2 4 -2 -4 -4 -2 4 -2z" fill="#3DBB5C"/>`
          : "";
    const blink = closed ? "" : ' style="transform-origin:60px 60px;animation:pip-blink 4.5s infinite"';
    const motion = m === "distraction" ? "pip-shake .6s ease-in-out 2" : m === "celebrate" || m === "happy" ? "pip-pop .7s ease-out 2" : "pip-float 3.6s ease-in-out infinite";
    return `<svg viewBox="0 0 120 120" width="${size}" height="${size}" style="animation:${motion};overflow:visible" aria-hidden="true">
      <defs><radialGradient id="${id}" cx="38%" cy="32%" r="78%"><stop offset="0" stop-color="${hi}"/><stop offset=".6" stop-color="${mid}"/><stop offset="1" stop-color="${lo}"/></radialGradient></defs>
      <ellipse cx="60" cy="114" rx="28" ry="4" fill="#1C2340" opacity=".14"/>
      <g class="sprout" style="transform-origin:60px 22px;animation:sprout 2.8s ease-in-out infinite">
        <path d="M60 24 Q60 14 60 10" stroke="#2E8B47" stroke-width="3.5" fill="none" stroke-linecap="round"/>
        <path d="M60 13 Q50 2 41 8 Q49 17 60 13Z" fill="#5BD27A"/><path d="M60 11 Q69 0 79 5 Q71 15 60 11Z" fill="#46C068"/>
      </g>
      <ellipse cx="60" cy="64" rx="49" ry="46" fill="url(#${id})"/>
      <ellipse cx="44" cy="40" rx="15" ry="8" fill="#fff" opacity=".38" transform="rotate(-22 44 40)"/>
      <ellipse cx="31" cy="76" rx="8" ry="5" fill="#FF7FA8" opacity=".45"/><ellipse cx="89" cy="76" rx="8" ry="5" fill="#FF7FA8" opacity=".45"/>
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
      if (name === "pop") return tone(520, 0, 0.12, "sine", 0.2, 880);
      if (name === "chirp") {
        tone(880, 0, 0.1, "triangle", 0.14, 1320);
        return tone(1180, 0.12, 0.12, "triangle", 0.12, 1560);
      }
      if (name === "giggle") return [0, 0.09, 0.18].forEach((t, i) => tone(700 + i * 120, t, 0.08, "sine", 0.14, 900 + i * 140));
      if (name === "ping") return tone(1046, 0, 0.35, "sine", 0.16);
      if (name === "nudge") {
        tone(660, 0, 0.18, "triangle", 0.18);
        return tone(880, 0.22, 0.25, "triangle", 0.18);
      }
      if (name === "alert") {
        tone(392, 0, 0.16, "square", 0.08, 370);
        return tone(330, 0.2, 0.28, "square", 0.08, 300);
      }
      if (name === "fanfare") return [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.11, i === 3 ? 0.45 : 0.14, "triangle", 0.16));
      if (name === "right") return [659, 880].forEach((f, i) => tone(f, i * 0.1, 0.16, "sine", 0.18));
      if (name === "wrong") return tone(300, 0, 0.3, "sine", 0.15, 220);
    } catch {
      /* audio not available */
    }
  };
})();
