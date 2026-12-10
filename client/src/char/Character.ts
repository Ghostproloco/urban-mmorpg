import Phaser from "phaser";
import { Pet } from "./Pet";
import type { Anim, Appearance, Dir } from "@urban/shared";
import { DANCE_BEAT_MS, RIDE_COLORS, RIDE_BY_ID, DIRS, HAT_FRAME, HAT_PAD, WEAPONS, type WeaponStyle } from "@urban/shared";
import { WorkProps } from "./WorkProps";
import { Held, type HeldMode } from "./Held";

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
  maxHp = 50;
  private shadow: Phaser.GameObjects.Ellipse;
  private body_: Phaser.GameObjects.Sprite;
  private head: Phaser.GameObjects.Sprite;
  private hat: Phaser.GameObjects.Sprite;
  readonly label: Phaser.GameObjects.Text;
  private bubble?: Phaser.GameObjects.Container;
  private emote?: Phaser.GameObjects.Image;
  private emoteUntil = 0;
  private bubbleUntil = 0;
  private animTime = 0;
  private nextBlink = 0;
  private blinkUntil = 0;
  private hurtUntil = 0;
  private pickupUntil = 0;
  private actionUntil = 0;    // attack animation lock
  private attackStyle: WeaponStyle = "punch";
  private held: Held;
  private heldNorth = false;
  private backImg: Phaser.GameObjects.Image;
  private rideImg: Phaser.GameObjects.Image;
  /** skateboard / bike they have out (RIDES id) and whether they can ride here (not indoors) */
  ride?: string;
  rideOn = true;
  /** paint colour (index in RIDE_COLORS) */
  rideCol?: number;
  /** board / bike trick being shown (Skatepark) */
  private rideTrick: { kind: string; at: number } | null = null;
  doRideTrick(kind: string) { this.rideTrick = { kind, at: this.scene.time.now }; }
  private backId = "";
  private backNorth = false;
  private skinFx?: Phaser.GameObjects.Sprite;
  private chargeKind: "tx" | "ex" = "tx";
  private auraFx?: Phaser.GameObjects.Sprite;
  /** NOCTURNA: silencer, lying down and the armed blood bite (the weapon itself comes through setWeapon) */
  private noc = { silent: false, prone: false, bite: false };
  private nocGlow?: Phaser.GameObjects.Image; private proneGun?: Phaser.GameObjects.Image; private proneCan?: Phaser.GameObjects.Image; private nextMist = 0; private nextSpark = 0;
  private curseFx?: Phaser.GameObjects.Sprite; private curseTick?: Phaser.Time.TimerEvent;
  carry: "pizza" | "trashpick" | undefined;
  private work: WorkProps;
  private muzzle: [number, number] | null = null;
  private waterFx!: Phaser.GameObjects.Graphics;
  swimming = false;
  burning=false;
  private flames:Phaser.GameObjects.Image[]=[];
  weapon = "fists";
  reloading = false;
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
    this.hat = scene.add.sprite(0, 0, look.hat ? `hat_${look.hat}` : "__MISSING", 0)
      .setOrigin((meta.head.chin[0] + HAT_PAD) / HAT_FRAME, (meta.head.chin[1] + HAT_PAD) / HAT_FRAME).setVisible(!!look.hat);
    this.backImg = scene.add.image(0, -30, "wp_bat").setVisible(false);
    this.rideImg = scene.add.image(0, 0, "__MISSING").setVisible(false);
    this.add([this.shadow, this.rideImg, this.backImg, this.body_, this.head, this.hat]);
    this.waterFx = scene.add.graphics().setVisible(false);
    this.held = new Held(scene);
    this.add(this.held.objects);
    this.work=new WorkProps(scene);this.add(this.work.objects);
    this.add(this.waterFx);
    if(scene.textures.exists('fx_flamer_shot'))for(const x of [-12,0,12]){
      const flame=scene.add.image(x,x===0?-20:-9,'fx_flamer_shot').setDisplaySize(28,16).setRotation(-Math.PI/2).setAlpha(.8).setVisible(false);
      this.flames.push(flame);this.add(flame);
    }
    // Keep a compact street scale while preserving the original sprite-frame anchors.
    this.setScale(0.72);
    this.label = scene.add.text(x, y, name, {
      fontFamily: "Inter, system-ui, sans-serif", fontSize: "11px", color: isLocal ? "#ffe680" : "#ffffff",
      stroke: "#000000", strokeThickness: 3, resolution: 3,
    }).setOrigin(0.5, 1).setDepth(1_000_010);
    scene.add.existing(this);
    this.nextBlink = scene.time.now + 1500 + Math.random() * 3000;
    this.refresh(0);
  }

  /** in the water: the legs are hidden under a translucent pool with ripples */
  setSwimming(on: boolean) {
    if (on === this.swimming) return;
    this.swimming = on; this.waterFx.setVisible(on); this.shadow.setVisible(!on);
    if (!on) this.waterFx.clear();
  }
  private drawWater() {
    const t = this.scene.time.now / 320, g = this.waterFx;
    g.clear();
    g.fillStyle(0x3b86c7, 0.66).fillEllipse(0, -6, 50, 24);
    g.lineStyle(2, 0xffffff, 0.6).strokeEllipse(0, -6, 50 + Math.sin(t) * 4, 24 + Math.sin(t) * 2);
    g.lineStyle(1.5, 0xffffff, 0.3).strokeEllipse(0, -6, 64 + Math.sin(t + 1.3) * 6, 31 + Math.sin(t + 1.3) * 3);
  }

  /** medal title under the name (medals.ts) */
  private wearLabel?: Phaser.GameObjects.Text;
  setWear(title?: string) {
    if ((this.wearLabel?.text ?? "") === (title ?? "")) return;
    if (!title) { this.wearLabel?.destroy(); this.wearLabel = undefined; return; }
    this.wearLabel ??= this.scene.add.text(this.x, this.y, "", { fontFamily: "Inter, system-ui, sans-serif", fontSize: "9px", fontStyle: "bold", color: "#ffd56b",
      stroke: "#000000", strokeThickness: 3, resolution: 3 }).setOrigin(0.5, 1).setDepth(1_000_010);
    this.wearLabel.setText(`« ${title} »`);
  }
  setDisplayName(name: string, tag?: string) {
    this.playerName = name; this.tag = tag ?? "";
    this.label.setText(this.tag ? `[${this.tag}] ${name}` : name);
  }

  setLook(look: Appearance) {
    this.look = look;
    this.body_.setTexture(`body_${look.body}`);
    this.head.setTexture(`head_${look.head}`);
    if (look.hat && this.scene.textures.exists(`hat_${look.hat}`)) this.hat.setTexture(`hat_${look.hat}`, 0).setVisible(true);
    else this.hat.setVisible(false);
  }

  /** Called when this character takes damage. */
  flashHurt() {
    this.hurtUntil = this.scene.time.now + 350;
    this.scene.tweens.add({ targets: [this.body_, this.head, this.hat], alpha: 0.4, yoyo: true, duration: 70, repeat: 1 });
  }

  /** Start an attack animation in the style of the weapon (punch/thrust/swing/shoot). */
  playAttack(style: WeaponStyle = "punch") {
    this.attackStyle = style;
    this.actionUntil = this.scene.time.now + (style === "swing" ? 300 : style === "shoot" ? 280 : 260);
  }

  playPickup(ms:number){this.pickupUntil=this.scene.time.now+ms;}

  setWeapon(id: string) { this.weapon = WEAPONS[id] ? id : "fists"; }
  /** the weapon slung on the back (seen by everybody); "" = none */
  setBack(id?: string) {
    const want = id && WEAPONS[id] && id !== "fists" && this.scene.textures.exists(`wp_${id}`) ? id : "";
    if (want === this.backId) return;
    this.backId = want;
    if (want) this.backImg.setTexture(`wp_${want}`);
    this.backImg.setVisible(!!want);
  }
  private canAt = -1e9; private nextBat = 0;
  setNoc(n: { silent: boolean; prone: boolean; bite: boolean }) {
    const was = this.noc, sc = this.scene, now = sc.time.now; this.noc = { ...n };
    if (!n.prone) { this.proneGun?.setVisible(false); this.proneCan?.setVisible(false); }
    if (this.weapon !== "nocturna") return;
    if (n.silent && !was.silent) {                         // the silencer is screwed on: slides in, a flash and a puff of blood smoke at the end
      this.canAt = now;
      sc.time.delayedCall(560, () => { const [x, y] = this.gunWorld(); this.burst(x, y, 7, .5); this.batFly(2); });
    } else if (!n.silent && was.silent) { const [x, y] = this.gunWorld(); this.burst(x, y, 5, .35); }
    if (n.prone && !was.prone) { this.burst(this.x, this.y - 4, 10, .7); this.batFly(3); this.ring(); }
    if (!n.prone && was.prone) this.burst(this.x, this.y - 4, 6, .45);
    if (n.bite && !was.bite) { this.batFly(5); this.ring(0xff2a4a); }
  }
  /** lying down: the whole body (and head) is laid flat, head towards the aim; the rifle is drawn over them at head height */
  private proneLayout(prone: boolean, now: number, nx: number, ny: number) {
    const b = this.body_, h = this.head;
    if (!prone) { b.setRotation(0).setPosition(0, 0).setScale(1); this.shadow.setScale(1).setPosition(0, -1); return; }
    const dir = this.dir, th = dir === "east" ? 90 : dir === "west" ? -90 : dir === "south" ? 180 : 0, r = Phaser.Math.DegToRad(th);
    const ox = dir === "east" ? -22 : dir === "west" ? 22 : 0, oy = dir === "east" || dir === "west" ? -9 : dir === "south" ? -26 : -3;
    const sq = dir === "north" ? .62 : 1, rot = (x: number, y: number): [number, number] => [x * Math.cos(r) - y * Math.sin(r), x * Math.sin(r) + y * Math.cos(r)];
    b.setRotation(r).setPosition(ox, oy).setScale(1, sq);
    const [hx, hy] = rot(nx, (ny + NECK_OVERLAP) * (dir === "north" ? 1 : 1) - 2); h.setRotation(r).setPosition(ox + hx, oy + hy * sq);
    this.shadow.setScale(dir === "east" || dir === "west" ? 2.3 : 1.3, dir === "east" || dir === "west" ? 1 : 2.4).setPosition(ox * .5, -1);
    const sc = this.scene, art = (sc.cache.json.get("weapons") as { weapons: Record<string, { sc?: number; views: Record<string, { w: number; h: number; grip: [number, number] }>; alive?: { n: number } }> }).weapons.nocturna;
    if (!this.proneGun) { this.proneGun = sc.add.image(0, 0, "wp_nocturna_east"); this.add(this.proneGun); this.proneCan = sc.add.image(0, 0, "nocturna_can"); this.add(this.proneCan); }
    const v = art.views[dir], g = this.proneGun, fwd: Record<Dir, [number, number]> = { east: [1, 0], west: [-1, 0], north: [0, -1], south: [0, 1] };
    const live = (dir === "east" || dir === "west") && sc.textures.exists("wpa_nocturna");
    const k = (art.sc ?? 1) * 1.05;
    if (live) g.setTexture("wpa_nocturna", Math.floor(now / 125) % (art.alive?.n ?? 12)).setOrigin(dir === "west" ? 1 - v.grip[0] / v.w : v.grip[0] / v.w, v.grip[1] / v.h).setFlipX(dir === "west");
    else g.setTexture(`wp_nocturna_${dir}`).setOrigin(v.grip[0] / v.w, v.grip[1] / v.h).setFlipX(false);
    const hd = [h.x, h.y], lift = dir === "east" || dir === "west" ? -1 : 0;
    g.setVisible(true).setScale(k).setPosition(hd[0] + fwd[dir][0] * 1, hd[1] + lift + fwd[dir][1] * 3);
    const can = this.proneCan!;
    if (this.noc.silent) {
      const tx = (art.views[dir] as { tip?: [number, number] }).tip ?? [v.w, v.h / 2], e = Math.min(1, (now - this.canAt) / 600), ee = 1 - Math.pow(1 - e, 3);
      const rotc = dir === "north" ? -90 : dir === "south" ? 90 : 0;
      can.setVisible(true).setScale(k).setFlipX(dir === "west").setRotation(Phaser.Math.DegToRad(rotc)).setOrigin(.72, .5).setAlpha(.35 + .65 * ee)
        .setPosition(g.x + (tx[0] - v.grip[0]) * k * (dir === "west" ? 1 : 1) + fwd[dir][0] * (1 - ee) * 18, g.y + (tx[1] - v.grip[1]) * k + fwd[dir][1] * (1 - ee) * 18 - (1 - ee) * 10);
    } else can.setVisible(false);
  }
  /** where the muzzle of the rifle is, in world pixels */
  private gunWorld(): [number, number] {
    const can = this.held.objects[5] as Phaser.GameObjects.Image, g = this.noc.prone && this.proneGun ? this.proneCan?.visible ? this.proneCan : this.proneGun : can.visible ? can : (this.held.objects[1] as Phaser.GameObjects.Image);
    return [this.x + g.x * this.scaleX, this.y + g.y * this.scaleY];
  }
  /** red glowing smoke that rises and fades */
  private burst(x: number, y: number, n: number, size: number) {
    if (!this.scene.textures.exists("glow")) return;
    for (let i = 0; i < n; i++) {
      const p = this.scene.add.image(x + (Math.random() - .5) * 10, y + (Math.random() - .5) * 6, "glow").setTint(i % 3 ? 0xff2a4a : 0xb02cff).setBlendMode(Phaser.BlendModes.ADD).setDepth(1_000_024).setScale(size * .3).setAlpha(.7);
      this.scene.tweens.add({ targets: p, x: p.x + (Math.random() - .5) * 34, y: p.y - 10 - Math.random() * 26, scale: size * (.6 + Math.random() * .5), alpha: 0, duration: 520 + Math.random() * 420, onComplete: () => p.destroy() });
    }
  }
  /** an expanding blood-red ring on the ground */
  private ring(col = 0xff2040) {
    if (!this.scene.textures.exists("glow")) return;
    const r = this.scene.add.image(this.x, this.y - 2, "glow").setTint(col).setBlendMode(Phaser.BlendModes.ADD).setDepth(this.y - 1).setScale(.2, .08).setAlpha(.8);
    this.scene.tweens.add({ targets: r, scaleX: 1.5, scaleY: .55, alpha: 0, duration: 620, ease: "Cubic.easeOut", onComplete: () => r.destroy() });
  }
  /** bats that flutter out of the rifle and vanish */
  batFly(n: number) {
    const sc = this.scene; if (!sc.textures.exists("nocturna_bat")) return;
    const [gx, gy] = this.gunWorld();
    for (let i = 0; i < n; i++) {
      const b = sc.add.image(gx, gy - 4, "nocturna_bat").setDepth(1_000_027).setScale(.13 + Math.random() * .07).setAlpha(0).setTint(0xff5a78);
      const ang = -Math.PI / 2 + (Math.random() - .5) * 2.2, d = 44 + Math.random() * 46, flap = sc.tweens.add({ targets: b, scaleY: b.scaleY * .35, duration: 70, yoyo: true, repeat: -1 });
      sc.tweens.add({ targets: b, x: gx + Math.cos(ang) * d, y: gy + Math.sin(ang) * d - 12, alpha: { from: 1, to: 0 }, angle: (Math.random() - .5) * 50, duration: 900 + Math.random() * 500, delay: i * 80, ease: "Sine.easeOut", onStart: () => b.setAlpha(1), onComplete: () => { flap.stop(); b.destroy(); } });
    }
  }
  /** the vampire rifle is alive: a heartbeat glow on the weapon, rising sparks when still, blood mist behind the feet when walking */
  private vampFx(now: number, prone: boolean) {
    const sc = this.scene, wimg = this.held.objects[1] as Phaser.GameObjects.Image;
    if (!this.nocGlow) { this.nocGlow = sc.add.image(0, 0, "glow").setTint(0xff2040).setBlendMode(Phaser.BlendModes.ADD); this.add(this.nocGlow); }
    const beat = Math.pow(Math.max(0, Math.sin(now / 310)), 6) + .6 * Math.pow(Math.max(0, Math.sin(now / 310 - .9)), 6), big = this.noc.bite ? 1.7 : 1;
    const gx = prone && this.proneGun ? this.proneGun.x : wimg.visible ? wimg.x : 8, gy = prone && this.proneGun ? this.proneGun.y : wimg.visible ? wimg.y : -26;
    this.nocGlow.setVisible(true).setPosition(gx, gy).setScale((.2 + .1 * beat) * big).setAlpha(Math.min(1, (.3 + .5 * beat) * big));
    const puff = (x: number, y: number, rise: number, from: number, to: number, ms: number, depth: number) => {
      const p = sc.add.image(x, y, "glow").setTint(0xff2a4a).setBlendMode(Phaser.BlendModes.ADD).setDepth(depth).setScale(from).setAlpha(.55);
      sc.tweens.add({ targets: p, y: y - rise, scale: to, alpha: 0, duration: ms, onComplete: () => p.destroy() });
    };
    if (now >= this.nextBat && (this.anim === "idle" || prone)) { this.nextBat = now + 3200 + Math.random() * 3500; this.batFly(1); }
    if ((this.anim === "walk" || this.anim === "run") && !prone && now >= this.nextMist) { this.nextMist = now + 110; puff(this.x + (Math.random() - .5) * 8, this.y - 3, 4, .14, .36, 560, this.y - 1); }
    else if ((this.anim === "idle" || prone) && now >= this.nextSpark) { this.nextSpark = now + (this.noc.bite ? 140 : 420); puff(this.x + (gx + (Math.random() - .5) * 14) * this.scaleX, this.y + (gy + (Math.random() - .5) * 6) * this.scaleY, 18, .05, .02, 760, 1_000_024); }
  }
  /** Sobrecarga: electric hair, eyes and sparks over the character, plus a flame of lightning at the feet */
  setCharged(on: boolean, kind: "tx" | "ex" = "tx") {
    if (on === !!this.skinFx && (!on || this.chargeKind === kind)) return;
    this.skinFx?.destroy(); this.auraFx?.destroy(); this.skinFx = this.auraFx = undefined;
    if (!on) return;
    if (!this.scene.textures.exists(`${kind}_skin`)) return;
    this.chargeKind = kind;
    this.auraFx = this.scene.add.sprite(0, 4, `${kind}_aura`).setOrigin(.5, .92).setScale(kind === "ex" ? 1.1 : 1.25).setBlendMode(Phaser.BlendModes.ADD).setAlpha(.9);
    this.auraFx.play(`${kind}_aura`);
    this.skinFx = this.scene.add.sprite(0, 3, `${kind}_skin`, 0).setOrigin(.5, 1).setScale(kind === "ex" ? .7 : .62).setBlendMode(Phaser.BlendModes.ADD);
    this.add([this.auraFx, this.skinFx]);
  }
  /** Eclipse curse: flames and ribbons wrap the victim */
  setCurse(on: boolean) {
    this.curseFx?.destroy(); this.curseTick?.remove(); this.curseFx = undefined; this.curseTick = undefined;
    if (!on || !this.scene.textures.exists("ex_skin")) return;
    const fx = this.scene.add.sprite(0, 3, "ex_skin", 0).setOrigin(.5, 1).setScale(.62).setBlendMode(Phaser.BlendModes.ADD).setAlpha(.85);
    this.add(fx); this.curseFx = fx; let flip = 0;
    this.curseTick = this.scene.time.addEvent({ delay: 190, loop: true, callback: () => { if (fx.active) fx.setFrame(++flip % 2); } });
  }
  muzzleWorld(): [number, number] | null {
    return this.muzzle ? [this.x + this.muzzle[0] * this.scaleX, this.y + this.muzzle[1] * this.scaleY] : null;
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
  /** show-off: spin on the spot (all four facings, swinging) for `ms` */
  spin(ms: number) { this.spinStart = this.scene.time.now; this.spinUntil = this.spinStart + ms; }
  private spinStart = 0; private spinUntil = 0;
  // ---- little animation touches drawn around the character (never move the body sprites themselves) ----
  private shownAnim: Anim | null = null;
  private dizzy: Phaser.GameObjects.Star[] | null = null;
  private nextDust = 0;
  private motionFx(now: number) {
    const cam = this.scene.cameras.main, onScreen = this.visible && cam.worldView.contains(this.x, this.y);
    const prev = this.shownAnim; this.shownAnim = this.anim;
    if (prev !== null && prev !== this.anim && onScreen) {
      if (this.anim === "dead") this.fallFx();
      else if (prev === "dead") this.getUpFx();
    }
    // knocked out: three little stars circling over the head
    if (this.anim === "dead" && this.visible) {
      const stars = this.dizzy ??= [0, 1, 2].map(() => this.scene.add.star(0, 0, 5, 3.4, 8, 0xffe066).setStrokeStyle(2, 0x8a5a00, .9));
      const t = now / 260, cx = this.x, cy = this.y - 47;
      stars.forEach((st, i) => {
        const a = t + (i * Math.PI * 2) / 3, front = Math.sin(a) > 0;
        st.setPosition(cx + Math.cos(a) * 22, cy + Math.sin(a) * 5).setScale(front ? 1 : .75).setAlpha(front ? 1 : .7)
          .setRotation(t * 1.5).setDepth(this.y + (front ? 30 : -1));
      });
    } else if (this.dizzy) { this.dizzy.forEach((st) => st.destroy()); this.dizzy = null; }
    // running: small dust puffs kicked up behind the feet
    if (this.anim === "run" && !this.swimming && onScreen && now >= this.nextDust) {
      this.nextDust = now + 170;
      const back = { south: [0, -4], north: [0, 4], east: [-8, 0], west: [8, 0] }[this.dir] ?? [0, 0];
      const d = this.scene.add.circle(this.x + back[0] + (Math.random() - .5) * 6, this.y - 2 + back[1], 5 + Math.random() * 3, 0xeee6d6, .8).setDepth(this.y - 1);
      this.scene.tweens.add({ targets: d, scale: 2.2, alpha: 0, y: d.y - 6, duration: 420, ease: "Quad.easeOut", onComplete: () => d.destroy() });
    }
  }
  private puff(n: number, spread: number, col = 0xd8ceba) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, d = this.scene.add.circle(this.x, this.y - 3, 3 + Math.random() * 3, col, .6).setDepth(this.y + 1);
      this.scene.tweens.add({ targets: d, x: this.x + Math.cos(a) * spread, y: this.y - 3 + Math.sin(a) * spread * .35 - 4, scale: 2, alpha: 0, duration: 450 + Math.random() * 200, ease: "Cubic.easeOut", onComplete: () => d.destroy() });
    }
  }
  /** falling down: a dust cloud and a flat impact ring */
  private fallFx() {
    this.puff(9, 26);
    const ring = this.scene.add.ellipse(this.x, this.y - 1, 16, 6).setStrokeStyle(2, 0xffffff, .7).setDepth(this.y);
    this.scene.tweens.add({ targets: ring, scaleX: 3.4, scaleY: 3.4, alpha: 0, duration: 380, ease: "Cubic.easeOut", onComplete: () => ring.destroy() });
  }
  /** getting back up: springs up from the feet with a puff */
  private getUpFx() {
    this.puff(6, 18);
    const base = this.scaleY;
    this.scene.tweens.add({ targets: this, scaleY: { from: base * .6, to: base }, duration: 300, ease: "Back.easeOut" });
  }
  /** dance move (index in DANCES) while standing still; undefined = not dancing */
  dance: number | undefined = undefined;
  /** server clock offset (ms): every screen counts the same beats, so dancers move together */
  static clock = 0;
  private danceFrame(dtMs: number) {
    const beat = (Date.now() + Character.clock) / DANCE_BEAT_MS, k = Math.floor(beat), f = beat - k, hop = Math.abs(Math.sin(f * Math.PI));
    const real = this.dir;
    let dx = 0, dy = 0;
    switch (this.dance) {
      case 0: this.dir = "south"; dy = -hop * 9; break;                                                       // jump
      case 1: this.dir = k % 2 ? "east" : "west"; dx = (k % 2 ? 1 : -1) * 5 * Math.sin(f * Math.PI); dy = -hop * 3; break;   // side step
      case 2: this.dir = (["south", "west", "north", "east"] as Dir[])[Math.floor(beat * 2) % 4]; dy = -hop * 4; break;       // spin
      default: this.dir = "south"; dx = Math.sin(beat * Math.PI) * 5; dy = -Math.abs(Math.sin(beat * Math.PI * 2)) * 3;  // groove
    }
    this.refreshBody(dtMs); this.dir = real;
    for (const o of [this.body_, this.head, this.hat, ...this.held.objects] as unknown as { x: number; y: number }[]) { o.x += dx; o.y += dy; }
    this.shadow.setScale(1 + dy / 30, 1 + dy / 40);
  }
  /** the pet trailing this character (shop "Pet Corner") */
  pet?: Pet;
  setPet(id?: string) {
    if ((this.pet?.id) === (Pet.valid(id) ? id : undefined)) return;
    this.pet?.destroy(); this.pet = Pet.valid(id) ? new Pet(this.scene, id!, this.x - 26, this.y + 6) : undefined;
  }
  refresh(dtMs: number) { this.refreshPose(dtMs); this.applyRide(); }
  /** standing on the board / on the bike: draw it under you and lift the rider */
  private applyRide() {
    const def = this.ride && this.rideOn && !this.swimming && this.anim !== "dead" && this.anim !== "sit" ? RIDE_BY_ID[this.ride] : undefined;
    if (!def) { this.rideImg.setVisible(false); return; }
    const side = this.dir === "east" || this.dir === "west", img = this.rideImg;
    const col = RIDE_COLORS[this.rideCol ?? -1], tex = `ride_${def.id}_${side ? "side" : "front"}${col ? `_${col.id}` : ""}`;
    img.setTexture(this.scene.textures.exists(tex) ? tex : `ride_${def.id}_${side ? "side" : "front"}`).setFlipX(this.dir === "west").setVisible(true).setAngle(0).setScale(1);
    if (def.id === "skateboard") img.setOrigin(.5, .5).setPosition(0, 1);
    else img.setOrigin(.5, 1).setPosition(side ? (this.dir === "west" ? -3 : 3) : 0, 6);
    if (def.id === "bike" && this.dir === "south") this.moveAbove(img as never, this.hat as never);      // front wheel in front of you
    else this.moveBelow(img as never, this.backImg as never);
    let hop = 0;
    const tr = this.rideTrick, at = tr ? this.scene.time.now - tr.at : 0;
    if (tr && at > 650) this.rideTrick = null;
    else if (tr) {
      const k = at / 650; hop = Math.sin(k * Math.PI) * 18;                      // everybody jumps
      if (tr.kind === "kickflip") img.setScale(1, Math.cos(k * Math.PI * 4));     // the board flips under your feet
      if (tr.kind === "spin") img.setAngle(k * 360);
      img.y -= hop * .8;
    }
    for (const o of [this.body_, this.head, this.hat, ...this.held.objects] as unknown as { y: number }[]) o.y -= def.lift + hop;
  }
  private refreshPose(dtMs: number) {
    const now = this.scene.time.now;
    this.pet?.update(this.x, this.y, this.dir, dtMs, this.visible && !this.swimming && this.anim !== "dead");
    this.motionFx(now);
    if (this.dance !== undefined && this.anim === "idle" && now >= this.spinUntil && !this.swimming) return this.danceFrame(dtMs);
    if (now >= this.spinUntil) return this.refreshBody(dtMs);
    const real = this.dir;                                   // the real facing (sent to the server) is restored afterwards
    this.dir = (["south", "west", "north", "east"] as Dir[])[Math.floor((now - this.spinStart) / 85) % 4];
    if (now >= this.actionUntil) this.playAttack("swing");
    this.refreshBody(dtMs); this.dir = real;
  }
  private refreshBody(dtMs: number) {
    for(const [i,f] of this.flames.entries())f.setVisible(this.burning&&!this.swimming&&this.anim!=='dead').setAlpha(.7+.15*Math.sin(this.scene.time.now*.02+i)).setDisplaySize(27+4*Math.sin(this.scene.time.now*.016+i),16);
    if (this.swimming) this.drawWater();
    const now = this.scene.time.now;
    this.animTime += dtMs;
    const prone = this.noc.prone && this.anim !== "dead" && this.anim !== "sit" && !this.carry;
    const d = DIRS.indexOf(prone && this.dir === "south" ? "north" : this.dir);       // lying towards the camera we see the back
    // ---- body row ----
    let row: string;
    const left = this.actionUntil - now;
    let a: string, mode: HeldMode = "hold", u = 0;
    if (left > 0) {
      if (this.attackStyle === "swing") {
        if (left > 150) { a = "windup"; mode = "windup"; } else { a = "attack"; mode = "swing"; u = 1 - left / 150; }
      } else if (this.attackStyle === "shoot") { a = "aim"; mode = "aim"; u = 1 - left / 280; }
      else { a = "thrust"; mode = "thrust"; u = 1 - left / 260; }
    } else if (this.reloading && this.weapon !== "fists" && this.anim === "idle") { a = "reload"; mode = "reload"; }
    else if (now < this.hurtUntil && (this.anim === "idle" || this.anim === "walk" || this.anim === "run")) a = "hit";
    else a = this.anim;
    if (this.anim === "idle" && WEAPONS[this.weapon]?.kind === "gun" && a === "idle") a = "aim";
    if(this.carry && this.anim==="idle") a="aim";
    if (prone) { a = "idle"; mode = "hold"; }
    if(now<this.pickupUntil && this.carry==="trashpick") a="thrust";
    switch (a) {
      case "walk": row = `walk${1 + (Math.floor(this.animTime / (1000 / WALK_FPS)) % 4)}`; break;
      case "run": row = `run${1 + (Math.floor(this.animTime / (1000 / RUN_FPS)) % 3)}`; break;
      case "attack": row = "attack"; break;
      case "windup": row = "windup"; break;
      case "thrust": row = "thrust"; break;
      case "aim": row = "aim"; break;
      case "reload": row = "reload"; break;
      case "hit": row = "hit"; break;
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
    else if (prone) expr = "angry";
    else if (mode !== "hold" && mode !== "reload") expr = "angry";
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
    this.proneLayout(prone, now, nx, ny);
    if (this.hat.visible) this.hat.setFrame(d).setPosition(this.head.x, this.head.y).setRotation(this.head.rotation);
    // hands and weapon: drawn above the body, but behind the head when we only see the character's back
    const neckMap = this.meta.body.neck[this.look.body] ?? this.meta.body.neck.default;
    const idleNeck = neckMap[`idle_${this.dir}`] ?? [nx, ny, 0];
    const showHeld = this.anim !== "dead" && this.anim !== "sit" && a !== "hit" && !prone;
    this.muzzle = this.held.update({ weapon: this.weapon, dir: this.dir, mode, u, neckDelta: [nx - idleNeck[0], ny - idleNeck[1]], visible: showHeld && !this.carry, move: this.anim, t: now, silent: this.noc.silent, canK: (now - this.canAt) / 600 });
    this.work.update(this.carry,this.dir,ny-idleNeck[1],now<this.pickupUntil?Math.sin((1-(this.pickupUntil-now)/650)*Math.PI):0,showHeld);
    const north = this.dir === "north";
    if (north !== this.heldNorth) {
      this.heldNorth = north;
      if (north) for (const o of [...this.held.objects,...this.work.objects]) this.moveTo(o, this.getIndex(this.head));
      else for (const o of [...this.held.objects,...this.work.objects]) this.bringToTop(o);
      this.moveAbove(this.hat as never, this.head as never);
    }
    // weapon slung on the back: behind the body, except when we look at the character's back
    if (this.backId) {
      const b = this.backImg, hide = this.anim === "dead" || this.anim === "sit" || !!this.carry || this.backId === this.weapon;
      b.setVisible(!hide);
      const sc = (this.scene.cache.json.get("weapons") as { weapons: Record<string, { kind: string }> }).weapons[this.backId]?.kind === "melee" ? 0.85 : 0.6;
      b.setScale(sc).setFlipX(this.dir === "west");
      if (this.dir === "east") b.setPosition(-11, -35).setRotation(Phaser.Math.DegToRad(-76));
      else if (this.dir === "west") b.setPosition(11, -35).setRotation(Phaser.Math.DegToRad(76));
      else if (this.dir === "south") b.setPosition(11, -43).setRotation(Phaser.Math.DegToRad(-32));
      else b.setPosition(0, -30).setRotation(Phaser.Math.DegToRad(-38));
      if (north !== this.backNorth) { this.backNorth = north; if (north) this.moveTo(b, this.getIndex(this.head)); else this.moveTo(b, 1); }
    }
    if (this.skinFx) {
      const col = { south: 0, north: 1, east: 2, west: 3 }[this.dir] ?? 0;
      this.skinFx.setFrame(col + 4 * (Math.floor(now / 110) % 2));
      this.auraFx?.setDepth(0);
    }
    if ((this.weapon === "nocturna" || this.weapon === "nocturna_fangs") && this.anim !== "dead" && this.anim !== "sit" && !this.carry && this.scene.textures.exists("glow")) this.vampFx(now, prone);
    else this.nocGlow?.setVisible(false);
    // body bob is already in the frames; keep shadow fixed
    this.setDepth(this.y);
    const top = this.y + (ny - 38 - (this.hat.visible ? 9 : 0)) * this.scaleY;
    if (this.wearLabel) { this.wearLabel.setPosition(this.x, top).setVisible(this.label.visible && this.visible); this.label.setPosition(this.x, top - 10); }
    else this.label.setPosition(this.x, top);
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
    this.dizzy?.forEach((st) => st.destroy()); this.dizzy = null;
    this.label.destroy(); this.wearLabel?.destroy();
    this.bubble?.destroy();
    this.emote?.destroy();
    this.pet?.destroy(); this.pet = undefined;
    super.destroy(fromScene);
  }
}
