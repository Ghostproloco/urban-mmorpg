// Cars in the city: one container per car (shadow, body picture for the direction it faces, spinning wheels, name and
// HP bar). Smoothly follows the server; the car you drive follows your own character so it never lags.
import Phaser from "phaser";
import type { CarSnap } from "@urban/shared";
import { carModel } from "@urban/shared";

type Face = "east" | "south" | "west" | "north";
interface CarMeta { cars: Record<string, Record<Face, { file: string; w: number; h: number; wheels?: [number, number, number][] }>> }
interface View {
  node: Phaser.GameObjects.Container; body: Phaser.GameObjects.Image; wheels: Phaser.GameObjects.Image[]; shadow: Phaser.GameObjects.Ellipse;
  label: Phaser.GameObjects.Text; bar: Phaser.GameObjects.Graphics; snap: CarSnap; seen: number; px: number; py: number; face: Face; speed: number;
}
const GROUND = -26;       // y of the tyres' bottom inside the container

export class CarLayer {
  private views = new Map<string, View>();
  private stamp = 0;
  private meta: CarMeta;
  /** ids of players that sit inside a car (their characters are hidden) */
  inside = new Set<string>();
  /** called when a car loses HP (for the crash sound), with the distance unknown to the layer */
  onCrash: (id: string, x: number, y: number) => void = () => {};
  constructor(private scene: Phaser.Scene) { this.meta = scene.cache.json.get("cars") as CarMeta; }

  private art(model: string) { return carModel(model)?.art ?? "taxi"; }

  private apply1(v: View) {
    const art = this.art(v.snap.model), m = this.meta.cars[art]?.[v.face];
    if (!m) return;
    v.body.setTexture(`car_${art}_${v.face}`).setPosition(0, GROUND + 3);
    v.shadow.setSize(m.w * 0.82, 12).setPosition(0, GROUND - 1);
    const side = v.face === "east" || v.face === "west", mod = carModel(v.snap.model);
    v.wheels.forEach((w, i) => {
      const c = side ? m.wheels?.[i] : undefined;
      w.setVisible(!!c);
      if (c) w.setPosition(c[0] - m.w / 2, GROUND + 3 - m.h + c[1]).setTexture(`car_wheel_${mod?.rim ?? 0}`).setDisplaySize(c[2] * 2 + 1, c[2] * 2 + 1);
    });
  }

  apply(list: CarSnap[]) {
    this.stamp++; this.inside.clear();
    for (const s of list) {
      if (s.driver) this.inside.add(s.driver); if (s.pax) this.inside.add(s.pax);
      let v = this.views.get(s.id);
      if (!v) {
        const face: Face = s.dir === "west" ? "west" : s.dir === "north" ? "north" : s.dir === "south" ? "south" : "east";
        const art = this.art(s.model);
        const shadow = this.scene.add.ellipse(0, GROUND, 100, 12, 0, 0.3);
        const body = this.scene.add.image(0, GROUND + 3, `car_${art}_${face}`).setOrigin(0.5, 1);
        const wheels = [this.scene.add.image(0, 0, "car_wheel_0"), this.scene.add.image(0, 0, "car_wheel_0")];
        const gfx = this.scene.add.container(0, 0, [shadow, body, ...wheels]);
        const label = this.scene.add.text(0, -78, "", { fontFamily: "sans-serif", fontSize: "11px", color: "#ffffff", stroke: "#000", strokeThickness: 3 }).setOrigin(0.5);
        const bar = this.scene.add.graphics();
        const node = this.scene.add.container(s.x, s.y, [gfx, bar, label]);
        v = { node, body, wheels, shadow, label, bar, snap: s, seen: this.stamp, px: s.x, py: s.y, face, speed: 0 };
        this.views.set(s.id, v); this.apply1(v);
      } else if (s.hp < v.snap.hp) this.onCrash(s.id, s.x, s.y);
      if (v.snap.model !== s.model) { v.snap = s; this.apply1(v); }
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
      v.speed = Math.hypot(dx, dy) / Math.max(dt, 0.001);
      // face where it moves; standing still it keeps (or takes the server's) heading
      let face = v.face;
      if (Math.hypot(dx, dy) > 0.4) face = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? "east" : "west") : (dy > 0 ? "south" : "north");
      else if (!s.driver) face = s.dir === "west" ? "west" : s.dir === "north" ? "north" : s.dir === "south" ? "south" : "east";
      if (face !== v.face) { v.face = face; this.apply1(v); }
      for (const w of v.wheels) if (w.visible) w.rotation += dx / Math.max(4, w.displayWidth / 2);   // rolls with the ground
      n.setDepth(n.y + 12);
      v.label.setText(s.driver ? s.name : "");
      const f = Math.max(0, s.hp / s.maxHp);
      v.bar.clear();
      if (f < 1) v.bar.fillStyle(0x000000, 0.7).fillRect(-22, -70, 44, 6).fillStyle(f > 0.5 ? 0x57e389 : f > 0.25 ? 0xffd166 : 0xff5b6e, 1).fillRect(-21, -69, 42 * f, 4);
    }
  }

  pos(id: string | null) { const v = id ? this.views.get(id) : null; return v ? { x: v.snap.x, y: v.snap.y } : null; }
  /** how fast (px/s) a car is moving on screen, and its model */
  motion(id: string | null) { const v = id ? this.views.get(id) : null; return v ? { speed: v.speed, model: v.snap.model, x: v.node.x, y: v.node.y } : null; }
  /** moving cars near a point, closest first */
  moving(x: number, y: number, range: number, skip: string | null) {
    const out: { speed: number; model: string; d: number }[] = [];
    for (const [id, v] of this.views) { if (id === skip) continue; const d = Math.hypot(v.node.x - x, v.node.y - y); if (d < range && v.speed > 25) out.push({ speed: v.speed, model: v.snap.model, d }); }
    return out.sort((a, b) => a.d - b.d);
  }

  nearest(x: number, y: number, range: number) {
    let best: CarSnap | null = null, bd = range;
    for (const v of this.views.values()) { const d = Math.hypot(v.node.x - x, v.node.y - y); if (d < bd) { bd = d; best = v.snap; } }
    return best;
  }
}
