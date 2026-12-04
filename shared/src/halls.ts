// Two special houses near the Central Plaza: the ADMIN HOUSE (the door only opens for admins, checked on the server)
// and the EVENTS HALL (open to everybody; admins run contests there with /event). Both are safe zones with an
// interior on the far east of the map. Deterministic and idempotent, so they can be added to the generated map and
// to maps saved by admins.
import type { Door, MapData, WorldMeta } from "./types";
import { CollisionWorld } from "./collision";
import { growMap } from "./housing";

export const ADMIN_HOUSE = "Admin House", EVENTS_HALL = "Events Hall";
interface HallSpec { id: string; name: string; sign: string; w: number; h: number; admin: boolean; wall: string; roof: string; floor: string; trim: string }
const HALLS: HallSpec[] = [
  { id: "hall_admin", name: ADMIN_HOUSE, sign: "ADMIN", w: 4, h: 2, admin: true, wall: "wall_navy", roof: "roof_flat", floor: "fl_marble_black", trim: "wall_in_marble_black" },
  { id: "hall_events", name: EVENTS_HALL, sign: "EVENTS", w: 6, h: 3, admin: false, wall: "wall_brick_red", roof: "roof_flat", floor: "fl_carpet_dark", trim: "wall_in_brick" },
];

export function ensureHalls(map: MapData, meta: WorldMeta): boolean {
  if (HALLS.every((h) => map.zones.some((z) => z.name === h.name))) return false;
  const T = map.tile, plaza = map.zones.find((z) => z.name === "Central Plaza");
  if (!plaza) return false;
  const x0 = map.width + 2, IW = 24, IH = 18, GAP = 2;
  const pal = (name: string) => { let i = map.palette.indexOf(name); if (i < 0) { i = map.palette.length; map.palette.push(name); } return i; };
  const missing = HALLS.filter((h) => !map.zones.some((z) => z.name === h.name));
  growMap(map, x0 + IW + 1, Math.max(map.height, 4 + missing.length * (IH + GAP) + 2));
  const set = (x: number, y: number, name: string) => { map.ground[y * map.width + x] = pal(name); };
  const solid = new CollisionWorld({ ...map, objects: [] }, meta);
  const taken = (x: number, y: number, w: number, h: number) => map.buildings.some((b) => x < b.x + b.w + 1 && x + w + 1 > b.x && y < b.y + b.h + 1 && y + h + 1 > b.y);

  for (const [n, hall] of missing.entries()) {
    // a clear, plain plot close to the plaza for the front of the house
    const spots: { x: number; y: number; s: number }[] = [];
    const cx = plaza.x + plaza.w / 2, cy = plaza.y + plaza.h / 2;
    for (let y = Math.floor(cy / T) - 22; y < Math.floor(cy / T) + 22; y++) for (let x = Math.floor(cx / T) - 30; x < Math.floor(cx / T) + 30; x++) {
      if (x < 1 || y < 1 || x + hall.w + 1 >= map.width || y + hall.h + 2 >= map.height || taken(x, y, hall.w, hall.h + 1)) continue;
      let ok = true;
      for (let dy = 0; dy < hall.h + 1 && ok; dy++) for (let dx = 0; dx < hall.w; dx++) {
        const g = map.palette[map.ground[(y + dy) * map.width + x + dx]];
        if (!/^(grass|sidewalk|pavers|plaza|dirt|cobble|parking)/.test(g) || solid.boxBlocked((x + dx) * T, (y + dy) * T, T, T)) { ok = false; break; }
      }
      if (ok && map.doors.some((d) => d.to.x > (x - 1) * T && d.to.x < (x + hall.w + 1) * T && d.to.y > (y - 1) * T && d.to.y < (y + hall.h + 3) * T)) ok = false;
      if (ok) spots.push({ x, y, s: Math.hypot((x + hall.w / 2) * T - cx, (y + hall.h) * T - cy) + (n ? 160 : 0) });
    }
    spots.sort((a, b) => a.s - b.s);
    const used = map.buildings.filter((b) => HALLS.some((h) => b.id === h.id));
    const spot = spots.find((s) => !used.some((b) => Math.abs(b.x - s.x) < hall.w + 2 && Math.abs(b.y - s.y) < hall.h + 3));
    if (!spot) throw new Error(`No plot for ${hall.name}`);
    const bx = spot.x, by = spot.y, doorW = meta.building.door_double_dark?.w ?? 48;
    // clear loose props from the plot and pave the doorstep
    map.objects = map.objects.filter((o) => { const a = meta.objects[o.type]; if (!a) return true; return o.x + a.w / 2 <= (bx - 1) * T || o.x - a.w / 2 >= (bx + hall.w + 1) * T || o.y <= by * T || o.y - a.h >= (by + hall.h + 2) * T; });
    map.buildings.push({ id: hall.id, x: bx, y: by, w: hall.w, h: hall.h, facade: hall.h > 2 ? 3 : 2, wall: hall.wall, roof: hall.roof, flat: true, windows: [], door: { piece: "door_double_dark", x: hall.w * T / 2 - doorW / 2 }, sign: hall.sign });
    for (let dx = -1; dx <= hall.w; dx++) for (let dy = hall.h; dy < hall.h + 2; dy++) set(bx + dx, by + dy, "sidewalk_dark");
    const front = { x: (bx + hall.w / 2) * T, y: (by + hall.h) * T + 34 };

    // the interior room
    const ry = 2 + n * (IH + GAP), room = { x: x0 * T, y: ry * T, w: IW * T, h: IH * T };
    for (let dy = 0; dy < IH; dy++) for (let dx = 0; dx < IW; dx++) {
      const edge = dx === 0 || dx === IW - 1 || dy === IH - 1;
      set(x0 + dx, ry + dy, edge ? "wall_in_edge" : dy < 2 ? `${hall.trim}_${dy ? "b" : "t"}` : hall.floor);
    }
    const obj = (type: string, dx: number, dy: number) => map.objects.push({ type, x: Math.round((x0 + dx) * T), y: Math.round((ry + dy) * T) });
    if (hall.admin) {
      for (const dx of [4, 8, 16, 20]) obj("lamp_floor", dx, 6);
      obj("reception", 12, 6); obj("map_board", 6, 3); obj("notice_board", 18, 3); obj("bookshelf", 3, 3); obj("bookshelf", 21, 3);
      obj("rug_navy", 12, 11); obj("sofa", 9, 11); obj("sofa", 15, 11); obj("table_coffee", 12, 12);
      obj("plant_monstera", 2, 7); obj("plant_monstera", 22, 7); obj("desk_laptop", 5, 8); obj("desk_laptop", 19, 8); obj("fridge", 22, 4);
    } else {
      obj("dj_booth", 12, 5); obj("lamp_floor", 5, 5); obj("lamp_floor", 19, 5);
      obj("notice_board", 7, 3); obj("map_board", 17, 3); obj("graffiti_crown", 12, 2.3);
      obj("rug_gold", 12, 11); obj("bench_wood", 6, 10); obj("bench_wood", 18, 10); obj("bench_wood", 6, 13); obj("bench_wood", 18, 13);
      obj("table_dining", 12, 8); obj("vending_drinks", 3, 5); obj("snack_vending", 21, 5); obj("plant_palm", 2, 9); obj("plant_palm", 22, 9);
      obj("statue", 12, 14); obj("pot_topiary", 9, 15); obj("pot_topiary", 15, 15);
    }
    const entry = { x: (x0 + IW / 2) * T, y: (ry + IH - 3) * T };
    map.doors.push(
      { id: `${hall.id}_in`, rect: { x: front.x - 30, y: (by + hall.h) * T - 4, w: 60, h: 34 }, to: { ...entry, dir: "north" }, label: `Entrar · ${hall.name}`, ...(hall.admin ? { admin: true } : {}) } as Door,
      { id: `${hall.id}_out`, rect: { x: entry.x - 48, y: (ry + IH - 1) * T - 8, w: 96, h: T }, to: { ...front, dir: "south" }, label: "Salir a la calle" },
    );
    map.rooms ??= []; map.rooms.push({ ...room, title: hall.name });
    map.zones.push({ ...room, name: hall.name, safe: true });
    map.labels.push({ x: front.x, y: (by - 0.3) * T, text: hall.admin ? "CASA DE ADMINS · SOLO STAFF" : "CASA DE EVENTOS" });
  }
  return true;
}
