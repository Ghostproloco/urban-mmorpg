// Weapon catalogue shared by client and server. The server alone decides damage, range, ammo and reloads.

export type WeaponStyle = "punch" | "swing" | "thrust" | "shoot";

export type WeaponElement = "fire" | "acid" | "electric" | "explosive" | "ice" | "blood";
/** an active power on its own button (needs the weapon in hand): lasts `duration` ms, then recharges for `cooldown` ms from the press */
/** one button of a weapon: `duration` > 0 for timed powers (Sobrecarga), 0 for instant ones; `key` is the keyboard key */
export const NOC_BITE_MS = 10_000;
export const NOC_PRONE_CD = 380;               // lying down the rifle fires automatically: faster, weaker shots (a third of them cost ammo)
export const NOC_PRONE_DMG = .42;           // how long an armed Mordisco de sangre waits for the shot
export interface AbilityDef { id: string; name: string; desc: string; cooldown: number; duration: number; key: string }
export interface WeaponDef {
  /** internal second mode of another weapon (NOCTURNA's twin pistols): never sold, never owned, only equipped through its parent */
  hidden?: boolean;
  /** swords only: these can be traded between players (see the trade system in game.ts) */
  tradable?: boolean;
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
  visualScale?: number;
  element?: WeaponElement;
  ammoName?: string;
  projectileSpeed?: number;
  pellets?: number;           // one shell, damage split between pellets
  spread?: number;            // full cone in radians
  blastRadius?: number;
  flightMs?: number;
  curse?: boolean;             // victims are cursed: purple flames and they walk slowly for a few seconds
  lifesteal?: number;          // fraction of the damage dealt that heals the attacker
  twoHand?: boolean;           // both hands on the weapon
  auto?: boolean;              // keep the button pressed to keep firing
  shop?: "armory";             // sold at the Armory (Southside) instead of the Gun Shop
  limited?: number;            // limited edition: only this many copies are ever sold (the server counts them)
  abilities?: AbilityDef[];
}

export const WEAPONS: Record<string, WeaponDef> = {
  fists:      { id: "fists",      name: "Puños",            kind: "melee", style: "punch",  damage: 6, range: 44,  cooldown: 450,  price: 0,    magazine: 0,  reload: 0,    tolerance: 30 },
  knife:      { id: "knife",      name: "Cuchillo táctico",     kind: "melee", style: "thrust", damage: 10, range: 55,  cooldown: 520,  price: 0,    magazine: 0,  reload: 0,    tolerance: 28 },
  pan:        { id: "pan",        name: "Sartén",       kind: "melee", style: "swing",  damage: 10, range: 56,  cooldown: 620,  price: 80,   magazine: 0,  reload: 0,    tolerance: 34 },
  bat:        { id: "bat",        name: "Bate",     kind: "melee", style: "swing",  damage: 13, range: 68,  cooldown: 780,  price: 120,  magazine: 0,  reload: 0,    tolerance: 36 },
  skateboard: { id: "skateboard", name: "Tabla",       kind: "melee", style: "swing",  damage: 12, range: 64,  cooldown: 650,  price: 150,  magazine: 0,  reload: 0,    tolerance: 36 },
  wrench:     { id: "wrench",     name: "Llave de tubo",      kind: "melee", style: "swing",  damage: 14, range: 62,  cooldown: 760,  price: 200,  magazine: 0,  reload: 0,    tolerance: 34 },
  sword:      { id: "sword",      name: "Espada urbana",     tradable: true, kind: "melee", style: "thrust", damage: 16, range: 85,  cooldown: 840,  price: 420,  magazine: 0,  reload: 0,    tolerance: 30 },
  pistol:     { id: "pistol",     name: "Pistola UC-9",   kind: "gun",   style: "shoot",  damage: 7, range: 440, cooldown: 360,  price: 180,  magazine: 12, reload: 1400, tolerance: 19 },
  laser:      { id: "laser",      name: "Láser L-9", kind: "gun",  style: "shoot",  damage: 6, range: 400, cooldown: 200,  price: 700,  magazine: 30, reload: 1800, tolerance: 19, auto: true },
  shotgun:    { id: "shotgun", pellets: 5, spread: 0.30,    name: "Escopeta SP-12",     kind: "gun",   style: "shoot",  damage: 19, range: 260, cooldown: 1100, price: 900,  magazine: 6,  reload: 2300, tolerance: 40 },
  revolver:   { id: "revolver",   name: "Revólver R-357",         kind: "gun",   style: "shoot",  damage: 14, range: 490, cooldown: 820,  price: 650,  magazine: 6,  reload: 1900, tolerance: 19 },
  smg:        { id: "smg",        name: "Subfusil MP-9",       kind: "gun",   style: "shoot",  damage: 5,  range: 380, cooldown: 145,  price: 1100, magazine: 24, reload: 2100, tolerance: 19, auto: true },
  rifle:      { id: "rifle",      name: "Fusil AR-556",            kind: "gun",   style: "shoot",  damage: 9, range: 520, cooldown: 260,  price: 1500, magazine: 20, reload: 2200, tolerance: 19, auto: true },
  // ---- Armory (Southside): heavier guns ----
  tactical:   { id: "tactical",   name: "Subfusil PX-45",     kind: "gun",   style: "shoot",  damage: 5, range: 400, cooldown: 100,  price: 2200, magazine: 32, reload: 1800, tolerance: 19, auto: true, shop: "armory" },
  carbine:    { id: "carbine",    name: "Carabina M4-C",    kind: "gun",   style: "shoot",  damage: 7, range: 430, cooldown: 130,  price: 2600, magazine: 30, reload: 2000, tolerance: 19, auto: true, shop: "armory" },
  pump:       { id: "pump", pellets: 5, spread: 0.30,       name: "Escopeta M870",      kind: "gun",   style: "shoot",  damage: 22, range: 280, cooldown: 950,  price: 1800, magazine: 8,  reload: 2400, tolerance: 40, shop: "armory" },
  battle:     { id: "battle",     name: "Fusil DMR-762",     kind: "gun",   style: "shoot",  damage: 11, range: 560, cooldown: 220,  price: 3400, magazine: 25, reload: 2300, tolerance: 19, auto: true, shop: "armory" },
  drum:       { id: "drum", pellets: 5, spread: 0.30,       name: "Escopeta SAW-12",     kind: "gun",   style: "shoot",  damage: 15, range: 270, cooldown: 480,  price: 4200, magazine: 12, reload: 3000, tolerance: 40, auto: true, shop: "armory" },
  hunter:     { id: "hunter",     name: "Rifle LR-308",     kind: "gun",   style: "shoot",  damage: 36, range: 760, cooldown: 1100, price: 4800, magazine: 5,  reload: 2600, tolerance: 17, shop: "armory" },
  plasma:     { id: "plasma",     name: "Plasma P-40",     kind: "gun",   style: "shoot",  damage: 8, range: 520, cooldown: 120,  price: 5500, magazine: 40, reload: 2000, tolerance: 19, auto: true, shop: "armory" },
  launcher:   { id: "launcher", blastRadius: 100, flightMs: 850,   name: "Lanzador GL-4",    kind: "gun",   style: "shoot",  damage: 48, range: 380, cooldown: 1400, price: 9000, magazine: 4,  reload: 3200, tolerance: 46, shop: "armory" },
};
// Visuals and sound are original; the labels use familiar weapon classes.
Object.assign(WEAPONS, {
  flamer: { id: "flamer", name: "BRASA F-40", kind: "gun", style: "shoot", element: "fire", ammoName: "Combustible", damage: 9, range: 210, cooldown: 160, price: 3200, magazine: 50, reload: 2100, tolerance: 28, pellets: 3, spread: .25, auto: true, projectileSpeed: 480, shop: "armory" },
  acid: { id: "acid", name: "VÍBORA A-12", kind: "gun", style: "shoot", element: "acid", ammoName: "Reactivo", damage: 14, range: 330, cooldown: 550, price: 3600, magazine: 12, reload: 1900, tolerance: 22, projectileSpeed: 360, shop: "armory" },
  tesla: { id: "tesla", name: "ARCO T-24", kind: "gun", style: "shoot", element: "electric", ammoName: "Células", damage: 8, range: 400, cooldown: 220, price: 4100, magazine: 24, reload: 2200, tolerance: 20, auto: true, projectileSpeed: 900, shop: "armory" },
  grenadier: { id: "grenadier", name: "Lanzagranadas MGL-6", kind: "gun", style: "shoot", element: "explosive", ammoName: "Granadas", damage: 32, range: 340, cooldown: 1100, price: 4800, magazine: 6, reload: 2800, tolerance: 30, blastRadius: 76, flightMs: 750, shop: "armory" },
  cryo: { id: "cryo", name: "CERO K-20", kind: "gun", style: "shoot", element: "ice", ammoName: "Criocápsulas", damage: 6, range: 310, cooldown: 190, price: 3800, magazine: 20, reload: 1800, tolerance: 22, auto: true, projectileSpeed: 480, shop: "armory" },
});
// Only substantial weapons grow; grip/tip and support-hand transforms use this same multiplier.
for(const id of ['flamer','grenadier','launcher'])WEAPONS[id].visualScale=1.28;
for(const id of ['rifle','battle','hunter','pump','shotgun'])WEAPONS[id].visualScale=1.15;
// Limited editions (numbered): TEMPESTAD (electric rail carbine, 250) and ECLIPSE (katana, 100), each with ability buttons.
Object.assign(WEAPONS, {
  tempest: { id: "tempest", name: "TEMPESTAD", kind: "gun", style: "shoot", element: "electric", ammoName: "Células", damage: 10, range: 470, cooldown: 150, price: 1_500_000,
    magazine: 36, reload: 1700, tolerance: 21, auto: true, projectileSpeed: 950, shop: "armory", limited: 250, lifesteal: .3,
    abilities: [
      { id: "overcharge", name: "Sobrecarga", desc: "3 s: ráfagas más rápidas que perforan y saltan en cadena, munición gratis y tormenta de rayos alrededor.", cooldown: 20_000, duration: 3_000, key: "Q" },
      { id: "beam", name: "Riel", desc: "Un rayo larguísimo que atraviesa a todos los que están en línea.", cooldown: 9_000, duration: 0, key: "R" },
      { id: "storm", name: "Tormenta", desc: "Una tormenta de rayos cae durante 1,8 s sobre la zona de delante.", cooldown: 18_000, duration: 0, key: "F" },
    ] },
  eclipse: { id: "eclipse", name: "ECLIPSE", tradable: true, kind: "melee", style: "swing", damage: 10, range: 112, cooldown: 280, price: 1_000_000, magazine: 0, reload: 0, tolerance: 42, shop: "armory", limited: 100, auto: true, lifesteal: .5, curse: true, twoHand: true,
    abilities: [
      { id: "dash", name: "Corte Lunar", desc: "Pulsa y luego ATACA hacia donde quieras: 3 dashes seguidos (6 s) que cortan a todos los que cruzas.", cooldown: 13_000, duration: 6_000, key: "Q" },
      { id: "wave", name: "Media Luna", desc: "Lanza una media luna que atraviesa a todos en su camino.", cooldown: 6_000, duration: 0, key: "R" },
      { id: "eclipse", name: "Eclipse", desc: "Show: lanzas la espada girando, se clava en el suelo y un eclipse estalla a tu alrededor.", cooldown: 22_000, duration: 0, key: "F" },
      { id: "curse", name: "Círculo Maldito", desc: "Un círculo de runas en el suelo durante 4,5 s: los que pisan se maldicen, andan flojos y te roban vida.", cooldown: 16_000, duration: 0, key: "G" },
    ] },
});
// Limited edition (numbered): NOCTURNA, a vampire sniper rifle with four buttons. In "Colmillos" mode the hidden twin
// pistols `nocturna_fangs` are the weapon in the hand (the server swaps them; nobody can buy or own them).
const NOC_ABILITIES: AbilityDef[] = [
  { id: "pistols", name: "Colmillos", desc: "Cambia a las dos pistolas gemelas: ráfagas rápidas. Púlsalo otra vez para volver al rifle.", cooldown: 1_200, duration: 0, key: "Q" },
  { id: "silencer", name: "Silenciador", desc: "Pone o quita el silenciador: casi nadie oye ni ve tus disparos, pero pierdes un poco de alcance y daño.", cooldown: 1_200, duration: 0, key: "R" },
  { id: "prone", name: "Francotirador", desc: "Te tiras al suelo y miras por la mira: más daño y alcance, las balas perforan, pero no puedes moverte. Púlsalo para levantarte.", cooldown: 1_800, duration: 0, key: "F" },
  { id: "bite", name: "Mordisco de sangre", desc: "Tu siguiente disparo del rifle es una bala carmesí que hace más daño y te cura la mitad de lo que haga.", cooldown: 14_000, duration: NOC_BITE_MS, key: "G" },
];
Object.assign(WEAPONS, {
  nocturna: { id: "nocturna", name: "NOCTURNA", kind: "gun", style: "shoot", element: "blood", ammoName: "Balas de sangre", damage: 48, range: 880, cooldown: 1050, price: 2_000_000,
    magazine: 5, reload: 2300, tolerance: 17, projectileSpeed: 1500, shop: "armory", limited: 75, abilities: NOC_ABILITIES },
  nocturna_fangs: { id: "nocturna_fangs", name: "COLMILLOS", kind: "gun", style: "shoot", element: "blood", ammoName: "Colmillos", damage: 7, range: 430, cooldown: 115, price: 0,
    magazine: 30, reload: 1500, tolerance: 19, projectileSpeed: 950, auto: true, hidden: true, abilities: NOC_ABILITIES },
});
export const START_WEAPONS = ["fists", "knife"];
export const DEFAULT_WEAPON = "fists";

/** ms a fighter stays planted after every shot or swing (cannot walk, can only turn). Heavy weapons root longer;
 *  automatic weapons root almost as long as their cooldown, so you cannot run and gun with them. */
export const ROOT_MS: Record<string, number> = {
  fists: 120, knife: 140, pan: 200, bat: 280, skateboard: 220, wrench: 260, sword: 300,
  pistol: 260, laser: 150, shotgun: 520, revolver: 420, smg: 130, rifle: 200,
  flamer: 80, acid: 180, tesla: 110, grenadier: 420, cryo: 100,
  tempest: 100, eclipse: 110, nocturna: 420, nocturna_fangs: 100, tactical: 95, carbine: 115, pump: 480, battle: 200, drum: 300, hunter: 650, plasma: 105, launcher: 700,
};
export const rootMs = (id: string) => ROOT_MS[id] ?? 150;
/** how fast you can still walk while planted: quick weapons (fists, knife, SMGs...) only slow you down so mashing the
 *  attack button does not stutter; heavy ones plant you completely */
export const plantFactor = (id: string) => rootMs(id) <= 150 ? 0.4 : 0;

/** rate of fire in rounds (or swings) per minute, from the cooldown the server enforces */
export const rpm = (w: WeaponDef) => Math.round(60000 / w.cooldown);
/** one-line stats for the shop and the phone: damage, rate of fire, magazine and reload */
export function weaponLine(w: WeaponDef): string {
  const parts = [`${w.pellets ? `${Math.ceil(w.damage/w.pellets)}×${w.pellets}` : w.damage} dmg`, `RoF ${rpm(w)} rpm`, `plants ${(rootMs(w.id) / 1000).toFixed(2)}s`];
  if (w.kind === "gun") parts.push(`${w.magazine} ${w.ammoName ?? "balas"}`, `reload ${(w.reload / 1000).toFixed(1)}s`, w.auto ? "AUTO (hold)" : "semi-auto");
  else parts.push("melee");
  if(w.element === "fire")parts.push("Quemadura 3 s · se apaga en el agua");
  if(w.blastRadius)parts.push("Parábola sobre cobertura baja");
  return parts.join(" · ");
}

/** the armory's display cases, in the order they are placed in the room (cheapest first); the client draws one weapon over each `arm_showcase` object in this order */
export function armoryShowcaseOrder(): string[] {
  return Object.values(WEAPONS).filter((w) => w.shop === "armory" && !w.hidden).sort((a, b) => a.price - b.price || a.id.localeCompare(b.id)).map((w) => w.id);
}

/** player-to-player trading: only weapons flagged `tradable` (the swords) can change hands */
export const TRADE_RANGE = 170;          // px between the two players
export const TRADE_TTL_MS = 30_000;      // an offer disappears after this long
export const TRADE_MAX_MONEY = 1_000_000_000;
export const tradableWeapons = () => Object.values(WEAPONS).filter((w) => w.tradable).map((w) => w.id);
