// One-off dressing pass for the city: furniture for the half-empty rooms, tiled roofs instead of the ones that looked like
// lawn, and labels that no longer overlap. Marked in map.art, so a map saved by admins gets it once and keeps every edit.
import type { MapData, Placed, WorldMeta } from "./types";

export const COZY = "cozy-v1";
type Item = [type: string, dx: number, dy: number];      // tiles from the room's top-left corner; feet (bottom centre) of the piece

/** room title, an object that tells layouts with the same title apart, and what to add */
const ROOMS: { title: RegExp; has?: string; items: Item[] }[] = [
  { title: /^House$/, has: "kitchen", items: [["rug_navy", 9.4, 6], ["bookshelf", 1.8, 6.4], ["plant_monstera", 4.6, 8.7], ["lamp_floor", 11.4, 7], ["pantry", 7.4, 3.6], ["nightstand", 11.4, 5.6]] },
  { title: /^(House|Apartments)$/, has: "desk_gaming", items: [["rug_navy", 8.6, 6.8], ["table_coffee", 8.6, 7], ["bookshelf", 1.8, 7], ["double_sink", 5.4, 8.7], ["plant_tall", 11.5, 5], ["armchair", 11.3, 6.6]] },
  { title: /^(House|Apartments)$/, items: [["rug_round_beige", 3.6, 7.6], ["armchair", 3.6, 7.1], ["dresser", 1.8, 7.4], ["nightstand", 4.6, 3.9], ["vanity", 6.6, 8.7], ["lamp_floor", 11.5, 7.2]] },
  { title: /^Apartamentos/, items: [["rug_navy", 5, 7.4], ["table_coffee", 5, 7], ["armchair", 3.2, 7.2], ["bookshelf", 11.3, 3.7], ["desk_laptop", 9, 3.7], ["plant_monstera", 6.8, 8.7]] },
  { title: /^Clothing Store$/, items: [["rug_round_beige", 5.5, 7.9], ["clothes_rack", 2.6, 5.4], ["bench_stone", 5.5, 7.4], ["shoe_rack", 11.3, 6.2], ["plant_tall", 11.5, 8.7], ["dresser", 1.9, 8.6]] },
  { title: /^Hat Shop$/, items: [["dresser", 1.9, 4.9], ["wardrobe", 11, 5.2], ["bench_stone", 5.5, 8.4], ["plant_tall", 11.5, 8.7], ["shoe_rack", 1.7, 8.6]] },
  { title: /^Tienda de ropa/, items: [["rug_round_beige", 9, 7.4], ["bench_stone", 9, 7], ["mannequin", 1.8, 4.6], ["clothes_rack", 7, 8.4], ["dresser", 11.2, 6.6]] },
  { title: /^Cafe$/, items: [["cafe_table", 3, 8.5], ["cafe_table", 9.6, 8.5], ["wine_rack", 2.9, 3.8], ["plant_monstera", 11.5, 5], ["plant_stand", 1.5, 5.2]] },
  { title: /^(Restaurant|Night Diner)$/, items: [["rug_round_beige", 6.4, 6.9], ["cafe_table", 6.4, 6.7], ["wine_rack", 1.6, 3.9], ["plant_stand", 1.5, 6], ["lamp_floor", 4.2, 8.7]] },
  { title: /^Restaurante/, items: [["bar", 6.5, 3.8], ["rug_persian", 6.5, 7.8], ["plant_palm", 1.6, 5], ["plant_flowers", 6.5, 6.8]] },
  { title: /^Hospital$/, items: [["bed_hospital", 1.9, 8.5], ["bench_metal", 9, 6.4], ["double_sink", 9.6, 3.7], ["first_aid", 5.4, 3.5], ["plant_tall", 4.6, 8.7], ["bench_metal", 4.4, 7.2]] },
  { title: /^Hospital ·/, items: [["bed_hospital", 1.9, 5.2], ["bed_hospital", 1.9, 7.4], ["bed_hospital", 9, 7.2], ["double_sink", 6.4, 3.7], ["filing", 11.4, 6], ["plant_tall", 4.6, 8.7]] },
  { title: /^Police Station$/, items: [["desk_laptop", 6.4, 5.6], ["desk_laptop", 6.4, 8], ["lockers", 3.8, 3.8], ["filing", 1.6, 5.4], ["plant_snake", 1.6, 8.7], ["notice_board", 9.2, 8.6]] },
  { title: /^City Bank$/, items: [["plant_palm", 9.4, 3.9], ["bench_stone", 6.5, 8.6], ["filing", 1.6, 5], ["desk_laptop", 11, 5.4], ["plant_bonsai", 1.6, 7]] },
  { title: /^Banco/, items: [["rug_gold", 6.5, 8], ["desk_laptop", 2.6, 6.4], ["bookshelf", 11.3, 3.8], ["sofa", 9.6, 6.6], ["plant_palm", 5, 4]] },
  { title: /^Iron Gym$/, items: [["treadmill", 5.6, 4.7], ["treadmill", 7.2, 4.7], ["weight_bench", 3.6, 7.2], ["dumbbells", 5.8, 8.6], ["lockers", 1.9, 6.4], ["plant_snake", 11.5, 4.6]] },
  { title: /^Neon Club$/, items: [["ev_table2", 3, 8.4], ["armchair", 11.2, 6.6], ["armchair", 8.8, 8.4], ["ev_palm_small", 1.7, 5.6], ["arcade_vending", 11.4, 4.4]] },
  { title: /^Club/, items: [["rug_round_black", 5.4, 7], ["armchair", 11.3, 7], ["armchair", 7, 6.8], ["ev_balloons_1", 5, 3.8], ["ev_palm_small", 1.7, 6], ["dj_booth", 6, 4]] },
  { title: /^Gang HQ$/, items: [["ad_sofa2", 5, 8], ["arcade_vending", 5.4, 3.8], ["bookshelf", 1.8, 6], ["plant_snake", 11.5, 5], ["armchair", 11.2, 6.8], ["rug_round_black", 9, 7.9]] },
  { title: /^PK Rewards$/, items: [["rug_gold", 6.5, 7.6], ["bench_stone", 4, 5.4], ["bench_stone", 9, 5.4], ["plant_bonsai", 5, 3.8], ["plant_bonsai", 8, 3.8]] },
  { title: /^Depot$/, items: [["crate_stack", 7, 3.9], ["crate", 3.4, 8.5], ["barrel_wood", 11.3, 5.4], ["crate_stack", 1.7, 4.9], ["storage_shelf", 11, 3.9], ["dumpster_blue", 5.2, 8.6]] },
  { title: /^Car Dealership$/, items: [["rug_navy", 9.6, 7.8], ["filing", 1.6, 6.6], ["plant_palm", 3.4, 3.9], ["lamp_floor", 4.6, 8.7], ["bookshelf", 9, 3.8]] },
];

export function ensureCozyCity(map: MapData, meta: WorldMeta): boolean {
  if (map.art?.includes(COZY)) return false;
  const T = map.tile;
  for (const b of map.buildings) if (b.roof === "roof_green") b.roof = b.sign === "DINER" ? "roof_red" : "roof_slate";
  const plaza = map.labels.find((l) => l.text === "CENTRAL PLAZA");
  const hall = plaza && map.labels.find((l) => l !== plaza && Math.abs(l.x - plaza.x) < 3 * T && Math.abs(l.y - plaza.y) < T);
  if (plaza && hall) plaza.y = (32 + .3) * T;

  const done = new Set<string>();
  for (const room of map.rooms ?? []) {
    const inside = (o: Placed) => o.x > room.x && o.x < room.x + room.w && o.y > room.y && o.y < room.y + room.h;
    const here = map.objects.filter(inside);
    const set = ROOMS.find((r) => r.title.test(room.title) && (!r.has || here.some((o) => o.type === r.has)));
    if (!set || done.has(`${room.x},${room.y}`)) continue;
    done.add(`${room.x},${room.y}`);
    const keepOut = [
      ...map.doors.filter((d) => inside({ type: "", x: d.rect.x + d.rect.w / 2, y: d.rect.y + d.rect.h / 2 })).map((d) => ({ x: d.rect.x + d.rect.w / 2, y: d.rect.y + d.rect.h / 2, r: 85 })),
      ...map.doors.filter((d) => inside({ type: "", x: d.to.x, y: d.to.y })).map((d) => ({ x: d.to.x, y: d.to.y, r: 62 })),
      ...(map.shops ?? []).filter((s) => inside({ type: "", x: s.x, y: s.y })).flatMap((s) => [{ x: s.x, y: s.y, r: 62 }, ...(s.npc ? [{ ...s.npc, r: 46 }] : [])]),
    ];
    const stairs = map.decals.filter((d) => /^stairs_/.test(d.type) && inside(d)).map((d) => box(d, meta));
    for (const [type, dx, dy] of set.items) {
      const m = meta.objects[type]; if (!m) continue;
      const p: Placed = { type, x: Math.round(room.x + dx * T), y: Math.round(room.y + dy * T) };
      const b = box(p, meta);
      if (b.x < room.x + T - 4 || b.x + b.w > room.x + room.w - T + 4) continue;                 // never inside a side wall
      if (m.kind === "decal") {
        if (stairs.some((s) => hit(b, s)) || map.decals.some((d) => /^rug_/.test(d.type) && inside(d) && hit(b, box(d, meta)))) continue;
        map.decals.push(p); continue;
      }
      if (keepOut.some((k) => Math.hypot(p.x - k.x, p.y - 10 - k.y) < k.r + (m.body?.[0] ?? 0) / 4)) continue;
      if (stairs.some((s) => hit(foot(p, meta), s)) || map.objects.some((o) => inside(o) && hit(foot(p, meta), foot(o, meta), 6))) continue;
      map.objects.push(p);
    }
  }
  map.art = [...(map.art ?? []), COZY];
  return true;
}

interface Box { x: number; y: number; w: number; h: number }
function box(o: Placed, meta: WorldMeta): Box { const m = meta.objects[o.type]; return { x: o.x - (m?.w ?? 40) / 2, y: o.y - (m?.h ?? 40), w: m?.w ?? 40, h: m?.h ?? 40 }; }
/** the part of a piece that must not touch another: its width and the lower half of its picture */
function foot(o: Placed, meta: WorldMeta): Box { const b = box(o, meta), h = Math.min(44, b.h * .6); return { x: b.x + 3, y: b.y + b.h - h, w: b.w - 6, h }; }
const hit = (a: Box, b: Box, gap = 0) => a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h && b.y < a.y + a.h;
