const $ = (id) => document.getElementById(id);
let state = null;
let showForm = false;
let serverFilled = false;

$("pip").innerHTML = pipSVG("study", 64);

function render(s) {
  state = s;
  if (!serverFilled && s.serverUrl) {
    $("server").value = s.serverUrl;
    serverFilled = true;
  }
  const paired = s.paired && !showForm;
  $("paired").hidden = !paired;
  $("pair").hidden = paired;
  if (s.student) $("paired-text").textContent = `Paired: Studdy is counting for ${s.student.avatar || ""} ${s.student.name}.`;
  $("done").disabled = !s.paired;

  const p = s.permissions || {};
  const sOk = p.screen === "granted";
  $("screen-st").className = sOk ? "ok" : "no";
  $("screen-st").textContent = sOk ? "Allowed" : p.screen === "denied" ? "Turned off" : "Not yet";
  $("screen-allow").textContent = sOk ? "Settings" : p.screen === "denied" ? "Open Settings" : "Allow";
  $("ax-st").className = p.accessibility ? "ok" : "no";
  $("ax-st").textContent = p.accessibility ? "Allowed" : "Not yet";
  $("ax-allow").textContent = p.accessibility ? "Settings" : "Allow";
}

clocked.invoke("state:get").then(render);
clocked.onState(render);

$("pair").addEventListener("submit", async (e) => {
  e.preventDefault();
  const btn = $("pair-btn");
  btn.disabled = true;
  btn.textContent = "Pairing…";
  $("pair-msg").className = "msg";
  $("pair-msg").textContent = "";
  const r = await clocked.invoke("pair", { serverUrl: $("server").value, code: $("code").value });
  btn.disabled = false;
  btn.textContent = "Pair this computer";
  if (r.ok) {
    showForm = false;
    $("code").value = "";
    $("pair-msg").className = "msg good";
    $("pair-msg").textContent = `Paired with ${r.student?.name ?? "the dashboard"}.`;
    render(await clocked.invoke("state:get"));
  } else {
    $("pair-msg").className = "msg err";
    $("pair-msg").textContent = r.error;
  }
});
$("code").addEventListener("input", (e) => (e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "")));
$("repair").addEventListener("click", () => {
  showForm = true;
  render(state);
});

$("screen-allow").addEventListener("click", async () => {
  const p = state?.permissions || {};
  if (p.screen === "not-determined") await clocked.invoke("perm:request", "screen");
  else clocked.invoke("perm:open", "screen");
  $("perm-note").textContent = "After switching Screen Recording on, click Restart Studdy.";
});
$("ax-allow").addEventListener("click", async () => {
  const p = state?.permissions || {};
  if (!p.accessibility) await clocked.invoke("perm:request", "accessibility");
  clocked.invoke("perm:open", "accessibility");
});
$("restart").addEventListener("click", () => clocked.invoke("app:relaunch"));
$("done").addEventListener("click", () => clocked.invoke("setup:done"));

const LABEL = { study: "Study", productive: "Productive", distraction: "Wasted", neutral: "Other" };
async function detect() {
  try {
    const r = await clocked.invoke("detect:now");
    const c = r.ctx;
    if (!c) {
      $("detect").innerHTML = `<span class="no">Can't read the window in front yet.</span>`;
    } else if (c.isSelf) {
      $("detect").innerHTML = `<span>Studdy is in front. Switch to another app for a second.</span>`;
    } else {
      const cat = r.rule?.category ?? "neutral";
      $("detect").innerHTML = `<span class="sw s-${cat}"></span>
        <span style="min-width:0"><span class="app">${esc(c.app)}${c.domain ? `, ${esc(c.domain)}` : ""}</span>
        <span class="t">${c.title ? esc(c.title) : r.permissions.screen === "granted" ? "(no title)" : "(title hidden until Screen Recording is allowed)"}</span></span>
        <span style="margin-left:auto;font-weight:700">${LABEL[cat]}${r.rule ? `: ${esc(r.rule.name)}` : ""}</span>`;
    }
  } catch {
    /* try again */
  }
}
detect();
setInterval(detect, 2000);
