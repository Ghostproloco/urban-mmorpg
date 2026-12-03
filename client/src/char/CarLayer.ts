// Cars in the city: one container per car (shadow, body, two wheels, name and HP bar). Smoothly follows the server;
// the car you drive follows your own character so it never lags.
import Phaser from "phaser";
import type { CarSnap } from "@urban/shared";
import { CAR_MODELS } from "@urban/shared";
import { carArt } from "./CarArt";

interface View { node: Phaser.GameObjects.Container; body: Phaser.GameObjects.Image; wheels: Phaser.GameObjects.Image[]; label: Phaser.GameObjects.Text; bar: Phaser.GameObjects.Graphics; snap: CarSnap; seen: number; px: number; py: number; model: string }

export class CarLayer {
  private views = new Map<string, View>();
  private stamp = 0;
  /** ids of players that sit inside a car (their characters are hidden) */
  inside = new Set<string>();
  constructor(private scene: Phaser.Scene) {
    for (const m of CAR_MODELS) void carArt(m.id).then((c) => { if (!scene.textures.exists(`car_${m.id}`)) scene.textures.addCanvas(`car_${m.id}`, c); this.refreshTextures(); });
  }
  private refreshTextures() { for (const v of this.views.values()) if (this.scene.textures.exists(`car_${v.model}`)) v.body.setTexture(`car_${v.model}`); }

  apply(list: CarSnap[]) {
    this.stamp++; this.inside.clear();
    for (const s of list) {
      if (s.driver) this.inside.add(s.driver); if (s.pax) this.inside.add(s.pax);
      let v = this.views.get(s.id);
      if (!v) {
        const tex = this.scene.textures.exists(`car_${s.model}`) ? `car_${s.model}` : "job_car";
        const body = this.scene.add.image(0, -29, tex).setOrigin(0.5, 1);
        const wheels = [this.scene.add.image(-34, -39, "job_wheel"), this.scene.add.image(33, -39, "job_wheel")];
        const shadow = this.scene.add.ellipse(0, -29, 100, 13, 0, 0.28);
        const gfx = this.scene.add.container(0, 0, [shadow, body, ...wheels]);
        const label = this.scene.add.text(0, -70, "", { fontFamily: "sans-serif", fontSize: "11px", color: "#ffffff", stroke: "#000", strokeThickness: 3 }).setOrigin(0.5);
        const bar = this.scene.add.graphics();
        const node = this.scene.add.container(s.x, s.y, [gfx, bar, label]);
        v = { node, body, wheels, label, bar, snap: s, seen: this.stamp, px: s.x, py: s.y, model: s.model };
        this.views.set(s.id, v); (node as unknown as { gfx: Phaser.GameObjects.Container }).gfx = gfx;
      }
      v.snap = s; v.seen = this.stamp;
    }
    for (const [id, v] of this.views) if (v.seen !== this.stamp) { v.node.destroy(); this.views.delete(id); }
  }

  /** `mine` = [x, y] of my character if I am in a car (then that car is drawn exactly there) */
  update(dt: number, myCar: string | null, mine: { x: number; y: number }) {
    const k = Math.min(1, dt * 12);
    for (const [id, v] of this.views) {
      const s = v.snap, tx = id === myCar ? mine.x : s.x, ty = id === myCar ? mine.y : s.y;
      const n = v.node;
      if (Math.hypot(tx - n.x, ty - n.y) > 300) n.setPosition(tx, ty); else n.setPosition(n.x + (tx - n.x) * k, n.y + (ty - n.y) * k);
      const dx = n.x - v.px, dy = n.y - v.py; v.px = n.x; v.py = n.y;
      const gfx = (n as unknown as { gfx: Phaser.GameObjects.Container }).gfx;
      if (Math.abs(dx) > 0.2) gfx.setScale(dx < 0 ? -1 : 1, 1); else if (s.dir === "west") gfx.setScale(-1, 1); else if (s.dir === "east") gfx.setScale(1, 1);
      for (const w of v.wheels) w.rotation += (dx + dy) * 0.09 * (gfx.scaleX < 0 ? -1 : 1);
      n.setDepth(n.y + 12);
      v.label.setText(s.driver ? s.name : ""); 
      const f = Math.max(0, s.hp / s.maxHp);
      v.bar.clear();
      if (f < 1) v.bar.fillStyle(0x000000, 0.7).fillRect(-22, -62, 44, 6).fillStyle(f > 0.5 ? 0x57e389 : f > 0.25 ? 0xffd166 : 0xff5b6e, 1).fillRect(-21, -61, 42 * f, 4);
    }
  }

  pos(id: string | null) { const v = id ? this.views.get(id) : null; return v ? { x: v.snap.x, y: v.snap.y } : null; }

  nearest(x: number, y: number, range: number) {
    let best: CarSnap | null = null, bd = range;
    for (const v of this.views.values()) { const d = Math.hypot(v.node.x - x, v.node.y - y); if (d < bd) { bd = d; best = v.snap; } }
    return best;
  }
}
