import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const AGENT = fileURLToPath(new URL("../src", import.meta.url));
const req = createRequire(`${AGENT}/main.js`);
const electronMock = { powerMonitor: { getSystemIdleTime: () => 0 } };
mock.module(pathToFileURL(req.resolve("electron")).href, { namedExports: electronMock });
const windowsMock = { activeWindow: async () => globalThis.__win ?? null };
mock.module(pathToFileURL(`${AGENT}/window-source.js`).href, { namedExports: windowsMock });
const { Tracker, aiKey } = await import(pathToFileURL(`${AGENT}/tracker.js`).href);
const { classify, normalize } = await import(pathToFileURL(`${AGENT}/classifier.js`).href);

const settings = { graceSec: 90, distractionGraceSec: 30, idleTimeoutSec: 300, studyIdleTimeoutSec: 180, videoIdleTimeoutSec: 900, countProductiveAsFocus: false, presenceCheck: true };
const config = { student: { timezone: "Asia/Kolkata", dailyGoalMin: 60 }, settings, rules: [] };
const store = { data: {}, set(p) { Object.assign(this.data, p); }, schedule() {}, flush() {} };
const PW = { id: "11111111-1111-1111-1111-111111111111", name: "Physics Wallah", category: "study", tag: "video" };
const IG = { id: "22222222-2222-2222-2222-222222222222", name: "Instagram", category: "distraction", tag: "social" };
const ctxPW = { app: "Google Chrome", title: "Rotational Motion", domain: "pw.live", url: "https://pw.live/x" };
const ctxIG = { app: "Google Chrome", title: "Reels", domain: "instagram.com", url: "https://instagram.com/reels" };

function run(t, state, rule, ctx, secs, start) {
  let now = start;
  for (let i = 0; i < secs; i++) {
    now += 1000;
    t.record(now, 1, { state, baseState: state, rule, ctx, active: i % 3 === 0 });
  }
  return now;
}

test("sessions, streak badges, distraction grace and goal", () => {
  const t = new Tracker({ store, getConfig: () => config, getPermissions: () => ({}), selfNames: [] });
  let now = Date.UTC(2026, 10, 29, 6, 0, 0); // 11:30 IST
  t.rollDay(now);
  now = run(t, "study", PW, ctxPW, 31 * 60, now);
  assert.equal(t.awards.filter((a) => a.badge === "locked_in").length, 1, "Locked In after 30 min");
  const sid = t.session.id;
  now = run(t, "distraction", IG, ctxIG, 20, now); // short peek: session survives
  now = run(t, "study", PW, ctxPW, 30 * 60, now);
  assert.equal(t.session.id, sid, "same session after a 20s peek");
  assert.equal(Math.round(t.session.distractionSec), 20, "peek counted inside the session");
  assert.ok(t.awards.some((a) => a.badge === "hour_power"), "Hour of Power after 61 min");
  assert.ok(t.awards.some((a) => a.badge === "goal_crusher"), "goal (60 min) crushed");
  now = run(t, "distraction", IG, ctxIG, 40, now); // > 30s distraction ends the streak
  assert.equal(t.session, null, "session closed by a long distraction");
  const closed = t.sessions.find((s) => s.id === sid);
  assert.equal(closed.isOpen, false);
  assert.equal(Math.round(closed.focusSec), 61 * 60);
  assert.equal(Math.round(t.today.totals.study), 61 * 60);
  assert.equal(Math.round(t.today.totals.distraction), 60);
  // segments: study / distraction / study / distraction
  assert.deepEqual(t.segments.map((s) => s.state), ["study", "distraction", "study", "distraction"]);
  const c = t.collect();
  assert.equal(c.segs.length, 4);
  assert.ok(c.awards.length >= 3);
});

test("retro idle re-labels the recent past and fixes totals", () => {
  const t = new Tracker({ store, getConfig: () => config, getPermissions: () => ({}), selfNames: [] });
  let now = Date.UTC(2026, 10, 29, 7, 0, 0);
  t.rollDay(now);
  now = run(t, "study", PW, ctxPW, 10 * 60, now);
  const cut = now - 4 * 60_000;
  t.retroIdle(cut, now);
  assert.equal(Math.round(t.today.totals.study), 6 * 60, "4 of 10 minutes moved out of study");
  assert.equal(Math.round(t.today.totals.idle), 4 * 60);
  assert.deepEqual(t.segments.map((s) => s.state), ["study", "idle"]);
  assert.equal(t.segments[0].endedAt, cut);
  assert.equal(t.segments[1].startedAt, cut);
  assert.equal(t.session, null, "4 idle minutes > 90s grace closes the session");
  // the idle tail keeps extending when idle continues
  now = run(t, "idle", PW, ctxPW, 30, now);
  assert.equal(t.segments.length, 2, "idle continues in the same segment");
});

test("classifier: domain, title fallback, YouTube study vs fun, PDFs", () => {
  const rules = [
    { id: "a", name: "YouTube (study videos)", category: "study", matchType: "domain", pattern: "youtube.com", titleIncludes: "lecture, jee, physics", priority: 10 },
    { id: "b", name: "YouTube", category: "distraction", matchType: "domain", pattern: "youtube.com, youtu.be", priority: 0 },
    { id: "c", name: "Physics Wallah", category: "study", matchType: "domain", pattern: "pw.live, physicswallah.live", priority: 0 },
    { id: "d", name: "PDF notes", category: "study", matchType: "pdf", pattern: "", priority: 0 },
    { id: "e", name: "WhatsApp", category: "distraction", matchType: "app", pattern: "WhatsApp", priority: 0 },
  ];
  const n = (app, title, url) => normalize({ owner: { name: app, bundleId: "" }, title, url });
  assert.equal(classify(n("Google Chrome", "Limits | JEE Maths Lecture - YouTube", "https://www.youtube.com/watch?v=1"), rules).id, "a");
  assert.equal(classify(n("Google Chrome", "Minecraft but random - YouTube", "https://www.youtube.com/watch?v=2"), rules).id, "b");
  assert.equal(classify(n("Google Chrome", "Batch | PW", "https://www.pw.live/study"), rules).id, "c");
  assert.equal(classify(n("Firefox", "Physics Wallah — Batches", ""), rules).id, "c", "title fallback without URL");
  assert.equal(classify(n("Preview", "Organic Chemistry Notes.pdf", ""), rules).id, "d");
  assert.equal(classify(n("WhatsApp", "WhatsApp", ""), rules).id, "e");
  assert.equal(classify(n("Finder", "Downloads", ""), rules), null);
});

test("aiKey: browser pages by site + title, apps by name, system apps skipped", () => {
  const web = { app: "Google Chrome", isBrowser: true, domain: "vedantu.com", title: "(3) Organic Chemistry Live Class - Google Chrome" };
  assert.equal(aiKey(web), "web|vedantu.com|organic chemistry live class");
  assert.equal(aiKey({ ...web, title: "New Tab" }), null, "blank tabs are skipped");
  assert.equal(aiKey({ app: "Anki", isBrowser: false, title: "Decks" }), "app|anki|");
  assert.equal(aiKey({ app: "Pages", isBrowser: false, title: "Essay draft.pages" }), "app|pages|essay draft.pages");
  assert.equal(aiKey({ app: "Finder", isBrowser: false, title: "Downloads" }), null);
  assert.equal(aiKey({ ...web, isSelf: true }), null);
});

test("unknown windows are queued once after 5 seconds in front", () => {
  const t = new Tracker({ store: { data: {}, set() {}, schedule() {}, flush() {} }, getConfig: () => config, getPermissions: () => ({}), selfNames: [] });
  const ctx = { app: "Google Chrome", domain: "vedantu.com", title: "Organic Chemistry Live Class" };
  t.noteUnknown("k1", ctx, 1000);
  t.noteUnknown("k1", ctx, 4000);
  assert.equal(t.takeAiQueue(8).length, 0, "not yet: under 5 seconds");
  t.noteUnknown("k1", ctx, 6500);
  const batch = t.takeAiQueue(8);
  assert.deepEqual(batch.map((b) => b.key), ["k1"]);
  t.noteUnknown("k1", ctx, 9000);
  assert.equal(t.takeAiQueue(8).length, 0, "pending keys are not asked twice");
  t.aiRetryLater("k1", 60_000);
  t.noteUnknown("k1", ctx, 10_000);
  assert.equal(t.takeAiQueue(8).length, 0, "failed keys wait before retrying");
});

test("a verdict re-labels the window in front and starts a session from when it opened", () => {
  const cfgAi = { ...config, ai: { classify: true, overrides: {} } };
  const t = new Tracker({ store: { data: {}, set() {}, schedule() {}, flush() {} }, getConfig: () => cfgAi, getPermissions: () => ({}), selfNames: [] });
  let now = Date.UTC(2026, 10, 29, 8, 0, 0);
  t.rollDay(now);
  const ctx = { app: "Google Chrome", title: "Organic Chemistry Live Class", domain: "vedantu.com", url: "https://vedantu.com/live" };
  for (let i = 0; i < 40; i++) {
    now += 1000;
    t.record(now, 1, { state: "neutral", baseState: "neutral", rule: null, ctx, active: true, aiKey: "web|vedantu.com|organic chemistry live class" });
  }
  assert.equal(Math.round(t.today.totals.neutral), 40);
  t.applyAiVerdict("web|vedantu.com|organic chemistry live class", { category: "study", label: "Vedantu", tag: "video" });
  assert.equal(t.cur.state, "study");
  assert.equal(t.cur.label, "Vedantu");
  assert.equal(Math.round(t.today.totals.study), 40, "the 40 seconds already spent now count");
  assert.equal(Math.round(t.today.totals.neutral), 0);
  assert.ok(t.session, "a study session started");
  assert.equal(Math.round(t.session.focusSec), 40);
  assert.equal(t.aiCache["web|vedantu.com|organic chemistry live class"].category, "study");
  assert.equal(t.collect().segs[0].payload.aiKey, "web|vedantu.com|organic chemistry live class");
});

test("cached verdicts and parent overrides decide in the live loop", async () => {
  const overrides = { "web|youtube.com|minecraft speedrun - youtube": { category: "distraction", label: "YouTube: Minecraft", tag: "video" } };
  const cfgAi = { ...config, ai: { classify: true, overrides } };
  const t = new Tracker({ store: { data: {}, set() {}, schedule() {}, flush() {} }, getConfig: () => cfgAi, getPermissions: () => ({ screen: "granted", accessibility: true }), selfNames: [] });
  t.aiCache["web|vedantu.com|organic chemistry live class"] = { category: "study", label: "Vedantu", tag: "video" };
  globalThis.__win = { owner: { name: "Google Chrome", bundleId: "com.google.Chrome" }, title: "Organic Chemistry Live Class", url: "https://www.vedantu.com/live" };
  await t.tick();
  assert.equal(t.live.state, "study");
  assert.equal(t.live.label, "Vedantu");
  globalThis.__win = { owner: { name: "Google Chrome", bundleId: "com.google.Chrome" }, title: "Minecraft Speedrun - YouTube", url: "https://www.youtube.com/watch?v=9" };
  await t.tick();
  assert.equal(t.live.state, "distraction", "the parent's override wins");
  globalThis.__win = null;
});

test("YouTube: wasted until AI judges the video, then a lecture counts as study", async () => {
  const rules = [{ id: "yt", name: "YouTube", category: "distraction", tag: "video", matchType: "domain", pattern: "youtube.com, youtu.be", priority: 0 }];
  const cfgAi = { ...config, rules, ai: { classify: true, overrides: {} } };
  const t = new Tracker({ store: { data: {}, set() {}, schedule() {}, flush() {} }, getConfig: () => cfgAi, getPermissions: () => ({ screen: "granted", accessibility: true }), selfNames: [] });
  globalThis.__win = { owner: { name: "Google Chrome", bundleId: "com.google.Chrome" }, title: "Ultimate guide to Kinematics - YouTube", url: "https://www.youtube.com/watch?v=k1" };
  await t.tick();
  assert.equal(t.live.state, "distraction", "the site rule applies while AI hasn't judged it");
  assert.equal(t.cur.aiOverridable, true);
  t.applyAiVerdict("web|youtube.com|ultimate guide to kinematics - youtube", { category: "study", label: "YouTube: Kinematics lecture", tag: "video" });
  assert.equal(t.cur.state, "study");
  assert.ok(t.today.totals.distraction < 0.01, "the wasted seconds moved to study");
  assert.ok(t.session, "session started");
  await t.tick();
  assert.equal(t.live.state, "study", "cached verdict keeps counting it as study");
  globalThis.__win = null;
});
