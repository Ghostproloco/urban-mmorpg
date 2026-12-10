// Fighting NPCs on the client: drawn like players (same layered character), moved towards the server position each frame.
import Phaser from "phaser";
import { MOB_KINDS, WALKER_KIND, type MobSnap } from "@urban/shared";
import { Character, type CharMeta } from "./Character";

interface View { sit?: boolean; help?: boolean; shout?: number; kind: string; ch: Character; tx: number; ty: number; atk: number; hp: number; maxHp: number; mv: boolean; dir: MobSnap["dir"]; bar: Phaser.GameObjects.Graphics; seen: number }

export class MobLayer {
  private views = new Map<number, View>();
  private stamp = 0;
  /** set by the scene: is (x, y) open water? (swimmers show the water ripple) */
  water: (x: number, y: number) => boolean = () => false;
  constructor(private scene: Phaser.Scene, private meta: CharMeta) {}

  apply(list: MobSnap[],serverOffset=0) {
    this.stamp++;
    for (const s of list) {
      const walker = s.k === "walker", def = walker ? WALKER_KIND : MOB_KINDS[s.k]; if (!def) continue;
      let v = this.views.get(s.id);
      if (!v) {
        const ch = new Character(this.scene, s.x, s.y, def.name, { head: s.head, body: s.body }, this.meta);
        ch.setScale(def.size); ch.setWeapon(def.weapon); ch.label.setColor(s.k === "civilian" ? "#e8e8e8" : "#ff8a8a");
        v = { kind: s.k, ch, tx: s.x, ty: s.y, atk: s.atk, hp: s.hp, maxHp: s.maxHp, mv: s.mv, dir: s.dir, bar: this.scene.add.graphics().setDepth(1_000_011), seen: this.stamp };
        if (walker) { ch.label.setVisible(false); ch.setAlpha(0); this.scene.tweens.add({ targets: ch, alpha: 1, duration: 600 }); }
        this.views.set(s.id, v);
      }
      v.sit = s.sit; v.help = s.help; v.ch.dance = s.dance;
      v.ch.burning=(s.burnUntil??0)>Date.now()+serverOffset;
      if (s.atk !== v.atk) { v.atk = s.atk; v.ch.playAttack("punch"); }
      v.tx = s.x; v.ty = s.y; v.hp = s.hp; v.maxHp = s.maxHp; v.mv = s.mv; v.dir = s.dir; v.seen = this.stamp;
    }
    for (const [id, v] of this.views) if (v.seen !== this.stamp) this.remove(id);
  }

  char(id: number) { return this.views.get(id)?.ch; }
  /** the closest citizen (peaceful pedestrian) within `r` px, if any */
  nearestCivilian(x: number, y: number, r: number): number | null {
    let best: number | null = null, bd = r;
    for (const [id, v] of this.views) { if (v.kind !== "civilian") continue; const d = Math.hypot(v.ch.x - x, v.ch.y - y); if (d < bd) { bd = d; best = id; } }
    return best;
  }
  private remove(id: number) {
    const v = this.views.get(id); if (!v) return;
    this.views.delete(id); v.bar.destroy(); v.ch.destroy();
  }

  update(dt: number, dtMs: number) {
    const k = Math.min(1, dt * 10);
    for (const v of this.views.values()) {
      if (Math.hypot(v.tx - v.ch.x, v.ty - v.ch.y) > 240) v.ch.setPosition(v.tx, v.ty);
      else v.ch.setPosition(v.ch.x + (v.tx - v.ch.x) * k, v.ch.y + (v.ty - v.ch.y) * k);
      v.ch.setState_(v.dir, v.sit ? "sit" : v.mv ? "walk" : "idle");
      if (v.kind === "walker") {
        v.ch.setSwimming(this.water(v.ch.x, v.ch.y));
        const now = this.scene.time.now;
        if (v.help && now >= (v.shout ?? 0)) { v.shout = now + 2600; v.ch.say("¡Socorro!"); }
      }
      v.ch.refresh(dtMs);
      if (v.kind === "walker") { v.bar.clear(); continue; }       // neighbours: no health bar
      const w = 34, y = v.ch.label.y + 3, x = v.ch.x - w / 2, f = Math.max(0, v.hp / v.maxHp);
      v.bar.clear().fillStyle(0x000000, 0.7).fillRect(x - 1, y - 1, w + 2, 6).fillStyle(f > 0.5 ? 0x57e389 : f > 0.25 ? 0xffd166 : 0xff5b6e, 1).fillRect(x, y, w * f, 4);
    }
  }

  /** a mob was hit: flash it and tell where, so the scene can show the damage number */
  hit(id: number, hp: number) {
    const v = this.views.get(id); if (!v) return null;
    v.hp = hp; v.ch.flashHurt(); return { x: v.ch.x, y: v.ch.y };
  }

  die(id: number) {
    const v = this.views.get(id); if (!v) return null;
    const pos = { x: v.ch.x, y: v.ch.y };
    this.views.delete(id); v.bar.destroy();
    v.ch.setState_(v.ch.dir, "dead"); v.ch.refresh(0);
    this.scene.tweens.add({ targets: v.ch, alpha: 0, duration: 700, delay: 500, onComplete: () => { v.ch.label.destroy(); v.ch.destroy(); } });
    return pos;
  }
}
