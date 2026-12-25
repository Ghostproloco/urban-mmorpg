import Phaser from "phaser";
import type { Dir } from "@urban/shared";
import { attackDirection } from "./direction";
import { isTouchDevice } from "../device";

export type Action = "up" | "down" | "left" | "right" | "run" | "interact" | "attack" | "ability" | "ability2" | "ability3" | "ability4";

const DEFAULT_BINDINGS: Record<Action, string[]> = {
  up: ["W", "UP"], down: ["S", "DOWN"], left: ["A", "LEFT"], right: ["D", "RIGHT"],
  run: ["SHIFT"], interact: ["E"], attack: ["SPACE"], ability: ["Q"], ability2: ["R"], ability3: ["F"], ability4: ["G"],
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
  private active = true;
  private aim: Dir | null = null;
  private queuedAim: Dir | null = null;
  private resetTouch = () => {};
  private joyEl: HTMLDivElement | null = null;
  get enabled() { return this.active; }
  set enabled(value: boolean) {
    this.active = value;
    if (!value) this.reset();
  }
  private reset() {
    this.joy = { x: 0, y: 0 }; this.touchAttack = false; this.touchRun = false;
    this.aim = this.queuedAim = null; this.pressed.clear(); this.resetTouch();
  }
  attackFacing() { return this.enabled ? this.aim ?? this.queuedAim : null; }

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
    window.addEventListener("blur", () => this.reset());
    document.addEventListener("visibilitychange", () => { if (document.hidden) this.reset(); });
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

  /** Light up the joystick arrow of the cardinal direction the character is walking (null = none). */
  showMoveDir(d: Dir | null) {
    const el = this.joyEl;
    if (!el || (el.dataset.dir ?? null) === d) return;
    if (d) el.dataset.dir = d; else delete el.dataset.dir;
  }

  /** the action is being held (keyboard or touch): used for automatic weapons */
  holding(a: Action) { return this.enabled && (this.down(a) || (a === "attack" && this.touchAttack)); }

  running() { return this.enabled && (this.down("run") || this.touchRun || Math.hypot(this.joy.x, this.joy.y) > 0.92); }

  /** Returns true once per press. */
  consume(a: Action) {
    const had = this.enabled && this.pressed.has(a);
    if (a === "attack") this.queuedAim = null;
    this.pressed.delete(a);
    return had;
  }

  private buildTouchUI() {
    const isTouch = isTouchDevice();
    const root = document.getElementById("touch")!;
    if (!isTouch) { root.style.display = "none"; return; }
    root.innerHTML = `
      <div id="joy"><i class="pad-arrow north"></i><i class="pad-arrow south"></i><i class="pad-arrow west"></i><i class="pad-arrow east"></i><div id="joy-knob"></div></div>
      <div id="btns">

        <button data-a="run" class="tb b-run" aria-label="Run"></button>
        <button data-a="interact" class="tb b-hand" aria-label="Interact"><span>USAR</span></button>
        <button id="attack-pad" class="tb b-punch" aria-label="Attack: hold and drag to aim in four directions">
          <i class="pad-arrow north"></i><i class="pad-arrow south"></i><i class="pad-arrow west"></i><i class="pad-arrow east"></i><span class="attack-icon"></span>
        </button>
      </div>`;
    const joy = root.querySelector<HTMLDivElement>("#joy")!;
    this.joyEl = joy;
    const knob = root.querySelector<HTMLDivElement>("#joy-knob")!;
    let id: number | null = null;
    const radius = () => joy.getBoundingClientRect().width * 0.36;
    const setFrom = (t: Touch) => {
      const r = joy.getBoundingClientRect(), R = radius();
      let dx = t.clientX - (r.left + r.width / 2), dy = t.clientY - (r.top + r.height / 2);
      const len = Math.hypot(dx, dy);
      if (len > R) { dx = (dx / len) * R; dy = (dy / len) * R; }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      const dead = 0.18;
      const nx = dx / R, ny = dy / R;
      this.joy = Math.hypot(nx, ny) < dead ? { x: 0, y: 0 } : { x: nx, y: ny };
    };
    joy.addEventListener("touchstart", (e) => { e.preventDefault(); if (!this.enabled || id !== null) return; const t = e.changedTouches[0]; id = t.identifier; joy.classList.add("on"); setFrom(t); }, { passive: false });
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
        if (!this.enabled) return;
        b.classList.add("down");
        if (a === "chat") return;                       // handled on touchend (iOS only opens the keyboard from there)
        if (a === "run") { this.touchRun = !this.touchRun; b.classList.toggle("on", this.touchRun); }
        else { this.pressed.add(a); if (a === "attack") this.touchAttack = true; }
      }, { passive: false });
      const up = () => { b.classList.remove("down"); if (a === "attack") this.touchAttack = false; };
      b.addEventListener("touchend", (e) => { up(); if (a === "chat") { e.preventDefault(); document.dispatchEvent(new CustomEvent("urban:chat")); } });
      b.addEventListener("touchcancel", up);
    });
    const pad = root.querySelector<HTMLButtonElement>("#attack-pad")!;
    let attackId: number | null = null;
    const aimFrom = (e: PointerEvent) => {
      const r = pad.getBoundingClientRect();
      this.aim = attackDirection((e.clientX - r.left - r.width / 2) / (r.width / 2), (e.clientY - r.top - r.height / 2) / (r.height / 2), 0.22, this.aim);
      this.queuedAim = this.aim;
      pad.dataset.dir = this.aim ?? "";
    };
    pad.addEventListener("pointerdown", e => {
      e.preventDefault();
      if (!this.enabled || attackId !== null) return;
      attackId = e.pointerId; pad.setPointerCapture(e.pointerId);
      aimFrom(e); this.touchAttack = true; this.pressed.add("attack"); pad.classList.add("down");
    });
    pad.addEventListener("pointermove", e => { if (e.pointerId === attackId) aimFrom(e); });
    const release = (e: PointerEvent) => {
      if (e.pointerId !== attackId) return;
      attackId = null; this.touchAttack = false; this.aim = null;
      pad.classList.remove("down"); delete pad.dataset.dir;
    };
    pad.addEventListener("pointerup", release);
    pad.addEventListener("pointercancel", e => { if (e.pointerId !== attackId) return; release(e); this.queuedAim = null; this.pressed.delete("attack"); });
    pad.addEventListener("lostpointercapture", release);
    this.resetTouch = () => {
      id = attackId = null; knob.style.transform = "translate(0,0)"; delete joy.dataset.dir;
      root.querySelectorAll(".on, .down").forEach(el => el.classList.remove("on", "down"));
      delete pad.dataset.dir;
    };

  }
}
