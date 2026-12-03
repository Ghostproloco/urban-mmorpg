// Weapon catalogue shared by client and server. The server alone decides damage, range, ammo and reloads.

export type WeaponStyle = "punch" | "swing" | "thrust" | "shoot";

export interface WeaponDef {
  id: string;
  name: string;
  kind: "melee" | "gun";
  style: WeaponStyle;          // how the character animates the attack
  damage: number;
  range: number;               // px
  cooldown: number;            // ms between attacks
  price: number;
  magazine: number;            // 0 for melee weapons
  reload: number;              // ms
  tolerance: number;           // sideways tolerance of the hit (px)
  pellets?: number;           // one shell, damage split between pellets
  spread?: number;            // full cone in radians
  blastRadius?: number;
  flightMs?: number;
  auto?: boolean;              // keep the button pressed to keep firing
  shop?: "armory";             // sold at the Armory (Southside) instead of the Gun Shop
}

export const WEAPONS: Record<string, WeaponDef> = {
  fists:      { id: "fists",      name: "Fists",            kind: "melee", style: "punch",  damage: 12, range: 44,  cooldown: 450,  price: 0,    magazine: 0,  reload: 0,    tolerance: 30 },
  knife:      { id: "knife",      name: "Combat knife",     kind: "melee", style: "thrust", damage: 19, range: 55,  cooldown: 520,  price: 0,    magazine: 0,  reload: 0,    tolerance: 28 },
  pan:        { id: "pan",        name: "Frying pan",       kind: "melee", style: "swing",  damage: 20, range: 56,  cooldown: 620,  price: 80,   magazine: 0,  reload: 0,    tolerance: 34 },
  bat:        { id: "bat",        name: "Baseball bat",     kind: "melee", style: "swing",  damage: 25, range: 68,  cooldown: 780,  price: 120,  magazine: 0,  reload: 0,    tolerance: 36 },
  skateboard: { id: "skateboard", name: "Skateboard",       kind: "melee", style: "swing",  damage: 23, range: 64,  cooldown: 650,  price: 150,  magazine: 0,  reload: 0,    tolerance: 36 },
  wrench:     { id: "wrench",     name: "Pipe wrench",      kind: "melee", style: "swing",  damage: 27, range: 62,  cooldown: 760,  price: 200,  magazine: 0,  reload: 0,    tolerance: 34 },
  sword:      { id: "sword",      name: "Street sword",     kind: "melee", style: "thrust", damage: 31, range: 85,  cooldown: 840,  price: 420,  magazine: 0,  reload: 0,    tolerance: 30 },
  pistol:     { id: "pistol",     name: "Compact pistol",   kind: "gun",   style: "shoot",  damage: 14, range: 440, cooldown: 360,  price: 180,  magazine: 12, reload: 1400, tolerance: 19 },
  laser:      { id: "laser",      name: "Toy laser blaster", kind: "gun",  style: "shoot",  damage: 11, range: 400, cooldown: 200,  price: 700,  magazine: 30, reload: 1800, tolerance: 19, auto: true },
  shotgun:    { id: "shotgun", pellets: 5, spread: 0.30,    name: "Pump shotgun",     kind: "gun",   style: "shoot",  damage: 38, range: 260, cooldown: 1100, price: 900,  magazine: 6,  reload: 2300, tolerance: 40 },
  revolver:   { id: "revolver",   name: "Revolver",         kind: "gun",   style: "shoot",  damage: 28, range: 490, cooldown: 820,  price: 650,  magazine: 6,  reload: 1900, tolerance: 19 },
  smg:        { id: "smg",        name: "Street SMG",       kind: "gun",   style: "shoot",  damage: 9,  range: 380, cooldown: 145,  price: 1100, magazine: 24, reload: 2100, tolerance: 19, auto: true },
  rifle:      { id: "rifle",      name: "Rifle",            kind: "gun",   style: "shoot",  damage: 17, range: 520, cooldown: 260,  price: 1500, magazine: 20, reload: 2200, tolerance: 19, auto: true },
  // ---- Armory (Southside): heavier guns ----
  tactical:   { id: "tactical",   name: "Tactical SMG",     kind: "gun",   style: "shoot",  damage: 10, range: 400, cooldown: 100,  price: 2200, magazine: 32, reload: 1800, tolerance: 19, auto: true, shop: "armory" },
  carbine:    { id: "carbine",    name: "Black carbine",    kind: "gun",   style: "shoot",  damage: 13, range: 430, cooldown: 130,  price: 2600, magazine: 30, reload: 2000, tolerance: 19, auto: true, shop: "armory" },
  pump:       { id: "pump", pellets: 5, spread: 0.30,       name: "Timber pump",      kind: "gun",   style: "shoot",  damage: 44, range: 280, cooldown: 950,  price: 1800, magazine: 8,  reload: 2400, tolerance: 40, shop: "armory" },
  battle:     { id: "battle",     name: "Battle rifle",     kind: "gun",   style: "shoot",  damage: 22, range: 560, cooldown: 220,  price: 3400, magazine: 25, reload: 2300, tolerance: 19, auto: true, shop: "armory" },
  drum:       { id: "drum", pellets: 5, spread: 0.30,       name: "Drum shotgun",     kind: "gun",   style: "shoot",  damage: 30, range: 270, cooldown: 480,  price: 4200, magazine: 12, reload: 3000, tolerance: 40, auto: true, shop: "armory" },
  hunter:     { id: "hunter",     name: "Hunter rifle",     kind: "gun",   style: "shoot",  damage: 72, range: 760, cooldown: 1100, price: 4800, magazine: 5,  reload: 2600, tolerance: 17, shop: "armory" },
  plasma:     { id: "plasma",     name: "Plasma rifle",     kind: "gun",   style: "shoot",  damage: 16, range: 520, cooldown: 120,  price: 5500, magazine: 40, reload: 2000, tolerance: 19, auto: true, shop: "armory" },
  launcher:   { id: "launcher", blastRadius: 100, flightMs: 850,   name: "Neon launcher",    kind: "gun",   style: "shoot",  damage: 95, range: 380, cooldown: 1400, price: 9000, magazine: 4,  reload: 3200, tolerance: 46, shop: "armory" },
};
export const START_WEAPONS = ["fists", "knife"];
export const DEFAULT_WEAPON = "fists";

/** ms a fighter stays planted after every shot or swing (cannot walk, can only turn). Heavy weapons root longer;
 *  automatic weapons root almost as long as their cooldown, so you cannot run and gun with them. */
export const ROOT_MS: Record<string, number> = {
  fists: 120, knife: 140, pan: 200, bat: 280, skateboard: 220, wrench: 260, sword: 300,
  pistol: 260, laser: 150, shotgun: 520, revolver: 420, smg: 130, rifle: 200,
  tactical: 95, carbine: 115, pump: 480, battle: 200, drum: 300, hunter: 650, plasma: 105, launcher: 700,
};
export const rootMs = (id: string) => ROOT_MS[id] ?? 150;

/** rate of fire in rounds (or swings) per minute, from the cooldown the server enforces */
export const rpm = (w: WeaponDef) => Math.round(60000 / w.cooldown);
/** one-line stats for the shop and the phone: damage, rate of fire, magazine and reload */
export function weaponLine(w: WeaponDef): string {
  const parts = [`${w.damage}${w.pellets ? `×${w.pellets}` : ""} dmg`, `RoF ${rpm(w)} rpm`, `plants ${(rootMs(w.id) / 1000).toFixed(2)}s`];
  if (w.kind === "gun") parts.push(`${w.magazine} rounds`, `reload ${(w.reload / 1000).toFixed(1)}s`, w.auto ? "AUTO (hold)" : "semi-auto");
  else parts.push("melee");
  return parts.join(" · ");
}
