import type { MapData } from "@urban/shared";
import { isTouchDevice } from "../device";
import { DANCES, CHAT_MAX } from "@urban/shared";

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
  private chatEl!: HTMLDivElement;
  private miniBase?: ImageData;
  private pois: { x: number; y: number; icon: string }[] = [];
  gpsTarget: { x: number; y: number } | null = null;
  jobTarget: { x: number; y: number } | null = null;
  private icons: Record<string, HTMLImageElement> = {};
  private toastTimer = 0;
  onChat: (text: string, channel: "global" | "gang" | "pm") => void = () => {};
  onFriendsTab: () => void = () => {};
  channel: "global" | "gang" | "pm" = "global";
  pmTo = "";
  onFocusChange: (typing: boolean) => void = () => {};
  onZoom: (delta: number) => void = () => {};
  onEmote: (e: number) => void = () => {};
  onDance: (d: number) => void = () => {};

  constructor() {
    this.el.innerHTML = `
      <div class="hud-tools">
        <button class="hud-chat" aria-label="Open chat"><img src="assets/ui/btn_chat.png" alt="" /></button>
        <button class="hud-friends" hidden aria-label="Friends"><img src="assets/ui/iconf_friends.png" alt="" /></button>
        <button class="hud-map" aria-label="Toggle minimap"><img src="assets/ui/btn_map.png" alt="" /></button>
      </div>
      <div class="hud-top">
        <img class="hp-heart" src="assets/ui/heart.png" alt="" />
        <div class="hp"><div class="hp-fill"></div><span class="hp-text">50</span></div>
        <div class="money"><img src="assets/ui/cash.png" alt="" /><span>0</span></div>
        <img class="status" src="assets/ui/signal_off.png" alt="offline" title="offline" />
      </div>
      <div class="zone"></div>
      <div class="prompt"></div>
      <div class="job"></div>
      <div class="mini-wrap"><canvas class="mini" width="150" height="110"></canvas><img class="mini-compass" src="assets/ui/compass.png" alt="" /></div>
      <div class="zoom"><button data-z="1">+</button><button data-z="-1">−</button></div>
      <div class="chat">
        <div class="chat-tabs">
          <button data-tab="global" class="on" aria-label="Global"></button><button data-tab="friends" aria-label="Friends"></button><button data-tab="gang" aria-label="Gang"></button><button data-tab="pm" aria-label="Private"></button><button class="chat-x" aria-label="Close chat">✕</button>
        </div>
        <div class="log"></div>
        <div class="chat-bar">
          <button class="emote-btn" aria-label="Emotes"><img src="assets/ui/emote_0.png" alt="" /></button>
          <input maxlength="${CHAT_MAX}" placeholder="Press Enter to chat" />
          <button class="send" aria-label="Send"></button>
        </div>
        <div class="emote-picker">${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => `<button data-e="${i}" title="${i + 1}"><img src="assets/ui/emote_${i}.png" alt="" /></button>`).join("")}<div class="dance-row">${DANCES.map((n, i) => `<button data-d="${i}">${n}</button>`).join("")}</div></div>
      </div>`;
    this.el.querySelector(".hud-chat")!.addEventListener("click", () => this.setChatOpen(!this.chatEl.classList.contains("open")));
    this.el.querySelector(".hud-friends")!.addEventListener("click", () => this.onFriendsTab());
    this.el.querySelector(".hud-map")!.addEventListener("click", () => this.el.classList.toggle("map-open"));
    this.hp = this.el.querySelector(".hp-fill")!;
    this.hpText = this.el.querySelector(".hp-text")!;
    this.money = this.el.querySelector(".money span")!;
    this.zone = this.el.querySelector(".zone")!;
    this.prompt = this.el.querySelector(".prompt")!;
    this.log = this.el.querySelector(".log")!;
    this.input = this.el.querySelector(".chat input")!;
    this.status = this.el.querySelector<HTMLImageElement>(".status")!;
    this.mini = this.el.querySelector(".mini")!;
    this.chatEl = this.el.querySelector<HTMLDivElement>(".chat")!;
    this.el.querySelector(".chat-x")!.addEventListener("click", () => this.setChatOpen(false));
    document.addEventListener("urban:chat", () => this.setChatOpen(!this.chatEl.classList.contains("open")));
    this.input.addEventListener("focus", () => { document.body.classList.add("typing"); this.onFocusChange(true); this.syncViewport(); });
    this.input.addEventListener("blur", () => {
      document.body.classList.remove("typing"); this.onFocusChange(false);
      this.chatEl.style.transform = "";
      window.scrollTo(0, 0);                      // iOS can leave the page scrolled after the keyboard closes
    });
    const vv = window.visualViewport;
    if (vv) { vv.addEventListener("resize", () => this.syncViewport()); vv.addEventListener("scroll", () => this.syncViewport()); }
    this.input.addEventListener("keydown", (e) => {
      e.stopPropagation();
      if (e.key === "Enter") {
        const t = this.input.value.trim();
        if (t) this.onChat(t, this.channel);
        this.input.value = "";
        this.input.blur();
        if (isTouchDevice()) this.setChatOpen(false);
      } else if (e.key === "Escape") { this.input.blur(); if (isTouchDevice()) this.setChatOpen(false); }
    });
    const send = () => {
      const t = this.input.value.trim(); if (t) this.onChat(t, this.channel);
      this.input.value = ""; this.input.blur();
      if (isTouchDevice()) this.setChatOpen(false);
    };
    const sendBtn = this.el.querySelector<HTMLButtonElement>(".chat .send")!;
    sendBtn.addEventListener("click", send);
    // keep the keyboard and the layout still until the tap finishes (otherwise the button moves and the tap is lost)
    sendBtn.addEventListener("mousedown", (e) => e.preventDefault());
    sendBtn.addEventListener("touchend", (e) => { e.preventDefault(); send(); }, { passive: false });   // cancels the follow-up click: no double send
    const picker = this.el.querySelector<HTMLDivElement>(".emote-picker")!;
    this.el.querySelector(".emote-btn")!.addEventListener("click", () => picker.classList.toggle("open"));
    picker.querySelectorAll<HTMLButtonElement>("button").forEach((b) => b.addEventListener("click", () => {
      if (b.dataset.d !== undefined) this.onDance(Number(b.dataset.d)); else this.onEmote(Number(b.dataset.e));
      picker.classList.remove("open");
    }));
    this.el.querySelectorAll<HTMLButtonElement>(".chat-tabs button").forEach((b) => b.addEventListener("click", () => {
      if (b.dataset.tab === "friends") return this.onFriendsTab();
      this.setChannel(b.dataset.tab as "global" | "gang" | "pm");
    }));
    window.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && document.activeElement !== this.input) { e.preventDefault(); this.setChatOpen(true); }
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
  /** fishing tournament banner: time left and the top three */
  private tourneyEl?: HTMLDivElement; private tourneyTimer = 0;
  setTourney(t: { until: number; top: { name: string; fish: string; price: number }[] } | null) {
    window.clearInterval(this.tourneyTimer);
    if (!t) { this.tourneyEl?.remove(); this.tourneyEl = undefined; return; }
    if (!this.tourneyEl) { this.tourneyEl = document.createElement("div"); this.tourneyEl.className = "tourney"; document.body.append(this.tourneyEl); }
    const el = this.tourneyEl;
    const draw = () => {                                                  // names are typed by players: text only, never HTML
      const s = Math.max(0, Math.round((t.until - Date.now() - this.serverOffset) / 1000));
      const lines = [`TORNEO DE PESCA · ${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`,
        ...(t.top.length ? t.top.map((e, i) => `${i + 1}º ${e.name} · ${e.fish} $${e.price}`) : ["Nadie ha pescado todavía"])];
      el.replaceChildren(...lines.map((txt, i) => { const d = document.createElement(i ? "div" : "b"); d.textContent = txt; return d; }));
    };
    draw(); this.tourneyTimer = window.setInterval(draw, 1000);
  }
  serverOffset = 0;
  setJob(text: string | null) {
    const el = this.el.querySelector<HTMLDivElement>(".job")!;
    el.textContent = text ?? "";
    el.style.display = text ? "block" : "none";
    document.body.classList.toggle("has-job", !!text);          // the chat lines move down so they do not cover it
  }
  setPrompt(text: string | null) { this.prompt.textContent = text ?? ""; this.prompt.style.display = text ? "block" : "none"; }

  toastZone(name: string, safe: boolean) {
    this.zone.innerHTML = `<span></span>${safe ? '<small><img src="assets/ui/shield.png" alt="" />SAFE ZONE</small>' : ""}`;
    this.zone.querySelector("span")!.textContent = name;
    this.zone.classList.add("show");
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.zone.classList.remove("show"), 2600);
  }

  /** keep the open chat inside the part of the screen that is visible while the iOS keyboard is up */
  private syncViewport() {
    const vv = window.visualViewport;
    if (!vv || !this.chatEl.classList.contains("open")) return;
    this.chatEl.style.transform = vv.offsetTop || vv.offsetLeft ? `translate(${vv.offsetLeft}px, ${vv.offsetTop}px)` : "";
  }

  /** touch devices: the chat is a small feed of recent messages; "open" shows the full panel at the top */
  setChatOpen(open: boolean) {
    this.chatEl.classList.toggle("open", open);
    document.body.classList.toggle("chat-open", open);
    if (open) { this.input.focus(); this.log.scrollTop = this.log.scrollHeight; }
    else { this.input.blur(); this.el.querySelector(".emote-picker")?.classList.remove("open"); }
  }

  setChannel(ch: "global" | "gang" | "pm", pmTo?: string) {
    this.channel = ch;
    if (pmTo !== undefined) this.pmTo = pmTo;
    this.el.querySelectorAll<HTMLButtonElement>(".chat-tabs button").forEach((b) => b.classList.toggle("on", b.dataset.tab === ch));
    this.el.querySelector(`.chat-tabs [data-tab="${ch}"]`)?.classList.remove("unread");
    this.log.dataset.ch = ch;
    this.input.placeholder = ch === "gang" ? "Message your gang" : ch === "pm" ? (this.pmTo ? `To ${this.pmTo} (or @name message)` : "@name message") : "Press Enter to chat";
    this.log.scrollTop = this.log.scrollHeight;
  }

  addChat(name: string, text: string, system = false, ch: "global" | "gang" | "pm" = "global") {
    const line = document.createElement("div");
    line.dataset.ch = ch;
    // the last 3 messages stay visible for a few seconds in the collapsed (touch) feed
    line.classList.add("fresh");
    const fresh = this.log.querySelectorAll(".fresh");
    for (let i = 0; i < fresh.length - 2; i++) fresh[i].classList.remove("fresh");
    setTimeout(() => line.classList.remove("fresh"), 8000);
    // unread marker on the tab when the message goes to a channel you are not looking at
    if (this.channel !== "global" && ch !== this.channel) this.el.querySelector(`.chat-tabs [data-tab="${ch}"]`)?.classList.add("unread");
    if (ch !== "global") line.classList.add("ch-" + ch);
    if (system) { line.classList.add("sys"); line.textContent = text; }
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
    // points of interest: an icon per important door / zone
    const byLabel: Record<string, string> = { Hospital: "plus", "City Bank": "safe", "Iron Gym": "dumbbell", "Clothing Store": "shopbag",
      Cafe: "shop", Restaurant: "shop", "Night Diner": "shop", "Gang HQ": "gang", "Car Dealership": "shop", Armory: "shop", "Neon Club": "star" };
    const byZone: Record<string, string> = { "Sunset Park": "court", Skatepark: "skateboard", "Maple Residences": "house",
      "Oak Hill Residences": "house", "Central Plaza": "city" };
    this.pois = [];
    for (const d of map.doors) if (byLabel[d.label]) this.pois.push({ x: d.rect.x + d.rect.w / 2, y: d.rect.y, icon: byLabel[d.label] });
    for (const z of map.zones) if (byZone[z.name]) this.pois.push({ x: z.x + z.w / 2, y: z.y + z.h / 2, icon: byZone[z.name] });
    for (const p of this.pois) if (!this.icons[p.icon]) { const im = new Image(); im.src = `assets/ui/icon_${p.icon}.png`; this.icons[p.icon] = im; }
    this.miniScale = { sx, sy, tile: map.tile, cityW };
  }
  private miniScale = { sx: 1, sy: 1, tile: 48, cityW: 1 };

  drawMinimap(px: number, py: number, others: { x: number; y: number }[]) {
    if (!this.miniBase) return;
    const ctx = this.mini.getContext("2d")!;
    ctx.putImageData(this.miniBase, 0, 0);
    const S = 10;
    for (const p of this.pois) {
      const im = this.icons[p.icon];
      if (!im?.complete || !im.naturalWidth) continue;
      const mx = p.x / this.miniScale.tile / this.miniScale.sx, my = p.y / this.miniScale.tile / this.miniScale.sy;
      ctx.drawImage(im, Math.round(mx - S / 2), Math.round(my - S / 2), S, S);
    }
    const { sx, sy, tile, cityW } = this.miniScale;
    const toMini = (x: number, y: number) => [x / tile / sx, y / tile / sy];
    if (this.gpsTarget) {
      const [gx,gy]=toMini(this.gpsTarget.x,this.gpsTarget.y);
      ctx.strokeStyle="#80ffe5";ctx.lineWidth=2;ctx.strokeRect(gx-4,gy-4,8,8);
    }
    if (this.jobTarget) {
      const jx = this.jobTarget.x / this.miniScale.tile / this.miniScale.sx, jy = this.jobTarget.y / this.miniScale.tile / this.miniScale.sy;
      const r = 3 + (Math.sin(performance.now() / 150) + 1) * 1.5;
      ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(jx, jy, r + 2, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = "#ffd166"; ctx.fillRect(jx - 2, jy - 2, 4, 4);
    }
    ctx.fillStyle = "#4cc3ff";
    for (const o of others) { if (o.x / tile > cityW) continue; const [mx, my] = toMini(o.x, o.y); ctx.fillRect(mx - 1, my - 1, 3, 3); }
    if (px / tile <= cityW) {
      const [mx, my] = toMini(px, py);
      ctx.fillStyle = "#ffe680"; ctx.fillRect(mx - 2, my - 2, 5, 5);
    }
  }
}
