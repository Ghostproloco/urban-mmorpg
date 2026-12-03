import Phaser from "phaser";
import { isTouchDevice } from "../device";

export type Action = "up" | "down" | "left" | "right" | "run" | "interact" | "attack";

const DEFAULT_BINDINGS: Record<Action, string[]> = {
  up: ["W", "UP"], down: ["S", "DOWN"], left: ["A", "LEFT"], right: ["D", "RIGHT"],
  run: ["SHIFT"], interact: ["E"], attack: ["SPACE"],
};

const STORAGE_KEY = "urban.bindings";

function loadBindings(): Record<Action, string[]> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return { ...DEFAULT_BINDINGS, ...JSON.parse(raw) };
  } catch { /* storage unavailable */ }
  return DEFAULT_BINDINGS;
}

/**
 * Unified input: configurable keyboard bindings + on-screen joystick and buttons
 * for touch devices. Exposes a movement vector and edge-triggered actions.
 */
export class Controls {
  private keys = new Map<Action, Phaser.Input.Keyboard.Key[]>();
  private joy = { x: 0, y: 0 };
  private touchRun = false;
  private touchAttack = false;
  private pressed = new Set<Action>();
  enabled = true;

  constructor(scene: Phaser.Scene) {
    const kb = scene.input.keyboard!;
    const bindings = loadBindings();
    for (const [action, list] of Object.entries(bindings) as [Action, string[]][]) {
      this.keys.set(action, list.map((k) => kb.addKey(k, false)));
    }
    kb.on("keydown", (e: KeyboardEvent) => {
      if (!this.enabled) return;
      for (const [action, list] of this.keys) if (list.some((k) => k.keyCode === e.keyCode)) this.pressed.add(action);
    });
    this.buildTouchUI();
  }

  private down(a: Action) { return this.enabled && (this.keys.get(a) ?? []).some((k) => k.isDown); }

  /** Normalised movement vector. */
  vector(): { x: number; y: number } {
    let x = (this.down("right") ? 1 : 0) - (this.down("left") ? 1 : 0);
    let y = (this.down("down") ? 1 : 0) - (this.down("up") ? 1 : 0);
    if (!x && !y && this.enabled) { x = this.joy.x; y = this.joy.y; }
    const len = Math.hypot(x, y);
    return len > 1 ? { x: x / len, y: y / len } : { x, y };
  }

  /** the action is being held (keyboard or touch): used for automatic weapons */
  holding(a: Action) { return this.enabled && (this.down(a) || (a === "attack" && this.touchAttack)); }

  running() { return this.down("run") || this.touchRun || Math.hypot(this.joy.x, this.joy.y) > 0.92; }

  /** Returns true once per press. */
  consume(a: Action) {
    const had = this.pressed.has(a);
    this.pressed.delete(a);
    return had;
  }

  private buildTouchUI() {
    const isTouch = isTouchDevice();
    const root = document.getElementById("touch")!;
    if (!isTouch) { root.style.display = "none"; return; }
    root.innerHTML = `
      <div id="joy"><div id="joy-knob"></div></div>
      <div id="btns">
        <button data-a="chat" class="tb b-chat" aria-label="Chat"></button>
        <button data-a="run" class="tb b-run" aria-label="Run"></button>
        <button data-a="interact" class="tb b-hand" aria-label="Interact"></button>
        <button data-a="attack" class="tb b-punch" aria-label="Punch"></button>
      </div>`;
    const joy = root.querySelector<HTMLDivElement>("#joy")!;
    const knob = root.querySelector<HTMLDivElement>("#joy-knob")!;
    let id: number | null = null;
    const R = 50;
    const setFrom = (t: Touch) => {
      const r = joy.getBoundingClientRect();
      let dx = t.clientX - (r.left + r.width / 2), dy = t.clientY - (r.top + r.height / 2);
      const len = Math.hypot(dx, dy);
      if (len > R) { dx = (dx / len) * R; dy = (dy / len) * R; }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      const dead = 0.18;
      const nx = dx / R, ny = dy / R;
      this.joy = Math.hypot(nx, ny) < dead ? { x: 0, y: 0 } : { x: nx, y: ny };
    };
    joy.addEventListener("touchstart", (e) => { e.preventDefault(); const t = e.changedTouches[0]; id = t.identifier; joy.classList.add("on"); setFrom(t); }, { passive: false });
    joy.addEventListener("touchmove", (e) => {
      e.preventDefault();
      for (const t of Array.from(e.changedTouches)) if (t.identifier === id) setFrom(t);
    }, { passive: false });
    const end = (e: TouchEvent) => {
      for (const t of Array.from(e.changedTouches)) if (t.identifier === id) {
        id = null; this.joy = { x: 0, y: 0 }; knob.style.transform = "translate(0,0)"; joy.classList.remove("on");
      }
    };
    joy.addEventListener("touchend", end); joy.addEventListener("touchcancel", end);
    root.querySelectorAll<HTMLButtonElement>("button[data-a]").forEach((b) => {
      const a = b.dataset.a as Action | "chat";
      b.addEventListener("touchstart", (e) => {
        e.preventDefault();
        b.classList.add("down");
        if (a === "chat") return;                       // handled on touchend (iOS only opens the keyboard from there)
        if (a === "run") { this.touchRun = !this.touchRun; b.classList.toggle("on", this.touchRun); }
        else { this.pressed.add(a); if (a === "attack") this.touchAttack = true; }
      }, { passive: false });
      const up = () => { b.classList.remove("down"); if (a === "attack") this.touchAttack = false; };
      b.addEventListener("touchend", (e) => { up(); if (a === "chat") { e.preventDefault(); document.dispatchEvent(new CustomEvent("urban:chat")); } });
      b.addEventListener("touchcancel", up);
    });
  }
}
