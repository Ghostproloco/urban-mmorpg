// Hands and weapon of a character, drawn as separate pieces on top of the hand-less body.
// The anchors below are the sleeve cuffs of every body frame (80x72 frames, feet at 40,68), measured from the body sheets.
import Phaser from "phaser";
import { WEAPONS, type Dir } from "@urban/shared";

type P = [number, number];
interface ArtView { w: number; h: number; grip: P; tip?: P }
interface WeaponArt extends ArtView { alive?: { fw: number; fh: number; n: number }; flair?: boolean; twoHand?: boolean; holdDelta?: number; sc?: number; views?: Record<Dir, ArtView> }
const FEET: P = [40, 68];
const WEAPON_SCALE = 1.9;

export type HeldMode = "hold" | "windup" | "swing" | "thrust" | "aim" | "reload";

/** h = the active (weapon) hand, s = the other hand. Frame coordinates. */
const ANCHORS: Record<string, Record<Dir, { h: P; s: P }>> = {
  idle:   { south: { h: [23, 45], s: [55, 45] }, north: { h: [57, 44], s: [23, 44] }, west: { h: [41, 46], s: [43, 46] }, east: { h: [41, 46], s: [39, 46] } },
  windup: { south: { h: [22, 13], s: [58, 38] }, north: { h: [56, 13], s: [22, 40] }, west: { h: [55, 13], s: [53, 37] }, east: { h: [25, 12], s: [28, 37] } },
  attack: { south: { h: [60, 32], s: [33, 48] }, north: { h: [59, 45], s: [17, 35] }, west: { h: [24, 47], s: [45, 38] }, east: { h: [49, 51], s: [33, 38] } },
  thrust: { south: { h: [34, 38], s: [47, 40] }, north: { h: [66, 32], s: [22, 40] }, west: { h: [18, 31], s: [47, 40] }, east: { h: [62, 33], s: [33, 40] } },
  aim:    { south: { h: [31, 35], s: [50, 35] }, north: { h: [58, 27], s: [22, 28] }, west: { h: [16, 28], s: [17, 34] }, east: { h: [63, 28], s: [62, 34] } },
  reload: { south: { h: [35, 39], s: [46, 39] }, north: { h: [56, 35], s: [25, 35] }, west: { h: [29, 36], s: [45, 37] }, east: { h: [47, 34], s: [31, 35] } },
};

/** Weapon angles in degrees for east; 0 = pointing right, +90 = down. West mirrors east. */
const ANGLES = {
  hold:   { melee: { east: -55, south: -105, north: -75 }, gun: { east: 0, south: 90, north: -90 } },
  windup: { east: -115, south: -98, north: -82 },
  swing:  { east: 55, south: 78, north: 72 },
  thrust: { east: 0, south: 90, north: -90 },
  aim:    { east: 0, south: 90, north: -90 },
  reload: { east: -55, south: -70, north: -70 },
};
/** two-handed swords (ECLIPSE): blade angle (east/south/north; west mirrors east) and the body pose the hands copy, per movement.
 *  idle = guard with the blade up in front, walk = carried forward and low, run = held low with the blade trailing behind. */
const TWO_HAND = {
  idle: { row: "aim",    angle: { east: -72, south: -100, north: -80 },  sway: [.003, 2.5] },
  walk: { row: "reload", angle: { east: -46, south: -78,  north: -102 }, sway: [.011, 4] },
  run:  { row: "idle",   angle: { east: -150, south: -128, north: -52 }, sway: [.019, 6] },
} as const;
/** flair guns (TEMPESTAD) in the hold stance are drawn rotated like a sword: blade-less angles for idle (low-ready, breathing),
 *  walk (carried lower) and run (barrel up across the chest, swaying). While shooting the fixed per-direction art is used again. */
const GUN_POSE = {
  idle: { row: "aim",    angle: { east: -32, south: 52, north: -52 },   sway: [.003, 2.5] },
  walk: { row: "reload", angle: { east: -16, south: 66, north: -68 },   sway: [.011, 4] },
  run:  { row: "idle",   angle: { east: -62, south: 120, north: -118 }, sway: [.019, 6] },
} as const;
const FORWARD: Record<Dir, P> = { east: [1, 0], west: [-1, 0], south: [0, 1], north: [0, -1] };
const POSES = ["open", "fist", "grip_v", "grip_h", "trigger", "cup"];
const VIEWS: Dir[] = ["south", "north", "west", "east"];
const ease = (t: number) => 1 - (1 - t) * (1 - t);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export interface HeldInput {
  weapon: string; dir: Dir; mode: HeldMode; u: number; neckDelta: P; visible: boolean; move?: string; t?: number;
  silent?: boolean; canK?: number;      // silencer fitted / attach progress 0..1
}

export class Held {
  private weapon: Phaser.GameObjects.Image;
  private handH: Phaser.GameObjects.Sprite;
  private handS: Phaser.GameObjects.Sprite;
  private fx: Phaser.GameObjects.Graphics;
  private can: Phaser.GameObjects.Image;
  private scene: Phaser.Scene;
  private arms: Phaser.GameObjects.Graphics;
  private current = "";
  private drawAt = -1e9;
  private meta: Record<string, WeaponArt>;
  readonly objects: Phaser.GameObjects.GameObject[];

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.meta = (scene.cache.json.get("weapons") as { weapons: Held["meta"] }).weapons;
    this.weapon = scene.add.image(0, 0, "wp_bat").setVisible(false);
    this.handH = scene.add.sprite(0, 0, "hands", 0).setVisible(false);
    this.handS = scene.add.sprite(0, 0, "hands", 0).setVisible(false);
    this.arms = scene.add.graphics();
    this.fx = scene.add.graphics();
    this.can = scene.add.image(0, 0, "nocturna_can").setVisible(false);
    this.objects = [this.arms, this.weapon, this.handS, this.handH, this.fx, this.can];
  }

  private setWeapon(id: string) {
    if (this.current === id) return;
    this.current = id;
    const m = this.meta[id];
    if (!m) { this.weapon.setVisible(false); return; }
    this.weapon.setTexture(`wp_${id}`).setOrigin(m.grip[0] / m.w, m.grip[1] / m.h);
  }

  private hand(s: Phaser.GameObjects.Sprite, pose: string, view: Dir, pos: P, flipX = false) {
    s.setFrame(POSES.indexOf(pose) * 4 + VIEWS.indexOf(view)).setPosition(pos[0] - FEET[0], pos[1] - FEET[1]).setFlipX(flipX).setVisible(true);
  }

  /** Update the pieces for this frame. Returns the weapon tip (container coordinates) while a shot or swing is on. */
  update(i: HeldInput): P | null {
    this.fx.clear();
    this.arms.clear();
    const def = WEAPONS[i.weapon];
    const armed = !!def && i.weapon !== "fists";
    if (!i.visible || !def || (!armed && i.mode !== "thrust")) {
      this.weapon.setVisible(false); this.handH.setVisible(false); this.handS.setVisible(false); this.can.setVisible(false);
      return null;
    }
    if (this.current !== i.weapon && this.meta[i.weapon]?.flair) this.drawAt = i.t ?? 0;          // limited weapons are drawn with a flourish
    this.setWeapon(i.weapon);
    const dir = i.dir, east = dir === "west" ? "east" : dir;       // west is the mirror of east
    const mirror = dir === "west";
    const gun = def.kind === "gun", zoom=def.visualScale??1;
    let hand: P, other: P, angle: number;               // angle for east/south/north
    let pose: string = gun ? "trigger" : "grip_v", otherPose: string | null = null;
    const A = (row: string) => ANCHORS[row][dir];
    let kick = 0;

    switch (i.mode) {
      case "windup": {
        hand = A("windup").h; other = A("windup").s; angle = ANGLES.windup[east as "east"];
        otherPose = null; break;
      }
      case "swing": {
        const t = ease(i.u), a = A("windup").h, b = A("attack").h;
        hand = [lerp(a[0], b[0], t), lerp(a[1], b[1], t)]; other = A("attack").s;
        angle = lerp(ANGLES.windup[east as "east"], ANGLES.swing[east as "east"], t);
        break;
      }
      case "thrust": {
        const f = FORWARD[dir], back = 7 * (1 - Math.min(1, i.u * 3.2));          // pulled back, then driven forward
        const h = A("thrust").h;
        hand = [h[0] - f[0] * back, h[1] - f[1] * back]; other = A("thrust").s;
        angle = ANGLES.thrust[east as "east"]; pose = armed ? "grip_h" : "fist"; otherPose = armed ? null : "fist";
        break;
      }
      case "aim": {
        const f = FORWARD[dir], h = A("aim").h; kick = i.u < 0.3 ? 2.5 * (1 - i.u / 0.3) : 0;   // recoil
        hand = [h[0] - f[0] * kick, h[1] - f[1] * kick]; other = A("aim").s;
        angle = ANGLES.aim[east as "east"]; otherPose = "cup"; break;
      }
      case "reload": {
        hand = A("reload").h; other = A("reload").s; angle = ANGLES.reload[east as "east"];
        pose = "grip_h"; otherPose = "cup"; break;
      }
      default: {                                               // hold: follows the body bob
        const two = !gun && armed && !!this.meta[i.weapon]?.twoHand;
        const T = TWO_HAND[i.move === "run" ? "run" : i.move === "walk" ? "walk" : "idle"];
        const fg = gun && !!this.meta[i.weapon]?.flair, G = GUN_POSE[i.move === "run" ? "run" : i.move === "walk" ? "walk" : "idle"];
        const row = fg ? G.row : gun ? "aim" : two ? T.row : "idle";
        const h = A(row).h;
        hand = [h[0] + i.neckDelta[0], h[1] + i.neckDelta[1]]; other = A(row).s; otherPose = gun ? "cup" : null;
        angle = fg ? G.angle[east as "east"] + Math.sin((i.t ?? 0) * G.sway[0]) * G.sway[1] : two ? T.angle[east as "east"] + Math.sin((i.t ?? 0) * T.sway[0]) * T.sway[1]
          : (gun ? ANGLES.hold.gun : ANGLES.hold.melee)[east as "east"] + (gun ? 0 : this.meta[i.weapon]?.holdDelta ?? 0);
      }
    }

    const art = this.meta[i.weapon];
    if (art?.flair && i.mode === "hold" && i.t !== undefined) {
      const t = i.t, mv = i.move;
      if (gun && mv === "run") hand = [hand[0], hand[1] + Math.sin(t * .02) * 1.4];     // bounce of the run
      const dk = Math.min(1, (t - this.drawAt) / 450);           // draw: the weapon swings up into the hands
      if (dk < 1) { const e = 1 - Math.pow(1 - dk, 3); hand = [hand[0], hand[1] + (1 - e) * 18]; angle -= (1 - e) * 85; }
    }
    // weapon sprite: for west the sprite is mirrored and the angle reflected
    const screen = mirror ? 180 - angle : angle;
    if (armed) {
      const meta = this.meta[i.weapon], view = meta.flair && gun && i.mode === "hold" ? undefined : meta.views?.[dir];
      if (view) {
        this.weapon.setTexture(`wp_${i.weapon}_${dir}`).setOrigin(view.grip[0] / view.w, view.grip[1] / view.h)
          .setVisible(true).setScale((meta.sc ?? 1)*zoom).setFlipX(false).setRotation(0)
          .setPosition(hand[0] - FEET[0], hand[1] - FEET[1]);
      } else {
        const al = meta.alive && i.mode === "hold" && i.t !== undefined && this.scene.textures.exists(`wpa_${i.weapon}`) ? meta.alive : null;
        if (al) this.weapon.setTexture(`wpa_${i.weapon}`, Math.floor(i.t! / 125) % al.n); else this.weapon.setTexture(`wp_${i.weapon}`);
        this.weapon.setOrigin(mirror ? 1 - meta.grip[0] / meta.w : meta.grip[0] / meta.w, meta.grip[1] / meta.h);
        this.weapon.setVisible(true).setScale((meta.sc ?? WEAPON_SCALE)*zoom).setFlipX(mirror).setRotation(Phaser.Math.DegToRad(mirror ? -angle : angle))
          .setPosition(hand[0] - FEET[0], hand[1] - FEET[1]);
      }
    } else this.weapon.setVisible(false);
    if (!gun && armed && this.meta[i.weapon]?.twoHand && i.mode !== "windup") {          // two-handed grip: the other hand sits on the pommel
      const r = Phaser.Math.DegToRad(screen), cuff = other;
      other = [hand[0] - Math.cos(r) * 7, hand[1] - Math.sin(r) * 7]; otherPose = "grip_h";
      // the other arm reaches the grip too: a sleeve from its cuff to the hand
      this.arms.lineStyle(7, 0x26373e).lineBetween(cuff[0] - FEET[0], cuff[1] - FEET[1], other[0] - FEET[0], other[1] - FEET[1]);
      this.arms.lineStyle(4, 0xc58a63).lineBetween(cuff[0] - FEET[0], cuff[1] - FEET[1], other[0] - FEET[0], other[1] - FEET[1]);
    }
    // Support hand follows the weapon transform, never a disconnected sleeve anchor.
    const other0: P = [other[0], other[1]];
    if(gun && otherPose) {
      const compact = ["pistol","revolver","laser"].includes(i.weapon);
      const distance = compact ? 3 : Math.min(38, (this.meta[i.weapon].w-this.meta[i.weapon].grip[0])*.65*(this.meta[i.weapon].sc ?? WEAPON_SCALE)*zoom);
      const r=Phaser.Math.DegToRad(screen);
      other=[hand[0]+Math.cos(r)*distance,hand[1]+Math.sin(r)*distance+3];
      otherPose="cup";
      const sleeve = i.mode === "hold" && this.meta[i.weapon]?.flair ? other0 : A(i.mode === "reload" ? "reload" : "aim").s;
      this.arms.lineStyle(7,0x26373e).lineBetween(sleeve[0]-FEET[0],sleeve[1]-FEET[1],other[0]-FEET[0],other[1]-FEET[1]);
      this.arms.lineStyle(4,0xc58a63).lineBetween(sleeve[0]-FEET[0],sleeve[1]-FEET[1],other[0]-FEET[0],other[1]-FEET[1]);
    }
    this.hand(this.handH, pose, dir, hand);
    if (otherPose && i.mode !== "windup") this.hand(this.handS, otherPose, dir, other, dir === "south" || dir === "north");
    else this.handS.setVisible(false);

    // effects: slash trail while swinging, muzzle flash right after a shot
    const m = this.meta[i.weapon];
    const reach = (m ? m.w - m.grip[0] : 12) * (m?.sc ?? WEAPON_SCALE)*zoom;
    const cx = hand[0] - FEET[0], cy = hand[1] - FEET[1];
    const rad = Phaser.Math.DegToRad(screen);
    const view = m?.views?.[dir];
    const tip: P = view?.tip
      ? [cx + (view.tip[0] - view.grip[0]) * (m.sc ?? 1)*zoom, cy + (view.tip[1] - view.grip[1]) * (m.sc ?? 1)*zoom]
      : [cx + Math.cos(rad) * reach, cy + Math.sin(rad) * reach];
    if (i.mode === "swing" && armed) {
      const a0 = mirror ? 180 - lerp(ANGLES.windup[east as "east"], ANGLES.swing[east as "east"], ease(Math.max(0, i.u - 0.45)))
        : lerp(ANGLES.windup[east as "east"], ANGLES.swing[east as "east"], ease(Math.max(0, i.u - 0.45)));
      this.fx.lineStyle(3, 0xffffff, 0.75 * (1 - i.u * 0.6)).beginPath()
        .arc(cx, cy, reach * 0.9, Phaser.Math.DegToRad(a0), rad, mirror).strokePath();
    }
    if (i.mode === "aim" && gun && i.u < 0.3) {
      const k = 1 - i.u / 0.3;
      const colours = { fire: 0xffa236, acid: 0x8fe83d, electric: 0x60bfff, explosive: 0xffb454, ice: 0x99efff, blood: 0xff2a4a };
      const colour = def.element ? colours[def.element] : i.weapon === "laser" ? 0x7dffe8 : 0xffe9a0;
      this.fx.fillStyle(colour, 0.95).fillCircle(tip[0] + Math.cos(rad) * 2, tip[1] + Math.sin(rad) * 2, 2.5 + 2 * k);
      this.fx.fillStyle(0xffffff, 0.9).fillCircle(tip[0] + Math.cos(rad) * 2, tip[1] + Math.sin(rad) * 2, 1.4 * k + 0.6);
    }
    // silencer: slides onto the muzzle (canK 0 -> 1), then stays on the barrel
    if (i.silent && armed && i.weapon === "nocturna" && this.scene.textures.exists("nocturna_can")) {
      const k = Math.max(0, Math.min(1, i.canK ?? 1)), e = 1 - Math.pow(1 - k, 3);
      const usedView = !(m.flair && gun && i.mode === "hold") && !!m.views?.[dir];
      const rot = usedView ? Phaser.Math.DegToRad(dir === "north" ? -90 : dir === "south" ? 90 : 0) : Phaser.Math.DegToRad(mirror ? -angle : angle);
      const sc = (m.sc ?? 1) * zoom, off = (1 - e) * 18, side = (1 - e) * -12;
      let ct = tip;
      if (!usedView && m.views?.east?.tip) {                    // hold pose: the east muzzle vector turned like the sprite
        const ev = m.views.east, vx = (ev.tip![0] - m.grip[0]) * sc, vy = (ev.tip![1] - m.grip[1]) * sc, lx = mirror ? -vx : vx, r = Phaser.Math.DegToRad(mirror ? -angle : angle);
        ct = [cx + lx * Math.cos(r) - vy * Math.sin(r), cy + lx * Math.sin(r) + vy * Math.cos(r)];
      }
      this.can.setVisible(true).setFlipX(mirror).setRotation(rot).setOrigin(.72, .5).setScale(sc).setAlpha(.35 + .65 * e)
        .setPosition(ct[0] + Math.cos(rad) * off - Math.sin(rad) * side, ct[1] + Math.sin(rad) * off + Math.cos(rad) * side);
    } else this.can.setVisible(false);
    return tip;
  }
}
