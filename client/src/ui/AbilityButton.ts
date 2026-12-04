import { WEAPONS } from "@urban/shared";

/** The on-screen button of a weapon ability (Sobrecarga). The server decides everything; this only shows ready / active /
 *  cooling down (with the seconds left) and reports presses. Keyboard: Q. */
export class AbilityButton {
  private el = document.createElement("button");
  private cd = document.createElement("span");
  private secs = document.createElement("b");
  private weapon = "";
  private activeUntil = 0;
  private readyAt = 0;
  private total = 1;
  private state = "";
  onPress: () => void = () => {};
  onReady: () => void = () => {};

  constructor() {
    this.el.className = "ability-btn"; this.el.hidden = true; this.el.type = "button";
    this.cd.className = "ab-cd"; this.secs.className = "ab-t";
    const key = document.createElement("i"); key.className = "ab-key"; key.textContent = "Q";
    this.el.append(this.cd, this.secs, key);
    const press = (e: Event) => { e.preventDefault(); e.stopPropagation(); this.el.classList.add("pressed"); this.onPress(); };
    this.el.addEventListener("pointerdown", press);
    const up = () => this.el.classList.remove("pressed");
    this.el.addEventListener("pointerup", up); this.el.addEventListener("pointercancel", up); this.el.addEventListener("pointerleave", up);
    document.getElementById("hud")!.append(this.el);
  }

  /** show the button only while a weapon with an ability is in the hand */
  setWeapon(id: string) {
    const ab = WEAPONS[id]?.ability;
    this.weapon = ab ? id : "";
    this.el.hidden = !ab;
    if (ab) { this.el.setAttribute("aria-label", `${ab.name}: ${ab.desc}`); this.el.title = `${ab.name} (Q)`; }
  }
  /** the server accepted the press: `active` ms of power, then `ready` ms (from now) until it can be used again */
  start(weapon: string, ready: number, active: number) {
    if (weapon !== this.weapon) return;
    const now = Date.now();
    this.activeUntil = now + active; this.readyAt = now + ready; this.total = Math.max(1, ready - active);
  }
  /** call every frame */
  tick() {
    if (!this.weapon) return;
    const now = Date.now();
    const st = now < this.activeUntil ? "active" : now < this.readyAt ? "cooldown" : "ready";
    if (st !== this.state) {
      if (this.state === "cooldown" && st === "ready") this.onReady();
      this.state = st;
      this.el.classList.remove("st-ready", "st-active", "st-cooldown"); this.el.classList.add(`st-${st}`);
    }
    if (st === "cooldown") {
      const left = this.readyAt - now;
      this.el.style.setProperty("--cd", String(Math.min(1, left / this.total)));
      this.secs.textContent = String(Math.ceil(left / 1000));
    } else this.secs.textContent = "";
  }
  get isReady() { return !!this.weapon && Date.now() >= this.readyAt; }
}
