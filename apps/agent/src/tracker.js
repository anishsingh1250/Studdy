import { EventEmitter } from "node:events";
import crypto from "node:crypto";
import { powerMonitor } from "electron";
import { activeWindow } from "./window-source.js";
import { classify, normalize } from "./classifier.js";

/**
 * The clock. Every second it asks macOS which window is in front and whether anyone has
 * touched the mouse or keyboard, decides study / productive / wasted / other / idle, and
 * extends or starts a segment. Segments, sessions, badges and events carry client UUIDs so
 * the server can upsert them — that's what lets Studdy correct the recent past (e.g. when a
 * "study" stretch turns out to have been nobody at the desk).
 */

export const BADGES = {
  locked_in: { name: "Locked In", emoji: "🔥", desc: "30 minutes of continuous focus.", minutes: 30 },
  hour_power: { name: "Hour of Power", emoji: "⚡", desc: "A full hour without breaking focus.", minutes: 60 },
  deep_diver: { name: "Deep Diver", emoji: "🧠", desc: "Two hours of continuous focus.", minutes: 120 },
  monk_mode: { name: "Monk Mode", emoji: "🧘", desc: "Three hours. Unreal.", minutes: 180 },
  clean_sheet: { name: "Clean Sheet", emoji: "🛡️", desc: "45+ minutes with zero distractions." },
  goal_crusher: { name: "Goal Crusher", emoji: "🎯", desc: "Daily goal done." },
  early_bird: { name: "Early Bird", emoji: "🌅", desc: "Studying before 7 AM." },
};
const STREAK = ["locked_in", "hour_power", "deep_diver", "monk_mode"];
const uuid = () => crypto.randomUUID();
const emptyTotals = () => ({ study: 0, productive: 0, distraction: 0, neutral: 0, idle: 0, paused: 0 });
const segKey = (s) => [s.state, s.ruleId ?? "", s.aiKey ?? "", s.app ?? "", s.domain || s.title || ""].join("|");

// Windows not worth asking the AI about.
const SKIP_AI_APPS = new Set(["finder", "system settings", "system preferences", "loginwindow", "dock", "control center", "notification center", "spotlight", "screensaverengine", "clocked", "electron", "activity monitor", "installer", "software update", "keychain access"]);
const BROWSER_SUFFIX = /\s[-–—]\s(google chrome|chrome|safari|mozilla firefox|firefox|microsoft edge|edge|brave|arc|opera|vivaldi|chromium)$/i;
const BLANK_TITLES = /^(new tab|untitled|start page|favorites|blank page|about:blank)$/i;
// Video sites with both lectures and entertainment: with AI on, each video is judged on its own.
const MIXED_DOMAINS = ["youtube.com", "youtu.be"];
const isMixed = (domain) => !!domain && MIXED_DOMAINS.some((d) => domain === d || domain.endsWith(`.${d}`));

/** Stable identity of a window for AI verdicts: site + title for browsers, app (+ document) otherwise. */
export function aiKey(ctx) {
  if (!ctx || ctx.isSelf) return null;
  const app = String(ctx.app || "").trim().toLowerCase();
  if (!app || SKIP_AI_APPS.has(app)) return null;
  const title = String(ctx.title || "")
    .replace(BROWSER_SUFFIX, "")
    .replace(/^\(\d+\+?\)\s*/, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase()
    .slice(0, 120);
  if (ctx.isBrowser) {
    if (!title || BLANK_TITLES.test(title)) return null;
    return `web|${ctx.domain || "?"}|${title}`;
  }
  return `app|${app}|${/\.[a-z0-9]{2,5}$/i.test(title) ? title : ""}`;
}

export function dayKey(ms, tz) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ms));
}
function localHour(ms, tz) {
  return Number(new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", hour: "2-digit" }).format(new Date(ms)));
}
function withTimeout(p, ms) {
  return Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), ms))]);
}

export class Tracker extends EventEmitter {
  constructor({ store, getConfig, getPermissions, selfNames }) {
    super();
    this.store = store;
    this.getConfig = getConfig;
    this.getPermissions = getPermissions;
    this.selfNames = selfNames;
    const d = store.data;
    this.segments = (d.pendingSegments ?? []).map((s) => ({ ...s, key: segKey(s), rev: 1, syncedRev: 0 }));
    this.sessions = (d.pendingSessions ?? []).map((s) => ({ ...s, isOpen: false, rev: 1, syncedRev: 0 }));
    this.awards = d.pendingAwards ?? [];
    this.events = d.pendingEvents ?? [];
    this.today = d.today ?? { key: "", totals: emptyTotals(), goalAwarded: false };
    this.messages = [];
    this.cur = null;
    this.session = null;
    this.lastTick = 0;
    this.suspended = false;
    this.lastCtx = null;
    this.lastCtxAt = 0;
    this.presence = null;
    this.distractionAt = 0;
    this.distractionNagged = false;
    this.celebrateUntil = 0;
    this.mergedServerToday = false;
    this.detectErrors = 0;
    this.live = { state: "neutral", baseState: "neutral", label: null, app: null, title: null, rule: null, ctx: null, aiKey: null };
    // AI verdicts for windows no rule matches: cached locally, asked in small batches.
    this.aiCache = d.aiVerdicts ?? {};
    this.aiQueue = new Map();
    this.aiPending = new Set();
    this.aiRetryAt = new Map();
    this.unknownKey = null;
    this.unknownSince = 0;
  }

  start() {
    this.timer = setInterval(() => this.tick(), 1000);
  }

  stop() {
    clearInterval(this.timer);
  }

  settings() {
    return this.getConfig()?.settings ?? {};
  }

  tz() {
    return this.getConfig()?.student?.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
  }

  // ── messages from Studdy ─────────────────────────────────────────────────────
  say(text, mood = "neutral", extra = {}) {
    const last = this.messages[this.messages.length - 1];
    if (last && last.text === text && Date.now() - last.at < 30_000) return;
    const m = { id: uuid(), at: Date.now(), text, mood, ...extra };
    this.messages.push(m);
    if (this.messages.length > 60) this.messages.shift();
    this.emit("message", m);
  }

  event(type, meta = {}) {
    this.events.push({ id: uuid(), type, at: new Date().toISOString(), meta });
  }

  touch(o) {
    o.rev = (o.rev ?? 0) + 1;
  }

  // ── sampling ──────────────────────────────────────────────────────────────
  /**
   * Asks macOS for the window in front. The richest mode needs Screen Recording (titles) and
   * Accessibility (browser addresses); if macOS refuses one, step down instead of going blind,
   * and retry the richer mode once a minute in case the permission was just granted.
   */
  async detect() {
    const perms = this.getPermissions();
    const want = { screenRecordingPermission: perms.screen === "granted", accessibilityPermission: perms.accessibility === true };
    const attempts = [want];
    if (want.accessibilityPermission) attempts.push({ ...want, accessibilityPermission: false });
    if (want.screenRecordingPermission) attempts.push({ screenRecordingPermission: false, accessibilityPermission: false });
    this.badModes ??= new Map();
    for (const opts of attempts) {
      const key = `${opts.screenRecordingPermission}|${opts.accessibilityPermission}`;
      if ((this.badModes.get(key) ?? 0) > Date.now()) continue;
      try {
        const win = await withTimeout(activeWindow(opts), 2500);
        this.detectErrors = 0;
        this.capabilities = { titles: opts.screenRecordingPermission, urls: opts.accessibilityPermission };
        const ctx = normalize(win);
        if (ctx && this.selfNames.some((n) => n && (ctx.app === n || ctx.bundleId === n))) ctx.isSelf = true;
        return ctx;
      } catch {
        this.badModes.set(key, Date.now() + 60_000);
      }
    }
    this.detectErrors++;
    return null;
  }

  idleTimeout(state, rule, s) {
    if (state === "study") return rule?.idleTimeoutSec ?? (rule?.tag === "video" ? s.videoIdleTimeoutSec ?? 900 : s.studyIdleTimeoutSec ?? 180);
    if (state === "distraction") return rule?.tag === "video" ? 1800 : s.idleTimeoutSec ?? 300;
    return rule?.idleTimeoutSec ?? s.idleTimeoutSec ?? 300;
  }

  async tick() {
    if (this.ticking) return;
    this.ticking = true;
    try {
      const cfg = this.getConfig();
      if (!cfg) return;
      const now = Date.now();
      const prev = this.lastTick || now - 1000;
      const dt = (now - prev) / 1000;
      this.lastTick = now;
      this.rollDay(now);
      if (dt > 30 || this.suspended) {
        // Asleep, locked or frozen: that time belongs to nobody.
        this.cur = null;
        this.checkSessionGap(now);
        this.emit("tick");
        return;
      }
      const s = cfg.settings ?? {};
      const pausedUntil = this.store.data.pausedUntil;
      if (pausedUntil && pausedUntil > now) {
        this.record(now, dt, { state: "paused", baseState: "paused", rule: null, ctx: null, active: false });
        return;
      }
      if (pausedUntil) {
        this.store.set({ pausedUntil: null });
        this.event("resumed", { auto: true });
        this.say("Pause is over. I'm counting again.", "study");
      }

      const idleSec = powerMonitor.getSystemIdleTime();
      const active = idleSec <= 1;
      let ctx = await this.detect();
      let rule = null;
      let state = "neutral";
      let segAiKey = null;
      let overridable = false;
      if (ctx?.isSelf) {
        // Clicking Studdy shouldn't break a study streak: keep the previous context for a minute.
        if (this.lastCtx && now - this.lastCtxAt < 60_000) {
          ctx = this.lastCtx;
          rule = this.live.rule;
          segAiKey = this.live.aiKey;
          state = this.live.baseState === "paused" ? "neutral" : this.live.baseState;
        }
      } else {
        if (ctx) {
          this.lastCtx = ctx;
          this.lastCtxAt = now;
        }
        rule = classify(ctx, cfg.rules);
        state = rule ? rule.category : "neutral";
        // A whole-site "wasted" rule on YouTube is only a placeholder until AI has judged this video.
        const broadMixed = !!rule && cfg.ai?.classify && rule.category === "distraction" && !rule.titleIncludes && isMixed(ctx?.domain);
        if (!rule || broadMixed) {
          segAiKey = aiKey(ctx);
          if (segAiKey && cfg.ai?.classify) {
            const v = cfg.ai.overrides?.[segAiKey] ?? this.aiCache[segAiKey];
            if (v) {
              if (v.category && v.category !== "neutral") {
                rule = { id: null, name: v.label, category: v.category, tag: v.tag ?? null, ai: true };
                state = rule.category;
              }
            } else {
              this.noteUnknown(segAiKey, ctx, now);
              if (broadMixed) overridable = true;
            }
          }
        }
      }
      const baseState = state;
      const T = this.idleTimeout(state, rule, s);
      if (idleSec >= T) {
        if (this.live.state !== "idle") {
          const credit = state === "study" || state === "productive" ? Math.min(T * 0.5, 120) : state === "neutral" ? 60 : 0;
          const cutAt = Math.max(now - (idleSec - credit) * 1000, now - 30 * 60_000);
          if (state === "study" && this.presence) this.event("presence_missed", { label: rule?.name ?? null });
          if (cutAt < now - 1500) this.retroIdle(cutAt, now);
          if (state === "study") this.say("No scrolling or typing for a while, so I paused the clock. It restarts when you're back.", "idle");
        }
        state = "idle";
        this.presence = null;
      } else if (state === "study" && s.presenceCheck !== false && T >= 300 && idleSec >= T - 60) {
        if (!this.presence) {
          this.presence = { askedAt: now, deadline: now + (T - idleSec) * 1000 };
          this.say("Still with me? Move the mouse so I keep counting 👋", "idle", { presence: true, sound: "ping" });
        }
      } else if (this.presence && idleSec < 5) {
        this.presence = null;
        this.say("Got it, still counting.", "study");
      }
      if (state === "distraction" && this.distractionAt && !this.distractionNagged && now - this.distractionAt > 120_000) {
        this.distractionNagged = true;
        this.say(`Still on ${rule?.name ?? ctx?.app}. That's ${Math.round((now - this.distractionAt) / 60000)} minutes wasted.`, "distraction");
      }
      this.record(now, dt, { state, baseState, rule, ctx, active, aiKey: segAiKey, overridable });
    } catch (err) {
      this.emit("error", err);
    } finally {
      this.ticking = false;
    }
  }

  record(now, dt, { state, baseState, rule, ctx, active, aiKey: segAiKey = null, overridable = false }) {
    const f =
      state === "paused"
        ? { state, ruleId: null, aiKey: null, label: "Paused", tag: null, app: null, title: null, url: null, domain: null }
        : {
            aiKey: segAiKey,
            state,
            ruleId: rule?.id ?? null,
            label: rule?.name ?? ctx?.app ?? null,
            tag: rule?.tag ?? null,
            app: ctx?.app || null,
            title: ctx?.title || null,
            url: ctx?.url || null,
            domain: ctx?.domain || null,
          };
    const key = segKey(f);
    const start = now - dt * 1000;
    const prevState = this.live.state;
    if (this.cur && this.cur.key === key && start - this.cur.endedAt < 3000) {
      this.cur.endedAt = now;
      this.cur.aiOverridable = overridable;
      if (active) this.cur.activeSec += dt;
      if (f.title) this.cur.title = f.title;
      if (f.url) this.cur.url = f.url;
      this.touch(this.cur);
    } else {
      const startedAt = this.cur ? Math.max(start, this.cur.endedAt) : start;
      this.cur = { id: uuid(), key, ...f, aiOverridable: overridable, startedAt, endedAt: now, activeSec: active ? dt : 0, sessionId: null, rev: 1, syncedRev: 0 };
      this.segments.push(this.cur);
      this.transition(prevState, state, f, now);
    }
    this.today.totals[state] = (this.today.totals[state] ?? 0) + dt;
    this.updateSession(state, dt, now, f.label);
    if (this.session && !this.cur.sessionId && (state === "study" || this.session.gapStartAt)) this.cur.sessionId = this.session.id;
    this.live = { state, baseState, label: f.label, app: f.app, title: f.title, rule, ctx, aiKey: f.aiKey };
    this.emit("tick");
  }

  transition(prev, next, f, now) {
    if (next === "distraction" && prev !== "distraction") {
      this.distractionAt = now;
      this.distractionNagged = false;
      const g = this.settings().distractionGraceSec ?? 30;
      this.say(this.session ? `${f.label}? Your streak breaks in ${g} seconds! 😱` : `${f.label}? That's not on the plan 👀`, "distraction", { sound: "alert" });
      this.emit("distraction", f);
    }
    if (next !== "distraction") this.distractionAt = 0;
    if (next === "study" && prev === "distraction" && this.session) this.say("Welcome back. Streak saved.", "study");
  }

  // ── sessions & badges ────────────────────────────────────────────────────
  isFocus(state) {
    return state === "study" || (state === "productive" && this.settings().countProductiveAsFocus);
  }

  updateSession(state, dt, now, label) {
    const s = this.settings();
    const grace = (s.graceSec ?? 90) * 1000;
    const dGrace = s.distractionGraceSec ?? 30;
    if (this.isFocus(state)) {
      if (!this.session) this.openSession(now - dt * 1000, label);
      const S = this.session;
      if (S.gapStartAt) {
        S.distractionSec += S.gap.distraction;
        S.idleSec += S.gap.idle;
        S.otherSec += S.gap.other;
        S.gap = { distraction: 0, idle: 0, other: 0 };
        S.gapStartAt = null;
      }
      const before = S.focusSec;
      S.focusSec += dt;
      S.labels[label ?? "Study"] = (S.labels[label ?? "Study"] ?? 0) + dt;
      S.lastStudyAt = now;
      S.endedAt = now;
      this.touch(S);
      this.checkStreak(S, before, now);
      this.checkGoal(now);
    } else if (this.session) {
      const S = this.session;
      if (!S.gapStartAt) S.gapStartAt = now - dt * 1000;
      const bucket = state === "distraction" ? "distraction" : state === "idle" ? "idle" : "other";
      S.gap[bucket] += dt;
      if (now - S.lastStudyAt > grace || S.gap.distraction > dGrace) this.closeSession(now);
    }
  }

  checkStreak(S, before, now) {
    for (const k of STREAK) {
      const t = BADGES[k].minutes * 60;
      if (before < t && S.focusSec >= t && !S.awarded.includes(k)) this.award(k, now);
    }
    if (!S.awarded.includes("early_bird") && S.focusSec >= 20 * 60 && localHour(S.startedAt, this.tz()) < 7) this.award("early_bird", now);
  }

  checkSessionGap(now) {
    const S = this.session;
    if (S && now - S.lastStudyAt > (this.settings().graceSec ?? 90) * 1000) this.closeSession(now);
  }

  openSession(startMs, label) {
    this.session = {
      id: uuid(),
      startedAt: startMs,
      endedAt: startMs,
      focusSec: 0,
      distractionSec: 0,
      idleSec: 0,
      otherSec: 0,
      labels: {},
      lastStudyAt: startMs,
      gap: { distraction: 0, idle: 0, other: 0 },
      gapStartAt: null,
      awarded: [],
      isOpen: true,
      rev: 1,
      syncedRev: 0,
    };
    this.sessions.push(this.session);
    this.say(`Locked on ${label ?? "study"}. Clock's running! ⏱️`, "study", { sound: "pop" });
    this.emit("session:start", this.session);
  }

  closeSession() {
    const S = this.session;
    if (!S) return;
    this.session = null;
    S.isOpen = false;
    S.endedAt = Math.max(S.startedAt, S.lastStudyAt);
    this.touch(S);
    if (S.focusSec >= 45 * 60 && S.distractionSec === 0) this.award("clean_sheet", S.endedAt, S);
    if (S.focusSec >= 60) this.say(`Session done: ${Math.round(S.focusSec / 60)} focused minutes.`, "neutral");
    this.emit("session:end", S);
  }

  award(key, now, S = this.session) {
    const a = { id: uuid(), badge: key, sessionId: S?.id ?? null, awardedAt: new Date(now).toISOString() };
    this.awards.push(a);
    S?.awarded.push(key);
    this.celebrateUntil = Date.now() + 6000;
    const b = BADGES[key];
    this.say(`${b.emoji} ${b.name}! ${b.desc}`, "celebrate", { badge: key, sound: "fanfare" });
    this.emit("award", a);
  }

  checkGoal(now) {
    const goal = (this.getConfig()?.student?.dailyGoalMin ?? 240) * 60;
    if (!this.today.goalAwarded && goal > 0 && this.focusToday() >= goal) {
      this.today.goalAwarded = true;
      this.award("goal_crusher", now);
    }
  }

  focusToday() {
    return this.today.totals.study + (this.settings().countProductiveAsFocus ? this.today.totals.productive : 0);
  }

  // ── AI verdicts ──────────────────────────────────────────────────────────
  /** Ask only about windows that stay in front for 5 seconds, once each. */
  noteUnknown(key, ctx, now) {
    if (this.unknownKey !== key) {
      this.unknownKey = key;
      this.unknownSince = now;
      return;
    }
    if (now - this.unknownSince < 5000) return;
    if (this.aiQueue.has(key) || this.aiPending.has(key) || (this.aiRetryAt.get(key) ?? 0) > now) return;
    this.aiQueue.set(key, { key, app: ctx.app, domain: ctx.domain || null, title: ctx.title || null });
  }

  takeAiQueue(n) {
    const out = [];
    for (const [k, v] of this.aiQueue) {
      if (out.length >= n) break;
      out.push(v);
      this.aiQueue.delete(k);
      this.aiPending.add(k);
    }
    return out;
  }

  aiRetryLater(key, ms) {
    this.aiPending.delete(key);
    this.aiRetryAt.set(key, Date.now() + ms);
  }

  /** Remember a verdict and, if that window is still in front, re-label the time already spent on it. */
  applyAiVerdict(key, v) {
    this.aiPending.delete(key);
    if (!v?.category) return;
    this.aiCache[key] = { category: v.category, label: v.label, tag: v.tag ?? null, at: Date.now() };
    const cur = this.cur;
    if (!cur || cur.aiKey !== key || v.category === "neutral" || v.category === cur.state) return;
    if (cur.state !== "neutral" && !cur.aiOverridable) return;
    const now = Date.now();
    const sec = (cur.endedAt - cur.startedAt) / 1000;
    const prior = cur.state;
    cur.aiOverridable = false;
    cur.state = v.category;
    cur.label = v.label;
    cur.tag = v.tag ?? null;
    cur.key = segKey(cur);
    this.touch(cur);
    this.today.totals[prior] = Math.max(0, (this.today.totals[prior] ?? 0) - sec);
    this.today.totals[v.category] = (this.today.totals[v.category] ?? 0) + sec;
    const rule = { id: null, name: v.label, category: v.category, tag: v.tag ?? null, ai: true };
    if (this.isFocus(v.category)) this.creditFocus(cur, sec, v.label, now, prior === "distraction" ? "distraction" : "other");
    else if (v.category === "distraction" && this.session) {
      const S = this.session;
      const move = Math.min(S.gap.other, sec);
      S.gap.other -= move;
      S.gap.distraction += move;
      if (S.gap.distraction > (this.settings().distractionGraceSec ?? 30)) this.closeSession(now);
    }
    if (v.category === "distraction" && prior !== "distraction") this.transition(prior, "distraction", { label: v.label }, now);
    this.live = { ...this.live, state: v.category, baseState: v.category, label: v.label, rule };
    this.emit("tick");
  }

  /** Move a stretch that turned out to be study into the session (opening one if needed). */
  creditFocus(seg, sec, label, now, bucket = "other") {
    let S = this.session;
    if (S?.gapStartAt && S.gapStartAt <= seg.startedAt + 1000) {
      S.gap[bucket] = Math.max(0, S.gap[bucket] - sec);
      if (S.gap.other + S.gap.idle + S.gap.distraction < 1) S.gapStartAt = null;
    }
    if (!S) {
      this.openSession(seg.startedAt, label);
      S = this.session;
    }
    const before = S.focusSec;
    S.focusSec += sec;
    S.labels[label] = (S.labels[label] ?? 0) + sec;
    S.lastStudyAt = Math.max(S.lastStudyAt, seg.endedAt);
    S.endedAt = S.lastStudyAt;
    seg.sessionId = S.id;
    this.touch(S);
    this.checkStreak(S, before, now);
    this.checkGoal(now);
  }

  aiCacheForStore() {
    const entries = Object.entries(this.aiCache);
    if (entries.length > 1500) {
      entries.sort((a, b) => (b[1].at ?? 0) - (a[1].at ?? 0));
      this.aiCache = Object.fromEntries(entries.slice(0, 1500));
    }
    return this.aiCache;
  }

  /** Nobody was really there since `cutAt`: re-label that stretch as idle, here and on the server. */
  retroIdle(cutAt, now) {
    const moved = { study: 0, productive: 0, distraction: 0, neutral: 0 };
    for (let i = this.segments.length - 1; i >= 0; i--) {
      const seg = this.segments[i];
      if (seg.endedAt <= cutAt) break;
      if (seg.state === "idle" || seg.state === "paused") continue;
      if (seg.startedAt >= cutAt) {
        moved[seg.state] += (seg.endedAt - seg.startedAt) / 1000;
        seg.state = "idle";
        seg.activeSec = 0;
        seg.key = segKey(seg);
        this.touch(seg);
      } else {
        moved[seg.state] += (seg.endedAt - cutAt) / 1000;
        const tail = { ...seg, id: uuid(), startedAt: cutAt, state: "idle", activeSec: 0, rev: 1, syncedRev: 0 };
        tail.key = segKey(tail);
        seg.endedAt = cutAt;
        seg.activeSec = Math.min(seg.activeSec, (cutAt - seg.startedAt) / 1000);
        this.touch(seg);
        this.segments.splice(i + 1, 0, tail);
        if (this.cur === seg) this.cur = tail;
      }
    }
    for (const k of Object.keys(moved)) {
      this.today.totals[k] = Math.max(0, this.today.totals[k] - moved[k]);
      this.today.totals.idle += moved[k];
    }
    const S = this.session;
    if (S) {
      const focusMoved = moved.study + (this.settings().countProductiveAsFocus ? moved.productive : 0);
      S.focusSec = Math.max(0, S.focusSec - focusMoved);
      S.lastStudyAt = Math.min(S.lastStudyAt, cutAt);
      S.endedAt = S.lastStudyAt;
      S.gapStartAt = cutAt;
      S.gap = { distraction: 0, idle: (now - cutAt) / 1000, other: 0 };
      this.touch(S);
      if (now - S.lastStudyAt > (this.settings().graceSec ?? 90) * 1000) this.closeSession(now);
    }
  }

  rollDay(now) {
    const key = dayKey(now, this.tz());
    if (this.today.key !== key) this.today = { key, totals: emptyTotals(), goalAwarded: false };
  }

  /** Once, after the first successful sync: take the server's totals for today if they're bigger (e.g. fresh install). */
  mergeServerToday(stats) {
    if (this.mergedServerToday || !stats?.todayTotals) return;
    this.mergedServerToday = true;
    for (const [k, v] of Object.entries(stats.todayTotals)) this.today.totals[k] = Math.max(this.today.totals[k] ?? 0, Number(v) || 0);
    if ((stats.badges?.goal_crusher ?? 0) > 0 && this.focusToday() >= (this.getConfig()?.student?.dailyGoalMin ?? 240) * 60) this.today.goalAwarded = true;
  }

  // ── sync plumbing ────────────────────────────────────────────────────────
  collect() {
    const segs = this.segments
      .filter((s) => s.rev !== s.syncedRev)
      .slice(0, 1500)
      .map((s) => ({
        ref: s,
        rev: s.rev,
        payload: {
          id: s.id,
          startedAt: new Date(s.startedAt).toISOString(),
          endedAt: new Date(s.endedAt).toISOString(),
          state: s.state,
          ruleId: s.ruleId,
          label: s.label,
          tag: s.tag,
          app: s.app,
          title: s.title,
          url: s.url,
          domain: s.domain,
          activeSec: Math.round(s.activeSec),
          sessionId: s.sessionId,
          aiKey: s.aiKey ?? null,
        },
      }));
    const sess = this.sessions
      .filter((s) => s.rev !== s.syncedRev)
      .map((S) => ({
        ref: S,
        rev: S.rev,
        payload: {
          id: S.id,
          startedAt: new Date(S.startedAt).toISOString(),
          endedAt: new Date(Math.max(S.startedAt, S.lastStudyAt)).toISOString(),
          focusSec: Math.round(S.focusSec),
          distractionSec: Math.round(S.distractionSec),
          idleSec: Math.round(S.idleSec),
          otherSec: Math.round(S.otherSec),
          topLabel: Object.entries(S.labels).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null,
          isOpen: S.isOpen,
        },
      }));
    return { segs, sess, awards: this.awards.slice(), events: this.events.slice() };
  }

  ack(batch) {
    for (const x of batch.segs) x.ref.syncedRev = x.rev;
    for (const x of batch.sess) x.ref.syncedRev = x.rev;
    const sentA = new Set(batch.awards.map((a) => a.id));
    const sentE = new Set(batch.events.map((e) => e.id));
    this.awards = this.awards.filter((a) => !sentA.has(a.id));
    this.events = this.events.filter((e) => !sentE.has(e.id));
    const cutoff = Date.now() - 45 * 60_000;
    this.segments = this.segments.filter((s) => s === this.cur || s.rev !== s.syncedRev || s.endedAt > cutoff);
    this.sessions = this.sessions.filter((S) => S === this.session || S.rev !== S.syncedRev);
  }

  persist() {
    const strip = ({ key: _k, rev: _r, syncedRev: _s, ...rest }) => rest;
    this.store.set({
      pendingSegments: this.segments.filter((s) => s.rev !== s.syncedRev).map(strip),
      pendingSessions: this.sessions.filter((S) => S.rev !== S.syncedRev).map(strip),
      pendingAwards: this.awards,
      pendingEvents: this.events,
      today: this.today,
      aiVerdicts: this.aiCacheForStore(),
      lastAliveAt: Date.now(),
    });
  }

  // ── what the windows show ─────────────────────────────────────────────────
  snapshot() {
    const now = Date.now();
    const S = this.session;
    let next = null;
    if (S) {
      for (const k of STREAK) {
        const t = BADGES[k].minutes * 60;
        if (S.focusSec < t) {
          next = { key: k, name: BADGES[k].name, emoji: BADGES[k].emoji, inSec: t - S.focusSec };
          break;
        }
      }
    }
    const goalSec = (this.getConfig()?.student?.dailyGoalMin ?? 240) * 60;
    return {
      state: this.store.data.pausedUntil > now ? "paused" : this.live.state,
      label: this.live.label,
      app: this.live.app,
      title: this.live.title,
      celebrating: now < this.celebrateUntil,
      presence: this.presence,
      session: S ? { id: S.id, focusSec: S.focusSec, startedAt: S.startedAt, next } : null,
      today: { totals: { ...this.today.totals }, focusSec: this.focusToday(), goalSec },
      messages: this.messages.slice(-40),
      detectErrors: this.detectErrors,
      capabilities: this.capabilities ?? null,
    };
  }
}
