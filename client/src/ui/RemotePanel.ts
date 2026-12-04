// Remote Control (RC): the admin's control room. Left: everyone connected (live). Right: the selected player's
// file with warp / moderation / edit actions, the activity console (joins, leaves, commands, chat, PMs) and the ban list.
// Every button is a chat command the server checks (admin role is verified there, never here).
import type { RcLogEntry, RcPlayer, ServerMsg } from "@urban/shared";

type Rc = Extract<ServerMsg, { t: "rcplayers" }>;
type Tab = "file" | "console" | "bans";

export class RemotePanel {
  private root = document.createElement("div");
  private bar = document.createElement("div");
  private list = document.createElement("div");
  private side = document.createElement("div");
  private tabs = document.createElement("div");
  private view = document.createElement("div");
  private tab: Tab = "file";
  private sel = "";
  private filter = "";
  private data: Rc | null = null;
  private log: RcLogEntry[] = [];
  private logBox: HTMLElement | null = null;
  private timer = 0;
  run: (cmd: string) => void = () => {};

  constructor(host: HTMLElement) {
    this.root.className = "rc-panel"; this.root.hidden = true;
    const head = document.createElement("div"); head.className = "rc-head";
    const title = document.createElement("b"); title.textContent = "REMOTE CONTROL";
    this.bar.className = "rc-bar";
    const x = document.createElement("button"); x.className = "admin-x"; x.textContent = "✕"; x.setAttribute("aria-label", "Close");
    x.addEventListener("click", () => this.toggle(false));
    head.append(title, this.bar, x);
    const main = document.createElement("div"); main.className = "rc-main";
    const left = document.createElement("div"); left.className = "rc-left";
    const search = document.createElement("input"); search.className = "admin-search"; search.placeholder = "Search player…";
    search.addEventListener("input", () => { this.filter = search.value.toLowerCase(); this.renderList(); });
    this.list.className = "rc-list"; left.append(search, this.list);
    this.side.className = "rc-side"; this.tabs.className = "rc-tabs"; this.view.className = "rc-view";
    for (const [id, label] of [["file", "Player file"], ["console", "Console"], ["bans", "Bans"]] as [Tab, string][]) {
      const b = document.createElement("button"); b.textContent = label; b.dataset.tab = id;
      b.addEventListener("click", () => { this.tab = id; if (id === "console") this.run("/rc log"); this.renderView(); }); this.tabs.append(b);
    }
    this.side.append(this.tabs, this.view); main.append(left, this.side); this.root.append(head, main); host.append(this.root);
    for (const ev of ["pointerdown", "touchstart", "keydown", "keyup"]) this.root.addEventListener(ev, (e) => e.stopPropagation());
    this.renderView();
  }

  isOpen() { return !this.root.hidden; }
  toggle(force?: boolean) {
    const open = force ?? this.root.hidden; this.root.hidden = !open;
    clearInterval(this.timer);
    if (open) { this.run("/rc list"); this.run("/rc log"); this.timer = window.setInterval(() => this.run("/rc list"), 2000); this.render(); }
  }
  setData(d: Rc) { this.data = d; if (this.root.hidden) return; this.render(); }
  setLog(entries: RcLogEntry[], add?: boolean) {
    this.log = add ? [...this.log, ...entries].slice(-300) : entries;
    if (this.root.hidden || this.tab !== "console" || !this.logBox) return;
    this.fillLog();
  }

  private chip(label: string, cmd: string | (() => void), cls = "") {
    const b = document.createElement("button"); b.className = `admin-chip ${cls}`; b.textContent = label;
    b.addEventListener("click", () => { typeof cmd === "string" ? this.run(cmd) : cmd(); }); return b;
  }
  private input(placeholder: string, label: string, make: (v: string) => string) {
    const w = document.createElement("div"); w.className = "admin-input";
    const i = document.createElement("input"); i.placeholder = placeholder; i.maxLength = 120;
    const go = this.chip(label, () => { const v = i.value.trim(); if (v) { this.run(make(v)); i.value = ""; } }, "on");
    i.addEventListener("keydown", (e) => { if (e.key === "Enter") go.click(); });
    w.append(i, go); return w;
  }
  private block(title: string, ...items: HTMLElement[]) {
    const s = document.createElement("section"); const h = document.createElement("h4"); h.textContent = title; s.append(h, ...items); return s;
  }

  private render() { this.renderBar(); this.renderList(); this.renderView(); }

  private renderBar() {
    const st = this.data?.stats; if (!st) { this.bar.textContent = "Connecting…"; return; }
    this.bar.textContent = `${st.players} online · up ${Math.floor(st.upMin / 60)}h ${st.upMin % 60}m · ${st.ramMb} MB · ${st.mobs} NPC · ${st.cars} cars`;
  }

  private renderList() {
    const rows = (this.data?.list ?? []).filter((p) => !this.filter || p.name.toLowerCase().includes(this.filter)).sort((a, b) => Number(b.admin) - Number(a.admin) || a.name.localeCompare(b.name));
    this.list.replaceChildren(...rows.map((p) => {
      const r = document.createElement("button"); r.className = `rc-row${p.name === this.sel ? " on" : ""}${p.admin ? " adm" : ""}`;
      const n = document.createElement("b"); n.textContent = `${p.admin ? "★ " : ""}${p.name}`;
      const s = document.createElement("small"); s.textContent = `Lv ${p.level} · ${p.dead ? "down" : p.hp + " HP"}${p.guest ? " · guest" : ""}${p.mutedSec ? " · muted" : ""}${p.frozenSec ? " · frozen" : ""}`;
      r.append(n, s); r.addEventListener("click", () => { this.sel = p.name; this.tab = "file"; this.render(); }); return r;
    }));
    if (!rows.length) this.list.textContent = this.data ? "No match." : "Loading…";
  }

  private renderView() {
    this.tabs.querySelectorAll("button").forEach((b) => b.classList.toggle("on", (b as HTMLElement).dataset.tab === this.tab));
    this.logBox = null;
    if (this.tab === "file") return this.renderFile();
    if (this.tab === "console") return this.renderConsole();
    const bans = this.data?.bans ?? [];
    const rows = bans.map((b) => { const d = document.createElement("div"); d.className = "rc-ban"; const t = document.createElement("span"); t.textContent = `${b.name} · ${b.mins} min left`; d.append(t, this.chip("Unban", `/unban ${b.name}`)); return d; });
    this.view.replaceChildren(this.block("Banned (until the server restarts)", ...(rows.length ? rows : [Object.assign(document.createElement("p"), { textContent: "Nobody is banned." })])),
      this.block("Ban by name", this.input("name [minutes]", "Ban", (v) => `/ban ${v}`)));
  }

  private renderFile() {
    const p: RcPlayer | undefined = this.data?.list.find((o) => o.name === this.sel);
    if (!p) { this.view.replaceChildren(Object.assign(document.createElement("p"), { textContent: "Pick a player on the left." })); return; }
    const n = p.name, grid = document.createElement("div"); grid.className = "rc-props";
    const prop = (k: string, v: string) => { const d = document.createElement("div"); const a = document.createElement("small"); a.textContent = k; const b = document.createElement("b"); b.textContent = v; d.append(a, b); grid.append(d); };
    prop("Account", p.guest ? "Guest" : p.admin ? "Admin" : "Registered"); prop("Level", String(p.level)); prop("Health", p.dead ? "Down" : `${p.hp} HP`);
    prop("Money", `$${p.money.toLocaleString("en-US")}`); prop("Weapon", p.weapon); prop("Gang", p.tag || "—");
    prop("Position", `${p.x}, ${p.y}`); prop("Zone", p.zone || "Streets"); prop("In car", p.inCar ? "Yes" : "No");
    prop("Kills / Deaths", `${p.kills} / ${p.deaths}`); prop("NPC kills", String(p.npcKills)); prop("Wanted", `${p.wanted}★`);
    prop("Online", `${p.sessionMin} min`); prop("Muted", p.mutedSec ? `${p.mutedSec}s` : "No"); prop("Frozen", p.frozenSec ? `${p.frozenSec}s` : "No");
    const chips = (...c: HTMLElement[]) => { const d = document.createElement("div"); d.className = "admin-chips"; d.append(...c); return d; };
    this.view.replaceChildren(grid,
      this.block("Warp", chips(this.chip("Go to", `/tpto ${n}`), this.chip("Summon", `/bring ${n}`), this.chip("Heal", `/heal ${n}`), this.chip("Revive", `/revive ${n}`)),
        this.input("x y  (send them there)", "Warp", (v) => `/rc warp ${n} ${v}`)),
      this.block("Message", this.input(`Private message to ${n}`, "Send", (v) => `/rc pm ${n} ${v}`)),
      this.block("Moderation", chips(this.chip("Mute 10m", `/mute ${n} 10`), this.chip("Unmute", `/unmute ${n}`), this.chip("Freeze 15s", `/freeze ${n} 15`), this.chip("Unfreeze", `/unfreeze ${n}`),
        this.chip("Knock out", `/kill ${n}`, "danger"), this.chip("Kick", `/kick ${n}`, "danger"), this.chip("Ban 1h", `/ban ${n} 60`, "danger"), this.chip("Ban 1 day", `/ban ${n} 1440`, "danger"))),
      this.block("Edit", this.input("money 5000  (also kills, deaths, xp, hp, stars)", "Set", (v) => `/set ${n} ${v}`),
        this.input("weapon id or all", "Give weapon", (v) => `/giveweapon ${n} ${v}`),
        chips(this.chip("+$1000", `/give ${n} 1000`), this.chip("Manager title", `/title ${n} manager`), this.chip("Remove title", `/title ${n} off`))));
  }

  private renderConsole() {
    const box = document.createElement("div"); box.className = "rc-log"; this.logBox = box; this.fillLog();
    this.view.replaceChildren(box, this.input("Say to the other admins…", "Send", (v) => `/rc say ${v}`),
      this.block("Announcement to everyone", this.input("Message for everyone", "Announce", (v) => `/announce ${v}`)));
  }

  private fillLog() {
    const box = this.logBox!, stick = box.scrollTop + box.clientHeight >= box.scrollHeight - 30;
    box.replaceChildren(...this.log.map((e) => {
      const d = document.createElement("div"); d.className = `rc-line ${e.kind}`;
      const t = new Date(e.at); d.textContent = `${String(t.getHours()).padStart(2, "0")}:${String(t.getMinutes()).padStart(2, "0")}  ${e.text}`; return d;
    }));
    if (stick) box.scrollTop = box.scrollHeight;
  }
}
