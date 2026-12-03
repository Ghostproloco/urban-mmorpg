// Item catalogue and shop/job rules shared by client and server.
// The server is the only one that changes money or inventory; the client only displays.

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
  coffee: { id: "coffee", name: "Coffee", icon: "world/objects/item_coffee.png", price: 8, heal: 15, desc: "Hot coffee. Restores 15 HP." },
  energy: { id: "energy", name: "Energy Drink", icon: "ui/icon_energy.png", price: 15, heal: 25, desc: "Fizzy energy. Restores 25 HP." },
  pizza: { id: "pizza", name: "Pizza", icon: "world/objects/item_pizza.png", price: 25, heal: 45, desc: "A whole pizza. Restores 45 HP." },
  medkit: { id: "medkit", name: "First Aid Kit", icon: "world/objects/first_aid.png", price: 60, heal: 100, desc: "Restores all your HP." },
};

export type ShopKind = "cafe" | "food" | "pharmacy" | "clothes" | "bait" | "cars" | "weapons" | "armory" | "hats" | "pk";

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
export interface MarketListing { id: number; seller: string; kind: "weapon" | "car"; key: string; name: string; price: number; mine: boolean }
