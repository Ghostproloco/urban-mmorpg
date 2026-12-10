// Item catalogue and shop/job rules shared by client and server.
// The server is the only one that changes money or inventory; the client only displays.
import { FISH } from "./fishing";
import { PETS } from "./pets";
import { RIDES } from "./ride";

export interface ItemDef {
  id: string;
  name: string;
  icon: string;        // path under client/public/assets
  price: number;
  heal?: number;       // HP restored when used
  desc: string;
}

export const ITEMS: Record<string, ItemDef> = {
  trash_bag: {id:"trash_bag",name:"Collected trash",icon:"world/objects/trash_bags.png",price:0,desc:"Sell at the Recycling Depot for $15 each."},
  coffee: { id: "coffee", name: "Coffee", icon: "world/objects/item_coffee.png", price: 8, heal: 8, desc: "Hot coffee. Restores 8 HP." },
  energy: { id: "energy", name: "Energy Drink", icon: "ui/icon_energy.png", price: 15, heal: 13, desc: "Fizzy energy. Restores 13 HP." },
  pizza: { id: "pizza", name: "Pizza", icon: "world/objects/item_pizza.png", price: 25, heal: 23, desc: "A whole pizza. Restores 23 HP." },
  medkit: { id: "medkit", name: "First Aid Kit", icon: "world/objects/first_aid.png", price: 60, heal: 50, desc: "Restores all your HP." },
  petfood: { id: "petfood", name: "Comida para mascota", icon: "pets/petfood.png", price: 25, desc: "Úsala con tu mascota fuera: estará contenta 12 h y encontrará monedas paseando." },
  icecream: { id: "icecream", name: "Helado", icon: "events/icecream.png", price: 0, heal: 30, desc: "Gratis del camión de helados. Recupera 30 de vida." },
  // fishing catches (shared/src/fishing.ts): sold at the Fish Market
  ...Object.fromEntries(FISH.map((f) => [`fish_${f.id}`, { id: `fish_${f.id}`, name: f.name, icon: `ui/fish/${f.id}.png`, price: f.price,
    desc: `${f.rarity[0].toUpperCase()}${f.rarity.slice(1)}. Véndelo en el Fish Market por $${f.price}.` }])),
  // pets (shared/src/pets.ts): use from the bag to have it follow you (use again to send it home)
  ...Object.fromEntries(PETS.map((p) => [`pet_${p.id}`, { id: `pet_${p.id}`, name: p.name, icon: `pets/${p.id}_icon.png`, price: p.price,
    desc: "Mascota. Úsala desde la mochila para que te siga; vuelve a usarla para dejarla en casa." }])),
  // skateboard and bike (shared/src/ride.ts): use from the bag to get on / off
  ...Object.fromEntries(RIDES.map((r) => [`ride_${r.id}`, { id: `ride_${r.id}`, name: r.name, icon: `rides/${r.id}_icon.png`, price: r.price,
    desc: `Úsalo desde la mochila para montarte (${Math.round(r.speed * 100 - 100)} % más rápido que correr). No vale dentro de edificios.` }])),
};

export type ShopKind = "cafe" | "food" | "pharmacy" | "clothes" | "bait" | "cars" | "weapons" | "armory" | "hats" | "pk" | "pets" | "rides";

export const SHOP_STOCK: Record<ShopKind, string[]> = {
  cafe: ["coffee", "energy"],
  food: ["pizza", "coffee"],
  pharmacy: ["medkit", "energy"],
  clothes: [],
  bait: ["energy", "coffee"],
  cars: [],
  weapons: [],
  armory: [],
  hats: [],
  pk: [],
  pets: [...PETS.map((p) => `pet_${p.id}`), "petfood"],
  rides: RIDES.map((r) => `ride_${r.id}`),
};

// ---- hats (drawn over the head; see tools/build_hats.py) ----
export interface HatDef { id: string; name: string; price?: number; kills?: number; desc: string }
export const HATS: Record<string, HatDef> = {
  cap: { id: "cap", name: "Black cap", price: 150, desc: "Classic six-panel cap." },
  gasmask: { id: "gasmask", name: "Red gas mask", kills: 50_000, desc: "PK reward: 50,000 knockouts." },
  reaper: { id: "reaper", name: "Void reaper", kills: 100_000, desc: "PK reward: 100,000 knockouts." },
};
export const HAT_FRAME = 64, HAT_PAD = 8;           // hat frames are 64x64 with the 48x48 head frame at (8,8)
export const STATUS_MAX = 60;

/** the first heads are free; every other head is bought once at the Clothing Store (inventory key head_<id>) */
export const FREE_HEADS = ["default", "braids", "curly_bun", "red_waves", "silver_undercut"];
export const HEAD_PRICE = 250;
export const headOwned = (inv: Record<string, number>, id: string) => FREE_HEADS.includes(id) || (inv[`head_${id}`] ?? 0) > 0;
export const OUTFIT_PRICE = 100;     // change head/body at the clothing store
export const START_MONEY = 250;
export const MAX_STACK = 20;
export const BAG_SLOTS = 12;

// ---- jobs ----
export const TRASH_REWARD = 15;
export const TRASH_COUNT = 24;
export const TRASH_RESPAWN_MS = 20_000;
export const PICKUP_RANGE = 52;
export const DELIVERY_BASE = 40;
export const DELIVERY_PER_TILE = 1.2;
export const DELIVERY_TIME_MS = 150_000;
export const DELIVERY_RANGE = 70;
export const SHOP_RANGE = 120;

export function invCount(inv: Record<string, number>): number {
  return Object.entries(inv).filter(([id, n]) => !!ITEMS[id] && n > 0).length;
}

// ---- player market (server/src/market.ts) ----
export const MARKET_FEE = 0.05, MARKET_MAX_LISTINGS = 5, MARKET_MAX_PRICE = 1_000_000;
export interface MarketListing { id: number; seller: string; kind: "weapon" | "car" | "item"; key: string; name: string; price: number; mine: boolean; /** items: how many */ qty?: number }
/** bag items players can sell to each other on the market (fish, food, drinks, first aid, pet food) */
export const marketSellable = (id: string) => !!ITEMS[id] && (id.startsWith("fish_") || ["coffee", "energy", "pizza", "medkit", "icecream", "petfood"].includes(id));
