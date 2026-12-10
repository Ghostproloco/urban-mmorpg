// Admin console, made for a phone in landscape: a full-screen sheet with a tab rail on the left and big
// touch tiles on the right. Every action is a chat command the server checks (the admin role is verified
// there, never here).
import type { ServerMsg } from "@urban/shared";

type State = { noclip: boolean; speed: number; scale: number; god?: boolean; invisible?: boolean; infAmmo?: boolean };
type Players = Extract<ServerMsg, { t: "adminplayers" }>["list"];

const TABS: [string, string, string][] = [
  ["self", "⚡", "Powers"], ["go", "🧭", "Travel"], ["players", "👥", "Players"],
  ["fight", "⚔️", "Fights"], ["bases", "🚩", "Bases"], ["event", "🎉", "Events"], ["server", "🖥️", "Server"], ["city", "🏙️", "City"], ["rc", "📡", "Remote Control"],
];

export class AdminPanel {
  private button = document.createElement("button");
  private panel = document.createElement("div");
  private rail = document.createElement("nav");
  private body = document.createElement("div");
  private title = document.createElement("h3");
  private tab = "self";
  private filter = "";
  private state: State = { noclip: false, speed: 1, scale: 0.72 };
  private players: Players = [];
  private zones: string[] = [];
  /** run a server command, e.g. "/god" */
  run: (cmd: string) => void = () => {};
  /** local view tweak: time of day */
  onTime: (mode: "auto" | "day" | "night") => void = () => {};
  onRemote: () => void = () => {};
  onOpenChange: (open: boolean) => void = () => {};

  constructor(host: HTMLElement) {
    this.button.className = "admin-toggle"; this.button.textContent = "ADMIN";
    this.button.setAttribute("aria-expanded", "false");
    this.panel.className = "admin-panel"; this.panel.hidden = true;
    this.rail.className = "admin-rail"; this.body.className = "admin-body";
    const head = document.createElement("div"); head.className = "admin-head";
    const close = document.createElement("button"); close.className = "admin-x"; close.textContent = "✕"; close.setAttribute("aria-label", "Close admin");
    close.addEventListener("click", () => this.toggle(false));
    this.title.className = "admin-title"; head.append(this.title, close);
    const main = document.createElement("div"); main.className = "admin-main"; main.append(head, this.body);
    this.panel.append(this.rail, main);
    host.append(this.button, this.panel);
    this.button.addEventListener("click", () => this.toggle());
    for (const [id, icon, label] of TABS) {
      const t = document.createElement("button"); t.dataset.tab = id;
      const i = document.createElement("i"); i.textContent = icon; const s = document.createElement("span"); s.textContent = label;
      t.append(i, s);
      t.addEventListener("click", () => { if (id === "rc") { this.onRemote(); return; } this.tab = id; if (id === "players") this.run("/players"); this.render(); });
      this.rail.append(t);
    }
    // keep the game from reacting to taps/typing inside the panel
    for (const ev of ["pointerdown", "touchstart", "keydown", "keyup"]) this.panel.addEventListener(ev, (e) => e.stopPropagation());
    this.render();
  }

  setZones(z: string[]) { this.zones = z; }
  setState(s: State) { this.state = s; if (!this.panel.hidden && this.tab === "self") this.render(); }
  setPlayers(p: Players) { this.players = p; if (!this.panel.hidden && this.tab === "players") this.render(); }
  isOpen() { return !this.panel.hidden; }
  toggle(force?: boolean) {
    const open = force ?? this.panel.hidden;
    this.panel.hidden = !open; this.button.setAttribute("aria-expanded", String(open)); document.body.classList.toggle("admin-open", open);
    if (open) this.render();
    this.onOpenChange(open);
  }

  /** big touch tile */
  private tile(icon: string, label: string, cmd: string | (() => void), on = false, cls = "") {
    const b = document.createElement("button"); b.className = `admin-tile ${on ? "on" : ""} ${cls}`;
    const i = document.createElement("i"); i.textContent = icon; const s = document.createElement("span"); s.textContent = label;
    b.append(i, s);
    b.addEventListener("click", () => { typeof cmd === "string" ? this.run(cmd) : cmd(); });
    return b;
  }
  private chip(label: string, cmd: string | (() => void), on = false, cls = "") {
    const b = document.createElement("button"); b.className = `admin-chip ${on ? "on" : ""} ${cls}`; b.textContent = label;
    b.addEventListener("click", () => { typeof cmd === "string" ? this.run(cmd) : cmd(); });
    return b;
  }
  private section(title: string, items: HTMLElement[], cls = "admin-chips") {
    const g = document.createElement("section"); const h = document.createElement("h4"); h.textContent = title;
    const row = document.createElement("div"); row.className = cls; row.append(...items);
    g.append(h, row); return g;
  }
  private input(placeholder: string, label: string, make: (v: string) => string, number = false) {
    const wrap = document.createElement("div"); wrap.className = "admin-input";
    const i = document.createElement("input"); i.placeholder = placeholder; i.maxLength = 120; i.inputMode = number ? "numeric" : "text";
    const go = this.chip(label, () => { const v = i.value.trim(); if (v) { this.run(make(v)); i.value = ""; } }, true);
    wrap.append(i, go); return wrap;
  }

  private render() {
    this.rail.querySelectorAll("button").forEach((b) => b.classList.toggle("on", (b as HTMLElement).dataset.tab === this.tab));
    this.title.textContent = TABS.find((t) => t[0] === this.tab)?.[2] ?? "";
    const s = this.state, out: HTMLElement[] = [];
    const money = (n: number) => this.chip(`+$${n.toLocaleString("en-US")}`, `/money ${n}`);
    if (this.tab === "self") {
      out.push(
        this.section("Superpowers", [
          this.tile("🛡️", "God mode", "/god", !!s.god), this.tile("👻", "Walk through walls", "/noclip", s.noclip),
          this.tile("🕶️", "Invisible", "/invis", !!s.invisible), this.tile("♾️", "Infinite ammo", "/ammo", !!s.infAmmo),
          this.tile("❤️", "Heal me", "/heal"), this.tile("🔫", "All weapons", "/arms")], "admin-tiles"),
        this.section("Speed", [1, 2, 3, 4].map((n) => this.chip(`×${n}`, `/speed ${n}`, s.speed === n))),
        this.section("Size", [["Tiny", 0.4], ["Small", 0.55], ["Normal", 0.72], ["Big", 1.2], ["Huge", 1.8], ["Giant", 2.2]]
          .map(([l, n]) => this.chip(String(l), `/size ${n}`, Math.abs(s.scale - (n as number)) < 0.02))),
        this.section("Cash", [100, 1000, 10000, 100000, 1000000].map(money).concat(this.chip("Empty", "/setmoney 0", false, "danger"))),
        this.section("My title", [this.tile("⭐", "Poner Manager", "/title manager"), this.tile("✖️", "Quitar Manager", "/title off")], "admin-tiles"),
        this.section("Level", [100, 500, 2000, 10000].map((n) => this.chip(`+${n} XP`, `/xp ${n}`))),
        this.section("Reset", [this.chip("Back to normal", "/normal", false, "danger")]));
    } else if (this.tab === "go") {
      out.push(
        this.section("Places", [this.tile("🏠", "Spawn", "/spawn"), ...this.zones.map((z) => this.tile("📍", z, `/goto ${z}`))], "admin-tiles"),
        this.section("Coordinates", [this.input("x y  (e.g. 3000 1200)", "Go", (v) => `/tp ${v}`), this.chip("Where am I?", "/where")], "admin-col"));
    } else if (this.tab === "players") {
      const search = document.createElement("input"); search.className = "admin-search"; search.placeholder = "Search player…"; search.value = this.filter;
      search.addEventListener("input", () => { this.filter = search.value.toLowerCase(); this.renderList(list); });
      const list = document.createElement("div"); list.className = "admin-players";
      this.renderList(list);
      out.push(this.section("Everyone", [this.chip("Refresh", "/players"), this.chip("Bring all to me", "/bringall"), this.chip("Heal all", "/healall")]), search, list);
    } else if (this.tab === "fight") {
      out.push(
        this.section("Fighters (NPC)", [
          this.tile("📊", "How many?", "/mobs"), this.tile("🔄", "Respawn all", "/mobs respawn"), this.tile("🧹", "Remove all", "/mobs clear", false, "danger"), this.tile("🚨", "Start gang raid", "/raid"), this.tile("🏁", "Open street race", "/race")], "admin-tiles"),
        this.section("Spawn next to me", [
          this.tile("🥊", "Thug", "/mob thug"), this.tile("🏏", "Enforcer", "/mob enforcer"), this.tile("👑", "Boss", "/mob boss"),
          this.tile("🥊", "5 Thugs", "/mob thug 5")], "admin-tiles"),
        this.section("Set a player's number", [
          this.input("name kills 100", "Kills", (v) => `/set ${v.replace(/^(\S+)\s+(?:kills\s+)?/, "$1 kills ")}`),
          this.input("name deaths 0", "Deaths", (v) => `/set ${v.replace(/^(\S+)\s+(?:deaths\s+)?/, "$1 deaths ")}`),
          this.input("name npckills 50", "NPC kills", (v) => `/set ${v.replace(/^(\S+)\s+(?:npckills\s+)?/, "$1 npckills ")}`),
          this.input("name 3  (stars)", "Wanted", (v) => `/set ${v.replace(/^(\S+)\s+/, "$1 stars ")}`)], "admin-col"),
        this.section("My stats", [this.chip("NPC kills: 0", "/npckills 0", false, "danger"), this.chip("NPC kills: 100", "/npckills 100")]),
        this.section("Gear", [this.chip("All weapons", "/arms"), this.chip("Infinite ammo", "/ammo", !!s.infAmmo), this.chip("Heal me", "/heal")]));
    } else if (this.tab === "bases") {
      out.push(
        this.section("Overview", [this.tile("📋", "List bases + hours", "/turf list"), this.tile("🧹", "Free every base", "/turf reset", false, "danger")], "admin-tiles"),
        this.section("Give a base to a gang", [this.input("TAG zone  (e.g. LAW Eastside)", "Give", (v) => `/turf owner ${v}`), this.input("zone  (e.g. Skatepark)", "Free it", (v) => `/turf free ${v}`)], "admin-col"),
        this.section("Hold hours of a gang", [this.input("TAG base 12   (or turf)", "Set hours", (v) => `/turf hours ${v}`)], "admin-col"),
        this.section("Safe HP", [this.input("25 Eastside", "Set HP", (v) => `/turf hp ${v}`)], "admin-col"));
    } else if (this.tab === "event") {
      out.push(
        this.section("Events Hall", [this.tile("🎉", "Go to the hall", "/goto Events Hall"), this.tile("🧲", "Pull everyone in", "/event pull"), this.tile("🏁", "End event", "/event close", false, "danger"), this.tile("🏠", "Admin House", "/goto Admin House")], "admin-tiles"),
        this.section("Announce an event", [this.input("Title (e.g. Hide and seek)", "Open", (v) => `/event open ${v}`)], "admin-col"),
        this.section("Give a prize", [this.input("name 500", "Prize", (v) => `/event prize ${v}`)], "admin-col"),
        this.section("Quick games", [this.tile("🏁", "Open street race", "/race"), this.tile("🚨", "Gang raid", "/raid")], "admin-tiles"));
    } else if (this.tab === "server") {
      out.push(
        this.section("Status", [this.tile("📈", "Server stats", "/stats"), this.tile("👥", "Players list", () => { this.tab = "players"; this.run("/players"); this.render(); }), this.tile("📍", "Where am I?", "/where")], "admin-tiles"),
        this.section("Moderation", [
          this.input("name [minutes]", "Mute", (v) => `/mute ${v}`), this.input("name", "Unmute", (v) => `/unmute ${v}`),
          this.input("name [seconds]", "Freeze", (v) => `/freeze ${v}`), this.input("name", "Unfreeze", (v) => `/unfreeze ${v}`),
          this.input("name [minutes] [reason]", "Cárcel", (v) => `/jail ${v}`), this.input("name", "Liberar", (v) => `/unjail ${v}`)], "admin-col"),
        this.section("Give", [this.input("name weapon|all", "Weapon", (v) => `/giveweapon ${v}`), this.input("name car_id", "Car", (v) => { const [n, c] = v.split(/\s+/); return `/givecar ${c ?? ""} ${n}`; })], "admin-col"));
    } else {
      out.push(
        this.section("Announcement", [this.input("Message for everyone", "Send", (v) => `/announce ${v}`)], "admin-col"),
        this.section("City", [
          this.tile("💚", "Heal everyone", "/healall"), this.tile("🗑️", "+10 trash", "/trash 10"), this.tile("🗑️", "+30 trash", "/trash 30"),
          this.tile("🛠️", "Map editor", () => { this.toggle(false); document.querySelector<HTMLElement>(".editor-btn")?.click(); })], "admin-tiles"),
        this.section("Poderes", [
          this.tile("🎆", "Fuegos artificiales", "/fireworks 8"), this.tile("🎊", "Confeti", "/confetti"), this.tile("✨", "Curarme", "/heal")], "admin-tiles"),
        this.section("Rayo", [this.input("name", "⚡ Rayo (noquea)", (v) => `/smite ${v}`)], "admin-col"),
        this.section("Time of day (your screen)", [this.tile("🌗", "Auto", () => this.onTime("auto")), this.tile("☀️", "Always day", () => this.onTime("day")), this.tile("🌙", "Always night", () => this.onTime("night"))], "admin-tiles"));
    }
    this.body.replaceChildren(...out);
  }

  private renderList(list: HTMLElement) {
    list.replaceChildren();
    const rows = this.players.filter((p) => !this.filter || p.name.toLowerCase().includes(this.filter));
    if (!rows.length) { list.textContent = this.players.length ? "No match." : "Loading…"; return; }
    for (const p of rows) {
      const row = document.createElement("div"); row.className = "admin-player";
      const name = document.createElement("b"); name.textContent = `${p.name}${p.admin ? " ★" : ""}${p.guest ? " (guest)" : ""}`;
      const info = document.createElement("small"); info.textContent = `${p.hp} HP · $${p.money.toLocaleString("en-US")}`;
      const acts = document.createElement("div"); acts.className = "admin-chips";
      const n = p.name;
      acts.append(this.chip("Go to", `/tpto ${n}`), this.chip("Bring", `/bring ${n}`), this.chip("Heal", `/heal ${n}`), this.chip("+$1000", `/give ${n} 1000`),
        this.chip("Manager", `/title ${n} manager`), this.chip("Freeze 15s", `/freeze ${n} 15`), this.chip("Mute 10m", `/mute ${n} 10`),
        this.chip("⚡ Rayo", `/smite ${n}`, false, "danger"), this.chip("Knock out", `/kill ${n}`, false, "danger"), this.chip("Kick", `/kick ${n}`, false, "danger"), this.chip("Cárcel 1h", `/jail ${n} 60`, false, "danger"), this.chip("Liberar", `/unjail ${n}`));
      const head = document.createElement("div"); head.className = "admin-phead"; head.append(name, info); row.append(head, acts); list.append(row);
    }
  }
}
