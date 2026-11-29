import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { desktopCapturer, screen } from "electron";

/**
 * Optional proof on top of the activity log, all decided by the parent in Settings:
 * - screenshots every N minutes while studying (and when a distraction opens)
 * - a timelapse per session: one small frame every few seconds, stitched into a video when it ends
 * - full screen recording in short clips while a session is running
 */
const QUALITY = {
  low: { w: 1280, h: 800, bps: 140_000 },
  medium: { w: 1440, h: 900, bps: 280_000 },
  high: { w: 1920, h: 1200, bps: 560_000 },
};
const uuid = () => crypto.randomUUID();

export class Capture {
  constructor({ tracker, sync, getConfig, getPermissions, dirs, recorder }) {
    Object.assign(this, { tracker, sync, getConfig, getPermissions, dirs, recorder });
    this.lastShot = 0;
    this.lastDistractionShot = 0;
    this.lastFrame = 0;
    this.frameCounts = new Map();
    this.recording = null;
    this.busy = false;
    for (const d of Object.values(dirs)) fs.mkdirSync(d, { recursive: true });
    tracker.on("distraction", (f) => this.onDistraction(f).catch(() => {}));
    tracker.on("session:end", (S) => this.onSessionEnd(S).catch((e) => console.error("[timelapse]", e)));
  }

  canCapture() {
    return this.getPermissions().screen === "granted";
  }

  async grab(width) {
    const primary = screen.getPrimaryDisplay();
    const scale = width / primary.size.width;
    const sources = await desktopCapturer.getSources({
      types: ["screen"],
      thumbnailSize: { width, height: Math.round(primary.size.height * scale) },
    });
    const src = sources.find((s) => s.display_id === String(primary.id)) ?? sources[0];
    if (!src || src.thumbnail.isEmpty()) return null;
    return src;
  }

  /** Called every tick by main. */
  async tick() {
    const cfg = this.getConfig();
    if (!cfg || this.busy) return;
    const s = cfg.settings ?? {};
    const snap = this.tracker.snapshot();
    const now = Date.now();
    const studying = snap.state === "study";
    const session = this.tracker.session;
    this.busy = true;
    try {
      if (!this.canCapture()) {
        if (this.recording) await this.stopRecording();
        return;
      }
      if (s.screenshots?.enabled && studying && now - this.lastShot >= (s.screenshots.intervalMin ?? 10) * 60_000) {
        this.lastShot = now;
        await this.screenshot(snap, "interval");
      }
      if (s.timelapse?.enabled && session && studying && now - this.lastFrame >= (s.timelapse.everySec ?? 10) * 1000) {
        this.lastFrame = now;
        await this.frame(session, snap);
      }
      const wantRec = s.recording?.mode === "full" && !!session && snap.state !== "paused";
      if (wantRec && !this.recording) await this.startRecording(s.recording, session);
      else if (!wantRec && this.recording) await this.stopRecording();
      else if (this.recording && now - this.recording.startedAt >= (s.recording.chunkMin ?? 5) * 60_000) {
        await this.stopRecording();
        if (this.tracker.session) await this.startRecording(s.recording, this.tracker.session);
      }
    } catch (err) {
      console.error("[capture]", err.message);
    } finally {
      this.busy = false;
    }
  }

  async screenshot(snap, reason) {
    const src = await this.grab(1600);
    if (!src) return;
    const id = uuid();
    const file = path.join(this.dirs.outbox, `${id}.jpg`);
    await fs.promises.writeFile(file, src.thumbnail.toJPEG(72));
    this.sync.enqueue(file, {
      id,
      kind: "screenshot",
      mime: "image/jpeg",
      capturedAt: new Date().toISOString(),
      state: snap.state,
      label: snap.label,
      sessionId: this.tracker.session?.id ?? null,
      reason,
    });
  }

  async onDistraction() {
    const s = this.getConfig()?.settings;
    if (!s?.screenshots?.enabled || !s.screenshots.onDistraction || !this.canCapture()) return;
    if (Date.now() - this.lastDistractionShot < 120_000) return;
    this.lastDistractionShot = Date.now();
    // Give the page a moment to render before capturing it.
    setTimeout(() => this.screenshot(this.tracker.snapshot(), "distraction").catch(() => {}), 1500);
  }

  async frame(session, snap) {
    const src = await this.grab(1280);
    if (!src) return;
    const dir = path.join(this.dirs.frames, session.id);
    await fs.promises.mkdir(dir, { recursive: true });
    const n = (this.frameCounts.get(session.id) ?? 0) + 1;
    this.frameCounts.set(session.id, n);
    await fs.promises.writeFile(path.join(dir, `${String(n).padStart(5, "0")}.jpg`), src.thumbnail.toJPEG(62));
    await fs.promises.appendFile(path.join(dir, "frames.jsonl"), JSON.stringify({ t: Date.now(), label: snap.label }) + "\n");
  }

  async onSessionEnd(S) {
    if (this.recording?.sessionId === S.id) await this.stopRecording();
    const dir = path.join(this.dirs.frames, S.id);
    if (!fs.existsSync(dir)) return;
    this.frameCounts.delete(S.id);
    const files = (await fs.promises.readdir(dir)).filter((f) => f.endsWith(".jpg")).sort();
    if (files.length < 6) {
      await fs.promises.rm(dir, { recursive: true, force: true });
      return;
    }
    const metas = (await fs.promises.readFile(path.join(dir, "frames.jsonl"), "utf8").catch(() => ""))
      .split("\n")
      .filter(Boolean)
      .map((l) => JSON.parse(l));
    const tz = this.getConfig()?.student?.timezone;
    const frames = files.map((f, i) => ({
      path: path.join(dir, f),
      caption: metas[i]
        ? `${new Intl.DateTimeFormat("en-IN", { timeZone: tz, hour: "numeric", minute: "2-digit" }).format(new Date(metas[i].t))}  ${metas[i].label ?? ""}`
        : "",
    }));
    const result = await this.recorder({ type: "timelapse", frames, fps: 10 });
    const ext = result.mime.includes("mp4") ? "mp4" : "webm";
    const id = uuid();
    const file = path.join(this.dirs.outbox, `${id}.${ext}`);
    await fs.promises.writeFile(file, Buffer.from(result.buffer));
    await fs.promises.rm(dir, { recursive: true, force: true });
    const top = Object.entries(S.labels).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
    this.sync.enqueue(file, {
      id,
      kind: "timelapse",
      mime: result.mime.split(";")[0],
      capturedAt: new Date(S.startedAt).toISOString(),
      durationSec: Math.round(frames.length / 10),
      state: "study",
      label: top,
      sessionId: S.id,
    });
  }

  async startRecording(rec, session) {
    const src = await this.grab(320);
    if (!src) return;
    const q = QUALITY[rec.quality] ?? QUALITY.low;
    await this.recorder({ type: "rec:start", sourceId: src.id, fps: rec.fps ?? 4, maxWidth: q.w, maxHeight: q.h, bitrate: q.bps });
    this.recording = { startedAt: Date.now(), sessionId: session.id, label: this.tracker.snapshot().label };
  }

  async stopRecording() {
    const r = this.recording;
    this.recording = null;
    if (!r) return;
    const result = await this.recorder({ type: "rec:stop" }).catch(() => null);
    if (!result?.buffer || result.buffer.byteLength < 1000) return;
    const ext = result.mime.includes("mp4") ? "mp4" : "webm";
    const id = uuid();
    const file = path.join(this.dirs.outbox, `${id}.${ext}`);
    await fs.promises.writeFile(file, Buffer.from(result.buffer));
    this.sync.enqueue(file, {
      id,
      kind: "recording",
      mime: result.mime.split(";")[0],
      capturedAt: new Date(r.startedAt).toISOString(),
      durationSec: Math.round((Date.now() - r.startedAt) / 1000),
      state: "study",
      label: r.label,
      sessionId: r.sessionId,
    });
  }
}
