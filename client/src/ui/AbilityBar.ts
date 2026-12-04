import { WEAPONS } from "@urban/shared";

/** glow colour of each limited weapon's buttons */
const COLOUR: Record<string, string> = { tempest: "#35c8ff", eclipse: "#c867ff", nocturna: "#ff2f56" };

interface Btn { count: number; el: HTMLButtonElement; secs: HTMLElement; id: string; activeUntil: number; readyAt: number; total: number; state: string }

/** The round "effect" buttons of the weapon in the hand (one per ability: Sobrecarga/Riel, Corte Lunar/Media Luna/Eclipse).
 *  The server decides everything; this only shows ready / active / cooling down (conic sweep + seconds) and reports presses.
 *  Keyboard: Q, R, F (the key printed on each button). */
export class AbilityBar {
  private root = document.createElement("div");
  private btns: Btn[] = [];
  private weapon = "";
  onPress: (n: number) => void = () => {};
  onReady: (weapon: string, id: string) => void = () => {};

  constructor() {
    this.root.className = "ability-bar"; this.root.hidden = true;
    document.getElementById("hud")!.append(this.root);
  }

  /** build the buttons of the weapon in the hand (none for weapons without abilities) */
  setWeapon(id: string) {
    const abs = WEAPONS[id]?.abilities ?? [];
    if (id === this.weapon && abs.length === this.btns.length) return;
    this.weapon = abs.length ? id : "";
    this.root.replaceChildren(); this.btns = [];
    this.root.hidden = !abs.length;
    this.root.style.setProperty("--c", COLOUR[id] ?? "#b46cff");
    abs.forEach((ab, n) => {
      const el = document.createElement("button"); el.type = "button"; el.className = "ab st-ready";
      el.setAttribute("aria-label", `${ab.name}: ${ab.desc}`); el.title = `${ab.name} (${ab.key})`;
      const img = document.createElement("img"); img.src = `assets/weapons/ab_${id}_${ab.id}.png`; img.alt = ""; img.draggable = false;
      const cd = document.createElement("span"); cd.className = "ab-cd";
      const secs = document.createElement("b"); secs.className = "ab-t";
      const key = document.createElement("i"); key.className = "ab-key"; key.textContent = ab.key;
      el.append(img, cd, secs, key);
      el.addEventListener("pointerdown", (e) => { e.preventDefault(); e.stopPropagation(); el.classList.add("pressed"); this.onPress(n); });
      const up = () => el.classList.remove("pressed");
      el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up); el.addEventListener("pointerleave", up);
      this.root.append(el);
      this.btns.push({ el, secs, id: ab.id, activeUntil: 0, readyAt: 0, total: 1, state: "ready", count: 0 });
    });
  }
  /** the server accepted a press: `active` ms of power, then `ready` ms (from now) until it can be used again */
  start(weapon: string, id: string, ready: number, active: number) {
    if (weapon !== this.weapon) return;
    const b = this.btns.find((x) => x.id === id); if (!b) return;
    const now = Date.now();
    b.activeUntil = now + active; b.readyAt = now + ready; b.total = Math.max(1, ready - active);
    b.el.classList.add("flash"); setTimeout(() => b.el.classList.remove("flash"), 260);
  }
  /** a stance button (Colmillos, Silenciador, Francotirador): lit while it is on */
  setOn(id: string, on: boolean) {
    const b = this.btns.find((x) => x.id === id); if (!b) return;
    b.el.classList.toggle("on", on);
    const img = b.el.querySelector("img"); if (img) img.src = `assets/weapons/ab_${this.weapon}_${id}${on ? "_on" : ""}.png`;
  }
  /** remaining charges shown on a button while it is active (Corte Lunar) */
  setCount(id: string, n: number) { const b = this.btns.find((x) => x.id === id); if (b) b.count = n; }
  /** call every frame */
  tick() {
    if (!this.weapon) return;
    const now = Date.now();
    for (const b of this.btns) {
      const st = now < b.activeUntil ? "active" : now < b.readyAt ? "cooldown" : "ready";
      if (st !== b.state) {
        if (b.state === "cooldown" && st === "ready") this.onReady(this.weapon, b.id);
        b.state = st; b.el.classList.remove("st-ready", "st-active", "st-cooldown"); b.el.classList.add(`st-${st}`);
      }
      if (st === "cooldown") {
        const left = b.readyAt - now;
        b.el.style.setProperty("--cd", String(Math.min(1, left / b.total)));
        b.secs.textContent = String(Math.ceil(left / 1000));
      } else b.secs.textContent = st === "active" && b.count > 0 ? String(b.count) : "";
    }
  }
}
