import Phaser from "phaser";
import { isLoose, isPavement, isRoad, surfaceAt, type MapData, type Surface, type WorldMeta } from "@urban/shared";

/** cut from the owner's sheets by tools/import_pave.py */
const INDOOR = ["fl_marble_white", "fl_marble_black", "fl_marble_gold", "fl_ad_marble", "fl_stone", "fl_checker", "fl_walnut", "fl_herring", "fl_oak", "fl_ev_parquet"];
export const AWNINGS = ["red", "green", "blue", "wine", "black", "gold"];
export const PAVE_PIECES = ["slab_0", "slab_1", "slab_2", "slab_3", "slab_4", "curb_n", "curb_s", "curb_w", "bed_n", "bed_s", "bed_e",
  "tuft_n", "tuft_s", "tuft_w", "brick", "fan", "planks", "dirt", "roof", "lawn", "water", "sand", ...AWNINGS.map((n) => `awning_${n}`), ...INDOOR.map((n) => `in_${n}`)];
/** slabs that look the same whichever way they are laid: turning them hides the repeated veins */
const TURNABLE = new Set(["fl_marble_white", "fl_marble_black", "fl_marble_gold"]);

type Ctx = CanvasRenderingContext2D;
type Side = "n" | "e" | "s" | "w";
const SIDES: [Side, number, number][] = [["n", 0, -1], ["e", 1, 0], ["s", 0, 1], ["w", -1, 0]];
const N = 12;                 // tiles per chunk side
const SPARE = 6;              // chunks kept around besides the ones on screen

/** white paint of the road tiles, drawn inside the T x T square at the origin */
export function paintRoadMark(ctx: Ctx, name: string, T: number) {
  ctx.fillStyle = "#e4e6df";
  if (name === "road_line_h") { ctx.fillRect(0, 3, T, 2); ctx.fillRect(0, T - 5, T, 2); }
  if (name === "road_dash_v") ctx.fillRect(T / 2 - 2, 12, 4, 24);
  if (name === "crosswalk_v") for (let y = 4; y < T; y += 12) ctx.fillRect(3, y, T - 6, 6);
  if (name === "parking") { ctx.fillRect(0, 0, 2, T); ctx.fillRect(0, 0, T, 2); }
  if (name === "arrow_up") { ctx.fillRect(22, 14, 4, 25); ctx.beginPath(); ctx.moveTo(24, 6); ctx.lineTo(14, 18); ctx.lineTo(34, 18); ctx.fill(); }
}

interface Chunk { key: string; cx: number; cy: number; img: Phaser.GameObjects.Image; used: number; dirty: boolean }

/**
 * The ground as composed pictures instead of loose squares: plain slabs, kerbs, stone rims round the lawns, soft edges between
 * loose ground, wall shadows indoors and contact shadows under props. Painted in chunks around the camera and reused, so a phone
 * only ever holds a few. It changes how the map looks, never the map: collisions, rules and the editor keep using the tiles.
 */
export class StreetGround {
  private chunks = new Map<string, Chunk>();
  private empty = new Set<string>();
  private made = 0;
  private tick = 0;
  private scratch = document.createElement("canvas");
  private ready = false;

  constructor(private scene: Phaser.Scene, private map: MapData, private meta: WorldMeta, private spot: (ctx: Ctx, name: string, x: number, y: number, T: number) => void) {}

  build() {
    if (PAVE_PIECES.some((p) => !this.scene.textures.exists(`pave_${p}`))) return;      // missing art: the plain tiles stay visible
    this.ready = true;
    this.scratch.width = this.scratch.height = this.map.tile;
    const onUpdate = () => this.view(this.scene.cameras.main);
    this.scene.events.on(Phaser.Scenes.Events.POST_UPDATE, onUpdate);
    this.scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scene.events.off(Phaser.Scenes.Events.POST_UPDATE, onUpdate);
      for (const c of this.chunks.values()) this.scene.textures.remove(c.key);
      this.chunks.clear();
    });
  }

  /** the editor or a home changed the tile, object or decal at this pixel (nothing = everything) */
  refresh(px?: number, py?: number) {
    const S = N * this.map.tile;
    if (px === undefined || py === undefined) { this.empty.clear(); for (const c of this.chunks.values()) c.dirty = true; return; }
    for (const ox of [-150, 0, 150]) for (const oy of [-150, 0, 150]) {
      const k = `${Math.floor((px + ox) / S)},${Math.floor((py + oy) / S)}`;
      this.empty.delete(k); const c = this.chunks.get(k); if (c) c.dirty = true;
    }
  }

  /** paints what the camera sees now, plus at most one neighbour per frame so walking never hits a big repaint */
  view(cam: Phaser.Cameras.Scene2D.Camera) {
    if (!this.ready) return;
    this.tick++;
    const S = N * this.map.tile, w = cam.width / cam.zoom, h = cam.height / cam.zoom;
    const mx = cam.scrollX + cam.width / 2, my = cam.scrollY + cam.height / 2;
    const x0 = Math.floor((mx - w / 2) / S), x1 = Math.floor((mx + w / 2) / S), y0 = Math.floor((my - h / 2) / S), y1 = Math.floor((my + h / 2) / S);
    const cap = (x1 - x0 + 1) * (y1 - y0 + 1) + SPARE;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.need(x, y, cap);
    const near = 160, a0 = Math.floor((mx - w / 2 - near) / S), a1 = Math.floor((mx + w / 2 + near) / S), b0 = Math.floor((my - h / 2 - near) / S), b1 = Math.floor((my + h / 2 + near) / S);
    for (let y = b0; y <= b1; y++) for (let x = a0; x <= a1; x++) {
      const k = `${x},${y}`;
      if (!this.empty.has(k) && !this.chunks.has(k)) { this.need(x, y, cap); return; }
    }
  }

  private need(cx: number, cy: number, cap: number) {
    const k = `${cx},${cy}`, had = this.chunks.get(k);
    if (had) { had.used = this.tick; if (had.dirty) this.paint(had); return; }
    if (this.empty.has(k)) return;
    if (this.isVoid(cx, cy)) { this.empty.add(k); return; }
    let c: Chunk | undefined;
    if (this.chunks.size >= cap) {                            // reuse the one nobody has looked at for longest
      let old: Chunk | null = null;
      for (const q of this.chunks.values()) if (q.used < this.tick && (!old || q.used < old.used)) old = q;
      if (old) { this.chunks.delete(`${old.cx},${old.cy}`); c = old; }
    }
    const S = N * this.map.tile;
    if (!c) {
      const key = `street_${this.made++}`;
      this.scene.textures.createCanvas(key, S + 1, S + 1);          // one spare pixel covers the seam at fractional zoom
      c = { key, cx, cy, img: this.scene.add.image(0, 0, key).setOrigin(0).setDepth(-99.5), used: 0, dirty: true };
    }
    c.cx = cx; c.cy = cy; c.used = this.tick; c.img.setPosition(cx * S, cy * S);
    this.chunks.set(k, c); this.paint(c);
  }

  private isVoid(cx: number, cy: number) {
    for (let y = cy * N; y < (cy + 1) * N; y++) for (let x = cx * N; x < (cx + 1) * N; x++) if (surfaceAt(this.map, x, y) !== "void") return false;
    return true;
  }

  private src(key: string) { return this.scene.textures.get(key).getSourceImage() as HTMLImageElement; }
  private pave(name: string) { return this.src(`pave_${name}`); }
  private tile(x: number, y: number) { return this.map.palette[this.map.ground[y * this.map.width + x]] ?? ""; }
  private hash(x: number, y: number) { return Math.imul(x * 73856093 ^ y * 19349663, 2654435761) >>> 0; }

  private paint(c: Chunk) {
    c.dirty = false;
    const { map } = this, T = map.tile, S = N * T, ox = c.cx * S, oy = c.cy * S;
    const tex = this.scene.textures.get(c.key) as Phaser.Textures.CanvasTexture, ctx = tex.getContext();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, S + 1, S + 1);
    const at = (x: number, y: number) => surfaceAt(map, x, y);
    const x0 = c.cx * N, y0 = c.cy * N;
    const each = (m: number, fn: (x: number, y: number, s: Surface, name: string) => void) => {
      for (let y = y0 - m; y <= y0 + N + m; y++) for (let x = x0 - m; x <= x0 + N + m; x++) {
        const s = at(x, y); if (s === "void") continue;
        ctx.setTransform(1, 0, 0, 1, x * T - ox, y * T - oy);
        fn(x, y, s, map.palette[map.ground[y * map.width + x]] ?? "");
      }
    };
    each(0, (x, y, s, name) => this.base(ctx, x, y, s, name, T));
    each(1, (x, y, s, name) => { if (s === "lawn") this.meadow(ctx, x, y, name, T); if (s === "gravel") this.gravel(ctx, x, y, T); });
    each(0, (x, y, s) => this.joins(ctx, x, y, s, T, at));
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.windows(ctx, ox, oy, S);
    this.shadows(ctx, ox, oy, S, T);
    tex.refresh();
  }

  /** 1 · every surface on its own */
  private base(ctx: Ctx, x: number, y: number, s: Surface, name: string, T: number) {
    const h = this.hash(x, y);
    if (isRoad(s)) {
      ctx.drawImage(this.src("ground_asphalt"), 0, 0, T, T);
      if (name === "manhole" || name === "drain") { this.spot(ctx, name, 0, 0, T); return; }
      let r = this.map.rot?.[y * this.map.width + x] ?? 0;
      if (!r && name === "road_dash_v" && (this.tile(x - 1, y) === name || this.tile(x + 1, y) === name) && this.tile(x, y - 1) !== name && this.tile(x, y + 1) !== name) r = 1;      // a line that runs sideways
      this.turn(ctx, r, T); paintRoadMark(ctx, name, T);
      return;
    }
    if (s === "walk" || s === "plaza" || s === "stone") {
      ctx.drawImage(this.pave(`slab_${h % 5}`), 0, 0, T, T);
      const v = (h >>> 8) % 3;                                      // barely different tones, like real slabs
      if (v) { ctx.fillStyle = v === 1 ? "rgba(255,250,240,.05)" : "rgba(40,30,45,.04)"; ctx.fillRect(0, 0, T - 1, T - 1); }
      if (s === "plaza") { ctx.fillStyle = (x + y) % 2 ? "rgba(255,238,208,.30)" : "rgba(255,238,208,.20)"; ctx.fillRect(0, 0, T, T); }
      if (s === "stone") { ctx.fillStyle = (x + y) % 2 ? "rgba(58,60,84,.26)" : "rgba(58,60,84,.21)"; ctx.fillRect(0, 0, T, T); }
      return;
    }
    if (s === "brick" || s === "fan" || s === "planks" || s === "dirt" || s === "gravel") { ctx.drawImage(this.pave(s === "gravel" ? "dirt" : s), 0, 0, T, T); return; }
    if (s === "lawn" || s === "water" || s === "sand") { this.wide(ctx, s, x, y, T); return; }
    if (s === "damp") { this.wide(ctx, "sand", x, y, T); ctx.fillStyle = "rgba(120,72,28,.30)"; ctx.fillRect(0, 0, T, T); return; }
    if (s === "tide") {                                             // wet sand sliding under the foam
      this.wide(ctx, "water", x, y, T);
      this.melt(ctx, x, y, T, "damp", "n", 34);
      for (const [d, a] of [[25, .55], [31, .95]]) {
        ctx.fillStyle = `rgba(240,252,248,${a})`;
        for (let i = 0; i < T; i += 3) ctx.fillRect(i, d + Math.round(Math.sin((x * T + i) / T * Math.PI) * 4 + Math.sin((x * T + i) / 17) * 1.4), 3, 3);
      }
      return;
    }
    if (s === "cap") { ctx.fillStyle = "#2a2632"; ctx.fillRect(0, 0, T, T); return; }
    if (s === "floor") {
      const quiet = INDOOR.includes(name);
      if (quiet && TURNABLE.has(name)) {                            // mirrored at random, joints stay on the grid
        const fx = h & 256, fy = h & 512;
        ctx.save(); ctx.translate(fx ? T - 1 : 0, fy ? T - 1 : 0); ctx.scale(fx ? -1 : 1, fy ? -1 : 1);
        ctx.drawImage(this.pave(`in_${name}`), 0, 0, T - 1, T - 1, 0, 0, T - 1, T - 1); ctx.restore();
        ctx.fillStyle = name === "fl_marble_white" ? "#c3beba" : "#1d1b22"; ctx.fillRect(T - 1, 0, 1, T); ctx.fillRect(0, T - 1, T, 1);
        return;
      }
      if (quiet) { ctx.drawImage(this.pave(`in_${name}`), 0, 0, T, T); return; }
    }
    const key = this.scene.textures.exists(`ground_${name}`) ? `ground_${name}` : `building_${name}`;
    if (!this.scene.textures.exists(key)) return;
    this.turn(ctx, this.map.rot?.[y * this.map.width + x] ?? 0, T);
    ctx.drawImage(this.src(key), 0, 0, T, T);
  }
  /** textures that repeat every two tiles */
  private wide(ctx: Ctx, name: "lawn" | "water" | "sand", x: number, y: number, T: number) { ctx.drawImage(this.pave(name), (x & 1) * T, (y & 1) * T, T, T, 0, 0, T, T); }
  private turn(ctx: Ctx, r: number, T: number) { if (r) { ctx.translate(T / 2, T / 2); ctx.rotate(r * Math.PI / 2); ctx.translate(-T / 2, -T / 2); } }

  /** the lawn is one meadow: the tiles that used to be dark squares are now soft shades, flowers fade into the grass */
  private meadow(ctx: Ctx, x: number, y: number, name: string, T: number) {
    if (name === "grass1") return;
    const h = this.hash(x, y), cx = T * (.3 + (h % 5) * .1), cy = T * (.3 + ((h >>> 4) % 5) * .1);
    if (name === "grass_flowers" || name === "grass_flowers2") {
      const g = this.scratch.getContext("2d")!; g.globalCompositeOperation = "copy"; g.drawImage(this.src(`ground_${name}`), 0, 0, T, T);
      g.globalCompositeOperation = "destination-in";
      const m = g.createRadialGradient(T / 2, T / 2, T * .22, T / 2, T / 2, T * .5); m.addColorStop(0, "#000"); m.addColorStop(1, "transparent");
      g.fillStyle = m; g.fillRect(0, 0, T, T); ctx.drawImage(this.scratch, 0, 0); return;
    }
    const dark = name === "grass2" || name === "grass_lush", r = T * (.8 + (h % 3) * .15), rgb = dark ? "18,60,10" : "190,220,70", a = dark ? .17 : .08;
    // clipped to the lawn, so no shade falls on the pavement next to it
    ctx.save(); ctx.beginPath();
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (surfaceAt(this.map, x + i, y + j) === "lawn") ctx.rect(i * T, j * T, T, T);
    ctx.clip();
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = g; ctx.fillRect(cx - r, cy - r, r * 2, r * 2); ctx.restore();
  }

  /** gravel lies on the dirt in rounded patches that run into each other */
  private gravel(ctx: Ctx, x: number, y: number, T: number) {
    const im = this.src("ground_arm_gravel"), g = this.scratch.getContext("2d")!;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const q = surfaceAt(this.map, x + i, y + j); if (q !== "gravel" && q !== "dirt") continue;
      const cx = T / 2 - i * T, cy = T / 2 - j * T, R = T * .82;
      g.globalCompositeOperation = "copy"; g.drawImage(im, 0, 0, T, T);
      g.globalCompositeOperation = "destination-in";
      const m = g.createRadialGradient(cx, cy, T * .3, cx, cy, R); m.addColorStop(0, "rgba(0,0,0,.72)"); m.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = m; g.fillRect(0, 0, T, T); ctx.drawImage(this.scratch, i * T, j * T);
    }
  }

  /** 2 · how each surface meets its neighbours */
  private joins(ctx: Ctx, x: number, y: number, s: Surface, T: number, at: (x: number, y: number) => Surface) {
    const n = at(x, y - 1), e = at(x + 1, y), so = at(x, y + 1), w = at(x - 1, y), all = { n, e, s: so, w };
    if (isRoad(s)) {
      const raised = (q: Surface) => isPavement(q) || q === "lawn";
      this.kerbs(ctx, T, s === "crossing", raised(n), raised(e), raised(so), raised(w)); return;
    }
    if (s === "lawn") { this.rims(ctx, T, isPavement(n), isPavement(e), isPavement(so), isPavement(w)); return; }
    if (s === "floor" || s === "wall" || s === "cap") { this.indoors(ctx, T, s, n, e, so, w); return; }
    if (isPavement(s) && s !== "walk") this.border(ctx, T, s, all);
    if (s === "water") this.shore(ctx, T, all);
    if (isLoose(s)) for (const [side] of SIDES) {
      const q = all[side];
      if (isLoose(q) && q !== s && q !== "gravel" && s !== "gravel") this.melt(ctx, x, y, T, q, side, s === "damp" ? 30 : 16);
    }
    if (s === "planks") {
      ctx.fillStyle = "rgba(48,26,14,.75)";
      if (w !== "planks") ctx.fillRect(0, 0, 4, T); if (e !== "planks") ctx.fillRect(T - 4, 0, 4, T);
      if (so !== "planks") ctx.fillRect(0, T - 7, T, 7); if (n !== "planks") ctx.fillRect(0, 0, T, 2);
    }
    if (isLoose(s) || s === "other" || s === "water") this.tufts(ctx, T, n === "lawn", e === "lawn", so === "lawn", w === "lawn");
  }

  /** kerb pieces sit on the road tile; on a crossing the kerb is lowered (just a thin edge) */
  private kerbs(ctx: Ctx, T: number, low: boolean, n: boolean, e: boolean, s: boolean, w: boolean) {
    if (low) {
      ctx.fillStyle = "#8d8587";
      if (n) ctx.fillRect(0, 0, T, 2); if (s) ctx.fillRect(0, T - 2, T, 2);
      if (w) ctx.fillRect(0, 0, 2, T); if (e) ctx.fillRect(T - 2, 0, 2, T);
      return;
    }
    const cw = this.pave("curb_w"), cn = this.pave("curb_n"), cs = this.pave("curb_s");
    if (w) ctx.drawImage(cw, 0, 0);
    if (e) this.mirrored(ctx, cw, T);
    if (s) ctx.drawImage(cs, 0, T - cs.height);
    if (n) { ctx.drawImage(cn, 0, 0); this.fade(ctx, 0, cn.height, T, 6, "0,0,0", .35, "n"); }
  }
  /** draws a left-hand piece against the right edge of the tile */
  private mirrored(ctx: Ctx, im: HTMLImageElement, right: number) { ctx.save(); ctx.translate(right, 0); ctx.scale(-1, 1); ctx.drawImage(im, 0, 0); ctx.restore(); }

  private rims(ctx: Ctx, T: number, n: boolean, e: boolean, s: boolean, w: boolean) {
    const be = this.pave("bed_e"), bn = this.pave("bed_n"), bs = this.pave("bed_s");
    if (e) ctx.drawImage(be, T - be.width, 0);
    if (w) this.mirrored(ctx, be, be.width);
    if (n) ctx.drawImage(bn, 0, 0);
    if (s) ctx.drawImage(bs, 0, T - bs.height);
  }

  private tufts(ctx: Ctx, T: number, n: boolean, e: boolean, s: boolean, w: boolean) {
    const tw = this.pave("tuft_w"), ts = this.pave("tuft_s");
    if (w) ctx.drawImage(tw, 0, 0);
    if (e) this.mirrored(ctx, tw, T);
    if (n) ctx.drawImage(this.pave("tuft_n"), 0, 0);
    if (s) ctx.drawImage(ts, 0, T - ts.height);
  }

  /** a darker course of stone marks where one pavement ends and the next begins */
  private border(ctx: Ctx, T: number, s: Surface, all: Record<Side, Surface>) {
    const ends = (q: Surface) => isPavement(q) && q !== s && !(s === "plaza" && q !== "walk") && !(s === "stone" && q !== "walk" && q !== "plaza");
    const n = ends(all.n), e = ends(all.e), so = ends(all.s), w = ends(all.w), top = n ? 7 : 0, len = T - top - (so ? 7 : 0);
    ctx.fillStyle = "rgba(84,70,78,.34)";
    if (n) ctx.fillRect(0, 0, T, 7); if (so) ctx.fillRect(0, T - 7, T, 7);
    if (w) ctx.fillRect(0, top, 7, len); if (e) ctx.fillRect(T - 7, top, 7, len);
  }

  /** water is lighter and foamy against the land, and lies in the shade of whatever is north of it */
  private shore(ctx: Ctx, T: number, all: Record<Side, Surface>) {
    for (const [side] of SIDES) {
      const q = all[side]; if (q === "water" || q === "tide" || q === "other" || q === "void") continue;
      const v = side === "n" || side === "s", far = side === "s" || side === "e";
      if (side === "n" || q === "planks") this.fade(ctx, side === "e" ? T - 12 : 0, side === "s" ? T - 12 : 0, v ? T : 12, v ? 12 : T, "4,40,60", .5, side);
      else this.fade(ctx, side === "e" ? T - 14 : 0, side === "s" ? T - 14 : 0, v ? T : 14, v ? 14 : T, "190,245,235", .45, side);
      ctx.fillStyle = "rgba(236,252,248,.8)";
      for (let i = 0; i < T; i += 6) {                              // broken foam line, a little wavy
        const d = 2 + Math.round(Math.sin(i / T * Math.PI * 2) * 1.5) + 1, p = far ? T - d - 2 : d;
        if (v) ctx.fillRect(i, p, 5, 2); else ctx.fillRect(p, i, 2, 5);
      }
    }
  }

  /** the neighbour's texture runs into this tile and fades away */
  private melt(ctx: Ctx, x: number, y: number, T: number, q: Surface, side: Side, len: number) {
    const g = this.scratch.getContext("2d")!;
    g.globalCompositeOperation = "copy"; if (q === "dirt") g.drawImage(this.pave("dirt"), 0, 0, T, T); else g.drawImage(this.pave("sand"), (x & 1) * T, (y & 1) * T, T, T, 0, 0, T, T);
    if (q === "damp") { g.globalCompositeOperation = "source-over"; g.fillStyle = "rgba(120,72,28,.30)"; g.fillRect(0, 0, T, T); }
    g.globalCompositeOperation = "destination-in";
    const m = side === "n" ? g.createLinearGradient(0, 0, 0, len) : side === "s" ? g.createLinearGradient(0, T, 0, T - len) : side === "w" ? g.createLinearGradient(0, 0, len, 0) : g.createLinearGradient(T, 0, T - len, 0);
    m.addColorStop(0, "rgba(0,0,0,.95)"); m.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = m; g.fillRect(0, 0, T, T);
    ctx.drawImage(this.scratch, 0, 0);
  }

  /** linear shade that is strongest at `side` of the given box */
  private fade(ctx: Ctx, x: number, y: number, w: number, h: number, rgb: string, a: number, side: Side) {
    const g = side === "n" ? ctx.createLinearGradient(0, y, 0, y + h) : side === "s" ? ctx.createLinearGradient(0, y + h, 0, y) : side === "w" ? ctx.createLinearGradient(x, 0, x + w, 0) : ctx.createLinearGradient(x + w, 0, x, 0);
    g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  }

  /** walls shade the floor beside them; the thick wall round a room is a dark cut-away with a light inner edge */
  private indoors(ctx: Ctx, T: number, s: Surface, n: Surface, e: Surface, so: Surface, w: Surface) {
    const solid = (q: Surface) => q === "wall" || q === "cap", inside = (q: Surface) => q === "floor" || q === "wall";
    if (s === "floor") {
      if (solid(n)) { this.fade(ctx, 0, 0, T, 20, "16,10,24", .42, "n"); ctx.fillStyle = "rgba(20,12,20,.55)"; ctx.fillRect(0, 0, T, 2); }
      if (solid(w)) this.fade(ctx, 0, 0, 11, T, "16,10,24", .30, "w");
      if (solid(e)) this.fade(ctx, T - 11, 0, 11, T, "16,10,24", .30, "e");
      if (solid(so)) this.fade(ctx, 0, T - 5, T, 5, "16,10,24", .22, "s");
    } else if (s === "cap") {
      ctx.fillStyle = "#4b4557";
      if (inside(n)) ctx.fillRect(0, 0, T, 5); if (inside(so)) ctx.fillRect(0, T - 5, T, 5);
      if (inside(w)) ctx.fillRect(0, 0, 5, T); if (inside(e)) ctx.fillRect(T - 5, 0, 5, T);
    } else if (n !== "wall") this.fade(ctx, 0, 0, T, 10, "10,6,16", .30, "n");
  }

  /** daylight that falls on the floor under a window */
  private windows(ctx: Ctx, ox: number, oy: number, S: number) {
    const T = this.map.tile;
    for (const d of this.map.decals) {
      if (d.type !== "win_day" && d.type !== "win_arch") continue;
      let ty = Math.floor(d.y / T), k = 0; const tx = Math.floor(d.x / T);
      while (k++ < 3 && surfaceAt(this.map, tx, ty) !== "floor") ty++;
      if (surfaceAt(this.map, tx, ty) !== "floor") continue;
      const x = d.x - ox, y = ty * T - oy + 2, H = T * 2.4;
      if (x < -120 || x > S + 120 || y > S || y + H < 0) continue;
      const g = ctx.createLinearGradient(0, y, 0, y + H);
      g.addColorStop(0, "rgba(255,240,200,.24)"); g.addColorStop(1, "rgba(255,240,200,0)");
      ctx.fillStyle = g;
      for (const [a, b] of [[-24, -2], [2, 24]]) { ctx.beginPath(); ctx.moveTo(x + a, y); ctx.lineTo(x + b, y); ctx.lineTo(x + b * 1.5 + 14, y + H); ctx.lineTo(x + a * 1.5 + 14, y + H); ctx.fill(); }
    }
  }

  /** contact shadows, so buildings and props stand on the ground instead of floating over it */
  private shadows(ctx: Ctx, ox: number, oy: number, S: number, T: number) {
    for (const b of this.map.buildings) {
      const x = b.x * T - ox, y = b.y * T - oy, w = b.w * T, h = b.h * T;
      if (x > S + 30 || y > S + 30 || x + w < -30 || y + h < -30) continue;
      this.fade(ctx, x + 3, y + h - 1, w - 6, 15, "20,14,30", .42, "n");
      this.fade(ctx, x + w - 1, y + h * .35, 14, h * .65, "20,14,30", .26, "w");
    }
    for (const o of this.map.objects) {
      const m = this.meta.objects[o.type]; if (!m) continue;
      const x = o.x - ox, y = o.y - oy;
      if (x < -160 || y < -40 || x > S + 160 || y > S + 40) continue;
      if (/^(water|tide|void)$/.test(surfaceAt(this.map, Math.floor(o.x / T), Math.floor((o.y - 4) / T)))) continue;
      if (m.w > T * 3) { this.fade(ctx, x - m.w / 2 + 2, y - 2, m.w - 4, 16, "20,14,30", .42, "n"); continue; }     // whole façades and stages: a strip along the foot
      const tree = m.kind === "tree", rx = Math.min(T * 1.4, m.w * (tree ? .44 : .52)), ry = Math.max(4, Math.min(12, rx * (tree ? .42 : .3)));
      ctx.save(); ctx.translate(x + 3, y - 3); ctx.scale(1, ry / rx);
      const g = ctx.createRadialGradient(0, 0, rx * .2, 0, 0, rx);
      g.addColorStop(0, "rgba(20,14,30,.38)"); g.addColorStop(1, "rgba(20,14,30,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, rx, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
  }
}
