// Collision world built from map data. Used identically by client (prediction)
// and server (authoritative validation).
import type { MapData, Rect, WorldMeta } from "./types";

/** Player collision box, relative to the feet point. */
export const PLAYER_BOX = { w: 20, h: 10 };

const SOLID_PREFIX = ["wall_", "roof_", "void"];
/** open water you can swim in (the foam strip "water_shore" is still walkable ground); cars and fighters stay out of it */
const isWaterName = (n: string) => n.startsWith("water") && n !== "water_shore";
/** how fast you move while swimming, relative to walking/running */
export const SWIM_SPEED = 0.55;

export class CollisionWorld {
  readonly barriers = new Map<string, Rect>();
  readonly tile: number;
  readonly cols: number;
  readonly rows: number;
  private solid: Uint8Array;
  private water: Uint8Array;
  /** extra solid rectangles (objects), bucketed per tile for fast lookups */
  private buckets = new Map<number, Rect[]>();

  constructor(map: MapData, meta: Pick<WorldMeta, "objects">) {
    for(const d of map.baseGates??[])this.barriers.set(d.id,d.rect);
    this.tile = map.tile;
    this.cols = map.width;
    this.rows = map.height;
    this.solid = new Uint8Array(map.width * map.height);
    this.water = new Uint8Array(map.width * map.height);
    map.ground.forEach((p, i) => {
      const name = map.palette[p] ?? "void";
      if (isWaterName(name)) this.water[i] = 1;
      if (SOLID_PREFIX.some((s) => name.startsWith(s))) this.solid[i] = 1;
    });
    for (const b of map.buildings) {
      for (let y = b.y; y < b.y + b.h; y++)
        for (let x = b.x; x < b.x + b.w; x++) this.setSolid(x, y);
    }
    for (const o of map.objects) {
      const m = meta.objects[o.type];
      if (!m?.body) continue;
      const [w, h] = m.body;
      this.addRect({ x: o.x - w / 2, y: o.y - h, w, h });
    }
  }

  /** Arcing grenades clear props, breach gates and low interior walls, but never solid buildings or room boundaries. */
  lobBlocked(x:number,y:number,map:MapData) {
    const tx=Math.floor(x/this.tile),ty=Math.floor(y/this.tile);
    if(!this.isSolidTile(tx,ty))return false;
    return !(map.lowWalls??[]).some(r=>x>r.x && x<r.x+r.w && y>=r.y && y<r.y+r.h);
  }

  setSolid(tx: number, ty: number, v = 1) {
    if (tx >= 0 && ty >= 0 && tx < this.cols && ty < this.rows) this.solid[ty * this.cols + tx] = v;
  }

  isSolidTile(tx: number, ty: number): boolean {
    if (tx < 0 || ty < 0 || tx >= this.cols || ty >= this.rows) return true;
    return this.solid[ty * this.cols + tx] === 1;
  }

  /** is the feet point (px) over swimmable water? */
  isWater(fx: number, fy: number): boolean {
    const tx = Math.floor(fx / this.tile), ty = Math.floor(fy / this.tile);
    if (tx < 0 || ty < 0 || tx >= this.cols || ty >= this.rows) return false;
    return this.water[ty * this.cols + tx] === 1;
  }

  addRect(r: Rect) {
    const t = this.tile;
    for (let ty = Math.floor(r.y / t); ty <= Math.floor((r.y + r.h) / t); ty++)
      for (let tx = Math.floor(r.x / t); tx <= Math.floor((r.x + r.w) / t); tx++) {
        const k = ty * this.cols + tx;
        let list = this.buckets.get(k);
        if (!list) this.buckets.set(k, (list = []));
        list.push(r);
      }
  }

  /** Does a box (px) overlap anything solid? */
  boxBlocked(x: number, y: number, w: number, h: number, ignoreBarrier?: string): boolean {
    for(const [id,r] of this.barriers)if(id!==ignoreBarrier && x<r.x+r.w && x+w>r.x && y<r.y+r.h && y+h>r.y)return true;
    const t = this.tile;
    const x0 = Math.floor(x / t), x1 = Math.floor((x + w - 0.001) / t);
    const y0 = Math.floor(y / t), y1 = Math.floor((y + h - 0.001) / t);
    for (let ty = y0; ty <= y1; ty++)
      for (let tx = x0; tx <= x1; tx++) {
        if (this.isSolidTile(tx, ty)) return true;
        const list = this.buckets.get(ty * this.cols + tx);
        if (list) for (const r of list)
          if (x < r.x + r.w && x + w > r.x && y < r.y + r.h && y + h > r.y) return true;
      }
    return false;
  }

  /** Is a player standing at feet (fx, fy) colliding? */
  playerBlocked(fx: number, fy: number, ignoreBarrier?: string): boolean {
    return this.boxBlocked(fx - PLAYER_BOX.w / 2, fy - PLAYER_BOX.h, PLAYER_BOX.w, PLAYER_BOX.h, ignoreBarrier);
  }

  /** Move with axis-separated sliding collision. Returns the new feet position. */
  move(fx: number, fy: number, dx: number, dy: number): { x: number; y: number } {
    let x = fx, y = fy;
    // sub-step so fast movement can't tunnel through thin objects
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 6));
    const sx = dx / steps, sy = dy / steps;
    for (let i = 0; i < steps; i++) {
      if (sx && !this.playerBlocked(x + sx, y)) x += sx;
      if (sy && !this.playerBlocked(x, y + sy)) y += sy;
    }
    return { x, y };
  }
}

export function pointInRect(x: number, y: number, r: Rect) {
  return x >= r.x && y >= r.y && x <= r.x + r.w && y <= r.y + r.h;
}
