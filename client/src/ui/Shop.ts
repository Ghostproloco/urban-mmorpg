// Shop window (same skin as the game menu). Purchases are requests: the server decides.
import { CAR_MODELS, HATS, ITEMS, OUTFIT_PRICE, SHOP_STOCK, WEAPONS, type Appearance, type MapData, type ServerMsg } from "@urban/shared";
import { startPreview } from "./CharPreview";
import { carArt } from "../char/CarArt";

type ShopDef = NonNullable<MapData["shops"]>[number];

export class ShopWindow {
  private root: HTMLDivElement;
  private body: HTMLDivElement;
  private shop: ShopDef | null = null;
  private look: Appearance = { head: "default", body: "default" };
  onBuy: (shop: string, item: string) => void = () => {};
  onCar: (op: "buy", id: string) => void = () => {};
  onOutfit: (shop: string, look: Appearance) => void = () => {};
  onJob: (shop: string) => void = () => {};
  onOpenChange: (open: boolean) => void = () => {};
  money = () => 0;
  inv = (): Record<string,number> => ({});
  onWeapon: (op: "buy" | "equip", id: string) => void = () => {};
  private arsenal: Extract<ServerMsg, { t: "arsenal" }> | null = null;
  setArsenal(a: Extract<ServerMsg, { t: "arsenal" }>) { this.arsenal = a; if (this.isOpen() && (this.shop?.kind === "weapons" || this.shop?.kind === "armory")) this.render(); }
  hasJob = () => false;
  kills = () => 0;
  look_ = (): Appearance => this.look;
  onHat: (op: "buy" | "claim" | "wear", id: string) => void = () => {};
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
    const icon = { cafe: "shop", food: "shop", pharmacy: "plus", clothes: "shirt", bait: "shop", cars: "shop", armory: "shop", weapons: "shop", hats: "shirt", pk: "trophy" }[shop.kind];
    this.root.querySelector(".menu-title")!.innerHTML = `<img class="ic" src="assets/ui/icon_${icon}.png" alt="" /><span></span>`;
    this.root.querySelector(".menu-title span")!.textContent = shop.title;
    this.render();
    this.onOpenChange(true);
  }

  /** refresh money / buttons after a server update */
  refresh() { if (this.isOpen()) { if (this.shop && ["clothes", "hats", "pk", "cars"].includes(this.shop.kind)) this.render(); else this.updateMoney(); } }

  private updateMoney() {
    this.root.querySelector(".shop-money b")!.textContent = this.money().toLocaleString("en-US");
    this.body.querySelectorAll<HTMLButtonElement>("[data-price]").forEach((b) => { b.disabled = this.money() < Number(b.dataset.price); });
  }

  private render() {
    const s = this.shop!;
    this.stopPreview();
    if (s.kind === "clothes") return this.renderClothes();
    if (s.kind === "weapons" || s.kind === "armory") return this.renderWeapons(s.kind);
    if (s.kind === "cars") return this.renderCars();
    if (s.kind === "hats" || s.kind === "pk") return this.renderHats(s.kind);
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

  private stopFn: (() => void) | null = null;
  private stopPreview() { this.stopFn?.(); this.stopFn = null; }

  private renderClothes() {
    const s = this.shop!;
    this.body.innerHTML = `<div class="outfit">
        <canvas width="150" height="170"></canvas>
        <div class="outfit-pick">
          <div class="picker"><button data-p="head" data-s="-1">‹</button><span>Head <b data-l="head"></b></span><button data-p="head" data-s="1">›</button></div>
          <div class="picker"><button data-p="body" data-s="-1">‹</button><span>Outfit <b data-l="body"></b></span><button data-p="body" data-s="1">›</button></div>
          <button class="ui-btn yellow" data-outfit data-price="${OUTFIT_PRICE}">Buy / equip · $${OUTFIT_PRICE} new</button>
        </div>
      </div>`;
    const owned=(body:string)=>body==="default" || (this.inv()[`outfit_${body}`]??0)>0;
    const lab = () => {
      const buy=this.body.querySelector<HTMLButtonElement>("[data-outfit]")!;
      buy.textContent=owned(this.look.body)?"Equip owned outfit":`Buy outfit · $${OUTFIT_PRICE}`;
      buy.dataset.price=String(owned(this.look.body)?0:OUTFIT_PRICE);
      this.updateMoney();
      for (const k of ["head", "body"] as const) this.body.querySelector(`[data-l="${k}"]`)!.textContent =
        `${this.chars[k].indexOf(this.look[k]) + 1}/${this.chars[k].length}`;
    };
    this.body.querySelectorAll<HTMLButtonElement>("[data-p]").forEach((b) => b.addEventListener("click", () => {
      const k = b.dataset.p as "head" | "body", list = this.chars[k];
      this.look = { ...this.look, [k]: list[(list.indexOf(this.look[k]) + Number(b.dataset.s) + list.length) % list.length] };
      lab();
    }));
    this.body.querySelector("[data-outfit]")!.addEventListener("click", () => this.onOutfit(s.id, this.look));
    const catalog=document.createElement("div"); catalog.className="outfit-catalog";
    for (const body of this.chars.body) {
      const button=document.createElement("button"); button.textContent=body.replaceAll("_", " ") + (owned(body)?" · Owned":` · $${OUTFIT_PRICE}`);
      button.onclick=()=>{this.look={...this.look,body};lab();}; catalog.append(button);
    }
    this.body.querySelector(".outfit-pick")!.append(catalog);
    lab();
    this.updateMoney();
    const cv = this.body.querySelector("canvas")!;
    this.stopFn = startPreview(cv, this.chars.meta, () => this.look);
  }

  /** Hat Shop sells hats with a price; PK Rewards hands out the hats that need knockouts. */
  private renderHats(kind: "hats" | "pk") {
    const inv = this.inv(), wearing = this.look_().hat ?? "", kills = this.kills();
    const list = Object.values(HATS).filter((h) => (kind === "hats" ? !!h.price : !!h.kills));
    const intro = kind === "pk"
      ? `<div class="pk-intro"><b>PK REWARDS</b><span>Legendary hats for the deadliest players. Your knockouts: <b>${kills.toLocaleString("en-US")}</b></span></div>` : "";
    const rows = list.map((h) => {
      const owned = (inv[`hat_${h.id}`] ?? 0) > 0;
      let btn: string, extra = "";
      if (owned) btn = wearing === h.id ? `<button class="ui-btn small" data-hwear="">Take off</button>` : `<button class="ui-btn small yellow" data-hwear="${h.id}">Wear</button>`;
      else if (h.price) btn = `<button class="ui-btn small" data-hbuy="${h.id}" data-price="${h.price}">$${h.price}</button>`;
      else {
        const need = h.kills ?? 0, pct = Math.min(100, (kills / need) * 100);
        extra = `<div class="pk-bar"><i style="width:${pct.toFixed(1)}%"></i><em>${kills.toLocaleString("en-US")} / ${need.toLocaleString("en-US")}</em></div>`;
        btn = `<button class="ui-btn small ${kills >= need ? "yellow" : ""}" data-hclaim="${h.id}" ${kills >= need ? "" : "disabled"}>${kills >= need ? "Claim" : "Locked"}</button>`;
      }
      return `<div class="shop-row hat-row ${kind === "pk" ? "pk" : ""}">
        <div class="slot item hat-slot"><img src="assets/hats/${h.id}_icon.png" alt="" /></div>
        <div class="shop-info"><b>${h.name}</b><span class="muted">${h.desc}</span>${extra}</div>${btn}</div>`;
    }).join("");
    this.body.innerHTML = intro + rows + (kind === "hats" ? `<p class="muted hat-note">Rare hats are only at <b>PK Rewards</b>.</p>` : "");
    this.body.querySelectorAll<HTMLButtonElement>("[data-hbuy]").forEach((b) => b.addEventListener("click", () => this.onHat("buy", b.dataset.hbuy!)));
    this.body.querySelectorAll<HTMLButtonElement>("[data-hclaim]").forEach((b) => b.addEventListener("click", () => this.onHat("claim", b.dataset.hclaim!)));
    this.body.querySelectorAll<HTMLButtonElement>("[data-hwear]").forEach((b) => b.addEventListener("click", () => this.onHat("wear", b.dataset.hwear!)));
    this.updateMoney();
  }

  /** Car Dealership: six models; bought cars go to the garage (phone > Garage). */
  private renderCars() {
    const inv = this.inv();
    this.body.innerHTML = `<div class="pk-intro"><b>CAR DEALERSHIP</b><span>Buy once, keep forever. Take your car out from the phone (Garage) and drive it around the city. Run people over and the car takes damage too.</span></div>`;
    for (const m of CAR_MODELS) {
      const owned = (inv[`car_${m.id}`] ?? 0) > 0;
      const row = document.createElement("div"); row.className = "shop-row car-row";
      const pic = document.createElement("div"); pic.className = "car-pic";
      void carArt(m.id).then((c) => { const cc = document.createElement("canvas"); cc.width = c.width; cc.height = c.height; cc.getContext("2d")!.drawImage(c, 0, 0); pic.append(cc); });
      const info = document.createElement("div"); info.className = "shop-info";
      info.innerHTML = `<b>${m.name}</b><span class="muted">${m.blurb}</span><div class="car-stats"><i style="width:${Math.round(m.speed / 5.4)}%"></i><em>SPEED</em></div><div class="car-stats hp"><i style="width:${Math.round(m.hp / 2.8)}%"></i><em>TOUGH</em></div>`;
      const b = document.createElement("button");
      if (owned) { b.className = "ui-btn small"; b.textContent = "Owned"; b.disabled = true; }
      else { b.className = "ui-btn small yellow"; b.textContent = "$" + m.price.toLocaleString("en-US"); b.dataset.price = String(m.price); b.addEventListener("click", () => this.onCar("buy", m.id)); }
      row.append(pic, info, b); this.body.append(row);
    }
    this.updateMoney();
  }

  private renderWeapons(kind: "weapons" | "armory" = "weapons") {
    const a = this.arsenal;
    const rows = Object.values(WEAPONS).filter((w) => w.id !== "fists" && (kind === "armory" ? w.shop === "armory" : !w.shop)).map((w) => {
      const owned = a?.owned.includes(w.id), equipped = a?.equipped === w.id;
      const stats = `${w.damage} dmg · ${w.kind === "gun" ? `${w.magazine} rounds · long range${w.auto ? " · AUTO (hold)" : ""}` : "melee"} · ${(1000 / w.cooldown).toFixed(1)}/s`;
      const btn = equipped ? `<button class="ui-btn small" disabled>Equipped</button>`
        : owned ? `<button class="ui-btn small yellow" data-equip="${w.id}">Equip</button>`
        : `<button class="ui-btn small" data-wbuy="${w.id}" data-price="${w.price}">$${w.price}</button>`;
      return `<div class="shop-row weapon-row">
        <div class="slot item weapon-slot"><img src="assets/weapons/${w.id}_icon.png" alt="" /></div>
        <div class="shop-info"><b>${w.name}</b><span class="muted">${stats}</span></div>${btn}</div>`;
    }).join("");
    this.body.innerHTML = rows;
    this.body.querySelectorAll<HTMLButtonElement>("[data-wbuy]").forEach((b) => b.addEventListener("click", () => this.onWeapon("buy", b.dataset.wbuy!)));
    this.body.querySelectorAll<HTMLButtonElement>("[data-equip]").forEach((b) => b.addEventListener("click", () => this.onWeapon("equip", b.dataset.equip!)));
    this.updateMoney();
  }
}
