// Car pictures for the menus (dealership, garage): the east-facing sprite of the model, drawn onto a canvas.
import { carModel } from "@urban/shared";

const cache = new Map<string, Promise<HTMLCanvasElement>>();

export function carArt(modelId: string): Promise<HTMLCanvasElement> {
  const art = carModel(modelId)?.art ?? "taxi";
  let p = cache.get(art);
  if (!p) {
    p = new Promise((res, rej) => {
      const i = new Image();
      i.onload = () => { const c = document.createElement("canvas"); c.width = i.width; c.height = i.height; c.getContext("2d")!.drawImage(i, 0, 0); res(c); };
      i.onerror = rej; i.src = `assets/cars/${art}_east.png`;
    });
    cache.set(art, p);
  }
  return p;
}
