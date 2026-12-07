import Phaser from "phaser";
import type { Building, Layer, MapData, Placed, WorldMeta } from "@urban/shared";
import { FRONTS, frontLayout } from "@urban/shared";

export const OVERLAY_DEPTH = 1_000_000;
export interface Light { obj: Phaser.GameObjects.Image | Phaser.GameObjects.Rectangle; base: number }

/**
 * Builds the visible world from MapData: a ground tilemap (generated tileset),
 * flat decals, y-sorted objects and modular buildings.
 */
export class WorldRenderer {
  readonly lights: Light[] = [];
  readonly paletteColors: number[] = [];
  /** every ground texture usable in the editor, in tileset order */
  readonly tileNames: string[] = [];
  private tileIndex = new Map<string, number>();
  private tileColors: number[] = [];
  private layer!: Phaser.Tilemaps.TilemapLayer;
  /** images aligned with map.objects / map.decals so the editor can remove them */
  private imgs: Record<Layer, Phaser.GameObjects.Image[]> = { objects: [], decals: [] };
  private glows = new Map<Phaser.GameObjects.Image, Phaser.GameObjects.Image>();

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
    // tileset = every ground texture (so the editor can paint any of them) + palette leftovers
    for (const n of ["void", ...Object.keys(this.meta.ground), ...this.map.palette]) {
      if (!this.tileIndex.has(n)) { this.tileIndex.set(n, this.tileNames.length); this.tileNames.push(n); }
    }
    const names = this.tileNames;
    const pad = 2, cell = T + pad * 2;
    const cols = 32, rows = Math.ceil(names.length / cols);
    const tex = this.scene.textures.createCanvas("groundset", cols * cell, rows * cell)!;
    const ctx = tex.getContext();
    ctx.imageSmoothingEnabled = false;
    names.forEach((name, j) => {
      const tx = (j % cols) * cell + pad, ty = Math.floor(j / cols) * cell + pad;
      const road=["road_line_h","road_dash_v","crosswalk_v","parking","arrow_up"].includes(name);
      const key = this.keyFor(road ? "asphalt" : name);
      if (key && this.scene.textures.exists(key)) {
        const src = this.scene.textures.get(key).getSourceImage() as HTMLImageElement;
        ctx.drawImage(src, 0, 0, src.width, src.height, tx, ty, T, T);
      } else {
        ctx.fillStyle = "#0b0d12"; ctx.fillRect(tx, ty, T, T);
      }
      if(road) {
        ctx.fillStyle="#e4e6df";
        if(name==="road_line_h") {ctx.fillRect(tx,ty+3,T,2);ctx.fillRect(tx,ty+T-5,T,2);}
        if(name==="road_dash_v") ctx.fillRect(tx+T/2-2,ty+12,4,24);
        if(name==="crosswalk_v") for(let y=4;y<T;y+=12)ctx.fillRect(tx+3,ty+y,T-6,6);
        if(name==="parking") {ctx.fillRect(tx,ty,2,T);ctx.fillRect(tx,ty,T,2);}
        if(name==="arrow_up") {ctx.fillRect(tx+22,ty+14,4,25);ctx.beginPath();ctx.moveTo(tx+24,ty+6);ctx.lineTo(tx+14,ty+18);ctx.lineTo(tx+34,ty+18);ctx.fill();}
      }
      // Extruded gutters prevent neighbouring textures bleeding at fractional camera zoom.
      ctx.drawImage(tex.getSourceImage() as HTMLCanvasElement, tx,ty,1,T,tx-pad,ty,pad,T);
      ctx.drawImage(tex.getSourceImage() as HTMLCanvasElement, tx+T-1,ty,1,T,tx+T,ty,pad,T);
      ctx.drawImage(tex.getSourceImage() as HTMLCanvasElement, tx-pad,ty,cell,1,tx-pad,ty-pad,cell,pad);
      ctx.drawImage(tex.getSourceImage() as HTMLCanvasElement, tx-pad,ty+T-1,cell,1,tx-pad,ty+T,cell,pad);
      // average colour for the minimap
      const px = ctx.getImageData(tx, ty, T, T).data;
      let r = 0, g = 0, b = 0;
      for (let k = 0; k < px.length; k += 16) { r += px[k]; g += px[k + 1]; b += px[k + 2]; }
      const n = px.length / 16;
      this.tileColors[j] = ((r / n) << 16) | ((g / n) << 8) | (b / n);
    });
    tex.refresh();
    this.refreshPaletteColors();
    const data: number[][] = [];
    for (let y = 0; y < this.map.height; y++) {
      const row: number[] = [];
      for (let x = 0; x < this.map.width; x++) row.push(this.tileOf(this.map.palette[this.map.ground[y * this.map.width + x]]));
      data.push(row);
    }
    const tm = this.scene.make.tilemap({ data, tileWidth: T, tileHeight: T });
    const ts = tm.addTilesetImage("groundset", "groundset", T, T, pad, pad * 2)!;
    const layer = tm.createLayer(0, ts, 0, 0)!.setDepth(-100);
    this.layer = layer;
    if (this.map.rot) {
      this.map.rot.forEach((r, i) => {
        if (!r) return;
        const t = layer.getTileAt(i % this.map.width, Math.floor(i / this.map.width));
        if (t) t.rotation = (r * Math.PI) / 2;
      });
    }
  }

  private tileOf(name: string | undefined) { return this.tileIndex.get(name ?? "void") ?? 0; }
  private refreshPaletteColors() {
    this.map.palette.forEach((n, i) => { this.paletteColors[i] = this.tileColors[this.tileOf(n)] ?? 0; });
  }

  /** editor: repaint one tile (the map data was already updated by applyOps) */
  setTile(x: number, y: number, name: string) {
    this.layer.putTileAt(this.tileOf(name), x, y);
    this.refreshPaletteColors();
  }

  private buildDecals() {
    for (const d of this.map.decals) this.imgs.decals.push(this.makeImage("decals", d));
  }

  safeHealth(x:number,y:number,hp:number){
    const i=this.map.objects.findIndex(o=>/^(bs_safe_|safe$)/.test(o.type)&&Math.hypot(o.x-x,o.y-y)<4);
    const img=this.imgs.objects[i],frame=hp>37?0:hp>25?1:hp>12?2:3;
    if(img&&this.scene.textures.exists(`obj_bs_safe_${frame}`))img.setTexture(`obj_bs_safe_${frame}`);
  }

  private buildObjects() {
    for (const o of this.map.objects) this.imgs.objects.push(this.makeImage("objects", o));
  }

  private makeImage(layer: Layer, o: Placed) {
    const img = this.scene.add.image(o.x, o.y, `obj_${o.type}`).setOrigin(0.5, 1).setDepth(layer === "decals" ? -50 : o.y);
    if (o.flip) img.setFlipX(true);
    const m = this.meta.objects[o.type];
    if (layer === "objects" && m?.kind === "light") {
      // lamp head sits near the top of the sprite
      const glow = this.scene.add.image(o.x, o.y - m.h + 10, "glow").setDepth(OVERLAY_DEPTH + 1)
        .setBlendMode(Phaser.BlendModes.ADD).setScale(o.type === "bollard_light" ? 0.6 : 1.2).setAlpha(0);
      this.lights.push({ obj: glow, base: 0.85 });
      this.glows.set(img, glow);
    }
    return img;
  }

  /** editor: an object was appended to map[layer] at `index` */
  addObject(layer: Layer, index: number) {
    this.imgs[layer].splice(index, 0, this.makeImage(layer, this.map[layer][index]));
  }

  /** editor: the object at `index` was removed from map[layer] */
  removeObject(layer: Layer, index: number) {
    const [img] = this.imgs[layer].splice(index, 1);
    if (!img) return;
    const glow = this.glows.get(img);
    if (glow) { this.glows.delete(img); this.lights.splice(this.lights.findIndex((l) => l.obj === glow), 1); glow.destroy(); }
    img.destroy();
  }

  /** editor: topmost placed thing under a world point */
  pick(x: number, y: number): { layer: Layer; index: number } | null {
    for (const layer of ["objects", "decals"] as Layer[]) {
      const list = this.imgs[layer];
      let best = -1, bestDepth = -Infinity;
      list.forEach((img, i) => { if (img.getBounds().contains(x, y) && img.depth >= bestDepth) { best = i; bestDepth = img.depth; } });
      if (best >= 0) return { layer, index: best };
    }
    return null;
  }

  private bnodes = new Map<string, { c: Phaser.GameObjects.Container; glows: Phaser.GameObjects.Rectangle[] }>();
  /** home exteriors are added and swapped while the game runs */
  addBuilding(b: Building) { this.buildBuilding(b); }
  removeBuilding(id: string) {
    const n = this.bnodes.get(id); if (!n) return;
    this.bnodes.delete(id);
    for (const g of n.glows) { this.lights.splice(this.lights.findIndex((l) => l.obj === g), 1); g.destroy(); }
    n.c.destroy();
  }

  private buildBuilding(b: Building) {
    const glows: Phaser.GameObjects.Rectangle[] = [];
    const T = this.map.tile;
    const W = b.w * T, H = b.h * T;
    const roofH = (b.h - b.facade) * T;
    const c = this.scene.add.container(b.x * T, b.y * T).setDepth((b.y + b.h) * T - 1);
    const s = this.scene;
    if (b.front && FRONTS[b.front] && s.textures.exists(`front_${b.front}`)) { this.buildFront(b, c); return; }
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
      this.lights.push({ obj: glow, base: Math.random() < 0.65 ? 0.35 : 0 }); glows.push(glow);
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
    this.bnodes.set(b.id, { c, glows });
  }

  /** a building drawn with a ready-made storefront picture: flat roof on top, the picture glued to the bottom */
  private buildFront(b: Building, c: Phaser.GameObjects.Container) {
    const s = this.scene, T = this.map.tile, W = b.w * T, H = b.h * T, fl = frontLayout(b.front!, W, H);
    const roofH = Math.max(0, fl.y);
    const free = !!FRONTS[b.front!].free;
    if (!free) {
      const g = s.add.graphics();
      g.fillStyle(0x3a3640, 1).fillRect(0, 0, W, H);                                   // dark parapet behind everything
      g.fillStyle(0x58535d, 1).fillRect(0, 0, W, roofH + 6);
      g.fillStyle(0x7d7873, 1).fillRect(5, 5, W - 10, 4);
      g.fillStyle(0x000000, 0.18).fillRect(0, roofH - 8, W, 8);
      c.add(g);
    }
    const sideWall = this.meta.building[b.wall] ? `building_${b.wall}` : null;
    if (!free && sideWall && (fl.x > 1)) c.add(s.add.tileSprite(0, roofH, W, H - roofH, sideWall).setOrigin(0));
    const key = `front_${b.front}`;
    s.textures.get(key).setFilter(Phaser.Textures.FilterMode.LINEAR);
    c.add(s.add.image(fl.x, fl.y, key).setOrigin(0).setDisplaySize(fl.w, fl.h));
    if (b.sign) {
      const d = FRONTS[b.front!];
      c.add(s.add.text(fl.signX, fl.signY, b.sign, {
        fontFamily: "Inter, system-ui, sans-serif", fontStyle: "bold", fontSize: `${Math.max(9, Math.round(13 * fl.k))}px`, color: d.signColor, resolution: 3,
      }).setOrigin(0.5, 0.5));
    }
    this.bnodes.set(b.id, { c, glows: [] });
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
