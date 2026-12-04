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

/** Copy a room's interior (tiles, objects, decals, labels) from `gen` into `saved`. */
function copyRoom(saved: MapData, gen: MapData, room: Rect) {
  const T = gen.tile, x0 = Math.floor(room.x / T), y0 = Math.floor(room.y / T), x1 = Math.ceil((room.x + room.w) / T), y1 = Math.ceil((room.y + room.h) / T);
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) copyTile(saved, gen, x, y);
  for (const k of ["objects", "decals"] as const) saved[k] = saved[k].filter((o) => !inside(room, o.x, o.y)).concat(gen[k].filter((o) => inside(room, o.x, o.y)).map((o) => ({ ...o })));
  saved.labels = saved.labels.filter((l) => !inside(room, l.x, l.y)).concat(gen.labels.filter((l) => inside(room, l.x, l.y)).map((l) => ({ ...l })));
  saved.rooms = (saved.rooms ?? []).filter((r) => !(r.x === room.x && r.y === room.y && r.w === room.w && r.h === room.h));
  saved.rooms.push({ ...room, title: (gen.rooms ?? []).find((r) => r.x === room.x && r.y === room.y)?.title } as never);
}
function copyTile(saved: MapData, gen: MapData, x: number, y: number) {
  const i = y * gen.width + x, name = gen.palette[gen.ground[i]];
  let pi = saved.palette.indexOf(name); if (pi < 0) { saved.palette.push(name); pi = saved.palette.length - 1; }
  saved.ground[i] = pi;
  if (saved.rot) saved.rot[i] = gen.rot?.[i] ?? 0;
}

/** Southside (the district under the sea, with the Armory) for maps saved before it existed.
 *  The rows from `fromRow` down, in the city's columns, were empty void; they are copied whole, together with the
 *  new buildings, doors, interior rooms, zones and shops of `gen`. Returns the zone names added. */
export function graftDistrict(saved: MapData, gen: MapData, fromRow: number, cityW: number): string[] {
  if (saved.width !== gen.width || saved.height !== gen.height || saved.tile !== gen.tile) return [];
  const T = gen.tile, inReg = (o: { x: number; y: number }) => o.y >= fromRow * T && o.x < cityW * T;
  const genZones = gen.zones.filter((z) => z.y >= fromRow * T && z.x < cityW * T);
  const have = new Set(saved.zones.map((z) => z.name));
  if (!genZones.length || genZones.every((z) => have.has(z.name))) return [];
  for (let y = fromRow; y < gen.height; y++) for (let x = 0; x < cityW; x++) copyTile(saved, gen, x, y);
  for (const k of ["objects", "decals"] as const) saved[k] = saved[k].filter((o) => !inReg(o)).concat(gen[k].filter(inReg).map((o) => ({ ...o })));
  saved.labels = saved.labels.filter((l) => !inReg(l)).concat(gen.labels.filter(inReg).map((l) => ({ ...l })));
  saved.zones = saved.zones.filter((z) => !(inReg(z) && genZones.some((g) => g.name === z.name))).concat(genZones.map((z) => ({ ...z })));
  const haveB = new Set(saved.buildings.map((b) => b.id)), haveD = new Set(saved.doors.map((d) => d.id)), haveS = new Set((saved.shops ?? []).map((s) => s.id));
  for (const b of gen.buildings) if (!haveB.has(b.id)) saved.buildings.push(structuredClone(b));
  for (const d of gen.doors) {
    if (haveD.has(d.id)) continue;
    saved.doors.push(structuredClone(d));
    const room = gen.rooms?.find((r) => inside(r, d.to.x, d.to.y));
    if (room) copyRoom(saved, gen, room);
  }
  for (const s of gen.shops ?? []) if (!haveS.has(s.id)) (saved.shops ??= []).push({ ...s });
  return genZones.map((z) => z.name);
}

/** where Southside starts and how wide the city columns are (a test checks these against shared/src/city.ts) */
export const SOUTH_FROM_ROW = 86;
export const CITY_COLS = 101;

/** The Armory got its own art (building, interior room, street): maps saved before that still have the plain shop.
 *  Detected by the building's door piece; then the building, door, room, shop and the whole "Armory Row" block are
 *  replaced from `gen` (admin edits inside that block are lost). Returns true when something changed. */
export function refreshArmory(saved: MapData, gen: MapData): boolean {
  if (saved.width !== gen.width || saved.height !== gen.height || saved.tile !== gen.tile) return false;
  const shop = gen.shops?.find((s) => s.kind === "armory");
  const zone = gen.zones.find((z) => z.name === "Armory Row");
  const room = shop && gen.rooms?.find((r) => inside(r, shop.x, shop.y));
  const door = room && gen.doors.find((d) => d.id.startsWith("door_") && inside(room, d.to.x, d.to.y));
  const b = door && gen.buildings.find((x) => x.id === door.id.slice(5));
  const bi = b ? saved.buildings.findIndex((x) => x.id === b.id) : -1, di = door ? saved.doors.findIndex((d) => d.id === door.id) : -1;
  if (!shop || !zone || !room || !door || !b || bi < 0 || di < 0) return false;
  if (saved.buildings[bi].door?.piece === b.door?.piece) return false;
  const T = gen.tile, inZ = (o: { x: number; y: number }) => inside(zone, o.x, o.y);
  for (let y = Math.floor(zone.y / T); y < Math.ceil((zone.y + zone.h) / T); y++) for (let x = Math.floor(zone.x / T); x < Math.ceil((zone.x + zone.w) / T); x++) copyTile(saved, gen, x, y);
  for (const k of ["objects", "decals"] as const) saved[k] = saved[k].filter((o) => !inZ(o)).concat(gen[k].filter(inZ).map((o) => ({ ...o })));
  saved.labels = saved.labels.filter((l) => !inZ(l)).concat(gen.labels.filter(inZ).map((l) => ({ ...l })));
  saved.buildings[bi] = structuredClone(b);
  saved.doors[di] = structuredClone(door);
  copyRoom(saved, gen, room);
  saved.shops = (saved.shops ?? []).filter((s) => s.id !== shop.id).concat({ ...shop });
  return true;
}

/** A new weapon on sale needs one more display case in the Armory: copy the cases of the generated city that `saved` lacks
 *  (same room, 6 px tolerance). Only for maps of the same size. Returns how many were added. */
export function graftArmoryCases(saved: MapData, gen: MapData): number {
  if (saved.width !== gen.width || saved.height !== gen.height || saved.tile !== gen.tile) return 0;
  const room = gen.rooms?.find((r) => r.title === "Armory"); if (!room) return 0;
  let n = 0;
  for (const o of gen.objects) {
    if (o.type !== "arm_showcase" || !inside(room, o.x, o.y)) continue;
    if (saved.objects.some((s) => s.type === "arm_showcase" && Math.hypot(s.x - o.x, s.y - o.y) < 6)) continue;
    saved.objects.push(structuredClone(o)); n++;
  }
  return n;
}
