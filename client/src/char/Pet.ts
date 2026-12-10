import Phaser from "phaser";
import { PET_BY_ID, PET_FRAME } from "@urban/shared";

/** a pet that trails its owner: walks behind, sits when the owner stops. Sheet: cols walk0-3 + sit, rows south/north/east (west = flipped east). */
export class Pet {
  sprite: Phaser.GameObjects.Sprite;
  private shadow: Phaser.GameObjects.Ellipse;
  private still = 0;
  private dir = 0; private flip = false;
  /** trick being shown (sit / jump / spin / eat) and when it started */
  private act: { kind: string; at: number } | null = null;
  constructor(private scene: Phaser.Scene, readonly id: string, x: number, y: number) {
    this.shadow = scene.add.ellipse(x, y, 20, 7, 0, .28);
    this.sprite = scene.add.sprite(x, y, `pet_${id}`, 4).setOrigin(.5, .92).setScale(.9);
  }
  /** owner position; call every frame */
  update(ox: number, oy: number, ownerDir: string, dtMs: number, visible: boolean) {
    const s = this.sprite, dx = ox - s.x, dy = oy - s.y, d = Math.hypot(dx, dy);
    if (d > 400) { s.setPosition(ox - 26, oy + 6); }                               // teleports / doors: pop next to the owner
    const want = 34, moving = d > want + 1.5;
    if (moving) {
      const step = Math.min(d - want, (d > 90 ? 0.42 : 0.24) * dtMs);
      s.x += dx / d * step; s.y += dy / d * step; this.still = 0;
      if (Math.abs(dx) > Math.abs(dy) * 1.2) { this.dir = 2; this.flip = dx < 0; } else { this.dir = dy > 0 ? 0 : 1; this.flip = false; }
    } else this.still += dtMs;
    void ownerDir;
    const t = this.scene.time.now;
    let col = this.still > 1200 ? 4 : moving || this.still < 250 ? Math.floor(t / 120) % 4 : 0, dir = this.dir, flip = this.flip, hop = 0;
    const a = this.act, at = a ? t - a.at : 0;
    if (a && at > 1600) this.act = null;
    else if (a && !moving) {
      if (a.kind === "sit" || a.kind === "eat") { col = 4; dir = 0; flip = false; }
      if (a.kind === "eat") hop = Math.abs(Math.sin(at / 90)) * 2;                       // nibbling
      if (a.kind === "jump") { hop = Math.max(0, Math.sin((at % 600) / 600 * Math.PI)) * 22; col = 1; }
      if (a.kind === "spin") { const k = Math.floor(at / 130) % 4; dir = [0, 2, 1, 2][k]; flip = k === 3; col = Math.floor(at / 120) % 4; }
    }
    s.setFrame(dir * 5 + col).setFlipX(flip).setDepth(s.y - 1).setVisible(visible).setOrigin(.5, .92 + hop / (PET_FRAME * .9));   // only the drawing hops
    this.shadow.setPosition(s.x, s.y - 1).setDepth(s.y - 2).setVisible(visible).setScale(1 - hop / 60);
  }
  /** show a trick (sit / jump / spin / eat); hearts for eating */
  trick(kind: string) {
    this.act = { kind, at: this.scene.time.now };
    if (kind === "eat" || kind === "sit") for (let i = 0; i < (kind === "eat" ? 3 : 1); i++) {
      const h = this.scene.add.image(this.sprite.x + (i - 1) * 10, this.sprite.y - 40, "pet_heart").setDepth(1_000_004);
      this.scene.tweens.add({ targets: h, y: h.y - 26, alpha: 0, delay: i * 180, duration: 900, onComplete: () => h.destroy() });
    }
  }
  destroy() { this.sprite.destroy(); this.shadow.destroy(); }
  static valid(id?: string) { return !!id && !!PET_BY_ID[id]; }
}
