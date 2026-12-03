import { showHelp } from "./Help";
import { CAR_MODELS, LATEST_NEWS, NEWS, holdText, type MarketListing, type GangRank, type TurfInfo, CONTRACTS, contractStatus, WEAPONS, BAG_SLOTS, GANG_PRICE, ITEMS, type ServerMsg } from "@urban/shared";
type SocialState = Extract<ServerMsg, { t: "social" }>;

/** small DOM helper: never inject user-provided names as HTML */
import { renderHome, type HomeCtx } from "./HomeUi";
import { carArt } from "../char/CarArt";
function el(tag: string, cls = "", text = ""): HTMLElement {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}
// Game menu window (skinned with raw/ui_windows.png): bag, controls, players, leaderboard, settings.

export interface Settings { names: boolean; minimap: boolean; chat: boolean; night: boolean; sound: boolean }
type Tab = "contracts" | "gps" | "garage" | "market" | "house" | "home" | "bag" | "fight" | "people" | "trophy" | "gear" | "news";

const KEY = "urban.settings";
const DEFAULTS: Settings = { names: true, minimap: true, chat: true, night: true, sound: true };

export function loadSettings(): Settings {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") }; } catch { return { ...DEFAULTS }; }
}

export class Menu {
  private root: HTMLDivElement;
  private body: HTMLDivElement;
  private tab: Tab = "home";
  settings = loadSettings();
  onSettings: (s: Settings) => void = () => {};
  onOpenChange: (open: boolean) => void = () => {};
  onLogout: () => void = () => {};
  onProfile: () => void = () => {};
  onDaily: () => void = () => {};
  /** garage: ask the server to take out / park / leave a car; state of my car */
  onCar: (op: "take" | "park" | "exit", id?: string) => void = () => {};
  carState: () => { active: string | null; role: "driver" | "passenger" | null } = () => ({ active: null, role: null });
  /** player market: messages to the server and the last list it sent */
  onMarket: (m: { op: "refresh" | "collect" | "list" | "buy" | "cancel"; item?: string; price?: number; id?: number }) => void = () => {};
  market: { listings: MarketListing[]; credit: number } = { listings: [], credit: 0 };
  setMarket(listings: MarketListing[], credit: number) { this.market = { listings, credit }; if (this.isOpen() && this.tab === "market") this.show("market"); }
  ownedWeapons: () => string[] = () => [];
  private renderMarket() {
    this.body.replaceChildren();
    if (!this.social?.account) this.body.append(el("p", "muted", "Register an account to buy and sell. Guests can only look."));
    this.body.append(el("p", "muted", "Sell your weapons and cars to other players. The market keeps 5% of each sale."));
    if (this.market.credit > 0) { const c = el("button", "ui-btn yellow", `Collect $${this.market.credit.toLocaleString("en-US")}`); c.onclick = () => this.onMarket({ op: "collect" }); this.body.append(c); }
    const inv = this.inv(), mine: { item: string; name: string }[] = [];
    for (const id of this.ownedWeapons().filter((w) => w !== "fists" && w !== "knife")) mine.push({ item: `w:${id}`, name: WEAPONS[id]?.name ?? id });
    for (const m of CAR_MODELS) if ((inv[`car_${m.id}`] ?? 0) > 0) mine.push({ item: `c:${m.id}`, name: m.name });
    if (mine.length) {
      const f = el("form", "gang-create"), sel = el("select") as HTMLSelectElement, price = el("input") as HTMLInputElement, go = el("button", "ui-btn small yellow", "Sell");
      for (const o of mine) { const op = el("option", "", o.name) as HTMLOptionElement; op.value = o.item; sel.append(op); }
      price.type = "number"; price.min = "10"; price.placeholder = "Price $"; price.inputMode = "numeric";
      f.append(sel, price, go);
      f.addEventListener("submit", (e) => { e.preventDefault(); const v = Number(price.value); if (v >= 10) { this.onMarket({ op: "list", item: sel.value, price: v }); price.value = ""; } });
      this.body.append(el("p", "big", "Put something on sale"), f);
    }
    this.body.append(el("p", "big", "On sale now"));
    if (!this.market.listings.length) this.body.append(el("p", "muted", "Nothing yet. Be the first!"));
    for (const l of this.market.listings) {
      const row = el("div", "shop-row"), info = el("div", "shop-info");
      info.append(el("b", "", `${l.kind === "car" ? "🚗" : "🔫"} ${l.name}`), el("span", "muted", `by ${l.seller}`));
      const b = el("button", "ui-btn small " + (l.mine ? "" : "yellow"), l.mine ? "Take back" : "$" + l.price.toLocaleString("en-US"));
      b.onclick = () => this.onMarket({ op: l.mine ? "cancel" : "buy", id: l.id }); row.append(info, b); this.body.append(row);
    }
  }
  newsSeen() { try { return localStorage.getItem("urban.news"); } catch { return null; } }
  /** open the news window once per update */
  showNewsIfNew() { if (this.newsSeen() !== LATEST_NEWS) { this.tab = "news"; this.toggle(true); } }
  refreshGarage() { if (this.isOpen() && this.tab === "garage") this.show("garage"); }
  /** state for the "My home" app, filled by the game scene */
  homeCtx: () => HomeCtx = () => ({ home: null, money: 0, account: false, inside: false, outside: false, send: () => {}, decorate: () => {}, close: () => {}, exterior: () => null, piece: () => ({ url: "", w: 0, h: 0 }) });
  refreshHome() { if (this.isOpen() && this.tab === "house") this.show("house"); }
  onContract: (id:string) => void = () => {};
  /** data providers filled by the game scene */
  money = () => 0;
  inv = (): Record<string, number> => ({});
  onUse: (item: string) => void = () => {};
  onEquip: (id: string) => void = () => {};
  /** owned weapons and the one in hand */
  weapons: () => { owned: string[]; equipped: string } = () => ({ owned: [], equipped: "fists" });
  leaderboardUrl = "";
  social: SocialState | null = null;
  turfs: { list: TurfInfo[]; ranking: GangRank[] } = { list: [], ranking: [] };
  setTurfs(list: TurfInfo[], ranking: GangRank[]) { this.turfs = { list, ranking }; if (this.isOpen() && (this.tab === "trophy" || this.tab === "fight")) this.show(this.tab); }
  /** how long every gang has held the Industrial Base / the districts, plus who owns which district */
  private holdsBlock(ic: (n: string) => string) {
    const box = el("div", "holds"), h = el("p", "big"); h.innerHTML = `${ic("gang")}Base &amp; turf hours`; box.append(h);
    const { ranking, list } = this.turfs;
    if (!ranking.length) box.append(el("p", "muted", "No gang holds the base yet. Stand on the flag with your gang to take it."));
    const ol = el("ol", "lb");
    for (const r of ranking) {
      const li = el("li"); li.append(el("b", "gang-tag", `[${r.tag}]`), el("span", "", `${r.name}${r.baseOwner ? " ⚑ base" : ""}${r.turfs ? ` · ${r.turfs} district${r.turfs > 1 ? "s" : ""}` : ""}`),
        el("b", "", `Base ${holdText(r.baseMs)} · Turf ${holdText(r.turfMs)}`));
      ol.append(li);
    }
    box.append(ol);
    if (list.length) {
      const t = el("p", "muted", "Districts: " + list.map((z) => `${z.zone} ${z.owner ? `[${z.owner}]` : "free"}`).join(" · "));
      box.append(t);
    }
    return box;
  }
  onFriend: (op: "add" | "accept" | "decline" | "remove" | "block" | "unblock", name: string) => void = () => {};
  onGang: (op: string, a?: string, b?: string) => void = () => {};
  onPm: (name: string) => void = () => {};
  nearby = (): string[] => [];
  onlineUrl = "";
  destinations: { name: string; x: number; y: number }[] = [];
  onNavigate: (point: {name:string;x:number;y:number} | null) => void = () => {};

  constructor() {
    const btn = document.createElement("button");
    btn.className = "menu-btn";
    btn.setAttribute("aria-label", "City phone"); btn.title = "City phone"; btn.textContent = "📱";
    btn.addEventListener("click", () => this.toggle());
    document.getElementById("hud")!.append(btn);

    this.root = document.createElement("div");
    this.root.className = "menu";
    this.root.innerHTML = `
      <div class="menu-win">
        <div class="menu-title"></div>
        <button class="menu-close" aria-label="Close"></button>
        <div class="menu-tabs">
          ${(["home", "bag", "fight", "people", "trophy", "gear"] as Tab[]).map((t) => `<button data-tab="${t}" class="wtab wtab-${t}" aria-label="${t}">${t === "home" ? "⌂" : ""}</button>`).join("")}
        </div>
        <div class="menu-body"></div>
      </div>`;
    document.body.append(this.root);   // above the touch controls layer
    this.body = this.root.querySelector(".menu-body")!;
    this.root.querySelector(".menu-close")!.addEventListener("click", () => this.toggle(false));
    this.root.addEventListener("click", (e) => { if (e.target === this.root) this.toggle(false); });
    this.root.querySelectorAll<HTMLButtonElement>(".menu-tabs button").forEach((b) =>
      b.addEventListener("click", () => this.show(b.dataset.tab as Tab)));
    window.addEventListener("keydown", (e) => {
      const typing = document.activeElement instanceof HTMLInputElement;
      if (typing) return;
      if (e.key === "Escape" && this.isOpen()) this.toggle(false);
      else if (e.key.toLowerCase() === "i" || e.key === "Tab") { e.preventDefault(); this.toggle(); }
    });
  }

  isOpen() { return this.root.classList.contains("open"); }

  private needAccount(ic: (n: string) => string) {
    if (this.social?.account) return false;
    this.body.innerHTML = `<div class="soon">${ic("lock")}<p class="muted">Friends and gangs are saved on your account.<br>Log out and press <b>Register</b> to create one (it's free).</p></div>`;
    return true;
  }

  private inputRow(placeholder: string, button: string, onSubmit: (v: string) => void, max = 16) {
    const row = el("form", "soc-add");
    const input = el("input") as HTMLInputElement;
    input.placeholder = placeholder; input.maxLength = max;
    const b = el("button", "ui-btn small yellow", button) as HTMLButtonElement;
    b.type = "submit";
    row.append(input, b);
    row.addEventListener("submit", (e) => { e.preventDefault(); const v = input.value.trim(); if (v) { onSubmit(v); input.value = ""; } });
    return row;
  }

  private renderFriends(ic: (n: string) => string) {
    if (this.needAccount(ic)) return;
    const s = this.social!;
    this.body.innerHTML = "";
    this.body.append(this.inputRow("Add friend by name", "Add", (v) => this.onFriend("add", v)));
    const incoming = s.friends.filter((f) => f.status === "incoming");
    if (incoming.length) {
      this.body.append(el("p", "soc-h", "Friend requests"));
      for (const f of incoming) {
        const li = el("div", "soc-row");
        li.append(el("span", "soc-name", f.name));
        const ok = el("button", "sbtn ok", "Accept"), no = el("button", "sbtn", "Decline");
        ok.addEventListener("click", () => this.onFriend("accept", f.name));
        no.addEventListener("click", () => this.onFriend("decline", f.name));
        li.append(ok, no);
        this.body.append(li);
      }
    }
    const friends = s.friends.filter((f) => f.status !== "incoming");
    this.body.append(el("p", "soc-h", `Friends (${friends.filter((f) => f.status === "friend").length})`));
    if (!friends.length) this.body.append(el("p", "muted", "No friends yet. Add someone by name."));
    for (const f of friends) {
      const li = el("div", "soc-row");
      const dot = el("i", "dot" + (f.online ? " on" : ""));
      li.append(dot, el("span", "soc-name", f.name));
      if (f.status === "outgoing") li.append(el("span", "muted", "pending"));
      else if (f.online) { const pm = el("button", "sbtn ok", "Message"); pm.addEventListener("click", () => { this.toggle(false); this.onPm(f.name); }); li.append(pm); }
      const rm = el("button", "sbtn", f.status === "outgoing" ? "Cancel" : "Remove");
      rm.addEventListener("click", () => this.onFriend("remove", f.name));
      const bl = el("button", "sbtn red", "Block");
      bl.addEventListener("click", () => { if (confirm(`Block ${f.name}?`)) this.onFriend("block", f.name); });
      li.append(rm, bl);
      this.body.append(li);
    }
    const near = this.nearby();
    if (near.length) {
      this.body.append(el("p", "soc-h", "Players near you"));
      for (const n of near) {
        const li = el("div", "soc-row");
        li.append(el("span", "soc-name", n));
        if (!s.friends.some((f) => f.name === n)) { const add = el("button", "sbtn ok", "Add friend"); add.addEventListener("click", () => this.onFriend("add", n)); li.append(add); }
        this.body.append(li);
      }
    }
    if (s.blocked.length) {
      this.body.append(el("p", "soc-h", "Blocked"));
      for (const n of s.blocked) {
        const li = el("div", "soc-row");
        li.append(el("span", "soc-name", n));
        const ub = el("button", "sbtn", "Unblock"); ub.addEventListener("click", () => this.onFriend("unblock", n));
        li.append(ub); this.body.append(li);
      }
    }
  }

  private renderGang(ic: (n: string) => string) {
    if (this.needAccount(ic)) return;
    const s = this.social!;
    this.body.innerHTML = "";
    if (s.invite) {
      const box = el("div", "soc-invite");
      box.append(el("span", "", `${s.invite.from} invited you to [${s.invite.tag}] ${s.invite.gang}`));
      const ok = el("button", "sbtn ok", "Join"), no = el("button", "sbtn", "Decline");
      ok.addEventListener("click", () => this.onGang("accept"));
      no.addEventListener("click", () => this.onGang("decline"));
      box.append(ok, no);
      this.body.append(box);
    }
    const g = s.gang;
    if (!g) {
      this.body.append(el("p", "big", "Create your own gang"));
      const f = el("form", "gang-create");
      const name = el("input") as HTMLInputElement; name.placeholder = "Gang name (3-16)"; name.maxLength = 16;
      const tag = el("input") as HTMLInputElement; tag.placeholder = "TAG"; tag.maxLength = 4; tag.className = "tag-in";
      tag.addEventListener("input", () => { tag.value = tag.value.toUpperCase().replace(/[^A-Z0-9]/g, ""); });
      const b = el("button", "ui-btn small yellow", `Create · $${GANG_PRICE}`) as HTMLButtonElement; b.type = "submit";
      f.append(name, tag, b);
      f.addEventListener("submit", (e) => { e.preventDefault(); this.onGang("create", name.value.trim(), tag.value.trim()); });
      this.body.append(f);
      this.body.append(el("p", "muted", "Your tag appears before your name. You can invite up to 29 members and chat in the Gang tab of the chat."));
      return;
    }
    const head = el("div", "gang-head");
    head.append(el("b", "gang-tag", `[${g.tag}]`), el("span", "gang-name", g.name), el("span", "gang-rank", g.rank));
    this.body.append(head);
    const canInvite = g.rank === "leader" || g.rank === "officer";
    if (canInvite) this.body.append(this.inputRow("Invite player (online)", "Invite", (v) => this.onGang("invite", v)));
    this.body.append(el("p", "soc-h", `Members (${g.members.length})`));
    for (const m of g.members) {
      const li = el("div", "soc-row");
      li.append(el("i", "dot" + (m.online ? " on" : "")), el("span", "soc-name", m.name), el("span", "rank r-" + m.rank, m.rank));
      const me = m.rank === g.rank && m.name === (this.selfName?.() ?? "");
      if (!me) {
        if (g.rank === "leader" && m.rank !== "leader") {
          const up = el("button", "sbtn ok", m.rank === "officer" ? "Make leader" : "Promote");
          up.addEventListener("click", () => { if (m.rank !== "officer" || confirm(`Give leadership to ${m.name}?`)) this.onGang("promote", m.name); });
          li.append(up);
          if (m.rank === "officer") { const dn = el("button", "sbtn", "Demote"); dn.addEventListener("click", () => this.onGang("demote", m.name)); li.append(dn); }
        }
        if ((g.rank === "leader" && m.rank !== "leader") || (g.rank === "officer" && m.rank === "member")) {
          const k = el("button", "sbtn red", "Kick"); k.addEventListener("click", () => { if (confirm(`Kick ${m.name}?`)) this.onGang("kick", m.name); }); li.append(k);
        }
      }
      this.body.append(li);
    }
    const leave = el("button", "ui-btn red", g.rank === "leader" && g.members.length === 1 ? "Leave (deletes gang)" : "Leave gang");
    leave.addEventListener("click", () => { if (confirm("Leave the gang?")) this.onGang("leave"); });
    this.body.append(leave);
    if (g.rank === "leader" && g.members.length > 1) {
      const d = el("button", "ui-btn", "Disband");
      d.addEventListener("click", () => { if (confirm(`Disband [${g.tag}] ${g.name} for everyone?`)) this.onGang("disband"); });
      this.body.append(d);
    }
    this.body.append(this.holdsBlock(ic));
  }
  selfName?: () => string;
  /** re-render the current tab (e.g. after the inventory changed) */
  refresh() { if (this.isOpen() && (this.tab === "bag" || this.tab === "contracts")) this.show(this.tab); }
  /** social data changed: re-render friends / gang tabs if visible */
  setSocial(s: SocialState) {
    this.social = s;
    if (this.isOpen() && (this.tab === "people" || this.tab === "fight")) this.show(this.tab);
  }
  open(tab: Tab) { this.tab = tab; this.toggle(true); }

  toggle(open = !this.isOpen()) {
    this.root.classList.toggle("open", open);
    if (open) this.show(this.tab);
    this.onOpenChange(open);
  }

  private show(t: Tab) {
    this.tab = t;
    this.root.querySelectorAll<HTMLButtonElement>(".menu-tabs button").forEach((b) => b.classList.toggle("on", b.dataset.tab === t));
    const title = { contracts: "Daily contracts", gps: "City GPS", garage: "My garage", market: "Player market", house: "My home", home: "City phone", bag: "Backpack", fight: "Gang", people: "Friends", trophy: "Leaderboard", gear: "Settings", news: "What's new" }[t];
    const ticon = { contracts: "trophy", gps: "friends", garage: "bag", market: "bag", house: "house", home: "friends", bag: "bag", fight: "gang", people: "friends", trophy: "trophy", gear: "gear", news: "gift" }[t];
    const ic = (n: string) => `<img class="ic" src="assets/ui/icon_${n}.png" alt="" />`;
    this.root.querySelector(".menu-title")!.innerHTML = `${ic(ticon)}<span>${title}</span>`;
    if (t === "home") {
      this.body.innerHTML = "";
      const grid = el("div", "phone-apps");
      for (const [tab, icon, name] of [["people", "friends", "Friends"], ["fight", "gang", "Gang & base"], ["bag", "bag", "Backpack"], ["trophy", "trophy", "Rankings"], ["gear", "gear", "Settings"]] as const) {
        const app = el("button", "phone-app"); app.innerHTML = `${ic(icon)}<span>${name}</span>`;
        app.addEventListener("click", () => this.show(tab)); grid.append(app);
      }
      const contracts=el("button","phone-app","Daily contracts");contracts.onclick=()=>this.show("contracts");grid.append(contracts);
      const prof=el("button","phone-app"); prof.innerHTML=`${ic("star")}<span>My profile</span>`; prof.onclick=()=>{ this.toggle(false); this.onProfile(); }; grid.insertBefore(prof, grid.firstChild);
      const house=el("button","phone-app"); house.innerHTML=`${ic("house")}<span>My home</span>`; house.onclick=()=>this.show("house"); grid.append(house);
      const garage=el("button","phone-app"); garage.innerHTML=`${ic("bag")}<span>Garage</span>`; garage.onclick=()=>this.show("garage"); grid.append(garage);
      const mk=el("button","phone-app"); mk.innerHTML=`${ic("gift")}<span>Market</span>`; mk.onclick=()=>{ this.onMarket({ op: "refresh" }); this.show("market"); }; grid.append(mk);
      const gps=el("button","phone-app","City GPS"); gps.onclick=()=>this.show("gps");grid.append(gps);
      const nw=el("button","phone-app"); nw.innerHTML=`${ic("gift")}<span>News${this.newsSeen()===LATEST_NEWS?"":" · NEW"}</span>`; nw.onclick=()=>this.show("news"); grid.insertBefore(nw, grid.children[1] ?? null);
      const daily=el("button","phone-app","Daily reward · streak"); daily.onclick=()=>this.onDaily(); grid.append(daily);
      const out=el("button","phone-app logout-app"); out.innerHTML=`${ic("gear")}<span>Log out</span>`;
      out.onclick=()=>{ if (confirm("Log out of this account on this device?")) this.onLogout(); }; grid.append(out);
      this.body.append(grid, el("p", "muted", "Meet players, join a gang and capture the city base."));
    } else if (t === "news") {
      this.body.replaceChildren();
      try { localStorage.setItem("urban.news", LATEST_NEWS); } catch { /* ignore */ }
      for (const n of NEWS) {
        const card = el("div", "news-card"), ul = el("ul");
        for (const line of n.items) ul.append(el("li", "", line));
        card.append(el("small", "muted", n.date), el("b", "", n.title), ul); this.body.append(card);
      }
    } else if (t === "market") {
      this.renderMarket();
    } else if (t === "garage") {
      this.body.replaceChildren();
      const st = this.carState(), inv = this.inv();
      const owned = CAR_MODELS.filter((m) => (inv[`car_${m.id}`] ?? 0) > 0);
      this.body.append(el("p", "muted", "Your cars live in the garage. Take one out on the street, walk up to it and press the hand button to get in. Friends can ride along as passengers."));
      if (st.role) { const x = el("button", "ui-btn red", "Get out of the car"); x.onclick = () => { this.onCar("exit"); this.toggle(false); }; this.body.append(x); }
      if (!owned.length) this.body.append(el("p", "house-intro", "You have no cars yet. Visit the Car Dealership (harbor front)."));
      for (const m of owned) {
        const row = el("div", "shop-row car-row"), pic = el("div", "car-pic");
        void carArt(m.id).then((c) => { c.className = "car-canvas"; pic.append(c.cloneNode(false) as HTMLCanvasElement); const cc = pic.lastChild as HTMLCanvasElement; cc.getContext("2d")!.drawImage(c, 0, 0); });
        const info = el("div", "shop-info"); info.append(el("b", "", m.name), el("span", "muted", `Top speed ${Math.round(m.speed / 4)} km/h · ${m.hp} HP`));
        const out = st.active === m.id;
        const b = el("button", "ui-btn small " + (out ? "" : "yellow"), out ? "Park it" : "Take out");
        b.onclick = () => { this.onCar(out ? "park" : "take", m.id); if (!out) this.toggle(false); };
        row.append(pic, info, b); this.body.append(row);
      }
    } else if (t === "house") {
      renderHome(this.body, this.homeCtx());
    } else if(t === "contracts") {
      this.body.replaceChildren(el("p","muted","Progress is saved on your account. Resets daily at 00:00 UTC."));
      if(!this.social?.account){this.body.append(el("p","muted","Register an account to earn and keep contract rewards."));return;}
      for(const contract of CONTRACTS){
        const status=contractStatus(this.inv(),contract.id);
        const card=el("div","contract-card");
        card.append(el("b","",contract.title),el("p","muted",contract.description),el("p","",`${status.progress}/${contract.target} · $${contract.reward}`));
        const claim=el("button","ui-btn",status.claimed?"Claimed":status.progress>=contract.target?"Claim reward":"In progress") as HTMLButtonElement;
        claim.disabled=status.claimed || status.progress<contract.target;claim.onclick=()=>this.onContract(contract.id);card.append(claim);this.body.append(card);
      }
    } else if (t === "gps") {
      this.body.replaceChildren(el("p","muted","Choose a destination. The minimap marks its entrance."));
      for(const point of this.destinations){
        const b=el("button","gps-destination",point.name);
        b.onclick=()=>{this.onNavigate(point);this.toggle(false);};this.body.append(b);
      }
      const clear=el("button","gps-destination","Clear destination");clear.onclick=()=>{this.onNavigate(null);this.toggle(false);};this.body.append(clear);
    } else if (t === "bag") {
      this.body.innerHTML = `
        <div class="bag-money">${ic("cash")} $ <b></b></div>
        <div class="slots"></div>
        <div class="bag-weapons"></div>
        <p class="muted bag-hint"></p>`;
      this.body.querySelector(".bag-money b")!.textContent = this.money().toLocaleString("en-US");
      const items = Object.entries(this.inv()).filter(([id, n]) => n > 0 && ITEMS[id]);
      const grid = this.body.querySelector(".slots")!;
      for (let i = 0; i < 16; i++) {
        const el = document.createElement(items[i] ? "button" : "div");
        el.className = "slot" + (i >= BAG_SLOTS ? " locked" : "") + (items[i] ? " item" : "");
        if (items[i]) {
          const [id, n] = items[i], def = ITEMS[id];
          el.innerHTML = `<img src="assets/${def.icon}" alt="" /><i>${n}</i>`;
          el.title = `${def.name} - ${def.desc} (tap to use)`;
          el.addEventListener("click", () => this.onUse(id));
        }
        grid.append(el);
      }
      const wbox = this.body.querySelector(".bag-weapons")!, wp = this.weapons();
      const wl = document.createElement("b"); wl.textContent = "Weapons"; wbox.append(wl);
      for (const id of wp.owned) {
        if (id === "fists") continue;
        const wb = document.createElement("button"); wb.className = "slot item weapon-slot" + (id === wp.equipped ? " on" : "");
        wb.innerHTML = `<img src="assets/weapons/${id}_icon.png" alt="" />`; wb.title = (id === wp.equipped ? "In hand: " : "Tap to equip: ") + (WEAPONS[id]?.name ?? id);
        wb.addEventListener("click", () => this.onEquip(id === wp.equipped ? "fists" : id)); wbox.append(wb);
      }
      this.body.querySelector(".bag-hint")!.textContent = items.length
        ? "Tap an item to use it."
        : "Your backpack is empty. Buy food at the cafe, restaurant or hospital. Earn money collecting trash or delivering pizza.";
    } else if (t === "fight") {
      this.renderGang(ic);
    } else if (t === "people") {
      this.renderFriends(ic);
    } else if (t === "controls" as Tab) {
      this.body.innerHTML = `
        <table class="keys">
          <tr><td>${ic("map")}Move</td><td><kbd>WASD</kbd> / arrows · joystick</td></tr>
          <tr><td>${ic("energy")}Run</td><td><kbd>Shift</kbd> · shoe button</td></tr>
          <tr><td>${ic("star")}Punch</td><td><kbd>Space</kbd> · fist button</td></tr>
          <tr><td>${ic("house")}Enter doors</td><td><kbd>E</kbd> · hand button</td></tr>
          <tr><td>${ic("bench")}Sit</td><td>Interact next to a bench</td></tr>
          <tr><td>${ic("bell")}Chat</td><td><kbd>Enter</kbd> · chat button</td></tr>
          <tr><td>${ic("gift")}Emotes</td><td><kbd>1</kbd>–<kbd>8</kbd> · heart button</td></tr>
          <tr><td>${ic("bag")}Menu</td><td><kbd>I</kbd> / <kbd>Tab</kbd> · phone button</td></tr>
        </table>
        <p class="muted">Fighting is disabled in safe zones (plaza, civic center).</p>`;
    } else if (t === "nearby" as Tab) {
      const near = this.nearby();
      this.body.innerHTML = `<p class="big">${ic("city")}<b class="online">…</b> players online</p>
        <p class="muted">Nearby:</p><ul class="people"></ul>`;
      const ul = this.body.querySelector("ul")!;
      if (!near.length) ul.innerHTML = `<li class="muted">Nobody around you right now.</li>`;
      for (const n of near) { const li = document.createElement("li"); li.innerHTML = ic("user"); li.append(n); ul.append(li); }
      fetch(this.onlineUrl).then((r) => r.json()).then((d) => {
        const el = this.body.querySelector(".online"); if (el) el.textContent = String(d.players);
      }).catch(() => { const el = this.body.querySelector(".online"); if (el) el.textContent = "?"; });
    } else if (t === "trophy") {
      this.body.innerHTML = `<p class="big">${ic("trophy")}Richest players</p><ol class="lb"><li class="muted">Loading...</li></ol>
        <p class="muted">Registered accounts only. Guests are not saved.</p>`;
      this.body.prepend(this.holdsBlock(ic));
      fetch(this.leaderboardUrl).then((r) => r.json()).then((d: { rich: { name: string; money: number }[]; gangs?: { name: string; tag: string; members: number }[] }) => {
        const ol = this.body.querySelector(".lb"); if (!ol) return;
        ol.innerHTML = d.rich.length ? "" : `<li class="muted">No accounts yet.</li>`;
        d.rich.forEach((r, i) => {
          const li = document.createElement("li");
          li.innerHTML = `${ic(i === 0 ? "trophy" : i < 3 ? "star" : "user")}<span></span><b>$${r.money.toLocaleString("en-US")}</b>`;
          li.querySelector("span")!.textContent = r.name;
          ol.append(li);
        });
        if (d.gangs?.length) {
          const h = el("p", "big"); h.innerHTML = `${ic("gang")}Biggest gangs`;
          const gl = el("ol", "lb");
          for (const g of d.gangs) {
            const li = el("li");
            li.append(el("b", "gang-tag", `[${g.tag}]`), el("span", "", g.name), el("b", "", `${g.members} members`));
            gl.append(li);
          }
          ol.after(h, gl);
        }
      }).catch(() => { const ol = this.body.querySelector(".lb"); if (ol) ol.innerHTML = `<li class="muted">Offline.</li>`; });
    } else {
      const row = (k: keyof Settings, label: string, icon: string) =>
        `<label class="set"><span>${ic(icon)}${label}</span><input type="checkbox" data-k="${k}" ${this.settings[k] ? "checked" : ""}/><i></i></label>`;
      this.body.innerHTML = `${row("names", "Show player names", "user")}${row("minimap", "Show minimap", "map")}${row("chat", "Show chat", "bell")}${row("night", "Day / night lighting", "lamp")}${row("sound", "Sound effects & ambience", "bell")}
        <details class="controls"><summary>${ic("energy")}Controls</summary>
        <table class="keys">
          <tr><td>Move</td><td><kbd>WASD</kbd> / arrows · joystick</td></tr>
          <tr><td>Run</td><td><kbd>Shift</kbd> · shoe</td></tr>
          <tr><td>Punch</td><td><kbd>Space</kbd> · fist</td></tr>
          <tr><td>Interact</td><td><kbd>E</kbd> · hand</td></tr>
          <tr><td>Sit</td><td><kbd>E</kbd> near a bench</td></tr>
          <tr><td>Chat</td><td><kbd>Enter</kbd> · chat button</td></tr>
          <tr><td>Emotes</td><td><kbd>1</kbd>–<kbd>8</kbd> · heart</td></tr>
          <tr><td>Menu</td><td><kbd>I</kbd> / <kbd>Tab</kbd> · phone</td></tr>
          <tr><td>Private msg</td><td><kbd>@name message</kbd> in the Private tab</td></tr>
        </table></details>
        <p class="muted ver">Urban City · build ${__BUILD__}</p>
        <button class="ui-btn yellow howto">${ic("missions")}How to play</button>
        <button class="ui-btn red logout">${ic("logout")}Log out</button>`;
      this.body.querySelectorAll<HTMLInputElement>("input[data-k]").forEach((c) => c.addEventListener("change", () => {
        this.settings = { ...this.settings, [c.dataset.k!]: c.checked };
        try { localStorage.setItem(KEY, JSON.stringify(this.settings)); } catch { /* ignore */ }
        this.onSettings(this.settings);
      }));
      this.body.querySelector(".logout")!.addEventListener("click", () => this.onLogout());
      this.body.querySelector(".howto")!.addEventListener("click", () => { this.toggle(false); showHelp(); });
    }
  }
}
