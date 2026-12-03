// Admin tools: one ADMIN button that opens a tabbed drop-down. Every action is a chat command
// the server checks (admin role is verified there, never here).
import type { ServerMsg } from "@urban/shared";

type State = { noclip: boolean; speed: number; scale: number; god?: boolean; invisible?: boolean; infAmmo?: boolean };
type Players = Extract<ServerMsg, { t: "adminplayers" }>["list"];

export class AdminPanel {
  private button = document.createElement("button");
  private panel = document.createElement("div");
  private body = document.createElement("div");
  private tabs = document.createElement("div");
  private tab = "self";
  private state: State = { noclip: false, speed: 1, scale: 0.72 };
  private players: Players = [];
  private zones: string[] = [];
  /** run a server command, e.g. "/god" */
  run: (cmd: string) => void = () => {};
  /** local view tweak: time of day */
  onTime: (mode: "auto" | "day" | "night") => void = () => {};
  onOpenChange: (open: boolean) => void = () => {};

  constructor(host: HTMLElement) {
    this.button.className = "admin-toggle"; this.button.textContent = "ADMIN ▾";
    this.button.setAttribute("aria-expanded", "false");
    this.panel.className = "admin-panel"; this.panel.hidden = true;
    this.tabs.className = "admin-tabs"; this.body.className = "admin-body";
    this.panel.append(this.tabs, this.body);
    host.append(this.button, this.panel);
    this.button.addEventListener("click", () => this.toggle());
    for (const [id, label] of [["self", "Me"], ["tp", "Go"], ["players", "Players"], ["world", "World"]]) {
      const t = document.createElement("button"); t.textContent = label; t.dataset.tab = id;
      t.addEventListener("click", () => { this.tab = id; if (id === "players") this.run("/players"); this.render(); });
      this.tabs.append(t);
    }
    // keep the game from reacting to taps/typing inside the panel
    for (const ev of ["pointerdown", "keydown", "keyup"]) this.panel.addEventListener(ev, (e) => e.stopPropagation());
    this.render();
  }

  setZones(z: string[]) { this.zones = z; }
  setState(s: State) { this.state = s; if (!this.panel.hidden) this.render(); }
  setPlayers(p: Players) { this.players = p; if (!this.panel.hidden && this.tab === "players") this.render(); }
  isOpen() { return !this.panel.hidden; }
  toggle(force?: boolean) {
    const open = force ?? this.panel.hidden;
    this.panel.hidden = !open; this.button.setAttribute("aria-expanded", String(open)); this.button.textContent = open ? "ADMIN ▴" : "ADMIN ▾";
    if (open) this.render();
    this.onOpenChange(open);
  }

  private btn(label: string, cmd: string | (() => void), on = false, cls = "") {
    const b = document.createElement("button"); b.className = `admin-act ${on ? "on" : ""} ${cls}`; b.textContent = label;
    b.addEventListener("click", () => { typeof cmd === "string" ? this.run(cmd) : cmd(); });
    return b;
  }
  private group(title: string, items: HTMLElement[]) {
    const g = document.createElement("section"); const h = document.createElement("h4"); h.textContent = title;
    const row = document.createElement("div"); row.className = "admin-row"; row.append(...items);
    g.append(h, row); return g;
  }
  private input(placeholder: string, label: string, make: (v: string) => string, number = false) {
    const wrap = document.createElement("div"); wrap.className = "admin-input";
    const i = document.createElement("input"); i.placeholder = placeholder; i.maxLength = 120; i.inputMode = number ? "numeric" : "text";
    const go = this.btn(label, () => { const v = i.value.trim(); if (v) { this.run(make(v)); i.value = ""; } });
    wrap.append(i, go); return wrap;
  }

  private render() {
    this.tabs.querySelectorAll("button").forEach((b) => b.classList.toggle("on", (b as HTMLElement).dataset.tab === this.tab));
    const s = this.state, out: HTMLElement[] = [];
    if (this.tab === "self") {
      out.push(
        this.group("Powers", [
          this.btn("God mode", "/god", !!s.god), this.btn("Walk through walls", "/noclip", s.noclip),
          this.btn("Invisible", "/invis", !!s.invisible), this.btn("Infinite ammo", "/ammo", !!s.infAmmo)]),
        this.group("Speed", [1, 2, 3, 4].map((n) => this.btn(`×${n}`, `/speed ${n}`, s.speed === n))),
        this.group("Size", [["Tiny", 0.4], ["Small", 0.55], ["Normal", 0.72], ["Big", 1.2], ["Huge", 1.8], ["Giant", 2.2]]
          .map(([l, n]) => this.btn(String(l), `/size ${n}`, Math.abs(s.scale - (n as number)) < 0.02))),
        this.group("Health & weapons", [this.btn("Heal", "/heal"), this.btn("All weapons", "/arms")]),
        this.group("Cash", [100, 1000, 10000, 100000].map((n) => this.btn(`+$${n.toLocaleString("en-US")}`, `/money ${n}`)).concat(this.btn("Empty wallet", "/money -1000000"))),
        this.group("Reset", [this.btn("Back to normal", "/normal", false, "danger")]));
    } else if (this.tab === "tp") {
      out.push(
        this.group("Places", [this.btn("Spawn", "/spawn"), ...this.zones.map((z) => this.btn(z, `/goto ${z}`))]),
        this.group("Coordinates", [this.input("x y  (e.g. 3000 1200)", "Go", (v) => `/tp ${v}`), this.btn("Where am I?", "/where")]));
    } else if (this.tab === "players") {
      const list = document.createElement("div"); list.className = "admin-players";
      if (!this.players.length) list.textContent = "Loading…";
      for (const p of this.players) {
        const row = document.createElement("div"); row.className = "admin-player";
        const name = document.createElement("b"); name.textContent = `${p.name}${p.admin ? " ★" : ""}${p.guest ? " (guest)" : ""}`;
        const info = document.createElement("small"); info.textContent = `${p.hp} HP · $${p.money.toLocaleString("en-US")}`;
        const acts = document.createElement("div"); acts.className = "admin-row";
        const n = p.name;
        acts.append(this.btn("Go to", `/tpto ${n}`), this.btn("Bring", `/bring ${n}`), this.btn("+$1000", `/give ${n} 1000`),
          this.btn("Knock out", `/kill ${n}`, false, "danger"), this.btn("Kick", `/kick ${n}`, false, "danger"));
        const head = document.createElement("div"); head.append(name, info); row.append(head, acts); list.append(row);
      }
      out.push(this.group("Online", [this.btn("Refresh", "/players")]), list);
    } else {
      out.push(
        this.group("Announcement", [this.input("Message for everyone", "Send", (v) => `/announce ${v}`)]),
        this.group("City", [this.btn("Heal everyone", "/healall"), this.btn("+10 trash", "/trash 10"), this.btn("+30 trash", "/trash 30")]),
        this.group("Time of day (your screen)", [this.btn("Auto", () => this.onTime("auto")), this.btn("Always day", () => this.onTime("day")), this.btn("Always night", () => this.onTime("night"))]),
        this.group("Map", [this.btn("Open map editor", () => { this.toggle(false); document.querySelector<HTMLElement>(".editor-btn")?.click(); })]));
    }
    this.body.replaceChildren(...out);
  }
}
