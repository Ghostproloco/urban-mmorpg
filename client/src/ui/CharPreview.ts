// Animated character preview (body + head) drawn on a canvas with the same sprite sheets as the game.
import type { Appearance } from "@urban/shared";

/** Starts the preview; returns a function that stops it. `look()` is read on every frame so edits show at once. */
export function startPreview(cv: HTMLCanvasElement, meta: any, look: () => Appearance, scale = 2.4): () => void {
  const ctx = cv.getContext("2d")!;
  const img: Record<string, HTMLImageElement> = {};
  const get = (k: string) => { if (!img[k]) { img[k] = new Image(); img[k].src = `assets/characters/${k}.png`; } return img[k]; };
  let f = 0;
  const timer = window.setInterval(() => {
    f++;
    const l = look();
    ctx.imageSmoothingEnabled = false;
    const dirs = [0, 3, 1, 2], d = dirs[Math.floor(f / 16) % 4], row = 1 + (f % 4);
    const fw = meta.body.frameWidth, fh = meta.body.frameHeight, hw = meta.head.frameWidth, hh = meta.head.frameHeight;
    const neck = meta.body.neck[l.body]?.[`${meta.body.rows[row]}_${meta.body.dirs[d]}`];
    if (!neck) return;
    const [nx, ny] = neck;
    const feetX = cv.width / 2, feetY = cv.height - 10;
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.fillStyle = "rgba(0,0,0,.35)"; ctx.beginPath(); ctx.ellipse(feetX, feetY - 2, 30, 9, 0, 0, Math.PI * 2); ctx.fill();
    const b = get(`body_${l.body}`), h = get(`head_${l.head}`);
    if (b.complete) ctx.drawImage(b, d * fw, row * fh, fw, fh, feetX - meta.body.feet[0] * scale, feetY - meta.body.feet[1] * scale, fw * scale, fh * scale);
    if (h.complete) ctx.drawImage(h, d * hw, 0, hw, hh, feetX + nx * scale - meta.head.chin[0] * scale, feetY + (ny + 7) * scale - meta.head.chin[1] * scale, hw * scale, hh * scale);
  }, 120);
  return () => clearInterval(timer);
}
