// Car paint jobs: the one car sprite we have (assets/jobs/car.png) is recoloured per model by shifting the
// hue/lightness of its saturated (body) pixels. Replace with real per-model art later (see ASSET_PROMPTS.md).
import { CAR_MODELS, carModel } from "@urban/shared";

const cache = new Map<string, Promise<HTMLCanvasElement>>();
let base: Promise<HTMLImageElement> | null = null;
const loadBase = () => (base ??= new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = "assets/jobs/car.png"; }));

function rgb2hsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; let h = 0, s = 0;
  if (mx !== mn) {
    const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h /= 6;
  }
  return [h, s, l];
}
function hsl2rgb(h: number, s: number, l: number): [number, number, number] {
  if (!s) return [l * 255, l * 255, l * 255];
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  const f = (t: number) => { t = (t + 1) % 1; return (t < 1 / 6 ? p + (q - p) * 6 * t : t < 0.5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p) * 255; };
  return [f(h + 1 / 3), f(h), f(h - 1 / 3)];
}

export function carArt(modelId: string): Promise<HTMLCanvasElement> {
  let p = cache.get(modelId);
  if (!p) {
    p = loadBase().then((img) => {
      const m = carModel(modelId) ?? CAR_MODELS[0];
      const c = document.createElement("canvas"); c.width = img.width; c.height = img.height;
      const g = c.getContext("2d")!; g.drawImage(img, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height), px = d.data;
      const [th, ts, tl] = rgb2hsl((m.tint >> 16) & 255, (m.tint >> 8) & 255, m.tint & 255), k = tl / 0.5;
      for (let i = 0; i < px.length; i += 4) {
        if (!px[i + 3]) continue;
        const [, s, l] = rgb2hsl(px[i], px[i + 1], px[i + 2]);
        if (s < 0.3) continue;                                   // glass, tyres, trim stay as they are
        const [r, gg, b] = hsl2rgb(th, ts * Math.min(1, s * 1.2), Math.min(0.92, l * k));
        px[i] = r; px[i + 1] = gg; px[i + 2] = b;
      }
      g.putImageData(d, 0, 0); return c;
    });
    cache.set(modelId, p);
  }
  return p;
}
