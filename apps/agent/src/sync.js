import { EventEmitter } from "node:events";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

/**
 * Talks to the parent dashboard: pairing, config, a sync every 10 seconds, and an upload queue
 * for screenshots and recordings. Everything is retried until the server says OK, so the
 * agent works offline and catches up later.
 */
export class Sync extends EventEmitter {
  constructor({ store, tracker, version, status }) {
    super();
    this.store = store;
    this.tracker = tracker;
    this.version = version;
    this.status = status;
    this.online = false;
    this.lastSyncAt = 0;
    this.lastError = null;
    if (!Array.isArray(store.data.outbox)) store.data.outbox = [];
  }

  get base() {
    return String(this.store.data.serverUrl || "").replace(/\/+$/, "");
  }

  get paired() {
    return !!(this.store.data.token && this.store.data.config);
  }

  auth() {
    return { authorization: `Bearer ${this.store.data.token}` };
  }

  async pair(serverUrl, code) {
    let url = String(serverUrl || "").trim().replace(/\/+$/, "");
    if (!/^https?:\/\//.test(url)) url = `http://${url}`;
    let res;
    try {
      res = await fetch(`${url}/api/agent/pair`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          code,
          deviceName: os.hostname().replace(/\.local$/, ""),
          platform: `${process.platform === "darwin" ? "macOS" : process.platform} ${os.release()}`,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          agentVersion: this.version,
        }),
        signal: AbortSignal.timeout(15000),
      });
    } catch {
      throw new Error(`Can't reach ${url}. Is the dashboard running?`);
    }
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body.error || `Pairing failed (${res.status})`);
    this.store.set({ serverUrl: url, token: body.token, deviceId: body.deviceId, config: body.config });
    this.store.flush();
    this.emit("config", body.config);
    return body.config;
  }

  async fetchConfig() {
    if (!this.store.data.token) return;
    const res = await fetch(`${this.base}/api/agent/config`, { headers: this.auth(), signal: AbortSignal.timeout(15000) });
    if (res.status === 401) return this.emit("unpaired");
    if (!res.ok) throw new Error(`Config failed (${res.status})`);
    const body = await res.json();
    const { stats, ...config } = body;
    this.store.set({ config });
    this.emit("config", config);
    if (stats) this.emit("stats", stats);
  }

  async push() {
    if (!this.paired || this.pushing) return;
    this.pushing = true;
    const batch = this.tracker.collect();
    try {
      const res = await fetch(`${this.base}/api/agent/sync`, {
        method: "POST",
        headers: { "content-type": "application/json", ...this.auth() },
        body: JSON.stringify({
          agentVersion: this.version,
          status: this.status(),
          segments: batch.segs.map((x) => x.payload),
          sessions: batch.sess.map((x) => x.payload),
          awards: batch.awards,
          events: batch.events,
        }),
        signal: AbortSignal.timeout(45000),
      });
      if (res.status === 401) {
        this.emit("unpaired");
        return;
      }
      if (!res.ok) throw new Error(`Sync failed (${res.status})`);
      const body = await res.json();
      this.tracker.ack(batch);
      // A pause set from the dashboard: show it here too. Clear it when the dashboard lifts it.
      if (body.paused && body.pausedUntil) {
        if (this.store.data.pausedUntil !== body.pausedUntil) {
          const first = !this.store.data.remotePause;
          this.store.set({ pausedUntil: body.pausedUntil, remotePause: true });
          if (first) this.tracker.say("A parent paused tracking from the dashboard. Tap Resume when you're ready.", "paused");
        }
      } else if (this.store.data.remotePause) {
        this.store.set({ pausedUntil: null, remotePause: false });
        this.tracker.say("Tracking is back on. Beep boop!", "study");
      }
      this.online = true;
      this.lastError = null;
      this.lastSyncAt = Date.now();
      this.emit("stats", body.stats);
      if (body.configVersion !== this.store.data.config?.version) await this.fetchConfig().catch(() => {});
    } catch (err) {
      this.online = false;
      this.lastError = err.message;
    } finally {
      this.pushing = false;
      this.tracker.persist();
    }
  }

  // ── AI ────────────────────────────────────────────────────────────────────
  /** Ask the dashboard (and through it, Claude) what unknown windows are. */
  async classify(items) {
    const res = await fetch(`${this.base}/api/agent/classify`, {
      method: "POST",
      headers: { "content-type": "application/json", ...this.auth() },
      body: JSON.stringify({ items }),
      signal: AbortSignal.timeout(90_000),
    });
    if (res.status === 401) {
      this.emit("unpaired");
      return null;
    }
    if (!res.ok) throw new Error(`Classify failed (${res.status})`);
    return res.json();
  }

  async resumeRemote() {
    if (!this.paired) return;
    await fetch(`${this.base}/api/agent/resume`, { method: "POST", headers: this.auth(), signal: AbortSignal.timeout(15_000) });
  }

  async meLink(page) {
    const res = await fetch(`${this.base}/api/agent/me-link`, {
      method: "POST",
      headers: { "content-type": "application/json", ...this.auth() },
      body: JSON.stringify({ page }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new Error(`Link failed (${res.status})`);
    return (await res.json()).url;
  }

  async checkin(recent, snapshot) {
    const res = await fetch(`${this.base}/api/agent/ask`, {
      method: "POST",
      headers: { "content-type": "application/json", ...this.auth() },
      body: JSON.stringify({ mode: "checkin", recent, snapshot }),
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) throw new Error(`Check-in failed (${res.status})`);
    return res.json();
  }

  async ask(question, history, snapshot) {
    const res = await fetch(`${this.base}/api/agent/ask`, {
      method: "POST",
      headers: { "content-type": "application/json", ...this.auth() },
      body: JSON.stringify({ question, history, snapshot }),
      signal: AbortSignal.timeout(60_000),
    });
    if (!res.ok) throw new Error(`Ask failed (${res.status})`);
    return res.json();
  }

  // ── uploads ───────────────────────────────────────────────────────────────
  enqueue(filePath, meta) {
    this.store.data.outbox.push({ filePath, meta });
    this.store.schedule();
    this.drain();
  }

  async drain() {
    if (this.uploading || !this.paired) return;
    this.uploading = true;
    try {
      while (this.store.data.outbox.length) {
        const item = this.store.data.outbox[0];
        if (fs.existsSync(item.filePath)) {
          await this.uploadOne(item);
          await fs.promises.rm(item.filePath, { force: true });
        }
        this.store.data.outbox.shift();
        this.store.schedule();
      }
    } catch (err) {
      this.lastError = `Upload: ${err.message}`;
    } finally {
      this.uploading = false;
    }
  }

  async uploadOne({ filePath, meta }) {
    const buf = await fs.promises.readFile(filePath);
    const name = path.basename(filePath);
    if (this.store.data.config?.settings?.storage?.provider === "cloudinary") {
      const sigRes = await fetch(`${this.base}/api/agent/upload-signature`, {
        method: "POST",
        headers: { "content-type": "application/json", ...this.auth() },
        body: JSON.stringify({ id: meta.id, kind: meta.kind }),
      });
      const sig = await sigRes.json().catch(() => ({}));
      if (sigRes.ok && sig.provider === "cloudinary") {
        const form = new FormData();
        form.append("file", new Blob([buf], { type: meta.mime }), name);
        form.append("api_key", sig.apiKey);
        form.append("timestamp", String(sig.timestamp));
        form.append("signature", sig.signature);
        form.append("folder", sig.folder);
        form.append("public_id", sig.publicId);
        const up = await fetch(sig.uploadUrl, { method: "POST", body: form, signal: AbortSignal.timeout(10 * 60_000) });
        const r = await up.json().catch(() => ({}));
        if (!up.ok) throw new Error(r.error?.message || `Cloudinary upload failed (${up.status})`);
        const reg = await fetch(`${this.base}/api/agent/media`, {
          method: "POST",
          headers: { "content-type": "application/json", ...this.auth() },
          body: JSON.stringify({ ...meta, url: r.secure_url, publicId: r.public_id, bytes: r.bytes, durationSec: r.duration ?? meta.durationSec }),
        });
        if (!reg.ok) throw new Error(`Saving the upload failed (${reg.status})`);
        return;
      }
    }
    const form = new FormData();
    form.append("file", new Blob([buf], { type: meta.mime }), name);
    form.append("meta", JSON.stringify(meta));
    const res = await fetch(`${this.base}/api/agent/upload`, { method: "POST", headers: this.auth(), body: form, signal: AbortSignal.timeout(10 * 60_000) });
    if (!res.ok) throw new Error(`Upload failed (${res.status})`);
  }
}
