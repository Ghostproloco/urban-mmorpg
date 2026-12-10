import Phaser from "phaser";
import { PET_BY_ID } from "@urban/shared";

/** a pet that trails its owner: walks behind, sits when the owner stops. Sheet: cols walk0-3 + sit, rows south/north/east (west = flipped east). */
export class Pet {
  sprite: Phaser.GameObjects.Sprite;
  private shadow: Phaser.GameObjects.Ellipse;
  private still = 0;
  private dir = 0; private flip = false;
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
    const t = this.scene.time.now, col = this.still > 1200 ? 4 : moving || this.still < 250 ? Math.floor(t / 120) % 4 : 0;
    s.setFrame(this.dir * 5 + col).setFlipX(this.flip).setDepth(s.y - 1).setVisible(visible);
    this.shadow.setPosition(s.x, s.y - 1).setDepth(s.y - 2).setVisible(visible);
  }
  destroy() { this.sprite.destroy(); this.shadow.destroy(); }
  static valid(id?: string) { return !!id && !!PET_BY_ID[id]; }
}
