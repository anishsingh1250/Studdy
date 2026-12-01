import { app, BrowserWindow, desktopCapturer, ipcMain, Menu, Notification, powerMonitor, screen, shell, systemPreferences, Tray } from "electron";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createStore } from "./store.js";
import { Tracker } from "./tracker.js";
import { Sync } from "./sync.js";
import { Capture } from "./capture.js";
import { classify } from "./classifier.js";
import { trayIcon } from "./icons.js";
import { answer } from "./brain.js";
import { Buddy } from "./buddy.js";

app.setName("Studdy");
// Lets a second copy (or a test run) keep its own pairing and data.
if (process.env.CLOCKED_USER_DATA) app.setPath("userData", process.env.CLOCKED_USER_DATA);
else {
  // Carry over a pairing made when the app was still called Studdy.
  const now = path.join(app.getPath("appData"), "Studdy", "clocked.json");
  const old = path.join(app.getPath("appData"), "Studdy", "clocked.json");
  try {
    if (!fs.existsSync(now) && fs.existsSync(old)) {
      fs.mkdirSync(path.dirname(now), { recursive: true });
      fs.copyFileSync(old, now);
    }
  } catch {
    /* start fresh */
  }
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const UI = (f) => path.join(__dirname, "ui", f);
const PRELOAD = path.join(__dirname, "preload.cjs");
const VERSION = app.getVersion();
const NO_LOCK = process.env.CLOCKED_NO_LOCK === "1";
const DEFAULT_SERVER = process.env.CLOCKED_SERVER ?? "https://studdy-five.vercel.app";
const SELF_NAMES = ["Studdy", "Studdy", "Electron", "com.studdy.agent", "com.clocked.agent", "com.github.Electron", "Studdy.exe"];

const fmt = (sec) => {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h ? `${h}h ${String(m).padStart(2, "0")}m` : `${m}m`;
};

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  boot();
}

function boot() {
  let store, tracker, sync, capture, tray, buddy;
  let widget = null;
  let panel = null;
  let setupWin = null;
  let lockWin = null;
  let recorderWin = null;
  let lockAction = null;
  let allowQuit = false;
  let progress = {};
  let permissions = { screen: "unknown", accessibility: false };
  const pendingRec = new Map();
  const chatHistory = [];
  let aiBusy = false;

  // ── helpers ───────────────────────────────────────────────────────────────
  const live = (w) => w && !w.isDestroyed();

  function refreshPermissions() {
    if (process.platform !== "darwin") {
      permissions = { screen: "granted", accessibility: true };
      return;
    }
    const prev = permissions;
    permissions = {
      screen: systemPreferences.getMediaAccessStatus("screen"),
      accessibility: systemPreferences.isTrustedAccessibilityClient(false),
    };
    if (prev.screen === "granted" && permissions.screen !== "granted") tracker?.event("permission_missing", { kind: "screen" });
  }

  function fullState() {
    const cfg = store.data.config;
    return {
      paired: sync.paired,
      serverUrl: store.data.serverUrl,
      version: VERSION,
      student: cfg?.student ?? null,
      hasPin: !!cfg?.settings?.pin,
      graceSec: cfg?.settings?.graceSec ?? 90,
      rules: (cfg?.rules ?? []).map((r) => ({ name: r.name, category: r.category })),
      aiChat: !!cfg?.ai?.chat,
      business: cfg?.account === "business",
      progress,
      permissions,
      online: sync.online,
      lastSyncAt: sync.lastSyncAt,
      lastError: sync.lastError,
      recording: !!capture?.recording,
      pausedUntil: store.data.pausedUntil,
      pipHidden: Date.now() < (store.data.pipHiddenUntil ?? 0),
      soundsOn: (cfg?.settings?.fun?.sounds ?? true) && Date.now() > (store.data.mutedUntil ?? 0),
      mutedUntil: store.data.mutedUntil ?? 0,
      ...tracker.snapshot(),
    };
  }

  function broadcast() {
    const s = fullState();
    for (const w of [widget, panel, setupWin, lockWin]) if (live(w)) w.webContents.send("state", s);
  }

  function liveStatus() {
    const s = tracker.snapshot();
    return {
      state: s.state,
      label: s.label,
      app: s.app,
      title: s.title,
      sessionFocusSec: s.session?.focusSec ?? 0,
      todayFocusSec: s.today.focusSec,
      recording: !!capture?.recording,
      paused: s.state === "paused",
      permissions,
    };
  }

  function cleanExit() {
    try {
      tracker?.persist();
      store?.set({ running: false });
      store?.flush();
    } catch {
      /* best effort */
    }
  }

  // ── windows ───────────────────────────────────────────────────────────────
  function createWidget() {
    if (live(widget)) {
      if (Date.now() > (store.data.pipHiddenUntil ?? 0)) widget.showInactive();
      return;
    }
    const W = 340;
    const H = 230;
    const { workArea } = screen.getPrimaryDisplay();
    let pos = store.data.widgetPos;
    const onScreen = pos && screen.getAllDisplays().some((d) => pos.x >= d.bounds.x - 40 && pos.y >= d.bounds.y - 40 && pos.x + W <= d.bounds.x + d.bounds.width + 40 && pos.y + H <= d.bounds.y + d.bounds.height + 40);
    if (!onScreen) pos = { x: workArea.x + workArea.width - W - 12, y: workArea.y + workArea.height - H - 8 };
    widget = new BrowserWindow({
      width: W,
      height: H,
      x: pos.x,
      y: pos.y,
      frame: false,
      transparent: true,
      resizable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      hasShadow: false,
      focusable: false,
      alwaysOnTop: true,
      show: false,
      backgroundColor: "#00000000",
      webPreferences: { preload: PRELOAD, backgroundThrottling: false },
    });
    widget.setAlwaysOnTop(true, "floating");
    widget.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    widget.setIgnoreMouseEvents(true, { forward: true });
    widget.loadFile(UI("widget.html"));
    widget.once("ready-to-show", () => {
      if (Date.now() > (store.data.pipHiddenUntil ?? 0)) widget.showInactive();
    });
    widget.on("closed", () => (widget = null));
  }

  function showPanel() {
    if (!sync.paired) return showSetup();
    const PW = 380;
    const PH = 640;
    if (!live(panel)) {
      panel = new BrowserWindow({
        width: PW,
        height: PH,
        frame: false,
        resizable: false,
        show: false,
        alwaysOnTop: true,
        skipTaskbar: true,
        fullscreenable: false,
        minimizable: false,
        maximizable: false,
        backgroundColor: "#F2F5F9",
        webPreferences: { preload: PRELOAD },
      });
      panel.loadFile(UI("panel.html"));
      panel.on("blur", () => {
        if (live(panel) && !panel.webContents.isDevToolsOpened()) panel.hide();
      });
      panel.on("closed", () => (panel = null));
    }
    const area = screen.getPrimaryDisplay().workArea;
    let x;
    let y;
    if (live(widget) && widget.isVisible()) {
      const b = widget.getBounds();
      x = b.x + b.width - PW - 6;
      y = b.y - PH + 40;
    } else {
      const t = tray.getBounds();
      x = t.x + t.width / 2 - PW / 2;
      y = t.y + t.height + 6;
    }
    x = Math.round(Math.min(Math.max(area.x + 8, x), area.x + area.width - PW - 8));
    y = Math.round(Math.min(Math.max(area.y + 8, y), area.y + area.height - PH - 8));
    panel.setPosition(x, y);
    const showNow = () => {
      panel.show();
      panel.focus();
      app.focus({ steal: true });
      broadcast();
    };
    if (panel.webContents.isLoading()) panel.webContents.once("did-finish-load", showNow);
    else showNow();
  }

  function togglePanel() {
    if (live(panel) && panel.isVisible()) panel.hide();
    else showPanel();
  }

  function showSetup() {
    if (live(setupWin)) {
      setupWin.show();
      setupWin.focus();
      return;
    }
    setupWin = new BrowserWindow({
      width: 580,
      height: 780,
      titleBarStyle: "hiddenInset",
      resizable: false,
      fullscreenable: false,
      backgroundColor: "#F2F5F9",
      show: false,
      title: "Set up Studdy",
      webPreferences: { preload: PRELOAD },
    });
    setupWin.loadFile(UI("setup.html"));
    setupWin.once("ready-to-show", () => {
      setupWin.show();
      app.focus({ steal: true });
    });
    setupWin.on("closed", () => {
      setupWin = null;
      if (sync.paired) createWidget();
    });
  }

  function openLock(action) {
    lockAction = action;
    if (live(lockWin)) {
      lockWin.webContents.send("lock:action", action);
      lockWin.show();
      lockWin.focus();
      return;
    }
    lockWin = new BrowserWindow({
      width: 330,
      height: 560,
      frame: false,
      resizable: false,
      alwaysOnTop: true,
      skipTaskbar: true,
      show: false,
      backgroundColor: "#F2F5F9",
      webPreferences: { preload: PRELOAD },
    });
    lockWin.loadFile(UI("lock.html"));
    lockWin.once("ready-to-show", () => {
      lockWin.center();
      lockWin.show();
      app.focus({ steal: true });
    });
    lockWin.on("closed", () => (lockWin = null));
  }

  function hidePip() {
    store.set({ pipHiddenUntil: Date.now() + 30 * 60_000 });
    tracker.event("pip_hidden", { minutes: 30 });
    if (live(widget)) widget.hide();
    if (live(panel)) panel.hide();
    if (Notification.isSupported())
      new Notification({ title: "Studdy is hiding for 30 minutes", body: `Click the Studdy icon in the ${process.platform === "darwin" ? "menu bar" : "system tray"} to bring it back.`, silent: true }).show();
    buildTray();
  }

  function showPip() {
    store.set({ pipHiddenUntil: 0 });
    createWidget();
  }

  async function performAction(action, { minutes } = {}) {
    if (action === "pause") {
      const m = Math.min(240, Math.max(5, Number(minutes) || 30));
      store.set({ pausedUntil: Date.now() + m * 60_000 });
      tracker.event("paused", { minutes: m });
      tracker.say(`A parent paused tracking for ${m} minutes.`, "paused");
    } else if (action === "resume") {
      const remote = store.data.remotePause;
      store.set({ pausedUntil: null, remotePause: false });
      if (remote) sync.resumeRemote().catch(() => {});
      tracker.event("resumed", {});
      tracker.say("Tracking is back on.", "study");
    } else if (action === "quit") {
      tracker.event("agent_quit", {});
      await Promise.race([sync.push(), new Promise((r) => setTimeout(r, 4000))]);
      allowQuit = true;
      setTimeout(() => app.quit(), 50);
    } else if (action === "settings") {
      showSetup();
    } else if (action === "unpair") {
      setOpenAtLogin(false);
      store.set({ token: null, config: null, deviceId: null });
      store.flush();
      if (live(widget)) widget.close();
      if (live(panel)) panel.close();
      showSetup();
    }
    broadcast();
    buildTray();
  }

  // ── recorder (hidden window running MediaRecorder) ────────────────────────
  async function ensureRecorder() {
    if (live(recorderWin)) return recorderWin;
    recorderWin = new BrowserWindow({ show: false, width: 400, height: 300, webPreferences: { preload: PRELOAD, backgroundThrottling: false } });
    recorderWin.on("closed", () => (recorderWin = null));
    await recorderWin.loadFile(UI("recorder.html"));
    return recorderWin;
  }

  function recorderCommand(cmd) {
    return new Promise((resolve, reject) => {
      const id = crypto.randomUUID();
      const timer = setTimeout(() => {
        pendingRec.delete(id);
        reject(new Error("Recorder timed out"));
      }, cmd.type === "timelapse" ? 15 * 60_000 : 60_000);
      pendingRec.set(id, {
        resolve: (v) => (clearTimeout(timer), resolve(v)),
        reject: (e) => (clearTimeout(timer), reject(e)),
      });
      ensureRecorder()
        .then((w) => w.webContents.send("recorder:cmd", { id, ...cmd }))
        .catch((e) => {
          pendingRec.get(id)?.reject(e);
          pendingRec.delete(id);
        });
    });
  }

  // ── AI: send windows no rule matched, a few at a time ────────────────────
  async function runAi() {
    if (aiBusy || !sync.paired || !store.data.config?.ai?.classify) return;
    const items = tracker.takeAiQueue(8);
    if (items.length === 0) return;
    aiBusy = true;
    try {
      const r = await sync.classify(items);
      for (const [key, v] of Object.entries(r?.verdicts ?? {})) tracker.applyAiVerdict(key, v);
      const later = r?.disabled || r?.limited ? 30 * 60_000 : 10 * 60_000;
      for (const it of items) if (!r?.verdicts?.[it.key]) tracker.aiRetryLater(it.key, later);
      tracker.persist();
    } catch {
      for (const it of items) tracker.aiRetryLater(it.key, 5 * 60_000);
    } finally {
      aiBusy = false;
    }
  }

  // ── tray ──────────────────────────────────────────────────────────────────
  function statusLine(s) {
    if (!sync.paired) return "Not set up yet";
    if (s.state === "paused") return "Paused by a parent";
    if (s.state === "study") return `Studying: ${s.label}`;
    if (s.state === "distraction") return `Distracted: ${s.label}`;
    if (s.state === "idle") return "Idle";
    return s.app ? `Using ${s.app}` : "Watching";
  }

  function buildTray() {
    if (!tray) return;
    const s = tracker.snapshot();
    const paused = s.state === "paused";
    const pipVisible = live(widget) && widget.isVisible();
    tray.setTitle(sync.paired ? ` ${paused ? "Paused" : fmt(s.today.focusSec)}` : "", { fontType: "monospacedDigit" });
    tray.__menu = Menu.buildFromTemplate([
      { label: statusLine(s), enabled: false },
      { label: `Today: ${fmt(s.today.focusSec)} of real study`, enabled: false, visible: sync.paired },
      { type: "separator" },
      { label: "Open Studdy", click: () => showPanel(), visible: sync.paired },
      pipVisible ? { label: "Hide Studdy for 30 minutes", click: hidePip } : { label: "Show Studdy", click: showPip, visible: sync.paired },
      { label: "Open parent dashboard", click: () => shell.openExternal(`${sync.base || DEFAULT_SERVER}/dashboard`) },
      { type: "separator" },
      paused
        ? { label: "Resume tracking", click: () => performAction("resume"), visible: sync.paired }
        : { label: "Pause tracking…", click: () => openLock("pause"), visible: sync.paired },
      { label: "Setup and permissions…", click: () => (sync.paired ? openLock("settings") : showSetup()) },
      { type: "separator" },
      { label: "Quit Studdy…", click: () => app.quit() },
    ]);
  }

  function createTray() {
    tray = new Tray(trayIcon());
    tray.setToolTip("Studdy");
    // Left click: bring Studdy back if hidden, otherwise open the panel.
    tray.on("click", () => {
      if (sync.paired && (!live(widget) || !widget.isVisible())) showPip();
      else togglePanel();
    });
    tray.on("right-click", () => {
      buildTray();
      tray.popUpContextMenu(tray.__menu);
    });
    buildTray();
  }

  // ── IPC ───────────────────────────────────────────────────────────────────
  ipcMain.handle("state:get", () => fullState());
  ipcMain.handle("pair", async (_e, { serverUrl, code }) => {
    try {
      await sync.pair(serverUrl, code);
      setOpenAtLogin(true);
      sync.push();
      broadcast();
      buildTray();
      return { ok: true, student: store.data.config?.student ?? null };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  });
  ipcMain.handle("perm:open", (_e, kind) =>
    shell.openExternal(
      kind === "screen"
        ? "x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture"
        : "x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility",
    ),
  );
  ipcMain.handle("perm:request", async (_e, kind) => {
    if (kind === "accessibility") systemPreferences.isTrustedAccessibilityClient(true);
    if (kind === "screen") {
      try {
        await desktopCapturer.getSources({ types: ["screen"], thumbnailSize: { width: 1, height: 1 } });
      } catch {
        /* macOS shows its own prompt */
      }
    }
    refreshPermissions();
    return permissions;
  });
  ipcMain.handle("app:relaunch", () => {
    allowQuit = true;
    cleanExit();
    app.relaunch();
    app.exit(0);
  });
  ipcMain.handle("detect:now", async () => {
    refreshPermissions();
    const ctx = await tracker.detect();
    const rule = ctx && !ctx.isSelf ? classify(ctx, store.data.config?.rules ?? []) : null;
    return { ctx, rule: rule ? { name: rule.name, category: rule.category } : null, permissions };
  });
  // The student's own page (never the parent's): a short-lived link from the server, opened in the browser.
  ipcMain.handle("dashboard:open", async (_e, page) => {
    const base = sync.base || DEFAULT_SERVER;
    try {
      if (sync.paired) {
        const url = await sync.meLink(page === "leaderboard" ? "leaderboard" : "me");
        if (url) return shell.openExternal(url);
      }
    } catch {
      /* fall back to the plain pages */
    }
    return shell.openExternal(`${base}/${page === "leaderboard" ? "leaderboard" : "me"}`);
  });
  ipcMain.handle("pip:ask", async (_e, q) => {
    const question = String(q ?? "").trim().slice(0, 500);
    const s = fullState();
    if (question && s.aiChat && sync.paired) {
      try {
        const r = await sync.ask(question, chatHistory.slice(-6), {
          state: s.state,
          label: s.label,
          sessionFocusSec: Math.round(s.session?.focusSec ?? 0),
          nextBadge: s.session?.next ? { name: s.session.next.name, inSec: Math.round(s.session.next.inSec) } : null,
        });
        if (r?.answer) {
          chatHistory.push({ role: "user", text: question }, { role: "assistant", text: r.answer });
          if (chatHistory.length > 12) chatHistory.splice(0, chatHistory.length - 12);
          return { text: r.answer, ai: true };
        }
      } catch {
        /* fall back to Studdy's built-in answers */
      }
    }
    return { text: answer(question, s), ai: false };
  });
  ipcMain.handle("pip:hide", () => hidePip());
  ipcMain.handle("lock:open", (_e, action) => openLock(action));
  // Resuming only turns recording back on, so it never needs the PIN.
  ipcMain.handle("tracking:resume", () => performAction("resume"));
  ipcMain.handle("lock:get", () => ({ action: lockAction, hasPin: !!store.data.config?.settings?.pin, paused: (store.data.pausedUntil ?? 0) > Date.now() }));
  ipcMain.handle("lock:cancel", () => live(lockWin) && lockWin.close());
  ipcMain.handle("lock:submit", async (_e, { pin, minutes, action: chosen }) => {
    const action = chosen ?? lockAction;
    const pinCfg = store.data.config?.settings?.pin;
    const now = Date.now();
    if ((store.data.pinLockedUntil ?? 0) > now)
      return { ok: false, error: `Too many wrong tries. Wait ${Math.ceil((store.data.pinLockedUntil - now) / 1000)} seconds.` };
    if (pinCfg) {
      const got = crypto.pbkdf2Sync(String(pin ?? ""), pinCfg.salt, 120_000, 32, "sha256");
      const want = Buffer.from(pinCfg.hash, "hex");
      if (got.length !== want.length || !crypto.timingSafeEqual(got, want)) {
        const fails = (store.data.pinFails ?? 0) + 1;
        store.set({ pinFails: fails, pinLockedUntil: fails % 5 === 0 ? now + 60_000 : 0 });
        if (fails % 3 === 0) tracker.event("pin_failed", { attempts: fails, action });
        return { ok: false, error: "Wrong PIN." };
      }
    }
    store.set({ pinFails: 0 });
    if (action === "verify") return { ok: true };
    if (live(lockWin)) lockWin.close();
    await performAction(action, { minutes });
    return { ok: true };
  });
  ipcMain.handle("setup:done", () => {
    if (live(setupWin)) setupWin.close();
    if (sync.paired) createWidget();
  });
  ipcMain.handle("recorder:result", (_e, r) => {
    const p = pendingRec.get(r?.id);
    if (!p) return;
    pendingRec.delete(r.id);
    if (r.ok) p.resolve({ buffer: r.buffer, mime: r.mime });
    else p.reject(new Error(r.error || "Recorder failed"));
  });
  ipcMain.handle("recorder:frame", async (_e, file) => {
    const framesDir = path.join(app.getPath("userData"), "frames");
    const abs = path.resolve(String(file));
    if (!abs.startsWith(framesDir + path.sep)) throw new Error("Not a timelapse frame");
    return fs.promises.readFile(abs);
  });
  ipcMain.on("widget:mouse", (_e, ignore) => live(widget) && widget.setIgnoreMouseEvents(!!ignore, { forward: true }));
  ipcMain.on("widget:drag", (_e, d) => {
    if (!live(widget)) return;
    const [x, y] = widget.getPosition();
    widget.setPosition(Math.round(x + (Number(d?.dx) || 0)), Math.round(y + (Number(d?.dy) || 0)));
  });
  ipcMain.on("widget:dragend", () => {
    if (!live(widget)) return;
    const [x, y] = widget.getPosition();
    store.set({ widgetPos: { x, y } });
  });
  ipcMain.on("panel:toggle", () => togglePanel());
  ipcMain.on("buddy:boop", () => buddy?.boop());
  ipcMain.handle("buddy:mute", () => {
    const muted = (store.data.mutedUntil ?? 0) > Date.now();
    store.set({ mutedUntil: muted ? 0 : Date.now() + 3600_000 });
    broadcast();
    return !muted;
  });
  ipcMain.on("panel:hide", () => live(panel) && panel.hide());

  // ── lifecycle ─────────────────────────────────────────────────────────────
  app.on("second-instance", () => (sync?.paired ? showPanel() : showSetup()));
  app.on("window-all-closed", () => {
    /* Studdy keeps running in the menu bar */
  });
  app.on("before-quit", (e) => {
    if (allowQuit || NO_LOCK || !store?.data.token) {
      cleanExit();
      return;
    }
    e.preventDefault();
    openLock("quit");
  });
  for (const sig of ["SIGINT", "SIGTERM"]) {
    process.on(sig, () => {
      if (store?.data.token && app.isPackaged) tracker?.event("agent_quit", { via: sig });
      allowQuit = true;
      cleanExit();
      app.exit(0);
    });
  }

  app.whenReady().then(() => {
    if (process.platform === "darwin") app.dock?.hide();
    store = createStore("clocked.json", {
      serverUrl: DEFAULT_SERVER,
      token: null,
      deviceId: null,
      config: null,
      pausedUntil: null,
      widgetPos: null,
      outbox: [],
      running: false,
      lastAliveAt: null,
      pipHiddenUntil: 0,
      pinFails: 0,
      pinLockedUntil: 0,
    });
    const crashedLastTime = store.data.running === true;
    const lastAliveAt = store.data.lastAliveAt;
    store.set({ running: true });
    store.flush();
    refreshPermissions();

    tracker = new Tracker({ store, getConfig: () => store.data.config, getPermissions: () => permissions, selfNames: SELF_NAMES });
    sync = new Sync({ store, tracker, version: VERSION, status: liveStatus });
    const userData = app.getPath("userData");
    capture = new Capture({
      tracker,
      sync,
      getConfig: () => store.data.config,
      getPermissions: () => permissions,
      dirs: { outbox: path.join(userData, "outbox"), frames: path.join(userData, "frames") },
      recorder: recorderCommand,
    });
    if (crashedLastTime && store.data.token)
      tracker.event("unclean_shutdown", { lastAliveAt: lastAliveAt ? new Date(lastAliveAt).toISOString() : null });

    sync.on("config", () => {
      broadcast();
      buildTray();
    });
    sync.on("stats", (s) => {
      progress = s ?? {};
      tracker.mergeServerToday(s);
    });
    sync.on("unpaired", () => {
      store.set({ token: null, config: null });
      store.flush();
      if (live(widget)) widget.close();
      showSetup();
    });
    tracker.on("error", (e) => console.error("[tracker]", e));
    let n = 0;
    buddy = new Buddy({
      tracker,
      getConfig: () => store.data.config,
      // Fresh, AI-written check-ins (goal-aware); Studdy falls back to its built-in lines if this fails.
      aiCheckin: async (recent) => {
        const s = fullState();
        if (!s.aiChat || !sync.paired || !sync.online) return null;
        const r = await sync.checkin(recent, { state: s.state, label: s.label, sessionFocusSec: Math.round(s.session?.focusSec ?? 0) });
        return r?.answer ?? null;
      },
    });
    tracker.on("tick", () => {
      if (sync.paired) buddy.tick();
      broadcast();
      capture.tick();
      if (n++ % 5 === 0) buildTray();
      if (live(widget) && !widget.isVisible() && Date.now() > (store.data.pipHiddenUntil ?? 0) && sync.paired) widget.showInactive();
    });

    setInterval(refreshPermissions, 5000);
    setInterval(() => sync.push(), 10_000);
    setInterval(() => sync.fetchConfig().catch(() => {}), 60_000);
    setInterval(() => sync.drain(), 30_000);
    setInterval(() => tracker.persist(), 5000);
    setInterval(runAi, 3000);
    // Studdy's eyes follow the mouse pointer.
    let lastLook = "";
    setInterval(() => {
      if (!live(widget) || !widget.isVisible()) return;
      const c = screen.getCursorScreenPoint();
      const b = widget.getBounds();
      const cx = b.x + b.width - 50;
      const cy = b.y + b.height - 48;
      const dx = c.x - cx;
      const dy = c.y - cy;
      const d = Math.max(1, Math.hypot(dx, dy));
      const k = Math.min(1, d / 260);
      const look = { x: +((dx / d) * k).toFixed(2), y: +((dy / d) * k).toFixed(2) };
      const key = `${look.x},${look.y}`;
      if (key !== lastLook) {
        lastLook = key;
        widget.webContents.send("look", look);
      }
    }, 120);

    powerMonitor.on("suspend", () => {
      tracker.suspended = true;
      tracker.persist();
      store.flush();
    });
    powerMonitor.on("resume", () => {
      tracker.suspended = false;
      tracker.lastTick = Date.now();
    });
    powerMonitor.on("lock-screen", () => (tracker.suspended = true));
    powerMonitor.on("unlock-screen", () => {
      tracker.suspended = false;
      tracker.lastTick = Date.now();
    });
    powerMonitor.on("shutdown", () => {
      allowQuit = true;
      cleanExit();
    });

    createTray();
    tracker.start();
    if (sync.paired) {
      createWidget();
      sync.fetchConfig().catch(() => {});
      sync.push();
      sync.drain();
    } else {
      showSetup();
    }
    if (sync.paired) setOpenAtLogin(true);
  });

  // Start with the Mac only once this computer is actually paired to a student.
  function setOpenAtLogin(on) {
    if (app.isPackaged) app.setLoginItemSettings({ openAtLogin: on, openAsHidden: true });
  }
}
