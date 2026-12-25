import type Phaser from "phaser";
import { STREET_AREA, isPavement, isRoad, surfaceAt, type MapData, type Surface, type WorldMeta } from "@urban/shared";

export const PAVE_PIECES = ["slab_0", "slab_1", "slab_2", "slab_3", "slab_4", "curb_n", "curb_s", "curb_w", "bed_n", "bed_s", "bed_e"];
type Ctx = CanvasRenderingContext2D;
const KEY = "street_ground";

/** white paint of the road tiles, drawn inside the T x T square at the origin */
export function paintRoadMark(ctx: Ctx, name: string, T: number) {
  ctx.fillStyle = "#e4e6df";
  if (name === "road_line_h") { ctx.fillRect(0, 3, T, 2); ctx.fillRect(0, T - 5, T, 2); }
  if (name === "road_dash_v") ctx.fillRect(T / 2 - 2, 12, 4, 24);
  if (name === "crosswalk_v") for (let y = 4; y < T; y += 12) ctx.fillRect(3, y, T - 6, 6);
  if (name === "parking") { ctx.fillRect(0, 0, 2, T); ctx.fillRect(0, 0, T, 2); }
  if (name === "arrow_up") { ctx.fillRect(22, 14, 4, 25); ctx.beginPath(); ctx.moveTo(24, 6); ctx.lineTo(14, 18); ctx.lineTo(34, 18); ctx.fill(); }
}

/**
 * The ground of STREET_AREA as one composed picture instead of loose squares: plain slabs, kerbs between pavement and road,
 * stone rims round the lawns, soft shadows under buildings and props. It only changes how the map looks, never the map.
 */
export class StreetGround {
  private img: Phaser.GameObjects.Image | null = null;
  private queued = false;

  constructor(private scene: Phaser.Scene, private map: MapData, private meta: WorldMeta, private spot: (ctx: Ctx, name: string, x: number, y: number, T: number) => void) {}

  build() {
    const { x, y, w, h } = STREET_AREA, T = this.map.tile;
    if (this.map.width < x + w || this.map.height < y + h || PAVE_PIECES.some((p) => !this.scene.textures.exists(`pave_${p}`))) return;
    if (this.scene.textures.exists(KEY)) this.scene.textures.remove(KEY);
    this.scene.textures.createCanvas(KEY, w * T, h * T);
    this.paint();
    this.img = this.scene.add.image(x * T, y * T, KEY).setOrigin(0).setDepth(-99);
  }

  /** the editor changed something: repaint once, on the next frame */
  refresh() {
    if (!this.img || this.queued) return;
    this.queued = true;
    this.scene.time.delayedCall(0, () => { this.queued = false; this.paint(); });
  }

  private src(key: string) { return this.scene.textures.get(key).getSourceImage() as HTMLImageElement; }
  private pave(name: string) { return this.src(`pave_${name}`); }

  private paint() {
    const { map } = this, T = map.tile, A = STREET_AREA;
    const tex = this.scene.textures.get(KEY) as Phaser.Textures.CanvasTexture, ctx = tex.getContext();
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, A.w * T, A.h * T);
    const at = (x: number, y: number) => surfaceAt(map, x, y);
    const each = (fn: (x: number, y: number, s: Surface, name: string) => void) => {
      for (let y = A.y; y < A.y + A.h; y++) for (let x = A.x; x < A.x + A.w; x++) {
        ctx.save(); ctx.translate((x - A.x) * T, (y - A.y) * T);
        fn(x, y, at(x, y), map.palette[map.ground[y * map.width + x]] ?? "");
        ctx.restore();
      }
    };
    each((x, y, s, name) => {                                    // 1 · flat surfaces
      if (isRoad(s)) {
        ctx.drawImage(this.src("ground_asphalt"), 0, 0, T, T);
        if (name === "manhole" || name === "drain") { this.spot(ctx, name, 0, 0, T); return; }
        const r = map.rot?.[y * map.width + x] ?? 0;
        if (r) { ctx.translate(T / 2, T / 2); ctx.rotate(r * Math.PI / 2); ctx.translate(-T / 2, -T / 2); }
        paintRoadMark(ctx, name, T);
      } else if (isPavement(s)) this.slab(ctx, x, y, s, T);
      else if (s === "lawn") ctx.drawImage(this.src("ground_grass1"), 0, 0, T, T);
      else if (this.scene.textures.exists(`ground_${name}`)) ctx.drawImage(this.src(`ground_${name}`), 0, 0, T, T);
    });
    each((x, y, s) => {                                          // 2 · joins
      const n = at(x, y - 1), e = at(x + 1, y), S = at(x, y + 1), w = at(x - 1, y);
      if (isRoad(s)) this.kerbs(ctx, T, s === "crossing", isPavement(n), isPavement(e), isPavement(S), isPavement(w));
      if (s === "lawn") this.rims(ctx, T, isPavement(n), isPavement(e), isPavement(S), isPavement(w));
      if (s === "plaza") this.border(ctx, T, n === "walk", e === "walk", S === "walk", w === "walk");
    });
    this.shadows(ctx, T);
    tex.refresh();
  }

  private slab(ctx: Ctx, x: number, y: number, s: Surface, T: number) {
    const h = Math.imul(x * 73856093 ^ y * 19349663, 2654435761) >>> 0;
    ctx.drawImage(this.pave(`slab_${h % 5}`), 0, 0, T, T);
    const v = (h >>> 8) % 3;                                      // barely different tones, like real slabs
    if (v) { ctx.fillStyle = v === 1 ? "rgba(255,250,240,.05)" : "rgba(40,30,45,.04)"; ctx.fillRect(0, 0, T - 1, T - 1); }
    if (s === "plaza") { ctx.fillStyle = (x + y) % 2 ? "rgba(255,238,208,.30)" : "rgba(255,238,208,.20)"; ctx.fillRect(0, 0, T, T); }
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
    if (e) { ctx.save(); ctx.translate(T, 0); ctx.scale(-1, 1); ctx.drawImage(cw, 0, 0); ctx.restore(); }
    if (s) ctx.drawImage(cs, 0, T - cs.height);
    if (n) {
      ctx.drawImage(cn, 0, 0);
      const g = ctx.createLinearGradient(0, cn.height, 0, cn.height + 6);
      g.addColorStop(0, "rgba(0,0,0,.35)"); g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g; ctx.fillRect(0, cn.height, T, 6);
    }
  }

  private rims(ctx: Ctx, T: number, n: boolean, e: boolean, s: boolean, w: boolean) {
    const be = this.pave("bed_e"), bn = this.pave("bed_n"), bs = this.pave("bed_s");
    if (e) ctx.drawImage(be, T - be.width, 0);
    if (w) { ctx.save(); ctx.translate(be.width, 0); ctx.scale(-1, 1); ctx.drawImage(be, 0, 0); ctx.restore(); }
    if (n) ctx.drawImage(bn, 0, 0);
    if (s) ctx.drawImage(bs, 0, T - bs.height);
  }

  /** a darker course of stone marks where the street ends and the square begins */
  private border(ctx: Ctx, T: number, n: boolean, e: boolean, s: boolean, w: boolean) {
    ctx.fillStyle = "rgba(84,70,78,.34)";
    if (n) ctx.fillRect(0, 0, T, 7); if (s) ctx.fillRect(0, T - 7, T, 7);
    if (w) ctx.fillRect(0, n ? 7 : 0, 7, T - (n ? 7 : 0) - (s ? 7 : 0)); if (e) ctx.fillRect(T - 7, n ? 7 : 0, 7, T - (n ? 7 : 0) - (s ? 7 : 0));
  }

  /** contact shadows, so props stand on the ground instead of floating over it */
  private shadows(ctx: Ctx, T: number) {
    const A = STREET_AREA, ox = A.x * T, oy = A.y * T;
    for (const o of this.map.objects) {
      const m = this.meta.objects[o.type]; if (!m) continue;
      const x = o.x - ox, y = o.y - oy;
      if (x < -T || y < -T || x > (A.w + 1) * T || y > (A.h + 1) * T) continue;
      if (m.w > T * 3) {                                         // whole façades: a strip along the foot
        const g = ctx.createLinearGradient(0, y - 2, 0, y + 14);
        g.addColorStop(0, "rgba(20,14,30,.42)"); g.addColorStop(1, "rgba(20,14,30,0)");
        ctx.fillStyle = g; ctx.fillRect(x - m.w / 2 + 2, y - 2, m.w - 4, 16);
        continue;
      }
      const tree = m.kind === "tree", rx = Math.min(T * .95, m.w * (tree ? .44 : .5)), ry = Math.max(4, rx * (tree ? .42 : .3));
      ctx.save(); ctx.translate(x + 3, y - 3); ctx.scale(1, ry / rx);
      const g = ctx.createRadialGradient(0, 0, rx * .2, 0, 0, rx);
      g.addColorStop(0, "rgba(20,14,30,.38)"); g.addColorStop(1, "rgba(20,14,30,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, rx, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
  }
}
