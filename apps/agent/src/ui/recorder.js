/* Hidden window: records the screen in clips, and stitches timelapse frames into a video. */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let rec = null;

function pickMime() {
  const options = ["video/mp4;codecs=avc1.42E01E", "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];
  return options.find((m) => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || "";
}

function finish(r) {
  return new Promise((resolve) => {
    r.recorder.onstop = async () => {
      r.stream.getTracks().forEach((t) => t.stop());
      const blob = new Blob(r.parts, { type: r.mime || "video/webm" });
      resolve({ buffer: await blob.arrayBuffer(), mime: blob.type });
    };
    try {
      r.recorder.stop();
    } catch {
      resolve({ buffer: new ArrayBuffer(0), mime: r.mime });
    }
  });
}

async function startRecording(cmd) {
  if (rec) await finish(rec);
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: {
      mandatory: {
        chromeMediaSource: "desktop",
        chromeMediaSourceId: cmd.sourceId,
        maxWidth: cmd.maxWidth,
        maxHeight: cmd.maxHeight,
        maxFrameRate: cmd.fps,
      },
    },
  });
  const mime = pickMime();
  const recorder = new MediaRecorder(stream, { mimeType: mime || undefined, videoBitsPerSecond: cmd.bitrate });
  const parts = [];
  recorder.ondataavailable = (e) => e.data.size && parts.push(e.data);
  recorder.start(2000);
  rec = { recorder, stream, parts, mime };
  return {};
}

async function stopRecording() {
  if (!rec) return { buffer: new ArrayBuffer(0), mime: "" };
  const r = rec;
  rec = null;
  return finish(r);
}

async function bitmap(path) {
  const bytes = await clocked.invoke("recorder:frame", path);
  return createImageBitmap(new Blob([bytes], { type: "image/jpeg" }));
}

async function timelapse(cmd) {
  const first = await bitmap(cmd.frames[0].path);
  const W = Math.min(1280, first.width) & ~1;
  const H = Math.round((first.height * W) / first.width) & ~1;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  const stream = canvas.captureStream(0);
  const track = stream.getVideoTracks()[0];
  const mime = pickMime();
  const recorder = new MediaRecorder(stream, { mimeType: mime || undefined, videoBitsPerSecond: 1_500_000 });
  const parts = [];
  recorder.ondataavailable = (e) => e.data.size && parts.push(e.data);
  const stopped = new Promise((r) => (recorder.onstop = r));
  recorder.start(1000);
  for (let i = 0; i < cmd.frames.length; i++) {
    const img = i === 0 ? first : await bitmap(cmd.frames[i].path).catch(() => null);
    if (img) {
      ctx.drawImage(img, 0, 0, W, H);
      img.close?.();
    }
    ctx.fillStyle = "rgba(28,35,64,0.78)";
    ctx.fillRect(0, H - 36, W, 36);
    ctx.font = "600 17px -apple-system, system-ui, sans-serif";
    ctx.fillStyle = "#ffffff";
    ctx.fillText(cmd.frames[i].caption || "", 14, H - 12);
    ctx.fillStyle = "#9BE8A8";
    const tag = "Studdy timelapse";
    ctx.fillText(tag, W - ctx.measureText(tag).width - 14, H - 12);
    track.requestFrame();
    await sleep(1000 / (cmd.fps || 10));
  }
  await sleep(300);
  recorder.stop();
  await stopped;
  stream.getTracks().forEach((t) => t.stop());
  const blob = new Blob(parts, { type: mime || "video/webm" });
  return { buffer: await blob.arrayBuffer(), mime: blob.type };
}

clocked.onRecorder(async (cmd) => {
  try {
    let out;
    if (cmd.type === "rec:start") out = await startRecording(cmd);
    else if (cmd.type === "rec:stop") out = await stopRecording();
    else if (cmd.type === "timelapse") out = await timelapse(cmd);
    else throw new Error(`Unknown command ${cmd.type}`);
    await clocked.invoke("recorder:result", { id: cmd.id, ok: true, ...out });
  } catch (err) {
    await clocked.invoke("recorder:result", { id: cmd.id, ok: false, error: String(err?.message || err) });
  }
});
