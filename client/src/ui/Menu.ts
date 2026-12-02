// Game menu window (skinned with raw/ui_windows.png): bag, controls, players, leaderboard, settings.

export interface Settings { names: boolean; minimap: boolean; chat: boolean; night: boolean }
type Tab = "bag" | "fight" | "people" | "trophy" | "gear";

const KEY = "urban.settings";
const DEFAULTS: Settings = { names: true, minimap: true, chat: true, night: true };

export function loadSettings(): Settings {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") }; } catch { return { ...DEFAULTS }; }
}

export class Menu {
  private root: HTMLDivElement;
  private body: HTMLDivElement;
  private tab: Tab = "bag";
  settings = loadSettings();
  onSettings: (s: Settings) => void = () => {};
  onOpenChange: (open: boolean) => void = () => {};
  onLogout: () => void = () => {};
  /** data providers filled by the game scene */
  money = () => 0;
  nearby = (): string[] => [];
  onlineUrl = "";

  constructor() {
    const btn = document.createElement("button");
    btn.className = "menu-btn";
    btn.setAttribute("aria-label", "Menu");
    btn.addEventListener("click", () => this.toggle());
    document.getElementById("hud")!.append(btn);

    this.root = document.createElement("div");
    this.root.className = "menu";
    this.root.innerHTML = `
      <div class="menu-win">
        <div class="menu-title"></div>
        <button class="menu-close" aria-label="Close"></button>
        <div class="menu-tabs">
          ${(["bag", "fight", "people", "trophy", "gear"] as Tab[]).map((t) => `<button data-tab="${t}" class="wtab wtab-${t}" aria-label="${t}"></button>`).join("")}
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

  toggle(open = !this.isOpen()) {
    this.root.classList.toggle("open", open);
    if (open) this.show(this.tab);
    this.onOpenChange(open);
  }

  private show(t: Tab) {
    this.tab = t;
    this.root.querySelectorAll<HTMLButtonElement>(".menu-tabs button").forEach((b) => b.classList.toggle("on", b.dataset.tab === t));
    const title = { bag: "Backpack", fight: "Controls", people: "Players", trophy: "Leaderboard", gear: "Settings" }[t];
    this.root.querySelector(".menu-title")!.textContent = title;
    if (t === "bag") {
      this.body.innerHTML = `
        <div class="bag-money"><img src="assets/ui/cash.png" alt="" /> $ <b></b></div>
        <div class="slots">${Array.from({ length: 16 }, (_, i) => `<div class="slot${i >= 12 ? " locked" : ""}"></div>`).join("")}</div>
        <p class="muted">Your backpack is empty. Shops and items are coming soon.</p>`;
      this.body.querySelector(".bag-money b")!.textContent = this.money().toLocaleString("en-US");
    } else if (t === "fight") {
      this.body.innerHTML = `
        <table class="keys">
          <tr><td>Move</td><td><kbd>WASD</kbd> / arrows · joystick</td></tr>
          <tr><td>Run</td><td><kbd>Shift</kbd> · shoe button</td></tr>
          <tr><td>Punch</td><td><kbd>Space</kbd> · fist button</td></tr>
          <tr><td>Enter doors</td><td><kbd>E</kbd> · hand button</td></tr>
          <tr><td>Sit</td><td><kbd>X</kbd> · chair button</td></tr>
          <tr><td>Chat</td><td><kbd>Enter</kbd> · chat button</td></tr>
          <tr><td>Emotes</td><td><kbd>1</kbd>–<kbd>8</kbd> · heart button</td></tr>
          <tr><td>Menu</td><td><kbd>I</kbd> / <kbd>Tab</kbd> · bag button</td></tr>
        </table>
        <p class="muted">Fighting is disabled in safe zones (plaza, civic center).</p>`;
    } else if (t === "people") {
      const near = this.nearby();
      this.body.innerHTML = `<p><b class="online">…</b> players online</p>
        <p class="muted">Nearby:</p><ul class="people"></ul>`;
      const ul = this.body.querySelector("ul")!;
      if (!near.length) ul.innerHTML = `<li class="muted">Nobody around you right now.</li>`;
      for (const n of near) { const li = document.createElement("li"); li.textContent = n; ul.append(li); }
      fetch(this.onlineUrl).then((r) => r.json()).then((d) => {
        const el = this.body.querySelector(".online"); if (el) el.textContent = String(d.players);
      }).catch(() => { const el = this.body.querySelector(".online"); if (el) el.textContent = "?"; });
    } else if (t === "trophy") {
      this.body.innerHTML = `<p class="muted">Leaderboards (richest players, top fighters, best gangs) are coming soon.</p>`;
    } else {
      const row = (k: keyof Settings, label: string) =>
        `<label class="set"><span>${label}</span><input type="checkbox" data-k="${k}" ${this.settings[k] ? "checked" : ""}/><i></i></label>`;
      this.body.innerHTML = `${row("names", "Show player names")}${row("minimap", "Show minimap")}${row("chat", "Show chat")}${row("night", "Day / night lighting")}
        <button class="ui-btn red logout">Log out</button>`;
      this.body.querySelectorAll<HTMLInputElement>("input[data-k]").forEach((c) => c.addEventListener("change", () => {
        this.settings = { ...this.settings, [c.dataset.k!]: c.checked };
        try { localStorage.setItem(KEY, JSON.stringify(this.settings)); } catch { /* ignore */ }
        this.onSettings(this.settings);
      }));
      this.body.querySelector(".logout")!.addEventListener("click", () => this.onLogout());
    }
  }
}
