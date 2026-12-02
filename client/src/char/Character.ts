import Phaser from "phaser";
import type { Anim, Appearance, Dir } from "@urban/shared";
import { DIRS } from "@urban/shared";

/** Layout data produced by tools/process_characters.py */
export interface CharMeta {
  body: { frameWidth: number; frameHeight: number; feet: [number, number]; rows: string[]; dirs: Dir[]; list: string[]; neck: Record<string, Record<string, [number, number, number]>> };
  head: { frameWidth: number; frameHeight: number; chin: [number, number]; rows: string[]; dirs: Dir[]; list: string[] };
}

type HeadRow = "neutral" | "blink" | "talk" | "angry" | "hurt" | "injured" | "unconscious" | "dead";

const NECK_OVERLAP = 7;      // px the chin sinks into the neck so the head never floats
const WALK_FPS = 9, RUN_FPS = 11;

/**
 * Layered character: shadow -> body -> head -> (hat/items later) -> name label.
 * The container origin is the feet point; depth = y for correct y-sorting.
 */
export class Character extends Phaser.GameObjects.Container {
  dir: Dir = "south";
  anim: Anim = "idle";
  hp = 100;
  maxHp = 100;
  private shadow: Phaser.GameObjects.Ellipse;
  private body_: Phaser.GameObjects.Sprite;
  private head: Phaser.GameObjects.Sprite;
  private heldBack: Phaser.GameObjects.Sprite;
  private heldFront: Phaser.GameObjects.Sprite;
  weapon = "fists";
  reloading = false;
  readonly label: Phaser.GameObjects.Text;
  private bubble?: Phaser.GameObjects.Container;
  private emote?: Phaser.GameObjects.Image;
  private emoteUntil = 0;
  private bubbleUntil = 0;
  private animTime = 0;
  private nextBlink = 0;
  private blinkUntil = 0;
  private hurtUntil = 0;
  private actionUntil = 0;    // attack animation lock
  look: Appearance;

  playerName: string;
  tag = "";
  constructor(scene: Phaser.Scene, x: number, y: number, name: string, look: Appearance, private meta: CharMeta, isLocal = false) {
    super(scene, x, y);
    this.playerName = name;
    this.look = look;
    this.shadow = scene.add.ellipse(0, -1, 26, 9, 0x000000, 0.32);
    this.body_ = scene.add.sprite(0, 0, `body_${look.body}`, 0)
      .setOrigin(meta.body.feet[0] / meta.body.frameWidth, meta.body.feet[1] / meta.body.frameHeight);
    this.head = scene.add.sprite(0, 0, `head_${look.head}`, 0)
      .setOrigin(meta.head.chin[0] / meta.head.frameWidth, meta.head.chin[1] / meta.head.frameHeight);
    this.heldBack = scene.add.sprite(0, -27, "weapon_pose_fists", 0).setVisible(false);
    this.heldFront = scene.add.sprite(0, -27, "weapon_pose_fists", 0).setVisible(false);
    this.add([this.shadow, this.body_, this.heldBack, this.head, this.heldFront]);
    this.label = scene.add.text(x, y, name, {
      fontFamily: "Inter, system-ui, sans-serif", fontSize: "11px", color: isLocal ? "#ffe680" : "#ffffff",
      stroke: "#000000", strokeThickness: 3, resolution: 3,
    }).setOrigin(0.5, 1).setDepth(1_000_010);
    scene.add.existing(this);
    this.nextBlink = scene.time.now + 1500 + Math.random() * 3000;
    this.refresh(0);
  }

  setDisplayName(name: string, tag?: string) {
    this.playerName = name; this.tag = tag ?? "";
    this.label.setText(this.tag ? `[${this.tag}] ${name}` : name);
  }

  setLook(look: Appearance) {
    this.look = look;
    this.body_.setTexture(`body_${look.body}`);
    this.head.setTexture(`head_${look.head}`);
  }

  /** Called when this character takes damage. */
  flashHurt() {
    this.hurtUntil = this.scene.time.now + 350;
    this.scene.tweens.add({ targets: [this.body_, this.head], alpha: 0.4, yoyo: true, duration: 70, repeat: 1 });
  }

  playAttack() {
    this.actionUntil = this.scene.time.now + 260;
  }
  setWeapon(id: string) {
    if (this.weapon === id) return;
    this.weapon = id;
    this.heldBack.setTexture(`weapon_pose_${id}`);
    this.heldFront.setTexture(`weapon_pose_${id}`);
  }

  /** Speech bubble (nine-slice of assets/ui/bubble.png, tail bottom-left) with the text inside. */
  say(text: string) {
    this.bubble?.destroy();
    const s = this.scene;
    const t = s.add.text(0, 0, text, {
      fontFamily: "Inter, system-ui, sans-serif", fontSize: "11px", color: "#15151c", wordWrap: { width: 150 }, resolution: 3,
    }).setOrigin(0, 1);
    // texture margins (px): left 32 (holds the tail), right 14, top 14, bottom 22 (tail); drawn at half scale
    const w = Math.max(46, t.width * 2 + 34), h = t.height * 2 + 50;
    const bg = s.add.nineslice(0, 0, "ui_bubble", undefined, w, h, 32, 14, 14, 22).setOrigin(0, 1).setScale(0.5);
    t.setPosition(9, -13);
    this.bubble = s.add.container(this.x, this.y, [bg, t]).setDepth(1_000_020);
    this.bubbleUntil = s.time.now + 2500 + text.length * 60;
  }

  /** Emote icon above the head (0..7, see EMOTES). */
  showEmote(i: number) {
    this.emote?.destroy();
    const img = this.scene.add.image(this.x, this.y, `ui_emote_${i}`).setOrigin(0.5, 1).setScale(0.3).setDepth(1_000_021);
    this.scene.tweens.add({ targets: img, scale: { from: 0.12, to: 0.3 }, duration: 160, ease: "Back.Out" });
    this.emote = img;
    this.emoteUntil = this.scene.time.now + 2600;
  }

  setState_(dir: Dir, anim: Anim) {
    if (anim !== this.anim) this.animTime = 0;
    this.dir = dir;
    this.anim = anim;
  }

  /** Per-frame update: choose body and head frames, attach the head, y-sort. */
  refresh(dtMs: number) {
    const now = this.scene.time.now;
    this.animTime += dtMs;
    const d = DIRS.indexOf(this.dir);
    // ---- body row ----
    let row: string;
    const a = now < this.actionUntil ? "attack" : this.weapon !== "fists" && this.anim === "idle" ? "hold" : this.anim;
    switch (a) {
      case "walk": row = `walk${1 + (Math.floor(this.animTime / (1000 / WALK_FPS)) % 4)}`; break;
      case "run": row = `run${1 + (Math.floor(this.animTime / (1000 / RUN_FPS)) % 3)}`; break;
      case "attack": row = "attack"; break;
      case "hold": row = "hold"; break;
      case "sit": row = "sit"; break;
      case "dead": row = "dead"; break;
      default: row = "idle";
    }
    const bRow = this.meta.body.rows.indexOf(row);
    this.body_.setFrame(bRow * 4 + d);
    // ---- head expression ----
    let expr: HeadRow = "neutral";
    if (this.anim === "dead") expr = this.hp <= 0 ? "dead" : "unconscious";
    else if (now < this.hurtUntil) expr = "hurt";
    else if (a === "attack") expr = "angry";
    else if (this.bubble && now < this.bubbleUntil && Math.floor(now / 160) % 2 === 0) expr = "talk";
    else if (this.hp < this.maxHp * 0.35) expr = "injured";
    if (now > this.nextBlink) { this.blinkUntil = now + 130; this.nextBlink = now + 2200 + Math.random() * 3800; }
    if (now < this.blinkUntil && (expr === "neutral" || expr === "injured")) expr = "blink";
    const hRow = this.meta.head.rows.indexOf(expr);
    this.head.setFrame(hRow * 4 + d);
    // ---- attach head to the neck point of this exact body frame ----
    const [nx, ny, rotDeg] = (this.meta.body.neck[this.look.body] ?? this.meta.body.neck.default)[`${row}_${this.dir}`] ?? [0, -44, 0];
    if (rotDeg) {
      // lying down: rotate head and move it outward from the neck along the body axis
      this.head.setRotation(Phaser.Math.DegToRad(rotDeg));
      this.head.setPosition(nx + (rotDeg > 0 ? NECK_OVERLAP : -NECK_OVERLAP), ny);
    } else {
      this.head.setRotation(0);
      this.head.setPosition(nx, ny + NECK_OVERLAP);
    }
    const frame = (this.reloading ? 2 : a === "attack" ? 1 : 0) * 4 + d;
    this.heldBack.setFrame(frame).setVisible(this.weapon !== "fists" && this.dir === "north" && this.anim !== "dead");
    this.heldFront.setFrame(frame).setVisible(this.weapon !== "fists" && this.dir !== "north" && this.anim !== "dead");
    // body bob is already in the frames; keep shadow fixed
    this.setDepth(this.y);
    const top = this.y + ny - 38;
    this.label.setPosition(this.x, top);
    if (this.bubble) {
      if (now > this.bubbleUntil) { this.bubble.destroy(); this.bubble = undefined; }
      else this.bubble.setPosition(this.x - 8, top - 12);
    }
    if (this.emote) {
      if (now > this.emoteUntil) { this.emote.destroy(); this.emote = undefined; }
      else this.emote.setPosition(this.x + (this.bubble ? -22 : 0), top - 12 + Math.sin(now / 180) * 1.5);
    }
  }

  destroy(fromScene?: boolean) {
    this.label.destroy();
    this.bubble?.destroy();
    this.emote?.destroy();
    super.destroy(fromScene);
  }
}
