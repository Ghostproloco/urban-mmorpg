/** "Selfie": turns a snapshot of the game canvas into a framed photo the player can save or share. */
export interface SelfieInfo { name: string; place: string; /** where you are in the shot, 0..1 */ fx?: number; fy?: number }

/** draws the photo with the Urban City frame; returns a PNG canvas */
export function framePhoto(shot: HTMLImageElement, info: SelfieInfo, when = new Date()): HTMLCanvasElement {
  const cw = shot.width * .6, ch = shot.height * .6;                 // close-up around you
  const sx = Math.max(0, Math.min(shot.width - cw, (info.fx ?? .5) * shot.width - cw / 2)), sy = Math.max(0, Math.min(shot.height - ch, (info.fy ?? .5) * shot.height - ch * .58));
  const k = Math.max(1, Math.min(2, 1280 / cw)), w = Math.round(cw * k), h = Math.round(ch * k);
  const pad = Math.round(w * .025), strip = Math.round(w * .085);
  const c = document.createElement("canvas"); c.width = w + pad * 2; c.height = h + pad + strip;
  const g = c.getContext("2d")!;
  g.fillStyle = "#f6f2ea"; g.fillRect(0, 0, c.width, c.height);
  g.imageSmoothingEnabled = false; g.drawImage(shot, sx, sy, cw, ch, pad, pad, w, h); g.imageSmoothingEnabled = true;
  g.strokeStyle = "rgba(0,0,0,.25)"; g.lineWidth = 2; g.strokeRect(pad, pad, w, h);
  const vg = g.createRadialGradient(pad + w / 2, pad + h / 2, h * .35, pad + w / 2, pad + h / 2, w * .62);   // soft vignette
  vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,0,.28)");
  g.fillStyle = vg; g.fillRect(pad, pad, w, h);
  const y = pad + h + strip / 2, big = Math.round(strip * .38), small = Math.round(strip * .24);
  g.textBaseline = "middle";
  g.font = `900 ${big}px Inter, system-ui, sans-serif`; g.fillStyle = "#1b2433"; g.textAlign = "left";
  g.fillText("URBAN CITY", pad, y - small * .55);
  const tw = g.measureText("URBAN CITY").width;
  g.fillStyle = "#e0463a"; g.fillText(" ONLINE", pad + tw, y - small * .55);
  g.font = `600 ${small}px Inter, system-ui, sans-serif`; g.fillStyle = "#5b6577";
  g.fillText(`${info.name} · ${info.place}`, pad, y + big * .6);
  g.textAlign = "right"; g.font = `700 ${small}px Inter, system-ui, sans-serif`;
  g.fillText(when.toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric" }), pad + w, y);
  return c;
}

/** shows the framed photo with Save / Share and Close */
export function showSelfie(photo: HTMLCanvasElement, onClose: () => void) {
  const root = document.createElement("div"); root.className = "selfie";
  root.innerHTML = `<div class="selfie-card"><img alt="Selfie" /><div class="selfie-btns"><button class="selfie-save">Guardar</button><button class="selfie-close">Cerrar</button></div></div>`;
  const img = root.querySelector("img")!; img.src = photo.toDataURL("image/png");
  const close = () => { root.remove(); onClose(); };
  root.querySelector(".selfie-close")!.addEventListener("click", close);
  root.addEventListener("click", (e) => { if (e.target === root) close(); });
  root.querySelector(".selfie-save")!.addEventListener("click", () => photo.toBlob(async (blob) => {
    if (!blob) return;
    const file = new File([blob], `urban-city-${Date.now()}.png`, { type: "image/png" });
    const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
    if (nav.canShare?.({ files: [file] })) { try { await nav.share({ files: [file], title: "Urban City Online" }); return; } catch (e) { if ((e as Error).name === "AbortError") return; } }
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = file.name;   // desktop: download
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }, "image/png"));
  document.body.append(root);
  return root;
}

/** white camera flash over the screen */
export function cameraFlash() {
  const f = document.createElement("div"); f.className = "selfie-flash"; document.body.append(f);
  setTimeout(() => f.remove(), 500);
}
