// Shop window (same skin as the game menu). Purchases are requests: the server decides.
import { ITEMS, OUTFIT_PRICE, SHOP_STOCK, type Appearance, type MapData } from "@urban/shared";

type ShopDef = NonNullable<MapData["shops"]>[number];

export class ShopWindow {
  private root: HTMLDivElement;
  private body: HTMLDivElement;
  private shop: ShopDef | null = null;
  private look: Appearance = { head: "default", body: "default" };
  onBuy: (shop: string, item: string) => void = () => {};
  onOutfit: (shop: string, look: Appearance) => void = () => {};
  onJob: (shop: string) => void = () => {};
  onOpenChange: (open: boolean) => void = () => {};
  money = () => 0;
  hasJob = () => false;
  /** character data for the outfit preview */
  chars: { head: string[]; body: string[]; meta: any } = { head: [], body: [], meta: null };

  constructor() {
    this.root = document.createElement("div");
    this.root.className = "menu shop";
    this.root.innerHTML = `<div class="menu-win shop-win">
        <div class="menu-title"></div>
        <button class="menu-close" aria-label="Close"></button>
        <div class="shop-money"><img class="ic" src="assets/ui/icon_cash.png" alt="" />$ <b></b></div>
        <div class="menu-body shop-body"></div>
      </div>`;
    document.body.append(this.root);
    this.body = this.root.querySelector(".shop-body")!;
    this.root.querySelector(".menu-close")!.addEventListener("click", () => this.close());
    this.root.addEventListener("click", (e) => { if (e.target === this.root) this.close(); });
    window.addEventListener("keydown", (e) => { if (e.key === "Escape" && this.isOpen()) this.close(); });
  }

  isOpen() { return this.root.classList.contains("open"); }
  close() { this.root.classList.remove("open"); this.stopPreview(); this.onOpenChange(false); }

  open(shop: ShopDef, currentLook: Appearance) {
    this.shop = shop;
    this.look = { ...currentLook };
    this.root.classList.add("open");
    const icon = { cafe: "shop", food: "shop", pharmacy: "plus", clothes: "shirt", bait: "shop" }[shop.kind];
    this.root.querySelector(".menu-title")!.innerHTML = `<img class="ic" src="assets/ui/icon_${icon}.png" alt="" /><span></span>`;
    this.root.querySelector(".menu-title span")!.textContent = shop.title;
    this.render();
    this.onOpenChange(true);
  }

  /** refresh money / buttons after a server update */
  refresh() { if (this.isOpen()) this.updateMoney(); }

  private updateMoney() {
    this.root.querySelector(".shop-money b")!.textContent = this.money().toLocaleString("en-US");
    this.body.querySelectorAll<HTMLButtonElement>("[data-price]").forEach((b) => { b.disabled = this.money() < Number(b.dataset.price); });
  }

  private render() {
    const s = this.shop!;
    this.stopPreview();
    if (s.kind === "clothes") return this.renderClothes();
    const rows = SHOP_STOCK[s.kind].map((id) => {
      const it = ITEMS[id];
      return `<div class="shop-row">
        <div class="slot item"><img src="assets/${it.icon}" alt="" /></div>
        <div class="shop-info"><b>${it.name}</b><span class="muted">${it.desc}</span></div>
        <button class="ui-btn small" data-buy="${id}" data-price="${it.price}">$${it.price}</button>
      </div>`;
    }).join("");
    const job = s.kind === "food" ? `<div class="shop-job">
        <img class="ic big" src="assets/world/objects/item_pizza.png" alt="" />
        <div class="shop-info"><b>Pizza delivery job</b><span class="muted">Take a pizza to a house before it gets cold. Earn $40+.</span></div>
        <button class="ui-btn small yellow" data-job>${this.hasJob() ? "On a job" : "Start"}</button>
      </div>` : "";
    this.body.innerHTML = rows + job;
    this.body.querySelectorAll<HTMLButtonElement>("[data-buy]").forEach((b) => b.addEventListener("click", () => this.onBuy(s.id, b.dataset.buy!)));
    const jb = this.body.querySelector<HTMLButtonElement>("[data-job]");
    if (jb) { jb.disabled = this.hasJob(); jb.addEventListener("click", () => { this.onJob(s.id); this.close(); }); }
    this.updateMoney();
  }

  private timer = 0;
  private stopPreview() { clearInterval(this.timer); this.timer = 0; }

  private renderClothes() {
    const s = this.shop!;
    this.body.innerHTML = `<div class="outfit">
        <canvas width="150" height="170"></canvas>
        <div class="outfit-pick">
          <div class="picker"><button data-p="head" data-s="-1">‹</button><span>Head <b data-l="head"></b></span><button data-p="head" data-s="1">›</button></div>
          <div class="picker"><button data-p="body" data-s="-1">‹</button><span>Outfit <b data-l="body"></b></span><button data-p="body" data-s="1">›</button></div>
          <button class="ui-btn yellow" data-outfit data-price="${OUTFIT_PRICE}">Buy look · $${OUTFIT_PRICE}</button>
        </div>
      </div>`;
    const lab = () => {
      for (const k of ["head", "body"] as const) this.body.querySelector(`[data-l="${k}"]`)!.textContent =
        `${this.chars[k].indexOf(this.look[k]) + 1}/${this.chars[k].length}`;
    };
    this.body.querySelectorAll<HTMLButtonElement>("[data-p]").forEach((b) => b.addEventListener("click", () => {
      const k = b.dataset.p as "head" | "body", list = this.chars[k];
      this.look = { ...this.look, [k]: list[(list.indexOf(this.look[k]) + Number(b.dataset.s) + list.length) % list.length] };
      lab();
    }));
    this.body.querySelector("[data-outfit]")!.addEventListener("click", () => this.onOutfit(s.id, this.look));
    lab();
    this.updateMoney();
    // animated preview using the same sprite sheets as the game
    const cv = this.body.querySelector("canvas")!, ctx = cv.getContext("2d")!;
    const meta = this.chars.meta;
    const img: Record<string, HTMLImageElement> = {};
    const get = (k: string) => { if (!img[k]) { img[k] = new Image(); img[k].src = `assets/characters/${k}.png`; } return img[k]; };
    let f = 0;
    this.timer = window.setInterval(() => {
      f++;
      ctx.imageSmoothingEnabled = false;
      const dirs = [0, 3, 1, 2], d = dirs[Math.floor(f / 16) % 4], row = 1 + (f % 4);
      const S = 2.4, fw = meta.body.frameWidth, fh = meta.body.frameHeight, hw = meta.head.frameWidth, hh = meta.head.frameHeight;
      const [nx, ny] = meta.body.neck[this.look.body][`${meta.body.rows[row]}_${meta.body.dirs[d]}`];
      const feetX = cv.width / 2, feetY = cv.height - 10;
      ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.fillStyle = "rgba(0,0,0,.35)"; ctx.beginPath(); ctx.ellipse(feetX, feetY - 2, 30, 9, 0, 0, Math.PI * 2); ctx.fill();
      const b = get(`body_${this.look.body}`), h = get(`head_${this.look.head}`);
      if (b.complete) ctx.drawImage(b, d * fw, row * fh, fw, fh, feetX - meta.body.feet[0] * S, feetY - meta.body.feet[1] * S, fw * S, fh * S);
      if (h.complete) ctx.drawImage(h, d * hw, 0, hw, hh, feetX + nx * S - meta.head.chin[0] * S, feetY + (ny + 7) * S - meta.head.chin[1] * S, hw * S, hh * S);
    }, 120);
  }
}
