// Pets: bought at the Pet Corner stall in Sunset Park; "use" one from the bag and it follows you (everybody sees it).
import type { MapData, WorldMeta } from "./types";
import { CollisionWorld } from "./collision";

export interface PetDef { id: string; name: string; species: "dog" | "cat"; price: number }
export const PETS: PetDef[] = [
  { id: "dog_brown", name: "Perro canela", species: "dog", price: 600 },
  { id: "dog_husky", name: "Husky", species: "dog", price: 900 },
  { id: "cat_orange", name: "Gato naranja", species: "cat", price: 600 },
  { id: "cat_black", name: "Gato negro", species: "cat", price: 900 },
];
export const PET_BY_ID: Record<string, PetDef> = Object.fromEntries(PETS.map((p) => [p.id, p]));
export const petItem = (id: string) => `pet_${id}`;
export const PET_SHOP_ID = "pets";
export const PET_FRAME = 48;

/** a stall with a pet seller in Sunset Park (idempotent: generated map and maps saved by admins) */
export function ensurePetShop(map: MapData, meta: WorldMeta): boolean {
  return placeStall(map, meta, { zone: "Sunset Park", object: "market_stall", id: PET_SHOP_ID, kind: "pets", title: "Pet Corner", label: "PET CORNER" });
}

/** puts a street stall with a seller as near the middle of a district as fits (stall, seller behind, customers in front) */
export function placeStall(map: MapData, meta: WorldMeta, o: { zone: string; object: string; id: string; kind: NonNullable<MapData["shops"]>[number]["kind"]; title: string; label: string }): boolean {
  if (map.shops?.some((s) => s.id === o.id)) return false;
  const park = map.zones.find((z) => z.name === o.zone);
  if (!park || !meta.objects[o.object]) return false;
  const world = new CollisionWorld(map, meta), T = map.tile;
  const free = (x: number, y: number) => !world.playerBlocked(x, y);
  const cx = park.x + park.w / 2, cy = park.y + park.h / 2;
  let best: { x: number; y: number } | null = null, bd = Infinity;
  for (let y = park.y + T * 2; y < park.y + park.h - T * 3; y += T / 2) for (let x = park.x + T * 2; x < park.x + park.w - T * 2; x += T / 2) {
    let ok = true;
    for (let dx = -72; dx <= 72 && ok; dx += 24) for (let dy = -60; dy <= 70 && ok; dy += 20) ok = free(x + dx, y + dy);
    if (!ok) continue;
    const d = Math.hypot(x - cx, y - cy);
    if (d < bd) { bd = d; best = { x, y }; }
  }
  if (!best) return false;
  map.objects.push({ type: o.object, x: Math.round(best.x), y: Math.round(best.y) });
  map.shops ??= [];
  map.shops.push({ id: o.id, kind: o.kind, x: Math.round(best.x), y: Math.round(best.y + 34), title: o.title, npc: { x: Math.round(best.x), y: Math.round(best.y - 30) } });
  map.labels.push({ x: Math.round(best.x), y: Math.round(best.y - 120), text: o.label });
  return true;
}

// ---- pet care: feed it (Pet Corner sells food) and it is happy for PET_HAPPY_MS; a happy pet out on a walk finds coins
// now and then, and it does tricks when you ask (everybody around sees them).
export const PET_FOOD = "petfood";
export const PET_FOOD_PRICE = 25;
export const PET_HAPPY_MS = 12 * 3600_000;
export const PET_COIN = { min: 5, max: 25, everyMin: 120_000, everyMax: 180_000 } as const;
export const PET_TRICKS = ["sit", "jump", "spin"] as const;
export type PetTrick = (typeof PET_TRICKS)[number];
export const PET_TRICK_NAMES: Record<PetTrick, string> = { sit: "Sentado", jump: "Salta", spin: "Da una vuelta" };
/** inv.pet_fed = minute (since 1970) of the last meal */
export const petHappy = (inv: Record<string, number>, now = Date.now()) => !!inv.pet_fed && now - inv.pet_fed * 60_000 < PET_HAPPY_MS;
