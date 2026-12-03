// Map editing operations, validated and applied identically by the server (authoritative)
// and by every client (when the server echoes the accepted operations).
import type { Building, MapData, Placed, WorldMeta } from "./types";

export type Layer = "objects" | "decals";
export type EditOp =
  | { k: "tile"; x: number; y: number; name: string }
  | { k: "obj+"; layer: Layer; type: string; x: number; y: number }
  | { k: "obj-"; layer: Layer; type: string; x: number; y: number }
  | { k: "bld+"; b: Building }          // home exteriors only (server side)
  | { k: "bld-"; id: string };

export interface Applied { op: EditOp; index?: number }

export const MAX_OPS_PER_MSG = 4000;
export const MAX_OBJECTS = 20000;
/** object kinds drawn flat on the ground (no y-sorting, no collision) */
export const FLAT_KINDS = ["decal", "wall", "ground_prop", "item"];

export function layerFor(meta: Pick<WorldMeta, "objects">, type: string): Layer {
  return FLAT_KINDS.includes(meta.objects[type]?.kind ?? "") ? "decals" : "objects";
}

/** Tiles that must never be painted: building footprints, door triggers/targets and spawn points. */
export function protectedTiles(map: MapData): Set<number> {
  const T = map.tile, W = map.width, s = new Set<number>();
  const add = (px: number, py: number) => s.add(Math.floor(py / T) * W + Math.floor(px / T));
  for (const b of map.buildings) for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) s.add(y * W + x);
  for (const d of map.doors) {
    for (let y = d.rect.y; y <= d.rect.y + d.rect.h; y += T / 2) for (let x = d.rect.x; x <= d.rect.x + d.rect.w; x += T / 2) add(x, y);
    add(d.to.x, d.to.y); add(d.to.x, d.to.y - 12);
  }
  for (const sp of map.spawns) add(sp.x, sp.y);
  return s;
}

/**
 * Validate and apply operations to `map` in place. Invalid operations are skipped.
 * Returns the operations that were applied (with the affected object index).
 */
export function applyOps(map: MapData, meta: WorldMeta, ops: unknown, guard = protectedTiles(map)): Applied[] {
  if (!Array.isArray(ops)) return [];
  const out: Applied[] = [];
  const T = map.tile;
  for (const raw of ops.slice(0, MAX_OPS_PER_MSG)) {
    const op = raw as EditOp;
    if (!op || typeof op !== "object") continue;
    if (op.k === "tile") {
      const { x, y, name } = op;
      if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= map.width || y >= map.height) continue;
      if (typeof name !== "string" || !(meta.ground[name] || name === "void")) continue;
      const i = y * map.width + x;
      if (guard.has(i)) continue;
      let p = map.palette.indexOf(name);
      if (p < 0) { p = map.palette.length; map.palette.push(name); }
      if (map.ground[i] === p) continue;
      map.ground[i] = p;
      if (map.rot) map.rot[i] = 0;
      out.push({ op: { k: "tile", x, y, name } });
    } else if (op.k === "obj+" || op.k === "obj-") {
      const { type } = op;
      const x = Math.round(Number(op.x)), y = Math.round(Number(op.y));
      if (typeof type !== "string" || !meta.objects[type] || !Number.isFinite(x) || !Number.isFinite(y)) continue;
      if (x < 0 || y < 0 || x > map.width * T || y > map.height * T) continue;
      const layer: Layer = layerFor(meta, type);
      const list: Placed[] = map[layer];
      if (op.k === "obj+") {
        if (map.objects.length + map.decals.length >= MAX_OBJECTS) continue;
        list.push({ type, x, y });
        out.push({ op: { k: "obj+", layer, type, x, y }, index: list.length - 1 });
      } else {
        const idx = list.findIndex((o) => o.type === type && o.x === x && o.y === y);
        if (idx < 0) continue;
        list.splice(idx, 1);
        out.push({ op: { k: "obj-", layer, type, x, y }, index: idx });
      }
    } else if (op.k === "bld-") {
      const idx = typeof op.id === "string" && op.id.startsWith("home_") ? map.buildings.findIndex((b) => b.id === op.id) : -1;
      if (idx < 0) continue;
      map.buildings.splice(idx, 1);
      out.push({ op: { k: "bld-", id: op.id }, index: idx });
    } else if (op.k === "bld+") {
      const b = op.b;
      const ok = b && typeof b.id === "string" && b.id.startsWith("home_") && [b.x, b.y, b.w, b.h, b.facade].every(Number.isInteger)
        && b.w > 0 && b.w <= 40 && b.h > 0 && b.h <= 12 && b.x >= 0 && b.y >= 0 && b.x + b.w <= map.width && b.y + b.h <= map.height
        && !!meta.building[b.wall] && !!meta.building[b.roof] && (!b.door || !!meta.building[b.door.piece])
        && Array.isArray(b.windows) && b.windows.length <= 24 && b.windows.every((w) => !!meta.building[w.piece])
        && !map.buildings.some((x) => x.id === b.id);
      if (!ok) continue;
      map.buildings.push(b);
      out.push({ op: { k: "bld+", b }, index: map.buildings.length - 1 });
    }
  }
  return out;
}

/** Inverse of a batch, for undo (computed against the map BEFORE applying the batch). */
export function inverseOps(map: MapData, ops: EditOp[]): EditOp[] {
  const inv: EditOp[] = [];
  for (const op of ops) {
    if (op.k === "tile") inv.push({ k: "tile", x: op.x, y: op.y, name: map.palette[map.ground[op.y * map.width + op.x]] ?? "void" });
    else if (op.k === "obj+") inv.push({ ...op, k: "obj-" });
    else if (op.k === "obj-") inv.push({ ...op, k: "obj+" });
  }
  return inv.reverse();
}

/** Basic structural check for an imported map. */
export function isValidMap(m: unknown): m is MapData {
  const o = m as MapData;
  return !!o && typeof o === "object" && Number.isInteger(o.width) && Number.isInteger(o.height) && o.width > 0 && o.height > 0
    && o.width <= 1000 && o.height <= 1000 && o.tile === 48 && Array.isArray(o.palette) && Array.isArray(o.ground)
    && o.ground.length === o.width * o.height && o.ground.every((g) => Number.isInteger(g) && g >= 0 && g < o.palette.length)
    && Array.isArray(o.objects) && Array.isArray(o.decals) && Array.isArray(o.buildings) && Array.isArray(o.doors)
    && Array.isArray(o.spawns) && o.spawns.length > 0 && Array.isArray(o.zones) && Array.isArray(o.labels);
}
