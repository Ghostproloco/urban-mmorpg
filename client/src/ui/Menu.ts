import { showHelp } from "./Help";
import { type HomeParty, marketSellable, RIDES, RIDE_COLORS, RIDE_PAINT_PRICE, rideColorOf, PET_BY_ID, PET_TRICKS, PET_TRICK_NAMES, PET_HAPPY_MS, petHappy, WEEKLY_CATS, WEEKLY_PRIZES, type WeeklyBoard, MEDALS, earnedMedals, medalEarned, CAR_MODELS, LATEST_NEWS, LEVEL_MAX, NEWS, SKILLS, SKILL_MAX, levelOfInv, skillLevel, skillPoints, xpForLevel, xpOf, holdText, type MarketListing, type GangRank, type TurfInfo, CONTRACTS, contractStatus, WEAPONS, BAG_SLOTS, GANG_PRICE, ITEMS, type ServerMsg } from "@urban/shared";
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
import { LANGS, getLang, setLang, type Lang } from "../i18n";

// Game menu window (skinned with raw/ui_windows.png): bag, controls, players, leaderboard, settings.

export interface Settings { names: boolean; minimap: boolean; chat: boolean; night: boolean; sound: boolean; padSize: number; padOpacity: number; lefty: boolean }
type Tab = "rides" | "pet" | "weekly" | "medals" | "contracts" | "gps" | "garage" | "market" | "house" | "home" | "bag" | "fight" | "people" | "trophy" | "gear" | "news" | "account" | "about" | "nearby" | "skills";

const KEY = "urban.settings";
const DEFAULTS: Settings = { names: true, minimap: true, chat: true, night: true, sound: true, padSize: 1, padOpacity: 1, lefty: false };

/** touch controls: size (0 small, 1 normal, 2 large), opacity (0 faint .. 2 solid) and left-handed layout */
export function applyTouchPrefs(s: Settings) {
  const r = document.documentElement.style, size = [0.82, 1, 1.22][s.padSize] ?? 1, op = [0.45, 0.76, 1][s.padOpacity] ?? 0.76;
  r.setProperty("--pad-scale", String(size)); r.setProperty("--pad-opacity", String(op));
  document.body.classList.toggle("lefty", !!s.lefty);
}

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
  onDeleteAccount: (confirm: string) => void = () => {};
  onProfile: () => void = () => {};
  onDaily: () => void = () => {};
  onSelfie: () => void = () => {};
  onWear: (medal: string | null) => void = () => {};
  weekly: WeeklyBoard | null = null;
  /** the pet you have out (PETS id) */
  petOut: () => string | undefined = () => undefined;
  onPet: (op: "feed" | "trick", trick?: string) => void = () => {};
  onPaint: (ride: string, color: number) => void = () => {};
  parties: HomeParty[] = [];
  setParties(list: HomeParty[]) { this.parties = list; if (this.isOpen() && this.tab === "house") this.show("house"); }
  /** house parties: throw one, or go to somebody's (names are text, never HTML) */
  private partyBlock() {
    const ctx = this.homeCtx(), box = el("div", "party-box"), mine = this.parties.find((q) => q.plot === ctx.home?.plot);
    box.append(el("h4", "house-h", "Fiestas"));
    if (ctx.account && ctx.home) {
      if (mine) box.append(el("p", "pet-ok", `Tu fiesta: quedan ${Math.max(1, Math.ceil((mine.until - Date.now()) / 60_000))} min · ${mine.guests} invitado${mine.guests === 1 ? "" : "s"}`));
      else { const b = el("button", "ui-btn yellow", "Montar una fiesta en casa (15 min)"); b.onclick = () => { ctx.send({ t: "home", op: "party" }); this.toggle(false); }; box.append(b); }
    }
    const others = this.parties.filter((q) => q !== mine);
    if (!others.length && !mine) box.append(el("p", "muted", "Ahora no hay ninguna fiesta. Cuando alguien monte una, saldrá aquí y en el chat."));
    for (const q of others) {
      const row = el("div", "shop-row"), info = el("div", "shop-info");
      info.append(el("b", "", `Fiesta de ${q.host}`), el("span", "muted", `${q.guests} invitado${q.guests === 1 ? "" : "s"} · quedan ${Math.max(1, Math.ceil((q.until - Date.now()) / 60_000))} min`));
      const go = el("button", "ui-btn small yellow", "Ir") as HTMLButtonElement;
      go.disabled = !ctx.account; go.onclick = () => { ctx.send({ t: "home", op: "visit", name: q.host }); this.toggle(false); };
      row.append(info, go); box.append(row);
    }
    if (others.length && !ctx.account) box.append(el("p", "muted", "Crea una cuenta para ir a las fiestas."));
    return box;
  }
  setWeekly(b: WeeklyBoard) { this.weekly = b; if (this.isOpen() && this.tab === "weekly") this.show("weekly"); }
  onChat: () => void = () => {};
  isAdmin: () => boolean = () => false;
  onAdmin: () => void = () => {};
  /** garage: ask the server to take out / park / leave a car; state of my car */
  onCar: (op: "take" | "park" | "exit", id?: string) => void = () => {};
  carState: () => { active: string | null; role: "driver" | "passenger" | null } = () => ({ active: null, role: null });
  /** player market: messages to the server and the last list it sent */
  onMarket: (m: { op: "refresh" | "collect" | "list" | "buy" | "cancel"; item?: string; price?: number; id?: number; qty?: number }) => void = () => {};
  market: { listings: MarketListing[]; credit: number } = { listings: [], credit: 0 };
  setMarket(listings: MarketListing[], credit: number) { this.market = { listings, credit }; if (this.isOpen() && this.tab === "market") this.show("market"); }
  ownedWeapons: () => string[] = () => [];
  private renderMarket() {
    this.body.replaceChildren();
    if (!this.social?.account) this.body.append(el("p", "muted", "Register an account to buy and sell. Guests can only look."));
    this.body.append(el("p", "muted", "Vende armas, coches, peces y comida a otros jugadores al precio que quieras. El mercado se queda el 5 % de cada venta."));
    if (this.market.credit > 0) { const c = el("button", "ui-btn yellow", `Collect $${this.market.credit.toLocaleString("en-US")}`); c.onclick = () => this.onMarket({ op: "collect" }); this.body.append(c); }
    const inv = this.inv(), mine: { item: string; name: string; max?: number }[] = [];
    for (const id of this.ownedWeapons().filter((w) => w !== "fists" && w !== "knife")) mine.push({ item: `w:${id}`, name: WEAPONS[id]?.name ?? id });
    for (const m of CAR_MODELS) if ((inv[`car_${m.id}`] ?? 0) > 0) mine.push({ item: `c:${m.id}`, name: m.name });
    for (const [id, n] of Object.entries(inv)) if (n > 0 && marketSellable(id)) mine.push({ item: `i:${id}`, name: `${ITEMS[id].name} (tienes ${n})`, max: n });
    if (mine.length) {
      const f = el("form", "gang-create"), sel = el("select") as HTMLSelectElement, price = el("input") as HTMLInputElement, go = el("button", "ui-btn small yellow", "Vender");
      const qty = el("input", "market-qty") as HTMLInputElement;
      for (const o of mine) { const op = el("option", "", o.name) as HTMLOptionElement; op.value = o.item; sel.append(op); }
      price.type = "number"; price.min = "10"; price.placeholder = "Precio $"; price.inputMode = "numeric";
      qty.type = "number"; qty.min = "1"; qty.value = "1"; qty.inputMode = "numeric"; qty.setAttribute("aria-label", "Cantidad");
      const syncQty = () => { const o = mine.find((x) => x.item === sel.value); qty.hidden = !o?.max; qty.max = String(o?.max ?? 1); if (Number(qty.value) > (o?.max ?? 1)) qty.value = String(o?.max ?? 1); };
      sel.onchange = syncQty; syncQty();
      f.append(sel, qty, price, go);
      f.addEventListener("submit", (e) => { e.preventDefault(); const v = Number(price.value); if (v >= 10) { this.onMarket({ op: "list", item: sel.value, price: v, qty: qty.hidden ? undefined : Math.max(1, Math.floor(Number(qty.value) || 1)) }); price.value = ""; } });
      this.body.append(el("p", "big", "Put something on sale"), f);
    }
    this.body.append(el("p", "big", "On sale now"));
    if (!this.market.listings.length) this.body.append(el("p", "muted", "Nothing yet. Be the first!"));
    for (const l of this.market.listings) {
      const row = el("div", "shop-row"), info = el("div", "shop-info");
      if (l.kind === "item" && ITEMS[l.key]) { const pic = el("img", "market-pic") as HTMLImageElement; pic.src = `assets/${ITEMS[l.key].icon}`; pic.alt = ""; row.append(pic); }
      info.append(el("b", "", l.kind === "item" ? `${l.name} ×${l.qty ?? 1}` : `${l.kind === "car" ? "🚗" : "🔫"} ${l.name}`), el("span", "muted", `de ${l.seller}`));
      const b = el("button", "ui-btn small " + (l.mine ? "" : "yellow"), l.mine ? "Take back" : "$" + l.price.toLocaleString("en-US"));
      b.onclick = () => this.onMarket({ op: l.mine ? "cancel" : "buy", id: l.id }); row.append(info, b); this.body.append(row);
    }
  }
  /** level bar and the three skills; the server checks every point spent */
  onSkill: (id: string) => void = () => {};
  private renderSkills() {
    const inv = this.inv(), lvl = levelOfInv(inv), xp = xpOf(inv), pts = skillPoints(inv);
    const a = xpForLevel(lvl), b = lvl >= LEVEL_MAX ? a : xpForLevel(lvl + 1), pct = lvl >= LEVEL_MAX ? 100 : Math.round(((xp - a) / (b - a)) * 100);
    this.body.replaceChildren();
    const head = el("div", "skill-head");
    head.innerHTML = `<b class="skill-level">Nivel ${lvl}</b><span class="muted">${lvl >= LEVEL_MAX ? "Nivel máximo" : `${xp - a} / ${b - a} XP para el nivel ${lvl + 1}`}</span><div class="skill-bar"><i style="width:${pct}%"></i></div>`;
    this.body.append(head, el("p", pts ? "skill-points" : "muted", pts ? `Tienes ${pts} punto${pts > 1 ? "s" : ""} de habilidad` : "Subes de nivel luchando, conduciendo, haciendo misiones y ganando carreras. Cada nivel da un punto."));
    for (const s of SKILLS) {
      const l = skillLevel(inv, s.id), row = el("div", "skill-row"), info = el("div", "skill-info");
      const pips = Array.from({ length: SKILL_MAX }, (_, i) => `<u class="${i < l ? "on" : ""}"></u>`).join("");
      info.innerHTML = `<b>${s.name} <small>${l}/${SKILL_MAX}</small></b><span class="skill-pips">${pips}</span><span class="muted">${l ? s.desc(l) : s.per}</span>`;
      const plus = el("button", "ui-btn small yellow", "+") as HTMLButtonElement; plus.setAttribute("aria-label", `Subir ${s.name}`);
      plus.disabled = pts <= 0 || l >= SKILL_MAX; plus.onclick = () => this.onSkill(s.id);
      row.append(info, plus); this.body.append(row);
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
    if (!ranking.length) box.append(el("p", "muted", "Entra en una base desde el mapa. Ataca su caja fuerte: 50 HP, 1 por impacto. El último golpe la conquista para tu pandilla."));
    const ol = el("ol", "lb");
    for (const r of ranking) {
      const li = el("li"); li.append(el("b", "gang-tag", `[${r.tag}]`), el("span", "", `${r.name}${r.baseOwner ? " ⚑ base" : ""}${r.turfs ? ` · ${r.turfs} district${r.turfs > 1 ? "s" : ""}` : ""}`),
        el("b", "", `Base ${holdText(r.baseMs)} · Turf ${holdText(r.turfMs)}`));
      ol.append(li);
    }
    box.append(ol);
    if (list.length) {
      const t = el("p", "muted", "Districts: " + list.map((z) => `${z.zone} ${z.owner ? `[${z.owner}]` : "libre"} (${z.hp ?? 50}/50 HP)`).join(" · "));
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
    btn.setAttribute("aria-label", "City phone"); btn.title = "City phone"; btn.textContent = "CIUDAD";
    btn.addEventListener("click", () => this.isOpen() ? this.toggle(false) : this.open("home"));
    document.getElementById("hud")!.append(btn);

    this.root = document.createElement("div");
    this.root.className = "menu";
    this.root.innerHTML = `
      <div class="menu-win" role="dialog" aria-modal="true" aria-label="Móvil de Urban City">
        <div class="menu-title"></div>
        <button class="menu-close" aria-label="Close"></button>
        <div class="menu-tabs">
          ${(["home", "bag", "fight", "people", "trophy", "gear"] as Tab[]).map((t) => `<button data-tab="${t}" class="wtab wtab-${t}" aria-label="${t}">${t === "home" ? "⌂" : ""}</button>`).join("")}
        </div>
        <div class="menu-body"></div>
        <footer class="phone-footer city-footer"><button class="phone-back footer-back">Atrás</button><button class="phone-help footer-edit">Ayuda</button></footer>
      </div>`;
    document.body.append(this.root);   // above the touch controls layer
    this.body = this.root.querySelector(".menu-body")!;
    this.root.querySelector(".phone-back")!.addEventListener("click", () => this.tab === "home" ? this.toggle(false) : this.show("home"));
    this.root.querySelector(".phone-help")!.addEventListener("click", () => { this.toggle(false); showHelp(); });
    this.root.querySelector(".menu-close")!.addEventListener("click", () => this.toggle(false));
    this.root.addEventListener("click", (e) => { if (e.target === this.root) this.toggle(false); });
    this.root.querySelectorAll<HTMLButtonElement>(".menu-tabs button").forEach((b) =>
      b.addEventListener("click", () => this.show(b.dataset.tab as Tab)));
    window.addEventListener("keydown", (e) => {
      const typing = document.activeElement instanceof HTMLInputElement;
      if (typing || document.querySelector(".player-panel.open")) return;
      if (e.key === "Escape" && this.isOpen()) this.toggle(false);
      else if (e.key.toLowerCase() === "i" || (e.key === "Tab" && !this.isOpen())) { e.preventDefault(); this.isOpen() ? this.toggle(false) : this.open("home"); }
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
  private renderRides() {
    const inv = this.inv();
    this.body.replaceChildren(el("p", "muted", `Píntalo en Wheels & Boards (Skatepark) por $${RIDE_PAINT_PRICE}. Montado en el Skatepark, pulsa E para hacer trucos: encadénalos (menos de 3 s entre uno y otro) para multiplicar los puntos. Un combo de 3 o más trucos da dinero.`));
    this.body.append(el("p", "week-left", `Tu mejor combo: ${inv.skate_best ?? 0} puntos`));
    for (const r of RIDES) {
      if (!inv[`ride_${r.id}`]) continue;
      const box = el("div", "week-box"), cur = rideColorOf(inv, r.id);
      box.append(el("b", "", `${r.name} · ${RIDE_COLORS[cur].name}`));
      const row = el("div", "paint-row");
      RIDE_COLORS.forEach((c, i) => {
        const b = el("button", "paint-swatch" + (i === cur ? " on" : "")) as HTMLButtonElement;
        b.style.background = c.hex; b.title = c.name; b.setAttribute("aria-label", c.name);
        b.onclick = () => { if (i !== cur) this.onPaint(r.id, i); };
        row.append(b);
      });
      box.append(row); this.body.append(box);
    }
  }
  private renderPet() {
    const inv = this.inv(), pet = PET_BY_ID[this.petOut() ?? ""], happy = petHappy(inv);
    this.body.replaceChildren();
    if (!pet) { this.body.append(el("p", "muted", "Saca a tu mascota: úsala desde la mochila y te seguirá.")); return; }
    const left = happy ? Math.max(1, Math.round((inv.pet_fed * 60_000 + PET_HAPPY_MS - Date.now()) / 3_600_000)) : 0;
    const head = el("div", "pet-head"), pic = el("img", "pet-pic") as HTMLImageElement; pic.src = `assets/pets/${pet.id}_icon.png`; pic.alt = "";
    const info = el("div"); info.append(el("b", "", pet.name), el("p", happy ? "pet-ok" : "pet-hungry", happy ? `Contento · ${left} h más. Paseando encuentra monedas.` : "Tiene hambre. Dale de comer para que esté contento y busque monedas."));
    head.append(pic, info); this.body.append(head);
    const feed = el("button", "ui-btn pet-btn", `Dar de comer (${inv.petfood ?? 0})`) as HTMLButtonElement;
    feed.disabled = !(inv.petfood > 0); feed.onclick = () => this.onPet("feed");
    this.body.append(feed);
    if (!(inv.petfood > 0)) this.body.append(el("p", "muted", "Compra comida en el Pet Corner (Sunset Park) por $25."));
    this.body.append(el("p", "big", "Trucos"));
    const row = el("div", "pet-tricks");
    for (const tr of PET_TRICKS) { const b = el("button", "ui-btn pet-btn", PET_TRICK_NAMES[tr]) as HTMLButtonElement; b.onclick = () => this.onPet("trick", tr); row.append(b); }
    this.body.append(row);
  }
  /** this week's top five per category (names are text, never HTML) and last week's winners */
  private renderWeekly() {
    const b = this.weekly;
    this.body.replaceChildren(el("p", "muted", `Los tres primeros de cada récord ganan $${WEEKLY_PRIZES.join(", $")} el lunes. Solo cuentan las cuentas registradas.`));
    if (!b) { this.body.append(el("p", "muted", "Cargando…")); return; }
    const left = Math.max(0, b.ends - Date.now()), d = Math.floor(left / 86_400_000), h = Math.floor(left / 3_600_000) % 24;
    this.body.append(el("p", "week-left", `Termina en ${d ? `${d} d ` : ""}${h} h`));
    const list = (rows: { name: string; n: number }[], unit: string) => {
      const ol = el("ol", "lb week-lb");
      if (!rows.length) ol.append(el("li", "muted", "Nadie todavía. ¡Sé el primero!"));
      rows.forEach((r, i) => { const li = el("li", i < 3 ? `place${i + 1}` : ""); li.append(el("span", "", `${i + 1}. ${r.name}`), el("b", "", `${r.n} ${unit}`)); ol.append(li); });
      return ol;
    };
    const grid = el("div", "week-grid");
    for (const c of WEEKLY_CATS) { const box = el("div", "week-box"); box.append(el("b", "", c.name), list(b.boards[c.id] ?? [], c.unit)); grid.append(box); }
    this.body.append(grid);
    if (b.last) {
      this.body.append(el("p", "big", "Ganadores de la semana pasada"));
      const g2 = el("div", "week-grid");
      for (const c of WEEKLY_CATS) { const box = el("div", "week-box"); box.append(el("b", "", c.name), list(b.last[c.id] ?? [], c.unit)); g2.append(box); }
      this.body.append(g2);
    }
  }
  refresh() { if (this.isOpen() && (this.tab === "rides" || this.tab === "pet" || this.tab === "medals" || this.tab === "bag" || this.tab === "contracts" || this.tab === "skills" || this.tab === "home")) this.show(this.tab); }
  /** social data changed: re-render friends / gang tabs if visible */
  setSocial(s: SocialState) {
    this.social = s;
    if (this.isOpen() && (this.tab === "people" || this.tab === "fight")) this.show(this.tab);
  }
  open(tab: Tab) { this.tab = tab; this.toggle(true); }

  toggle(open = !this.isOpen()) {
    this.root.classList.toggle("open", open);
    document.body.classList.toggle("phone-open", open);
    if (open) this.show(this.tab);
    this.onOpenChange(open);
  }

  private show(t: Tab) {
    this.tab = t;
    this.root.dataset.tab = t;
    this.root.querySelectorAll<HTMLButtonElement>(".menu-tabs button").forEach((b) => b.classList.toggle("on", b.dataset.tab === t));
    const title = { rides: "Bici y monopatín", pet: "Mascota", weekly: "Récords de la semana", medals: "Logros", contracts: "Misiones", gps: "Mapa", garage: "Garaje", market: "Mercado", house: "Vivienda", home: "URBAN / CENTRAL", bag: "Inventario", fight: "Pandillas", people: "Amigos", trophy: "Récords", gear: "Configuración", news: "Noticias", account: "Cuenta", about: "Acerca de", nearby: "Ciudadanos", skills: "Nivel y habilidades" }[t];
    const ticon = { rides: "skateboard", pet: "paw", weekly: "trophy", medals: "diamond", contracts: "missions", gps: "map", garage: "key", market: "shop", house: "house", home: "city", bag: "bag", fight: "gang", people: "friends", trophy: "trophy", gear: "gear", news: "bell", account: "lock", about: "city", nearby: "user", skills: "star" }[t];
    const ic = (n: string) => `<img class="ic" src="assets/ui/icon_${n}.png" alt="" />`;
    this.root.querySelector(".menu-title")!.innerHTML = `${ic(ticon)}<span>${title}</span>`;
    if (t === "home") {
      this.body.replaceChildren();
      const grid = el("div", "phone-apps");
      const app = (id: string, icon: string, name: string, action: () => void) => {
        const button = el("button", "phone-app"); button.dataset.app = id;
        const frame = el("span", "phone-app-icon");
        frame.innerHTML = ic(icon);
        button.append(frame, el("span", "phone-app-label", name));
        button.addEventListener("click", action); grid.append(button);
      };
      app("skills", "star", `Nivel ${levelOfInv(this.inv())}${skillPoints(this.inv()) ? " · +" + skillPoints(this.inv()) : ""}`, () => this.show("skills"));
      app("account", "lock", "Cuenta", () => this.show("account"));
      app("news", "bell", this.newsSeen() === LATEST_NEWS ? "Noticias" : "Noticias · NUEVO", () => this.show("news"));
      app("market", "shop", "Mercado", () => { this.onMarket({ op: "refresh" }); this.show("market"); });
      if (RIDES.some((r) => this.inv()[`ride_${r.id}`])) app("rides", "skateboard", "Bici y monopatín", () => this.show("rides"));
      if (Object.keys(this.inv()).some((k) => k.startsWith("pet_") && PET_BY_ID[k.slice(4)])) app("pet", "paw", "Mascota", () => this.show("pet"));
      app("weekly", "trophy", "Récords de la semana", () => this.show("weekly"));
      app("medals", "diamond", `Logros · ${earnedMedals(this.inv()).length}/${MEDALS.length}`, () => this.show("medals"));
      app("selfie", "camera", "Selfie", () => { this.toggle(false); this.onSelfie(); });
      app("daily", "gift", "Recompensa", () => this.onDaily());
      app("bag", "bag", "Inventario", () => this.show("bag"));
      app("guide", "cap", "Guía", () => { this.toggle(false); showHelp(); });
      app("house", "house", "Vivienda", () => this.show("house"));
      app("gear", "gear", "Configuración", () => this.show("gear"));
      app("people", "friends", "Amigos", () => this.show("people"));
      app("fight", "gang", "Pandillas", () => this.show("fight"));
      app("trophy", "trophy", "Récords", () => this.show("trophy"));
      app("pm", "user", "Mensajes", () => { this.toggle(false); this.onChat(); });
      app("gps", "map", "Mapa", () => this.show("gps"));
      app("about", "city", "Acerca de", () => this.show("about"));
      app("profile", "shirt", "Mi perfil", () => { this.toggle(false); this.onProfile(); });
      app("garage", "key", "Garaje", () => this.show("garage"));
      app("contracts", "missions", "Misiones", () => this.show("contracts"));
      app("nearby", "user", "Ciudadanos", () => this.show("nearby"));
      this.body.append(grid);
    } else if (t === "account") {
      this.body.replaceChildren(el("h3", "", this.social?.account ? "Cuenta de ciudadano" : "Sesión de invitado"));
      this.body.append(el("p", "", this.selfName?.() ?? ""),
        el("p", "muted", this.social?.account ? "Tu progreso se guarda en tu cuenta." : "El progreso de invitado dura esta sesión. Sal y elige Register para crear una cuenta."));
      const logout = el("button", "ui-btn", "Cerrar sesión");
      logout.onclick = () => { if (confirm("¿Cerrar la sesión en este dispositivo?")) { this.toggle(false); this.onLogout(); } };
      this.body.append(logout);
      if (this.social?.account) {
        const del = el("button", "ui-btn red account-delete", "Borrar mi cuenta");
        del.onclick = () => {
          const name = this.selfName?.() ?? "";
          const typed = prompt(`Esto borra tu cuenta y TODO tu progreso (dinero, armas, casa, amigos, banda). No se puede deshacer.\n\nEscribe tu nombre (${name}) para confirmar:`);
          if (typed === null) return;
          if (typed.trim().toLowerCase() !== name.toLowerCase()) { alert("El nombre no coincide. No se ha borrado nada."); return; }
          this.toggle(false); this.onDeleteAccount(typed.trim());
        };
        this.body.append(del);
      }
      if (this.isAdmin()) {
        const admin = el("button", "ui-btn account-admin", "Administración");
        admin.onclick = () => { this.toggle(false); this.onAdmin(); }; this.body.append(admin);
      }
    } else if (t === "rides") {
      this.renderRides();
    } else if (t === "pet") {
      this.renderPet();
    } else if (t === "weekly") {
      this.renderWeekly();
    } else if (t === "medals") {
      const inv = this.inv(), worn = MEDALS[(inv.title_sel ?? 0) - 1]?.id;
      this.body.replaceChildren(el("p", "muted", "Gana medallas haciendo cosas por la ciudad. Las que tengas puedes llevarlas como título bajo tu nombre."));
      for (const md of MEDALS) {
        const have = medalEarned(md, inv), prog = Math.min(md.goal, md.progress(inv));
        const row = el("div", "medal-row" + (have ? " have" : ""));
        const icon = el("span", "medal-icon"); icon.innerHTML = ic(md.icon);
        const info = el("div", "medal-info");
        info.append(el("b", "", md.name), el("small", "muted", `${md.text} · ${prog}/${md.goal}`));
        const bar = el("div", "medal-bar"), fill = el("i"); fill.style.width = `${Math.round(prog / md.goal * 100)}%`; bar.append(fill); info.append(bar);
        row.append(icon, info);
        if (have) {
          const b = el("button", "medal-wear", worn === md.id ? "Quitar título" : "Usar título") as HTMLButtonElement;
          b.onclick = () => { this.onWear(worn === md.id ? null : md.id); };
          row.append(b);
        }
        this.body.append(row);
      }
    } else if (t === "skills") {
      this.renderSkills();
    } else if (t === "about") {
      this.body.replaceChildren(el("h3", "", "Urban City Online"),
        el("p", "", "Explora la ciudad, conoce a otros jugadores, trabaja, equipa tus armas y conquista distritos con tu pandilla."),
        el("p", "muted", `Versión ${__BUILD__}`));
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
      this.body.prepend(this.partyBlock());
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
        <label class="set"><span>${ic("user")}Idioma</span><select data-lang>${LANGS.map(([c, n]) => `<option value="${c}" ${c === getLang() ? "selected" : ""}>${n}</option>`).join("")}</select></label>
        <label class="set"><span>${ic("energy")}Tamaño de los botones</span><select data-pad="padSize">${["S", "M", "L"].map((n, i) => `<option value="${i}" ${this.settings.padSize === i ? "selected" : ""}>${n}</option>`).join("")}</select></label>
        <label class="set"><span>${ic("energy")}Transparencia de los botones</span><select data-pad="padOpacity">${["−", "·", "+"].map((n, i) => `<option value="${i}" ${this.settings.padOpacity === i ? "selected" : ""}>${n}</option>`).join("")}</select></label>
        <label class="set"><span>${ic("energy")}Modo zurdo (botones al revés)</span><input type="checkbox" data-k="lefty" ${this.settings.lefty ? "checked" : ""}/><i></i></label>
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
        <p class="muted ver">Urban City · build ${__BUILD__} · <a href="privacy.html" target="_blank" rel="noopener">Privacidad</a> · <a href="borrar-cuenta.html" target="_blank" rel="noopener">Borrar cuenta</a></p>
        <button class="ui-btn yellow howto">${ic("missions")}How to play</button>
        <button class="ui-btn red logout">${ic("logout")}Log out</button>`;
      this.body.querySelectorAll<HTMLInputElement>("input[data-k]").forEach((c) => c.addEventListener("change", () => {
        this.settings = { ...this.settings, [c.dataset.k!]: c.checked };
        try { localStorage.setItem(KEY, JSON.stringify(this.settings)); } catch { /* ignore */ }
        applyTouchPrefs(this.settings);
        this.onSettings(this.settings);
      }));
      this.body.querySelectorAll<HTMLSelectElement>("select[data-pad]").forEach((c) => c.addEventListener("change", () => {
        this.settings = { ...this.settings, [c.dataset.pad!]: Number(c.value) };
        try { localStorage.setItem(KEY, JSON.stringify(this.settings)); } catch { /* ignore */ }
        applyTouchPrefs(this.settings);
      }));
      this.body.querySelector<HTMLSelectElement>("select[data-lang]")!.addEventListener("change", (e) => setLang((e.target as HTMLSelectElement).value as Lang));
      this.body.querySelector(".logout")!.addEventListener("click", () => this.onLogout());
      this.body.querySelector(".howto")!.addEventListener("click", () => { this.toggle(false); showHelp(); });
    }
  }
}
