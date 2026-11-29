// Draws the Clocked app icon (Pip on graph paper) into build/icon.png. No image libraries needed.
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const S = 1024;
const px = new Float32Array(S * S * 4);
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

function over(x, y, rgb, a) {
  if (a <= 0) return;
  const i = (y * S + x) * 4;
  const da = px[i + 3];
  const oa = a + da * (1 - a);
  for (let k = 0; k < 3; k++) px[i + k] = (rgb[k] * a + px[i + k] * da * (1 - a)) / oa;
  px[i + 3] = oa;
}

// Supersampled coverage of a shape test at pixel (x, y).
function cover(x, y, inside, n = 3) {
  let c = 0;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (inside(x + (i + 0.5) / n, y + (j + 0.5) / n)) c++;
  return c / (n * n);
}

const squircle = (x, y) => {
  const cx = 512, cy = 512, r = 412, e = 5;
  return Math.abs((x - cx) / r) ** e + Math.abs((y - cy) / r) ** e <= 1;
};
const paper = hex("#F2F5F9");
const grid = hex("#D3DCE9");
const [hi, mid, lo] = ["#9BE8A8", "#2C9F45", "#17662B"].map(hex);
const ink = hex("#1C2340");
const O = { x: 512, y: 500, r: 292 };

for (let y = 0; y < S; y++) {
  for (let x = 0; x < S; x++) {
    const sq = cover(x, y, squircle, 2);
    if (sq > 0) {
      const onGrid = (x - 100) % 64 < 3 || (y - 100) % 64 < 3;
      over(x, y, onGrid ? grid : paper, sq);
    }
    // shadow
    const sd = Math.hypot((x - 512) / 230, (y - 838) / 26);
    if (sd < 1) over(x, y, ink, 0.16 * (1 - sd));
    // orb with a radial gradient lit from the top left
    const oc = cover(x, y, (a, b) => Math.hypot(a - O.x, b - O.y) <= O.r);
    if (oc > 0) {
      const t = Math.min(1, Math.hypot(x - (O.x - 105), y - (O.y - 120)) / (O.r * 1.55));
      const col = t < 0.55 ? mix(hi, mid, t / 0.55) : mix(mid, lo, (t - 0.55) / 0.45);
      over(x, y, col, oc);
      // gloss
      const gx = (x - 410) * Math.cos(0.44) + (y - 330) * Math.sin(0.44);
      const gy = -(x - 410) * Math.sin(0.44) + (y - 330) * Math.cos(0.44);
      if ((gx / 92) ** 2 + (gy / 50) ** 2 <= 1) over(x, y, [255, 255, 255], 0.33 * oc);
    }
  }
}

function blob(cx, cy, rx, ry, rgb, a = 1) {
  for (let y = Math.floor(cy - ry - 2); y <= cy + ry + 2; y++)
    for (let x = Math.floor(cx - rx - 2); x <= cx + rx + 2; x++) {
      const c = cover(x, y, (p, q) => ((p - cx) / rx) ** 2 + ((q - cy) / ry) ** 2 <= 1);
      if (c) over(x, y, rgb, c * a);
    }
}
blob(434, 482, 44, 66, ink);
blob(590, 482, 44, 66, ink);
blob(450, 452, 15, 15, [255, 255, 255]);
blob(606, 452, 15, 15, [255, 255, 255]);
// smile: thick arc
for (let y = 560; y < 680; y++)
  for (let x = 400; x < 625; x++) {
    const c = cover(x, y, (p, q) => {
      const d = Math.hypot(p - 512, q - 520);
      const ang = Math.atan2(q - 520, p - 512);
      return Math.abs(d - 118) <= 14 && ang > 0.55 && ang < Math.PI - 0.55;
    });
    if (c) over(x, y, ink, c);
  }

const raw = Buffer.alloc((S * 4 + 1) * S);
for (let y = 0; y < S; y++) {
  raw[y * (S * 4 + 1)] = 0;
  for (let x = 0; x < S; x++) {
    const i = (y * S + x) * 4;
    const o = y * (S * 4 + 1) + 1 + x * 4;
    raw[o] = Math.round(px[i]);
    raw[o + 1] = Math.round(px[i + 1]);
    raw[o + 2] = Math.round(px[i + 2]);
    raw[o + 3] = Math.round(px[i + 3] * 255);
  }
}
const chunk = (type, data) => {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(zlib.crc32(td) >>> 0);
  return Buffer.concat([len, td, crc]);
};
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(S, 0);
ihdr.writeUInt32BE(S, 4);
ihdr[8] = 8;
ihdr[9] = 6;
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", ihdr),
  chunk("IDAT", zlib.deflateSync(raw, { level: 9 })),
  chunk("IEND", Buffer.alloc(0)),
]);
const out = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "build", "icon.png");
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, png);
console.log("wrote", out, png.length, "bytes");
