const $ = (id) => document.getElementById(id);
let moodKey = "";
let lastMsg = null;
let bubbleTimer = null;
let dragging = false;
let moved = 0;
let last = null;
let clickTimer = null;
let latest = null;
let moodOverride = null;
let overrideUntil = 0;
let petStart = 0;
let lastPet = 0;
let quizOpen = false;

function soundOn() {
  return !!latest?.soundsOn;
}
function play(name) {
  if (name && soundOn()) studdySound(name);
}

function setMood(mood) {
  if (mood === moodKey) return;
  moodKey = mood;
  $("orb").innerHTML = pipSVG(mood, 88);
}

function flashMood(mood, ms = 3500) {
  moodOverride = mood;
  overrideUntil = Date.now() + ms;
  setMood(mood);
}

function hideBubbleSoon(ms) {
  clearTimeout(bubbleTimer);
  bubbleTimer = setTimeout(() => {
    $("bubble").classList.add("hide");
    quizOpen = false;
  }, ms);
}

function bubble(text, mood, sticky) {
  const b = $("bubble");
  b.textContent = text;
  b.className = `bubble hit ${mood || ""}`;
  quizOpen = false;
  if (!sticky) hideBubbleSoon(8000);
}

function quizBubble(m) {
  const b = $("bubble");
  quizOpen = true;
  b.className = "bubble hit quiz";
  b.innerHTML = `<div>${esc(m.text)}</div><div class="opts">${m.quiz.options
    .map((o, i) => `<button data-i="${i}">${esc(o)}</button>`)
    .join("")}</div>`;
  hideBubbleSoon(45000);
  b.querySelectorAll("button").forEach((btn) =>
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const ok = Number(btn.dataset.i) === m.quiz.answer;
      play(ok ? "right" : "wrong");
      flashMood(ok ? "celebrate" : "neutral");
      b.innerHTML = `<div>${ok ? "Correct! 🎉" : "Not quite! 🙈"} ${esc(m.quiz.explain)}</div>`;
      quizOpen = false;
      hideBubbleSoon(6000);
    }),
  );
}

function render(s) {
  latest = s;
  if (Date.now() > overrideUntil) moodOverride = null;
  setMood(moodOverride ?? moodOf(s));
  $("rec").hidden = !s.recording;

  const pill = $("pill");
  if (!s.paired) pill.hidden = true;
  else if (s.state === "paused") {
    pill.hidden = false;
    $("pill-sw").className = "sw s-paused";
    $("pill-t").textContent = "Paused";
    $("pill-l").textContent = "";
  } else if (s.session) {
    pill.hidden = false;
    $("pill-sw").className = `sw s-${s.state}`;
    $("pill-t").textContent = fmtClock(s.session.focusSec);
    $("pill-l").textContent = s.state === "idle" ? "idle" : s.label || "";
  } else {
    pill.hidden = !(s.today?.focusSec > 0);
    $("pill-sw").className = "sw s-study";
    $("pill-t").textContent = fmtDur(s.today?.focusSec || 0);
    $("pill-l").textContent = "today";
  }

  if (s.presence) {
    const left = Math.max(0, Math.round((s.presence.deadline - Date.now()) / 1000));
    bubble(`Still with me? Move the mouse 👋 ${left}s`, "idle", true);
    return;
  }
  const m = s.messages?.[s.messages.length - 1];
  if (m && m.id !== lastMsg) {
    const first = lastMsg === null;
    lastMsg = m.id;
    if (!first && Date.now() - m.at < 15000) {
      play(m.sound ?? (m.mood === "celebrate" ? "fanfare" : null));
      if (m.mood === "happy" || m.mood === "celebrate") flashMood(m.mood);
      if (m.quiz) quizBubble(m);
      else if (!quizOpen) bubble(m.text, m.mood);
    }
  } else if ($("bubble").textContent.startsWith("Still with me")) {
    $("bubble").classList.add("hide");
  }
}

clocked.invoke("state:get").then(render);
clocked.onState(render);

// Eyes follow the mouse pointer.
clocked.onLook?.(({ x, y }) => {
  const p = document.querySelector("#orb .pupils");
  if (p) p.style.transform = `translate(${(x * 5).toFixed(1)}px, ${(y * 4).toFixed(1)}px)`;
});

// Click-through everywhere except Studdy, the pill and the bubble.
for (const el of document.querySelectorAll(".hit")) {
  el.addEventListener("mouseenter", () => clocked.send("widget:mouse", false));
  el.addEventListener("mouseleave", () => {
    if (!dragging) clocked.send("widget:mouse", true);
    petStart = 0;
  });
}

// Petting: keep moving the mouse over Studdy for a moment.
$("orb").addEventListener("mousemove", () => {
  const now = Date.now();
  if (dragging) return;
  if (!petStart) petStart = now;
  if (now - petStart > 1500 && now - lastPet > 20000) {
    lastPet = now;
    petStart = 0;
    flashMood("happy");
    play("giggle");
    bubble("Hehe, that tickles! 😆", "happy");
  }
});

$("orb").addEventListener("mousedown", (e) => {
  dragging = true;
  moved = 0;
  last = { x: e.screenX, y: e.screenY };
});
window.addEventListener("mousemove", (e) => {
  if (!dragging) return;
  const dx = e.screenX - last.x;
  const dy = e.screenY - last.y;
  if (dx || dy) {
    moved += Math.abs(dx) + Math.abs(dy);
    last = { x: e.screenX, y: e.screenY };
    clocked.send("widget:drag", { dx, dy });
  }
});
window.addEventListener("mouseup", () => {
  if (!dragging) return;
  dragging = false;
  if (moved >= 5) {
    clocked.send("widget:dragend");
    return;
  }
  // Single click: boop. Double click: open the panel.
  if (clickTimer) {
    clearTimeout(clickTimer);
    clickTimer = null;
    clocked.send("panel:toggle");
    return;
  }
  clickTimer = setTimeout(() => {
    clickTimer = null;
    const orb = $("orb");
    orb.style.animation = "none";
    void orb.offsetWidth;
    orb.style.animation = "boop .45s ease-out";
    flashMood("happy", 2500);
    clocked.send("buddy:boop");
  }, 260);
});
$("pill").addEventListener("click", () => clocked.send("panel:toggle"));
$("bubble").addEventListener("click", () => {
  if (!quizOpen) clocked.send("panel:toggle");
});
