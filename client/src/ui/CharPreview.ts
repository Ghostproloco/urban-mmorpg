// Animated character preview (body + head + hat) drawn on a canvas with the same sprite sheets as the game.
import { HAT_FRAME, HAT_PAD, type Appearance } from "@urban/shared";

export interface PreviewOpts { scale?: number; /** only walk towards the viewer instead of turning around */ southOnly?: boolean }

/** Starts the preview; returns a function that stops it. `look()` is read on every frame so edits show at once. */
export function startPreview(cv: HTMLCanvasElement, meta: any, look: () => Appearance, opts: number | PreviewOpts = {}): () => void {
  const o: PreviewOpts = typeof opts === "number" ? { scale: opts } : opts;
  const scale = o.scale ?? 2.4;
  const ctx = cv.getContext("2d")!;
  const img: Record<string, HTMLImageElement> = {};
  const get = (k: string) => { if (!img[k]) { img[k] = new Image(); img[k].onload = () => { if (!stopped) draw(); }; img[k].src = `assets/${k}.png`; } return img[k]; };
  let f = 0;
  let stopped = false;
  const draw = () => {
    f++;
    const l = look();
    ctx.imageSmoothingEnabled = false;
    const dirs = [0, 3, 1, 2], d = o.southOnly ? 0 : dirs[Math.floor(f / 16) % 4], row = 1 + (f % 4);
    const fw = meta.body.frameWidth, fh = meta.body.frameHeight, hw = meta.head.frameWidth, hh = meta.head.frameHeight;
    const neck = meta.body.neck[l.body]?.[`${meta.body.rows[row]}_${meta.body.dirs[d]}`];
    if (!neck) return;
    const [nx, ny] = neck;
    const feetX = cv.width / 2, feetY = cv.height - 10;
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.fillStyle = "rgba(0,0,0,.35)"; ctx.beginPath(); ctx.ellipse(feetX, feetY - 2, 30, 9, 0, 0, Math.PI * 2); ctx.fill();
    const b = get(`characters/body_${l.body}`), h = get(`characters/head_${l.head}`);
    if (b.complete) ctx.drawImage(b, d * fw, row * fh, fw, fh, feetX - meta.body.feet[0] * scale, feetY - meta.body.feet[1] * scale, fw * scale, fh * scale);
    const hx = feetX + nx * scale - meta.head.chin[0] * scale, hy = feetY + (ny + 7) * scale - meta.head.chin[1] * scale;
    if (h.complete) ctx.drawImage(h, d * hw, 0, hw, hh, hx, hy, hw * scale, hh * scale);
    if (l.hat) {
      const t = get(`hats/${l.hat}`);
      if (t.complete) ctx.drawImage(t, d * HAT_FRAME, 0, HAT_FRAME, HAT_FRAME, hx - HAT_PAD * scale, hy - HAT_PAD * scale, HAT_FRAME * scale, HAT_FRAME * scale);
    }
  };
  draw();
  const timer = window.setInterval(draw, 120);
  return () => { stopped = true; clearInterval(timer); };
}
