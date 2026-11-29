import { nativeImage } from "electron";

/** Menu-bar icon drawn in code: Pip's silhouette with two eye cut-outs, as a macOS template image. */
export function trayIcon() {
  const S = 36;
  const buf = Buffer.alloc(S * S * 4);
  const inEllipse = (x, y, cx, cy, rx, ry) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      const d = Math.hypot(px - 18, py - 18);
      let a = Math.min(1, Math.max(0, 15.5 - d));
      const e1 = inEllipse(px, py, 12.8, 16, 2.8, 4.6);
      const e2 = inEllipse(px, py, 23.2, 16, 2.8, 4.6);
      const eye = Math.min(e1, e2);
      if (eye < 1.25) a *= Math.min(1, Math.max(0, (eye - 1) * 4));
      const i = (y * S + x) * 4;
      buf[i] = 0;
      buf[i + 1] = 0;
      buf[i + 2] = 0;
      buf[i + 3] = Math.round(a * 255);
    }
  }
  const img = nativeImage.createFromBitmap(buf, { width: S, height: S, scaleFactor: 2 });
  img.setTemplateImage(true);
  return img;
}
