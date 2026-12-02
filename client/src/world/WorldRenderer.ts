import Phaser from "phaser";
import type { Building, MapData, WorldMeta } from "@urban/shared";

export const OVERLAY_DEPTH = 1_000_000;
export interface Light { obj: Phaser.GameObjects.Image | Phaser.GameObjects.Rectangle; base: number }

/**
 * Builds the visible world from MapData: a ground tilemap (generated tileset),
 * flat decals, y-sorted objects and modular buildings.
 */
export class WorldRenderer {
  readonly lights: Light[] = [];
  readonly paletteColors: number[] = [];

  constructor(private scene: Phaser.Scene, private map: MapData, private meta: WorldMeta) {}

  build() {
    this.buildGround();
    this.buildDecals();
    this.buildObjects();
    for (const b of this.map.buildings) this.buildBuilding(b);
    this.buildLabels();
  }

  /** Texture key for a palette entry. */
  private keyFor(name: string) {
    if (name === "void") return null;
    if (this.meta.ground[name]) return `ground_${name}`;
    if (this.meta.building[name]) return `building_${name}`;
    return null;
  }

  private buildGround() {
    const T = this.map.tile;
    const pal = this.map.palette;
    // compose a one-row tileset texture from the individual ground textures
    const tex = this.scene.textures.createCanvas("groundset", pal.length * T, T)!;
    const ctx = tex.getContext();
    pal.forEach((name, i) => {
      const key = this.keyFor(name);
      if (key && this.scene.textures.exists(key)) {
        const src = this.scene.textures.get(key).getSourceImage() as HTMLImageElement;
        ctx.drawImage(src, 0, 0, src.width, src.height, i * T, 0, T, T);
      } else {
        ctx.fillStyle = "#0b0d12"; ctx.fillRect(i * T, 0, T, T);
      }
      // average colour for the minimap
      const px = ctx.getImageData(i * T, 0, T, T).data;
      let r = 0, g = 0, b = 0;
      for (let k = 0; k < px.length; k += 16) { r += px[k]; g += px[k + 1]; b += px[k + 2]; }
      const n = px.length / 16;
      this.paletteColors[i] = ((r / n) << 16) | ((g / n) << 8) | (b / n);
    });
    tex.refresh();
    const data: number[][] = [];
    for (let y = 0; y < this.map.height; y++) data.push(this.map.ground.slice(y * this.map.width, (y + 1) * this.map.width));
    const tm = this.scene.make.tilemap({ data, tileWidth: T, tileHeight: T });
    const ts = tm.addTilesetImage("groundset", "groundset", T, T, 0, 0)!;
    const layer = tm.createLayer(0, ts, 0, 0)!.setDepth(-100);
    if (this.map.rot) {
      this.map.rot.forEach((r, i) => {
        if (!r) return;
        const t = layer.getTileAt(i % this.map.width, Math.floor(i / this.map.width));
        if (t) t.rotation = (r * Math.PI) / 2;
      });
    }
  }

  private buildDecals() {
    for (const d of this.map.decals) {
      this.scene.add.image(d.x, d.y, `obj_${d.type}`).setOrigin(0.5, 1).setDepth(-50);
    }
  }

  private buildObjects() {
    for (const o of this.map.objects) {
      const m = this.meta.objects[o.type];
      const img = this.scene.add.image(o.x, o.y, `obj_${o.type}`).setOrigin(0.5, 1).setDepth(o.y);
      if (o.flip) img.setFlipX(true);
      if (m?.kind === "light") {
        // lamp head sits near the top of the sprite
        const glow = this.scene.add.image(o.x, o.y - m.h + 10, "glow").setDepth(OVERLAY_DEPTH + 1)
          .setBlendMode(Phaser.BlendModes.ADD).setScale(o.type === "bollard_light" ? 0.6 : 1.2).setAlpha(0);
        this.lights.push({ obj: glow, base: 0.85 });
      }
    }
  }

  private buildBuilding(b: Building) {
    const T = this.map.tile;
    const W = b.w * T, H = b.h * T;
    const roofH = (b.h - b.facade) * T;
    const c = this.scene.add.container(b.x * T, b.y * T).setDepth((b.y + b.h) * T - 1);
    const s = this.scene;
    // --- roof ---
    c.add(s.add.tileSprite(0, 0, W, roofH, `building_${b.roof}`).setOrigin(0));
    const g = s.add.graphics();
    if (b.flat) {
      g.fillStyle(0xb9b4ad, 1).fillRect(0, 0, W, 7).fillRect(0, 0, 7, roofH).fillRect(W - 7, 0, 7, roofH);
      g.fillStyle(0x7d7873, 1).fillRect(7, 7, W - 14, 3).fillRect(7, 7, 3, roofH - 7).fillRect(W - 10, 7, 3, roofH - 7);
    } else {
      // pitched roof: light ridge at top, darker eave at the bottom
      g.fillStyle(0xffffff, 0.12).fillRect(0, 0, W, Math.max(6, roofH * 0.12));
      g.fillStyle(0x000000, 0.28).fillRect(0, roofH - 8, W, 8);
    }
    g.lineStyle(2, 0x15131a, 1).strokeRect(1, 1, W - 2, H - 2);
    c.add(g);
    for (const p of b.roofProps ?? []) c.add(s.add.image(p.x, p.y, `obj_${p.piece}`).setOrigin(0));
    // --- facade ---
    c.add(s.add.tileSprite(0, roofH, W, b.facade * T, `building_${b.wall}`).setOrigin(0));
    if (b.cornice) {
      const cm = this.meta.building[b.cornice];
      c.add(s.add.tileSprite(0, roofH, W, cm.h, `building_${b.cornice}`).setOrigin(0));
    }
    const shade = s.add.graphics();
    shade.fillStyle(0x000000, 0.18).fillRect(0, H - 6, W, 6);   // ground contact shadow
    c.add(shade);
    for (const w of b.windows) {
      const wm = this.meta.building[w.piece];
      c.add(s.add.image(w.x, w.y, `building_${w.piece}`).setOrigin(0));
      // warm light behind the glass at night
      const glow = s.add.rectangle(b.x * T + w.x + wm.w / 2, b.y * T + w.y + wm.h / 2, wm.w - 14, wm.h - 18, 0xffc56b, 1)
        .setDepth(OVERLAY_DEPTH + 1).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
      this.lights.push({ obj: glow, base: Math.random() < 0.65 ? 0.35 : 0 });
    }
    if (b.door) {
      const dm = this.meta.building[b.door.piece];
      c.add(s.add.image(b.door.x, H - dm.h, `building_${b.door.piece}`).setOrigin(0));
    }
    if (b.sign) {
      const y = b.facade >= 4 ? H - 2 * T - 4 : roofH + 2;
      const t = s.add.text(W / 2, y, b.sign, {
        fontFamily: "Inter, system-ui, sans-serif", fontStyle: "bold", fontSize: "13px", color: "#fff8e1",
        backgroundColor: "#1b1b24", padding: { x: 7, y: 3 }, resolution: 3,
      }).setOrigin(0.5, 0.5);
      c.add(t);
    }
  }

  private buildLabels() {
    for (const l of this.map.labels) {
      this.scene.add.text(l.x, l.y, l.text, {
        fontFamily: "Inter, system-ui, sans-serif", fontStyle: "bold", fontSize: "14px", color: "#ffffff",
        stroke: "#000000", strokeThickness: 4, resolution: 3,
      }).setOrigin(0.5).setAlpha(0.75).setDepth(-40);
    }
  }

  /** 0 = day, 1 = full night */
  setNight(n: number) {
    for (const l of this.lights) l.obj.setAlpha(l.base * n);
  }
}
