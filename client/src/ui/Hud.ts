import type { MapData } from "@urban/shared";
import { CHAT_MAX } from "@urban/shared";

/** DOM-based HUD: health, money, zone, chat, prompt, minimap, connection status. */
export class Hud {
  private el = document.getElementById("hud")!;
  private hp!: HTMLDivElement;
  private hpText!: HTMLSpanElement;
  private money!: HTMLSpanElement;
  private zone!: HTMLDivElement;
  private prompt!: HTMLDivElement;
  private log!: HTMLDivElement;
  private input!: HTMLInputElement;
  private status!: HTMLImageElement;
  private mini!: HTMLCanvasElement;
  private miniBase?: ImageData;
  private toastTimer = 0;
  onChat: (text: string) => void = () => {};
  onFocusChange: (typing: boolean) => void = () => {};
  onZoom: (delta: number) => void = () => {};

  constructor() {
    this.el.innerHTML = `
      <div class="hud-top">
        <img class="hp-heart" src="assets/ui/heart.png" alt="" />
        <div class="hp"><div class="hp-fill"></div><span class="hp-text">100</span></div>
        <div class="money"><img src="assets/ui/cash.png" alt="" /><span>0</span></div>
        <img class="status" src="assets/ui/signal_off.png" alt="offline" title="offline" />
      </div>
      <div class="zone"></div>
      <div class="prompt"></div>
      <div class="mini-wrap"><canvas class="mini" width="150" height="110"></canvas><img class="mini-compass" src="assets/ui/compass.png" alt="" /></div>
      <div class="zoom"><button data-z="1">+</button><button data-z="-1">−</button></div>
      <div class="chat">
        <div class="log"></div>
        <input maxlength="${CHAT_MAX}" placeholder="Press Enter to chat" />
      </div>`;
    this.hp = this.el.querySelector(".hp-fill")!;
    this.hpText = this.el.querySelector(".hp-text")!;
    this.money = this.el.querySelector(".money span")!;
    this.zone = this.el.querySelector(".zone")!;
    this.prompt = this.el.querySelector(".prompt")!;
    this.log = this.el.querySelector(".log")!;
    this.input = this.el.querySelector(".chat input")!;
    this.status = this.el.querySelector<HTMLImageElement>(".status")!;
    this.mini = this.el.querySelector(".mini")!;
    this.input.addEventListener("focus", () => this.onFocusChange(true));
    this.input.addEventListener("blur", () => this.onFocusChange(false));
    this.input.addEventListener("keydown", (e) => {
      e.stopPropagation();
      if (e.key === "Enter") {
        const t = this.input.value.trim();
        if (t) this.onChat(t);
        this.input.value = "";
        this.input.blur();
      } else if (e.key === "Escape") this.input.blur();
    });
    window.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && document.activeElement !== this.input) { e.preventDefault(); this.input.focus(); }
    });
    this.el.querySelectorAll<HTMLButtonElement>(".zoom button").forEach((b) =>
      b.addEventListener("click", () => this.onZoom(Number(b.dataset.z))));
  }

  setHp(hp: number, max: number) {
    this.hp.style.width = `${Math.max(0, (hp / max) * 100)}%`;
    const f = hp / max;
    this.hp.dataset.level = f < 0.35 ? "low" : f < 0.65 ? "mid" : "ok";
    this.hpText.textContent = String(Math.max(0, Math.round(hp)));
  }
  setMoney(m: number) { this.money.textContent = m.toLocaleString("en-US"); }
  setOnline(on: boolean) {
    this.status.src = `assets/ui/signal_${on ? "on" : "off"}.png`;
    this.status.title = this.status.alt = on ? "online" : "offline";
  }
  setPrompt(text: string | null) { this.prompt.textContent = text ?? ""; this.prompt.style.display = text ? "block" : "none"; }

  toastZone(name: string, safe: boolean) {
    this.zone.innerHTML = `<span></span>${safe ? '<small><img src="assets/ui/shield.png" alt="" />SAFE ZONE</small>' : ""}`;
    this.zone.querySelector("span")!.textContent = name;
    this.zone.classList.add("show");
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.zone.classList.remove("show"), 2600);
  }

  addChat(name: string, text: string, system = false) {
    const line = document.createElement("div");
    if (system) { line.className = "sys"; line.textContent = text; }
    else {
      const b = document.createElement("b"); b.textContent = name + ": ";
      line.append(b, document.createTextNode(text));
    }
    this.log.append(line);
    while (this.log.children.length > 40) this.log.firstChild!.remove();
    this.log.scrollTop = this.log.scrollHeight;
  }

  /** Pre-render the minimap from palette average colours (city part only). */
  buildMinimap(map: MapData, colors: number[], cityW: number) {
    const ctx = this.mini.getContext("2d")!;
    const img = ctx.createImageData(this.mini.width, this.mini.height);
    const sx = cityW / this.mini.width, sy = map.height / this.mini.height;
    const solidB = new Set<number>();
    for (const b of map.buildings) for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) solidB.add(y * map.width + x);
    for (let y = 0; y < this.mini.height; y++)
      for (let x = 0; x < this.mini.width; x++) {
        const tx = Math.floor(x * sx), ty = Math.floor(y * sy);
        const i = ty * map.width + tx;
        const c = solidB.has(i) ? 0x2a2733 : colors[map.ground[i]] ?? 0;
        const k = (y * this.mini.width + x) * 4;
        img.data[k] = c >> 16; img.data[k + 1] = (c >> 8) & 255; img.data[k + 2] = c & 255; img.data[k + 3] = 255;
      }
    this.miniBase = img;
    this.miniScale = { sx, sy, tile: map.tile, cityW };
  }
  private miniScale = { sx: 1, sy: 1, tile: 48, cityW: 1 };

  drawMinimap(px: number, py: number, others: { x: number; y: number }[]) {
    if (!this.miniBase) return;
    const ctx = this.mini.getContext("2d")!;
    ctx.putImageData(this.miniBase, 0, 0);
    const { sx, sy, tile, cityW } = this.miniScale;
    const toMini = (x: number, y: number) => [x / tile / sx, y / tile / sy];
    ctx.fillStyle = "#4cc3ff";
    for (const o of others) { if (o.x / tile > cityW) continue; const [mx, my] = toMini(o.x, o.y); ctx.fillRect(mx - 1, my - 1, 3, 3); }
    if (px / tile <= cityW) {
      const [mx, my] = toMini(px, py);
      ctx.fillStyle = "#ffe680"; ctx.fillRect(mx - 2, my - 2, 5, 5);
    }
  }
}
