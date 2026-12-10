import Phaser from "phaser";
import { CONCERT_RADIUS, GOLD_RANGE, ICECREAM_RANGE, type CityEvent } from "@urban/shared";

/** draws the current surprise event (shared/src/events.ts): golden chest with a light pillar, the ice cream van, the plaza stage */
export class CityEventLayer {
  ev: CityEvent | null = null;
  private objs: Phaser.GameObjects.GameObject[] = [];
  private pillar?: Phaser.GameObjects.Image;
  private sign?: Phaser.GameObjects.Image;
  private beams?: Phaser.GameObjects.Graphics;
  private asked = 0; private nextNote = 0; private nextJingle = 0;
  constructor(private scene: Phaser.Scene, private sound: (name: string, vol: number) => void) {}

  set(ev: CityEvent | null) {
    if (ev && this.ev && ev.id === this.ev.id) { this.ev = ev; return; }
    for (const o of this.objs) o.destroy();
    this.objs = []; this.pillar = this.sign = this.beams = undefined;
    this.ev = ev; if (!ev) return;
    const sc = this.scene, { x, y } = ev;
    if (ev.kind === "gold") {
      if (!sc.textures.exists("ev_pillar")) {                       // a column of light, bright at the bottom
        const c = sc.textures.createCanvas("ev_pillar", 48, 256)!, g = c.getContext();
        const v = g.createLinearGradient(0, 256, 0, 0); v.addColorStop(0, "rgba(255,255,255,.95)"); v.addColorStop(.6, "rgba(255,255,255,.35)"); v.addColorStop(1, "rgba(255,255,255,0)");
        g.fillStyle = v; g.fillRect(0, 0, 48, 256);
        g.globalCompositeOperation = "destination-in";
        const h = g.createLinearGradient(0, 0, 48, 0); h.addColorStop(0, "rgba(0,0,0,0)"); h.addColorStop(.5, "rgba(0,0,0,1)"); h.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = h; g.fillRect(0, 0, 48, 256); c.refresh();
      }
      this.pillar = sc.add.image(x, y - 6, "ev_pillar").setOrigin(.5, 1).setTint(0xffd84a).setBlendMode(Phaser.BlendModes.ADD).setDepth(1_000_004);
      const chest = sc.add.image(x, y, "event_gold_chest").setOrigin(.5, .9).setDepth(y);
      sc.tweens.add({ targets: chest, y: y - 4, duration: 700, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
      this.objs.push(this.pillar, chest);
    } else if (ev.kind === "icecream") {
      const van = sc.add.image(x, y, "car_van_east").setOrigin(.5, .8).setDepth(y);
      this.sign = sc.add.image(x, y - 78, "event_icecream").setScale(1.4).setDepth(y + 1);
      sc.tweens.add({ targets: this.sign, y: y - 86, angle: { from: -6, to: 6 }, duration: 900, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
      this.objs.push(van, this.sign);
    } else {
      this.beams = sc.add.graphics().setDepth(1_000_003).setBlendMode(Phaser.BlendModes.ADD);
      const stage = sc.add.ellipse(x, y + 6, 150, 46, 0x2a1840, .55).setStrokeStyle(3, 0xd66bff, .8).setDepth(1);
      this.objs.push(this.beams, stage);
    }
  }
  /** what the player can do here (prompt), and the visuals every frame */
  update(px: number, py: number, now: number): { prompt: string | null; touchGold: boolean; music: number } {
    const ev = this.ev; if (!ev) return { prompt: null, touchGold: false, music: 0 };
    const d = Math.hypot(px - ev.x, py - ev.y);
    if (this.pillar) {
      const k = .5 + .5 * Math.sin(now / 260);
      this.pillar.setScale(1 + k * .2, 2.4 + k * .3).setAlpha(.55 + k * .3);
    }
    if (ev.kind === "icecream" && d < 900 && now > this.nextJingle) { this.nextJingle = now + 9000; this.sound("icecream_jingle", .5 * (1 - d / 900)); }
    if (this.beams) {
      const g = this.beams.clear(), t = now / 1000, cols = [0xff4fa3, 0x4fd2ff, 0xffe14f, 0x9b6bff];
      for (let i = 0; i < 4; i++) {
        const a = -Math.PI / 2 + Math.sin(t * 1.3 + i * 1.7) * .9, len = 320;
        g.fillStyle(cols[i], .16);
        g.fillTriangle(ev.x + (i - 1.5) * 40, ev.y - 10, ev.x + (i - 1.5) * 40 + Math.cos(a - .12) * len, ev.y - 10 + Math.sin(a - .12) * len,
          ev.x + (i - 1.5) * 40 + Math.cos(a + .12) * len, ev.y - 10 + Math.sin(a + .12) * len);
      }
      if (now > this.nextNote) {                                                         // notes floating up
        this.nextNote = now + 380;
        const n = this.scene.add.image(ev.x + (Math.random() - .5) * 180, ev.y - 20, "event_note").setTint(cols[Math.floor(Math.random() * 4)]).setDepth(1_000_006).setScale(.8);
        this.scene.tweens.add({ targets: n, y: n.y - 120 - Math.random() * 60, x: n.x + (Math.random() - .5) * 60, alpha: 0, duration: 1800, onComplete: () => n.destroy() });
      }
    }
    const touchGold = ev.kind === "gold" && d < GOLD_RANGE - 10 && now > this.asked;
    if (touchGold) this.asked = now + 1500;
    return {
      prompt: ev.kind === "icecream" && d < ICECREAM_RANGE ? "E · Helado gratis" : null,
      touchGold,
      music: ev.kind === "concert" && d < CONCERT_RADIUS * 1.6 ? .6 * (1 - Math.min(1, d / (CONCERT_RADIUS * 1.6))) + .1 : 0,
    };
  }
  /** someone took the golden chest: a burst of coins where it stood */
  goldBurst(x: number, y: number) {
    const sc = this.scene;
    for (let k = 0; k < 26; k++) {
      const coin = sc.add.circle(x, y - 16, 5, 0xf6c434).setStrokeStyle(1.5, 0x8a5a12).setDepth(1_000_007);
      const a = Math.random() * Math.PI * 2, v = 50 + Math.random() * 90;
      sc.tweens.add({ targets: coin, x: x + Math.cos(a) * v, y: y - 30 + Math.sin(a) * v * .7, alpha: 0, duration: 900 + Math.random() * 400, ease: "Quad.easeOut", onComplete: () => coin.destroy() });
    }
  }
}
