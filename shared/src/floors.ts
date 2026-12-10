// UPPER FLOORS: some buildings get a first floor. A staircase against the back wall of the ground-floor room is a
// door ("Subir") to a new room on the far east of the map, which has an opening with a railing ("Bajar") back down.
// Deterministic and idempotent, so it can be added to the generated map and to maps saved by admins.
import type { MapData, WorldMeta } from "./types";
import { CollisionWorld } from "./collision";
import { growMap } from "./housing";

/** which ground-floor rooms get a first floor, and what is up there (local tiles: type, x, y) */
const UPSTAIRS: Record<string, { name: string; furn: [string, number, number][]; wall: string[] }> = {
  "Apartments": { name: "Apartamentos · 1ª planta", wall: ["win_day", "pic_city", "win_day"],
    furn: [["bed_double", 2, 3], ["nightstand", 4, 3], ["wardrobe", 6, 2], ["lamp_floor", 1, 6], ["tv_stand", 9, 5], ["sofa", 9, 8], ["plant_monstera", 11, 8], ["plant_snake", 1, 8]] },
  "Clothing Store": { name: "Tienda de ropa · 1ª planta", wall: ["pic_mirror", "win_day", "pic_mirror"],
    furn: [["clothes_rack", 3, 3], ["clothes_rack", 7, 3], ["mannequin", 10, 4], ["mannequin", 11, 4], ["shoe_rack", 2, 7], ["closet", 6, 7], ["plant_monstera", 11, 8]] },
  "Restaurant": { name: "Restaurante · terraza", wall: ["win_dusk", "pic_wave", "win_dusk"],
    furn: [["table_dining", 3, 4], ["table_dining", 8, 4], ["table_dining", 3, 7], ["table_dining", 8, 7], ["plant_palm", 1, 8], ["plant_palm", 11, 8]] },
  "City Bank": { name: "Banco · oficinas", wall: ["win_arch", "pic_sunset", "win_arch"],
    furn: [["desk_laptop", 3, 4], ["desk_laptop", 8, 4], ["filing", 1, 6], ["filing", 11, 6], ["plant_bonsai", 1, 8], ["plant_bonsai", 11, 8], ["bench_stone", 6, 8]] },
  "Hospital": { name: "Hospital · planta de habitaciones", wall: ["win_day", "pic_mountain", "win_day"],
    furn: [["bed_hospital", 2, 3], ["bed_hospital", 5, 3], ["bed_hospital", 9, 3], ["first_aid", 11, 6], ["bench_metal", 3, 8], ["plant_tall", 11, 8]] },
  "Neon Club": { name: "Club · zona VIP", wall: ["wall_lamp", "pic_vinyl", "wall_lamp"],
    furn: [["sofa", 3, 5], ["table_coffee", 3, 7], ["sofa", 9, 5], ["table_coffee", 9, 7], ["bar", 6, 8], ["plant_bamboo", 1, 8], ["lamp_paper", 11, 3]] },
};
const UP_H = 132, DOWN_H = 100;
/** furniture that may be cleared away to make room for the stairs */
const MOVABLE = /^(plant_|lamp_|nightstand|filing|first_aid|vending_|snack_vending|bin_|bookshelf|wardrobe|shoe_rack|tv_stand|desk_gaming|gaming_chair|storage_shelf|rug_|mat$|wine_rack|glass_cabinet|lockers|closet)/;        // sprite heights (see tools/make_stairs.py)

export function ensureUpperFloors(map: MapData, meta: WorldMeta): boolean {
  if (!meta.objects.stairs_up || !meta.objects.stairs_down) return false;
  const T = map.tile;
  const todo = (map.rooms ?? []).filter((r) => UPSTAIRS[r.title] && !map.doors.some((d) => d.id === `stairs_up_${r.x}_${r.y}`));
  if (!todo.length) return false;
  const pal = (name: string) => { let i = map.palette.indexOf(name); if (i < 0) { i = map.palette.length; map.palette.push(name); } return i; };
  const nameAt = (x: number, y: number) => map.palette[map.ground[y * map.width + x]];
  const walls = new CollisionWorld({ ...map, objects: [] }, meta);   // walls and water only: small furniture may be moved
  let added = false, row = 0;
  const x0 = map.width + 2;
  for (const R of todo) {
    const rx = Math.round(R.x / T), ry = Math.round(R.y / T), RW = Math.round(R.w / T), RH = Math.round(R.h / T);
    // a 2-tile-wide strip against the back wall; small things in the way (plants, lamps...) are removed, big ones never
    const strip = (lx: number) => ({ x: (rx + lx) * T, y: (ry + 2) * T, w: 2 * T, h: UP_H + 40 });
    const inStrip = (a: { x: number; y: number; w: number; h: number }) => (o: { x: number; y: number }) =>
      o.x > a.x - T * 0.6 && o.x < a.x + a.w + T * 0.6 && o.y > a.y + 8 && o.y < a.y + a.h + T;
    const cost = (lx: number) => {
      const a = strip(lx);
      for (let ty = ry + 2; ty < ry + 6 && ty < ry + RH - 1; ty++) for (let tx = rx + lx; tx < rx + lx + 2; tx++)
        if (walls.boxBlocked(tx * T + 4, ty * T + 4, T - 8, T - 8)) return Infinity;
      const hit = [...map.objects.filter(inStrip(a)), ...map.decals.filter(inStrip(a))];
      if (hit.some((o) => !MOVABLE.test(o.type))) return Infinity;
      return hit.length;
    };
    let lx = -1, best = Infinity;
    for (let k = 1; k <= RW - 3; k++) { const c = cost(k); if (c < best) { best = c; lx = k; } }
    if (lx < 0 || best > 3) continue;
    const a = strip(lx), gone = inStrip(a);
    map.objects = map.objects.filter((o) => !gone(o)); map.decals = map.decals.filter((o) => !gone(o));
    const spec = UPSTAIRS[R.title];
    // the upper room: same walls and floor as downstairs, stacked in a column east of everything
    const ux = x0, uy = 1 + row * (RH + 1); row++;
    growMap(map, Math.max(map.width, ux + RW + 1), Math.max(map.height, uy + RH + 1));
    const set = (x: number, y: number, n: string) => { map.ground[y * map.width + x] = pal(n); };
    const wallT = nameAt(rx + 1, ry), wallB = nameAt(rx + 1, ry + 1), floor = nameAt(rx + 1, ry + RH - 2);
    for (let dy = 0; dy < RH; dy++) for (let dx = 0; dx < RW; dx++) {
      const edge = dx === 0 || dx === RW - 1 || dy === RH - 1;
      set(ux + dx, uy + dy, edge ? "wall_in_edge" : dy === 0 ? wallT : dy === 1 ? wallB : floor);
    }
    const up = { x: (ux) * T, y: uy * T, w: RW * T, h: RH * T };
    map.rooms!.push({ ...up, title: spec.name });
    if (map.zones.some((z) => z.safe && R.x + R.w / 2 > z.x && R.x + R.w / 2 < z.x + z.w && R.y + R.h / 2 > z.y && R.y + R.h / 2 < z.y + z.h)) map.zones.push({ ...up, name: spec.name, safe: true });
    map.labels.push({ x: (ux + RW / 2) * T, y: (uy + 0.45) * T, text: spec.name.toUpperCase() });
    // stairs: up (downstairs) and down (upstairs), in the same spot of each room
    const sx = (lx + 1) * T;
    map.decals.push({ type: "stairs_up", x: R.x + sx, y: R.y + 2 * T + UP_H });
    map.decals.push({ type: "stairs_down", x: up.x + sx, y: up.y + 2 * T + DOWN_H });
    const dUp = { x: R.x + lx * T, y: R.y + 2 * T, w: 2 * T, h: UP_H - 20 };
    const dDown = { x: up.x + lx * T, y: up.y + 2 * T, w: 2 * T, h: DOWN_H - 10 };
    map.doors.push({ id: `stairs_up_${R.x}_${R.y}`, rect: dUp, to: { x: up.x + sx, y: up.y + 2 * T + DOWN_H + 34, dir: "south" }, label: "Subir · E" });
    map.doors.push({ id: `stairs_down_${R.x}_${R.y}`, rect: dDown, to: { x: R.x + sx, y: R.y + 2 * T + UP_H + 34, dir: "south" }, label: "Bajar · E" });
    // furniture (skipping anything that would land on the stairs)
    for (const [i, w] of spec.wall.entries()) {
      const wx = [2.5, RW / 2, RW - 2.5][i];
      if (meta.objects[w] && Math.abs(wx - (lx + 1)) > 1.6) map.decals.push({ type: w, x: Math.round(up.x + wx * T), y: Math.round(up.y + 2 * T - (w.includes("lamp") ? 40 : 10)) });
    }
    for (const [t, fx, fy] of spec.furn) {
      if (!meta.objects[t] || (fx >= lx - 1 && fx <= lx + 2 && fy <= 5)) continue;
      map.objects.push({ type: t, x: Math.round(up.x + (fx + 0.5) * T), y: Math.round(up.y + (fy + 1) * T - 6) });
    }
    added = true;
  }
  return added;
}
