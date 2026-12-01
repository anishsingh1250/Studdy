const $ = (id) => document.getElementById(id);
const seen = new Set();
let moodKey = "";
let latest = null;
let asking = false;

function heroHTML(sec) {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  const parts = [];
  if (h) parts.push([h, "h"]);
  if (h || m) parts.push([h ? String(m).padStart(2, "0") : m, "m"]);
  parts.push([h || m ? String(r).padStart(2, "0") : r, "s"]);
  return parts.map(([v, u]) => `${v}<small>${u}</small>`).join("");
}

function addMsg(text, cls, at, aiTag) {
  const chat = $("chat");
  const el = document.createElement("div");
  el.className = `msg ${cls || ""}`;
  const time = new Date(at || Date.now()).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  el.innerHTML = `${esc(text)}<time>${time}${aiTag ? ' <span class="tag" title="Answered by AI">AI</span>' : ""}</time>`;
  chat.appendChild(el);
  chat.scrollTop = chat.scrollHeight;
  return el;
}

function render(s) {
  latest = s;
  const mood = moodOf(s);
  if (mood !== moodKey) {
    moodKey = mood;
    $("pip").innerHTML = pipSVG(mood, 46);
  }
  const p = s.progress || {};
  $("name").textContent = s.student ? `${s.student.avatar || ""} ${s.student.name}` : "Studdy";
  $("meta").textContent = [p.level ? `Level ${p.level} ${p.levelName}` : null, p.xp != null ? `${Number(p.xp).toLocaleString("en-IN")} XP` : null, p.streakDays ? `${p.streakDays}-day streak` : null]
    .filter(Boolean)
    .join(", ") || (s.online ? "" : "Connecting to the dashboard…");
  const lv = [0, 300, 1000, 2500, 5000, 9000, 15000];
  const i = Math.max(0, (p.level || 1) - 1);
  const pct = lv[i + 1] ? ((p.xp || 0) - lv[i]) / (lv[i + 1] - lv[i]) : 1;
  $("xp").style.width = `${Math.min(100, Math.max(0, pct * 100))}%`;

  const t = s.today || { totals: {}, focusSec: 0, goalSec: 0 };
  $("hero").innerHTML = heroHTML(t.focusSec);
  $("q").placeholder = s.aiChat ? "Talk to Pipo about anything…" : "Ask Pipo…";
  $("mute").textContent = s.mutedUntil > Date.now() ? "Unmute" : "Mute 1h";
  $("sub").textContent = s.business ? "of focused work today," : "of real study today,";
  const gp = t.goalSec ? Math.min(1, t.focusSec / t.goalSec) : 0;
  $("goaltext").textContent = gp >= 1 ? "goal smashed!" : `${Math.round(gp * 100)}% of the ${fmtDur(t.goalSec)} goal`;
  $("goal").style.width = `${gp * 100}%`;
  const L = [
    ["study", "Study"],
    ["distraction", "Wasted"],
    ["neutral", "Other"],
    ["idle", "Idle"],
  ];
  $("ledger").innerHTML = L.map(([k, n]) => `<div><span class="k"><span class="sw s-${k}"></span>${n}</span><span class="v num">${fmtDur(t.totals[k] || 0)}</span></div>`).join("");

  let html;
  if (s.state === "paused") {
    const until = s.pausedUntil && s.pausedUntil < Date.now() + 365 * 86400_000 ? ` until ${new Date(s.pausedUntil).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}` : "";
    html = `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><span><b>Tracking is paused</b>${until}.</span><button class="btn resume" data-resume>Resume now</button></div>`;
  }
  else if (s.session) {
    const n = s.session.next;
    html = `<div style="display:flex;justify-content:space-between;align-items:baseline"><span>This session${s.label && s.state === "study" ? ` on <b>${esc(s.label)}</b>` : ""}</span><span class="big num">${fmtClock(s.session.focusSec)}</span></div>
      <div style="margin-top:4px">${n ? `${fmtDur(n.inSec, true)} more for ${n.emoji} <b>${esc(n.name)}</b>` : "Every streak badge unlocked this session."}</div>`;
  } else if (s.state === "distraction") html = `<b>${esc(s.label)}</b> doesn't count. Open a study source to start a session.`;
  else html = `No session right now. Open a study source and Studdy starts the clock.`;
  $("session").innerHTML = html;

  const warn = [];
  if (s.permissions?.screen && s.permissions.screen !== "granted") warn.push("Screen Recording is off, so I can't read window titles. Ask a parent to turn it on.");
  if (s.lastError && !s.online) warn.push(`Can't reach the dashboard. Time is saved here and will sync later.`);
  $("warn").hidden = warn.length === 0;
  $("warn").textContent = warn.join(" ");

  for (const m of s.messages || []) {
    if (seen.has(m.id)) continue;
    seen.add(m.id);
    addMsg(m.text, m.mood, m.at);
  }
}

clocked.invoke("state:get").then(render);
clocked.onState(render);

async function ask(q) {
  if (!q.trim() || asking) return;
  asking = true;
  addMsg(q, "you");
  const typing = addMsg("Pipo is thinking", "typing");
  if (latest?.soundsOn) studdySound("think");
  try {
    const a = await clocked.invoke("pip:ask", q);
    const text = typeof a === "string" ? a : a?.text;
    typing.remove();
    addMsg(text || "I lost my train of thought. Ask me again?", "", Date.now(), !!a?.ai);
    if (latest?.soundsOn) studdyBabble(text || "", "happy");
  } catch {
    typing.remove();
    addMsg("I couldn't answer just now. Try again in a moment.", "");
  } finally {
    asking = false;
  }
}
$("ask").addEventListener("submit", (e) => {
  e.preventDefault();
  const q = $("q").value;
  $("q").value = "";
  ask(q);
});
for (const c of document.querySelectorAll(".chip")) c.addEventListener("click", () => ask(c.dataset.q));
$("close").addEventListener("click", () => clocked.send("panel:hide"));
$("session").addEventListener("click", (e) => {
  if (e.target.closest("[data-resume]")) clocked.invoke("tracking:resume");
});
$("dash").addEventListener("click", () => clocked.invoke("dashboard:open", "dashboard"));
$("board").addEventListener("click", () => clocked.invoke("dashboard:open", "leaderboard"));
$("hide").addEventListener("click", () => clocked.invoke("pip:hide"));
$("mute").addEventListener("click", () => clocked.invoke("buddy:mute"));
$("parent").addEventListener("click", () => clocked.invoke("lock:open", "menu"));
window.addEventListener("keydown", (e) => {
  if (e.key === "Escape") clocked.send("panel:hide");
});
