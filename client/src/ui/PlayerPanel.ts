import { WEAPONS, type PlayerProfile, type ServerMsg } from "@urban/shared";

/** Player card. All text from players is inserted as textContent. */
export class PlayerPanel {
  private backdrop = document.createElement("div");
  private content = document.createElement("div");
  private title = document.createElement("h2");
  private mode: "profile" | "arsenal" = "profile";
  private profile: PlayerProfile | null = null;
  private arsenal: Extract<ServerMsg, { t: "arsenal" }> | null = null;
  money = () => 0;
  onWeapon: (op: "buy" | "equip" | "reload", id?: string) => void = () => {};
  onOpenChange: (open: boolean) => void = () => {};
  onFriend: (name: string) => void = () => {};
  onMessage: (name: string) => void = () => {};

  constructor() {
    this.backdrop.className = "player-panel";
    this.backdrop.innerHTML = '<div class="player-card" role="dialog" aria-modal="true"><div class="player-card-top"></div><div class="player-card-content"></div></div>';
    const top = this.backdrop.querySelector(".player-card-top")!;
    const close = document.createElement("button"); close.textContent = "✕"; close.className = "player-close"; close.setAttribute("aria-label", "Close");
    top.append(this.title, close);
    this.content = this.backdrop.querySelector(".player-card-content")!;
    close.addEventListener("click", () => this.close());
    this.backdrop.addEventListener("click", (e) => { if (e.target === this.backdrop) this.close(); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && this.isOpen()) this.close(); });
    document.body.append(this.backdrop);
  }

  isOpen() { return this.backdrop.classList.contains("open"); }
  close() { this.backdrop.classList.remove("open"); this.onOpenChange(false); }
  showProfile(p: PlayerProfile) { this.profile = p; this.mode = "profile"; this.render(); this.backdrop.classList.add("open"); this.onOpenChange(true); }

  showArsenal() { this.mode = "arsenal"; this.render(); this.backdrop.classList.add("open"); this.onOpenChange(true); }
  setArsenal(a: Extract<ServerMsg, { t: "arsenal" }>) { this.arsenal = a; if (this.mode === "arsenal" && this.isOpen()) this.render(); }
  /** the wallet changed: refresh affordability in the arsenal */
  refresh() { if (this.mode === "arsenal" && this.isOpen()) this.render(); }

  private button(text: string, action: () => void, className = "") {
    const b = document.createElement("button"); b.className = "panel-action " + className; b.textContent = text;
    b.addEventListener("click", action); return b;
  }
  private stat(label: string, value: string) {
    const box = document.createElement("div"); box.className = "profile-stat";
    const n = document.createElement("strong"); n.textContent = value;
    const l = document.createElement("span"); l.textContent = label;
    box.append(n, l); return box;
  }
  private render() {
    this.content.replaceChildren();
    if (this.mode === "arsenal") return this.renderArsenal();
    this.title.textContent = "PLAYER PROFILE";
    const p = this.profile; if (!p) return;
    const hero = document.createElement("div"); hero.className = "profile-hero";
    const avatar = document.createElement("div"); avatar.className = "profile-avatar";
    avatar.setAttribute("role", "img"); avatar.setAttribute("aria-label", "Player avatar");
    avatar.style.backgroundImage = `url("assets/characters/head_${encodeURIComponent(p.look.head)}.png")`;
    const info = document.createElement("div");
    const name = document.createElement("h3"); name.textContent = p.name;
    const subtitle = document.createElement("p"); subtitle.textContent = `${p.tag ? `[${p.tag}] · ` : ""}${p.guest ? "Guest · stats reset on disconnect" : "Urban City citizen"} · ${p.online ? "Online" : "Offline"}`;
    info.append(name, subtitle); hero.append(avatar, info);
    const stats = document.createElement("div"); stats.className = "profile-stats";
    stats.append(this.stat("KILLS", p.kills.toLocaleString()), this.stat("DEATHS", p.deaths.toLocaleString()),
      this.stat("PLAY TIME", `${Math.floor(p.playSeconds / 3600)}h ${Math.floor(p.playSeconds % 3600 / 60)}m`),
      this.stat("K / D", (p.kills / Math.max(1, p.deaths)).toFixed(2)));
    const joined = document.createElement("p"); joined.className = "profile-joined";
    joined.textContent = `Joined ${new Date(p.joined).toLocaleDateString()} · ${p.guest ? "temporary guest" : "registered account"}`;
    this.content.append(hero, stats, joined);
    const actions = document.createElement("div"); actions.className = "profile-actions";
    actions.append(this.button("Add friend", () => this.onFriend(p.name)), this.button("Message", () => this.onMessage(p.name)));
    this.content.append(actions);
  }


  private renderArsenal() {
    this.title.textContent = "ARSENAL";
    const a = this.arsenal;
    if (!a) { this.content.textContent = "Connecting to the city…"; return; }
    const cur = WEAPONS[a.equipped];
    const head = document.createElement("p"); head.className = "arsenal-ammo";
    head.textContent = cur.kind === "gun" ? `${cur.name} · ${a.ammo}/${cur.magazine} rounds${a.reloadUntil > Date.now() ? " · reloading" : ""}` : `${cur.name} ready`;
    const money = document.createElement("p"); money.className = "arsenal-money"; money.textContent = `Cash $${this.money().toLocaleString("en-US")}`;
    const list = document.createElement("div"); list.className = "arsenal-list";
    for (const w of Object.values(WEAPONS)) {
      const row = document.createElement("div"); row.className = "arsenal-row";
      const icon = document.createElement("img"); icon.src = `assets/weapons/${w.id === "fists" ? "knife" : w.id}_icon.png`; icon.alt = "";
      if (w.id === "fists") icon.style.visibility = "hidden";
      const meta = document.createElement("div");
      const name = document.createElement("strong"); name.textContent = w.name;
      const detail = document.createElement("small");
      detail.textContent = `${w.damage} dmg · ${w.kind === "gun" ? `${w.magazine} rounds · ${w.range} range` : `melee · ${w.range} range`} · ${(1000 / w.cooldown).toFixed(1)}/s`;
      meta.append(name, detail);
      const owned = a.owned.includes(w.id), equipped = a.equipped === w.id;
      const control = this.button(equipped ? "EQUIPPED" : owned ? "EQUIP" : `$${w.price}`, () => this.onWeapon(owned ? "equip" : "buy", w.id), equipped ? "selected" : "");
      control.disabled = equipped || (!owned && this.money() < w.price);
      row.append(icon, meta, control); list.append(row);
    }
    this.content.append(head, money, list);
    if (cur.kind === "gun") this.content.append(this.button("RELOAD · R", () => this.onWeapon("reload"), "reload"));
  }
}
