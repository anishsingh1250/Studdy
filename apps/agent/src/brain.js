/** Studdy's answers in the panel chat. Rule-based on purpose: instant, offline, and never makes numbers up. */

const fmt = (sec) => {
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h) return `${h}h ${String(m).padStart(2, "0")}m`;
  if (m) return `${m}m ${String(s % 60).padStart(2, "0")}s`;
  return `${s}s`;
};

export function answer(question, st) {
  const q = String(question || "").toLowerCase();
  const t = st.today?.totals ?? {};
  const goal = st.today?.goalSec ?? 0;
  const focus = st.today?.focusSec ?? 0;
  const p = st.progress ?? {};
  const has = (...w) => w.some((x) => q.includes(x));

  if (has("how am i", "doing", "today", "stats", "status", "kitna", "progress")) {
    const pct = goal ? Math.round((focus / goal) * 100) : 0;
    const bits = [`You've studied ${fmt(focus)} today, ${pct}% of your ${fmt(goal)} goal.`];
    if (t.distraction > 60) bits.push(`${fmt(t.distraction)} went to distractions.`);
    if (p.streakDays) bits.push(`Streak: ${p.streakDays} day${p.streakDays === 1 ? "" : "s"}.`);
    if (pct >= 100) bits.push("Goal done. Anything more is a bonus.");
    return bits.join(" ");
  }
  if (has("badge", "next", "stamp", "reward")) {
    if (st.session?.next) return `${fmt(st.session.next.inSec)} more without breaking focus and you get ${st.session.next.emoji} ${st.session.next.name}.`;
    if (st.session) return "You've unlocked every streak badge in this session. Legendary.";
    return "Open a study source and stay on it: 30 focused minutes earns 🔥 Locked In, 2 hours earns 🧠 Deep Diver.";
  }
  if (has("count", "study source", "allowed", "which app", "what app", "sources", "pdf", "pw", "youtube")) {
    const study = (st.rules ?? []).filter((r) => r.category === "study").map((r) => r.name);
    return study.length
      ? `These count as study: ${study.join(", ")}. Anything else doesn't add to your time.`
      : "Your parent hasn't picked any study sources yet.";
  }
  if (has("break", "pause", "rest")) {
    return `Breaks shorter than ${st.graceSec ?? 90} seconds don't end your session. For a longer pause, ask a parent: pausing needs the PIN.`;
  }
  if (has("level", "xp", "rank")) {
    return p.levelName ? `Level ${p.level} ${p.levelName}, ${Number(p.xp ?? 0).toLocaleString("en-IN")} XP. Every focused minute is 1 XP.` : "Sync hasn't finished yet. Ask me again in a few seconds.";
  }
  if (has("leader", "merit", "friends", "compete")) {
    return "The merit list ranks everyone by real study time. Open it from the dashboard link below.";
  }
  if (has("idle", "why paused", "stopped counting")) {
    return "I pause the clock when nobody scrolls, types or moves the mouse for a while. Videos get a longer allowance, and I ask “still there?” first.";
  }
  if (has("hi", "hello", "hey", "namaste")) return "Hiii! I'm Pipo 🐾 I count your real study time. Ask me how you're doing!";
  return "I only know about your study time for now. Try: How am I doing? Next badge? What counts?";
}
