import Phaser from "phaser";
import { TREASURE_COUNT, treasureKey } from "@urban/shared";

/** the hidden chests (shared/src/treasure.ts): drawn where they are, a glint now and then so sharp eyes can spot them */
export class Treasures {
  private chests: { img: Phaser.GameObjects.Image; glint: Phaser.GameObjects.Image; x: number; y: number; phase: number }[] = [];
  private asked = new Map<number, number>();
  constructor(private scene: Phaser.Scene) {}
  /** the spots come from the server (its map is the one that counts) */
  place(spots: { x: number; y: number }[]) {
    for (const c of this.chests) { c.img.destroy(); c.glint.destroy(); }
    this.chests = [];
    spots.forEach(({ x, y }, i) => {
      const img = this.scene.add.image(x, y, "treasure_chest").setOrigin(.5, .9).setDepth(y - 2).setVisible(false);
      const glint = this.scene.add.image(x + 8, y - 22, "glow").setTint(0xfff3a0).setBlendMode(Phaser.BlendModes.ADD).setDepth(1_000_005).setVisible(false);   // the sparkle shows through leaves: the hint
      this.chests.push({ img, glint, x, y, phase: i * 977 });
    });
  }
  /** show the ones this player has not opened yet */
  sync(inv: Record<string, number>) { this.chests.forEach((c, i) => { const on = !inv[treasureKey(i)]; c.img.setVisible(on); c.glint.setVisible(on); }); }
  get count() { return Math.min(TREASURE_COUNT, this.chests.length); }
  /** a closed chest under your feet, at most one ask per chest every 1.5 s */
  touching(x: number, y: number): number | null {
    const now = Date.now();
    for (const [i, c] of this.chests.entries()) {
      if (!c.img.visible || Math.hypot(c.x - x, c.y - y) > 30 || now < (this.asked.get(i) ?? 0)) continue;
      this.asked.set(i, now + 1500); return i;
    }
    return null;
  }
  update(now: number) {
    for (const c of this.chests) {
      if (!c.glint.visible) continue;
      const t = ((now + c.phase) % 2600) / 2600, on = t < .22 ? Math.sin(t / .22 * Math.PI) : 0;   // short sparkle every 2.6 s
      c.glint.setAlpha(on).setScale(.08 + on * .22).setAngle(t * 360);
    }
  }
  /** pop it open: lid jump, coins and a ray of light */
  open(i: number) {
    const c = this.chests[i]; if (!c) return;
    c.glint.setVisible(false);
    const sc = this.scene, img = c.img;
    sc.tweens.add({ targets: img, scaleY: 1.25, scaleX: .85, y: c.y - 10, duration: 140, yoyo: true, ease: "Quad.easeOut",
      onComplete: () => sc.tweens.add({ targets: img, alpha: 0, duration: 700, delay: 500, onComplete: () => img.setVisible(false).setAlpha(1).setScale(1) }) });
    const ray = sc.add.image(c.x, c.y - 20, "glow").setTint(0xffe27a).setBlendMode(Phaser.BlendModes.ADD).setDepth(c.y + 2).setScale(.2, .2).setAlpha(.95);
    sc.tweens.add({ targets: ray, scaleX: .6, scaleY: 2.2, alpha: 0, duration: 900, ease: "Cubic.easeOut", onComplete: () => ray.destroy() });
    for (let k = 0; k < 14; k++) {
      const coin = sc.add.circle(c.x, c.y - 16, 4, 0xf6c434).setStrokeStyle(1.5, 0x8a5a12).setDepth(c.y + 3);
      const a = -Math.PI / 2 + (Math.random() - .5) * 2.2, v = 40 + Math.random() * 50;
      sc.tweens.add({ targets: coin, x: c.x + Math.cos(a) * v, y: c.y - 16 + Math.sin(a) * v * .9, duration: 380, ease: "Quad.easeOut",
        onComplete: () => sc.tweens.add({ targets: coin, y: coin.y + 26, alpha: 0, duration: 420, ease: "Quad.easeIn", onComplete: () => coin.destroy() }) });
    }
  }
}
