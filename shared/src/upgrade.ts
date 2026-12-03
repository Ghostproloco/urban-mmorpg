// Bring new shops from the generated city into a map saved by the server (admin edits / homes).
import type { MapData, Rect } from "./types";

const inside = (r: Rect, x: number, y: number) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;

/** For every shop of `gen` that `saved` lacks, copy its building, door, interior room (tiles + objects) and counter.
 *  Only done when both maps have the same size and the building ids match. Returns the titles added. */
export function graftNewShops(saved: MapData, gen: MapData): string[] {
  if (saved.width !== gen.width || saved.height !== gen.height || saved.tile !== gen.tile) return [];
  const have = new Set((saved.shops ?? []).map((s) => s.id));
  // a shop that changed kind (e.g. the old Bait Shop became the Car Dealership) is replaced
  for (const g of gen.shops ?? []) {
    const old = (saved.shops ?? []).find((s) => s.id === g.id);
    if (old && old.kind !== g.kind) { saved.shops = saved.shops!.filter((s) => s !== old); have.delete(g.id); }
  }
  const added: string[] = [];
  for (const shop of gen.shops ?? []) {
    if (have.has(shop.id)) continue;
    const room = gen.rooms?.find((r) => inside(r, shop.x, shop.y));
    const door = room && gen.doors.find((d) => inside(room, d.to.x, d.to.y));
    const bid = door?.id.startsWith("door_") ? door.id.slice(5) : "";
    const b = gen.buildings.find((x) => x.id === bid), bi = saved.buildings.findIndex((x) => x.id === bid);
    const di = door ? saved.doors.findIndex((d) => d.id === door.id) : -1;
    if (!room || !door || !b || bi < 0 || di < 0) continue;
    saved.buildings[bi] = structuredClone(b);
    saved.doors[di] = structuredClone(door);
    saved.rooms = (saved.rooms ?? []).filter((r) => !(r.x === room.x && r.y === room.y && r.w === room.w && r.h === room.h));
    saved.rooms.push({ ...room });
    // interior tiles
    const T = gen.tile, x0 = Math.floor(room.x / T), y0 = Math.floor(room.y / T), x1 = Math.ceil((room.x + room.w) / T), y1 = Math.ceil((room.y + room.h) / T);
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const i = y * gen.width + x, name = gen.palette[gen.ground[i]];
      let pi = saved.palette.indexOf(name); if (pi < 0) { saved.palette.push(name); pi = saved.palette.length - 1; }
      saved.ground[i] = pi;
      if (saved.rot) saved.rot[i] = gen.rot?.[i] ?? 0;
    }
    // interior objects and decals
    for (const k of ["objects", "decals"] as const) {
      saved[k] = saved[k].filter((o) => !inside(room, o.x, o.y)).concat(gen[k].filter((o) => inside(room, o.x, o.y)).map((o) => ({ ...o })));
    }
    // labels inside the room or over the building
    const foot: Rect = { x: b.x * T, y: b.y * T, w: b.w * T, h: b.h * T };
    const here = (l: { x: number; y: number }) => inside(room, l.x, l.y) || inside(foot, l.x, l.y);
    saved.labels = saved.labels.filter((l) => !here(l)).concat(gen.labels.filter(here).map((l) => ({ ...l })));
    (saved.shops ??= []).push({ ...shop });
    added.push(shop.title);
  }
  return added;
}
