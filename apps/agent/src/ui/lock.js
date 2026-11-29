const $ = (id) => document.getElementById(id);
const WHY = {
  menu: "Enter the parent PIN to see the controls.",
  pause: "Enter the parent PIN to pause tracking. Nothing counts while it's paused.",
  resume: "Enter the parent PIN to resume tracking.",
  quit: "Enter the parent PIN to quit Studdy. The dashboard will show when it stopped.",
  settings: "Enter the parent PIN to change setup or permissions.",
  unpair: "Enter the parent PIN to unpair this computer.",
};
const TITLE = { menu: "Parent controls", pause: "Pause tracking", resume: "Resume tracking", quit: "Quit Studdy", settings: "Setup", unpair: "Unpair" };
let action = "menu";
let pin = "";
let minutes = 30;
let hasPin = true;
let verifiedPin = null;

$("pip").innerHTML = pipSVG("paused", 64);

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "⌫", "0", "OK"];
$("pad").innerHTML = KEYS.map((k) => `<button data-k="${k}" aria-label="${k === "⌫" ? "Delete" : k}">${k}</button>`).join("");

function drawDots() {
  const n = Math.max(4, pin.length);
  $("dots").innerHTML = Array.from({ length: n }, (_, i) => `<i class="${i < pin.length ? "on" : ""}"></i>`).join("");
}

async function setup(a) {
  action = a || "menu";
  pin = "";
  verifiedPin = null;
  const info = await clocked.invoke("lock:get");
  hasPin = info.hasPin;
  if (!a && info.action) action = info.action;
  $("title").textContent = TITLE[action] ?? "Parent controls";
  $("why").textContent = WHY[action] ?? WHY.menu;
  $("nopin").hidden = hasPin;
  $("minutes").hidden = action !== "pause";
  $("menu").hidden = true;
  $("entry").hidden = false;
  $("resume-btn").hidden = !info.paused;
  $("err").textContent = "";
  $("pad").querySelector('[data-k="OK"]').textContent = hasPin ? "OK" : "Go";
  drawDots();
}

async function submit() {
  if (hasPin && pin.length < 4) {
    $("err").textContent = "The PIN has at least 4 digits.";
    return;
  }
  const r = await clocked.invoke("lock:submit", { pin, minutes, action: action === "menu" ? "verify" : action });
  if (!r.ok) {
    $("err").textContent = r.error;
    pin = "";
    drawDots();
    return;
  }
  if (action === "menu") {
    verifiedPin = pin;
    $("entry").hidden = true;
    $("menu").hidden = false;
    $("why").textContent = "What would you like to do?";
  }
}

$("pad").addEventListener("click", (e) => {
  const k = e.target.closest("button")?.dataset.k;
  if (!k) return;
  if (k === "⌫") pin = pin.slice(0, -1);
  else if (k === "OK") return submit();
  else if (pin.length < 8) pin += k;
  $("err").textContent = "";
  drawDots();
});
window.addEventListener("keydown", (e) => {
  if (!$("entry").hidden) {
    if (/^\d$/.test(e.key) && pin.length < 8) pin += e.key;
    else if (e.key === "Backspace") pin = pin.slice(0, -1);
    else if (e.key === "Enter") return submit();
    drawDots();
  }
  if (e.key === "Escape") clocked.invoke("lock:cancel");
});
$("minutes").addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  minutes = Number(b.dataset.m);
  for (const x of $("minutes").children) x.classList.toggle("on", x === b);
});
$("menu").addEventListener("click", async (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  const r = await clocked.invoke("lock:submit", { pin: verifiedPin ?? "", minutes: Number(b.dataset.min) || 30, action: b.dataset.a });
  if (!r.ok) $("why").textContent = r.error;
});
$("cancel").addEventListener("click", () => clocked.invoke("lock:cancel"));
clocked.onLockAction((a) => setup(a));
setup();
