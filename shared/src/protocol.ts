// WebSocket message protocol. Every message is JSON with a `t` discriminator.
import type { Anim, Appearance, Dir, MapData, PlayerState } from "./types";
import type { EditOp } from "./edit";
import type { HomeInfo } from "./housing";
import type { MobSnap } from "./mobs";
import type { CarSnap } from "./vehicles";

export interface PlayerProfile {
  id: string; name: string; look: Appearance; tag?: string; online: boolean;
  kills: number; deaths: number; playSeconds: number; joined: number; guest: boolean; status?: string; npcKills?: number;
  hp?: number; maxHp?: number; money?: number; weapon?: string; level?: number;
  /** server admin (shown in red) and an optional staff title such as "Manager" (shown in gold) */
  admin?: boolean; title?: string;
}

export type ClientMsg =
  | { t: "gate"; id: string }
  | { t: "selltrash" }
  | { t: "contract"; id: string }
  | { t: "hello"; token?: string; guest?: { name: string; look: Appearance } }
  | { t: "move"; seq: number; x: number; y: number; dir: Dir; anim: Anim }
  | { t: "chat"; text: string }
  | { t: "attack"; dir?: Dir }
  | { t: "market"; op: "refresh" | "collect" | "list" | "buy" | "cancel"; item?: string; price?: number; id?: number; qty?: number }
  | { t: "car"; op: "buy" | "take" | "park" | "enter" | "exit"; id?: string }
  | { t: "profile"; id: string }
  | { t: "weapon"; op: "buy" | "equip" | "reload" | "back"; id?: string }
  | { t: "trade"; op: "offer" | "accept" | "decline" | "cancel"; to?: string; give?: string; askWeapon?: string; askMoney?: number; id?: number }
  /** first mission: talk to Nico, leave the gang for later, skip everything */
  | { t: "intro"; op: "talk" | "later" | "quit" }
  | { t: "ability"; n?: number }                                                                          // press button n (0 = first) of the weapon in the hand
  | { t: "hat"; op: "buy" | "claim" | "wear"; id?: string }
  | { t: "status"; text: string }
  | { t: "home"; op: "create" | "change" | "style" | "enter" | "visit" | "leave" | "party"; type?: string; style?: string; name?: string }
  | { t: "decor"; op: "add"; type: string; tx: number; ty: number }
  | { t: "decor"; op: "remove"; type: string; x: number; y: number }
  | { t: "door"; id: string }
  | { t: "sit" }
  | { t: "emote"; e: number }
  | { t: "collect"; id: number }
  | { t: "buy"; shop: string; item: string; qty?: number }
  | { t: "outfit"; shop: string; look: Appearance }
  | { t: "skill"; id: string }
  | { t: "use"; item: string }
  | { t: "crime"; op: "mug" | "heist" | "rob" | "surrender"; id?: number }
  | { t: "job"; shop: string }
  | { t: "lifeguard"; op: "start" | "stop" }
  | { t: "fish"; op: "cast" | "reel" | "stop" | "sell" }
  /** start a dance move (index in DANCES) or stop (-1) */
  | { t: "dance"; move: number }
  | { t: "dj"; op: "drop" }
  | { t: "treasure"; i: number }
  | { t: "wear"; medal: string | null }
  | { t: "pet"; op: "trick"; trick: string }
  | { t: "ride"; op: "paint"; ride: string; color: number }
  | { t: "ride"; op: "trick"; trick: string }
  | { t: "cityevent"; op: "gold" | "icecream" }
  | { t: "deliver" }
  | { t: "edit"; ops: EditOp[] }
  | { t: "mapload"; map: MapData }
  | { t: "friend"; op: "add" | "accept" | "decline" | "remove" | "block" | "unblock"; name: string }
  | { t: "pm"; to: string; text: string }
  | { t: "gang"; op: "create"; name: string; tag: string }
  | { t: "gang"; op: "invite" | "kick" | "promote" | "demote"; name: string }
  | { t: "gang"; op: "accept" | "decline" | "leave" | "disband" }
  | { t: "account"; op: "delete"; confirm: string }
  | { t: "gchat"; text: string }
  | { t: "ping"; c: number };

export interface Pickup { id: number; x: number; y: number }
export interface FriendInfo { name: string; online: boolean; status: "friend" | "incoming" | "outgoing" }
export interface GangInfo { name: string; tag: string; rank: "leader" | "officer" | "member"; members: { name: string; rank: "leader" | "officer" | "member"; online: boolean }[] }

export interface SnapPlayer {
  id: string; name: string; x: number; y: number; dir: Dir; anim: Anim; hp: number; look: Appearance;
  burnUntil?: number; tag?: string; weapon?: string; back?: string; reloading?: boolean; scale?: number; carry?: "pizza" | "trashpick";
  /** fishing bobber [x, y, biting 0/1] */
  bob?: [number, number, number];
  /** dancing (index in DANCES) */
  dance?: number;
  /** pet following them (id in PETS) */
  pet?: string;
  /** skateboard or bike they have out (id in RIDES); hidden indoors and in the water */
  ride?: string;
  /** paint colour of the ride (index in RIDE_COLORS) */
  rideCol?: number;
  /** medal title they wear under their name (medals.ts) */
  wear?: string;
}

/** Remote Control (admin window): one row per connected player and one line of the activity log */
export interface RcPlayer {
  id: string; name: string; hp: number; money: number; admin: boolean; guest: boolean; x: number; y: number; zone: string; weapon: string;
  level: number; kills: number; deaths: number; npcKills: number; wanted: number; mutedSec: number; frozenSec: number; sessionMin: number; tag: string; inCar: boolean; dead: boolean;
}
export interface RcLogEntry { at: number; kind: "join" | "leave" | "cmd" | "chat" | "rc" | "pm" | "trade"; text: string }

export type ServerMsg =
  | { t: "gates"; list: import("./siege").GateState[] }
  | { t: "work"; from: string; until: number }
  | { t: "adminstate"; noclip: boolean; speed: number; scale: number; god?: boolean; invisible?: boolean; infAmmo?: boolean }
  | { t: "adminplayers"; list: { id: string; name: string; hp: number; money: number; admin: boolean; guest: boolean }[] }
  | { t: "rcplayers"; list: RcPlayer[]; bans: { name: string; mins: number }[]; stats: { players: number; upMin: number; ramMb: number; mobs: number; cars: number } }
  | { t: "trade"; ev: "incoming" | "sent" | "done" | "gone"; id: number; fromName?: string; toName?: string; give?: string; askWeapon?: string; askMoney?: number; serial?: number; reason?: string }
  | { t: "rclog"; entries: RcLogEntry[]; add?: boolean }
  | { t: "welcome"; you: PlayerState; serverTime: number; /** hidden chest spots (treasure.ts) */ treasures?: { x: number; y: number }[] }
  | { t: "profile"; profile: PlayerProfile }
  | { t: "mobs"; list: MobSnap[] }
  | { t: "cars"; list: CarSnap[] }
  | { t: "carseat"; car: string | null; role: "driver" | "passenger" | null; speed: number; active: string | null }
  | { t: "mobhit"; id: number; dmg: number; hp: number; from: string }
  | { t: "mobdie"; id: number; by: string; reward: number }
  | { t: "home"; home: HomeInfo | null }
  | { t: "arsenal"; owned: string[]; equipped: string; ammo: number; reloadUntil: number; left?: Record<string, number>; serial?: Record<string, number> }
  | { t: "ability"; from: string; weapon: string; id: string; x: number; y: number; ms: number; dir?: Dir }      // somebody pressed an ability button
  | { t: "noc"; from: string; pistols: boolean; silent: boolean; prone: boolean; bite: boolean }                  // NOCTURNA stance of a player (to everybody near)
  | { t: "cooldown"; weapon: string; id: string; ready: number; active: number }                                   // (to the owner) ms until the button is ready again
  | { t: "arc"; weapon: string; x1: number; y1: number; x2: number; y2: number }                      // a chain-lightning jump
  | { t: "strike"; weapon: string; x: number; y: number }                                              // a bolt from the sky
  | { t: "shock"; weapon: string; x: number; y: number; radius: number }                               // the closing shockwave / eclipse burst
  | { t: "beam"; weapon: string; from: string; x1: number; y1: number; x2: number; y2: number }          // Riel: a long piercing beam
  | { t: "dash"; from: string; x1: number; y1: number; x2: number; y2: number; left: number }                          // Corte Lunar: a dash that cuts everything on the line
  | { t: "wave"; id: number; from: string; x: number; y: number; dir: Dir; range: number; speed: number } // Media Luna: a piercing crescent
  | { t: "drain"; x: number; y: number; kind: string; from: string; hp: number; heal: number; fx: number; fy: number }   // curse on a victim, life flies to the attacker
  | { t: "curse"; who: "p" | "m"; id: string; ms: number }                                              // a victim is cursed (flames on them, slow)
  | { t: "zone"; from: string; x: number; y: number; radius: number; ms: number }                      // Círculo Maldito on the ground
  | { t: "cut"; x: number; y: number }                                                                   // a slash mark on a victim
  | { t: "blast"; id: number; x: number; y: number; radius: number; weapon?: string }
  | { t: "impact"; id: number; x: number; y: number; weapon?: string }
  | { t: "swing"; projectile?: number; pellet?: number; flightMs?: number; from: string; weapon: string; x: number; y: number; dir: Dir; endX: number; endY: number; silent?: boolean; bite?: boolean }
  | { t: "snap"; time: number; players: SnapPlayer[] }
  | { t: "left"; id: string }
  | { t: "chat"; from: string; name: string; text: string }
  | { t: "emote"; from: string; e: number }
  | { t: "xp"; xp: number; gain: number }
  | { t: "wallet"; money: number; inv: Record<string, number>; earned?: number; kills?: number }
  | { t: "intro"; step: number; earned: number; /** the mission was just finished */ won: boolean }
  | { t: "hp"; hp: number }
  | { t: "pickups"; items: Pickup[] }
  | { t: "pickup_gone"; id: number; by: string }
  | { t: "pickup_new"; item: Pickup }
  | { t: "job"; target: { x: number; y: number; label: string } | null; until?: number; reward?: number; kind?: "pizza" | "rescue" }
  /** lifeguard shift on/off (until = end of shift, rescues so far) */
  | { t: "lifeguard"; on: boolean; until?: number; rescues?: number }
  /** your fishing line: waiting (bobber at x,y), it bites (reel within `window` ms) or pulled in */
  | { t: "fish"; state: "wait" | "bite" | "none"; x?: number; y?: number; window?: number }
  /** somebody nearby landed a fish (first = new in their album) */
  | { t: "fishcaught"; id: string; fish: string; first: boolean }
  /** a DJ dropped the beat at the booth (x, y) */
  | { t: "djdrop"; x: number; y: number; by: string }
  | { t: "treasure"; i: number; x: number; y: number; found: number; reward: number; medal?: boolean }
  | { t: "medal"; id: string }
  | { t: "tourney"; on: boolean; until: number; top: import("./fishing").TourneyEntry[] }
  | ({ t: "weekly" } & import("./weekly").WeeklyBoard)
  /** a pet does something (everybody near sees it): a trick, eating, or finding a coin */
  | { t: "pettrick"; id: string; trick: string; amount?: number }
  /** a board / bike trick in the Skatepark: combo = tricks chained so far, pts = combo points */
  | { t: "ridetrick"; id: string; trick: string; combo: number; pts: number }
  /** house parties going on right now */
  | { t: "parties"; list: import("./homeparty").HomeParty[] }
  | { t: "cityevent"; ev: import("./events").CityEvent | null; /** what just happened, for effects */ fx?: "gold" | "icecream" | "tip"; by?: string; amount?: number }
  | { t: "look"; id: string; look: Appearance }
  | { t: "edit"; ops: EditOp[]; by: string }
  | { t: "reload"; reason: string }
  | { t: "social"; account: boolean; friends: FriendInfo[]; blocked: string[]; gang: GangInfo | null; invite: { gang: string; tag: string; from: string } | null }
  | { t: "wanted"; stars: number }
  | { t: "jail"; until: number; reason: string }
  | { t: "power"; kind: string; x: number; y: number; n?: number }
  | { t: "heist"; sec: number }
  | { t: "mugged"; id: number; loot: number; by: string }
  | { t: "market"; listings: import("./items").MarketListing[]; credit: number }
  | import("./vehicles").RaceMsg
  | { t: "turfs"; list: import("./turf").TurfInfo[]; ranking: import("./turf").GangRank[] }
  | { t: "base"; owner: string | null; tag: string | null; challenger: string | null; progress: number; required: number }
  | { t: "pm"; from: string; to: string; text: string }
  | { t: "gchat"; from: string; text: string }
  | { t: "correct"; x: number; y: number; seq: number }
  | { t: "hit"; target: string; from: string; dmg: number; hp: number }
  | { t: "died"; id: string }
  | { t: "respawn"; id: string; x: number; y: number; hp: number; shield?: number }
  | { t: "teleport"; x: number; y: number; dir: Dir }
  | { t: "notice"; text: string }
  | { t: "error"; code: string; text: string }
  | { t: "pong"; c: number; s: number };

export const TICK_RATE = 20;          // server simulation ticks per second
export const SNAP_RATE = 10;          // snapshots per second
export const VIEW_RADIUS = 1400;      // px, players further away are not sent (chunked interest)
export const WALK_SPEED = 120;        // px/s
export const RUN_SPEED = 200;         // px/s
export const MAX_HP = 50;
export const PUNCH_DAMAGE = 12;
export const PUNCH_RANGE = 44;
export const PUNCH_COOLDOWN = 450;    // ms
export const RESPAWN_MS = 5000;
export const CHAT_MAX = 140;
export const EMOTES = ["heart", "laugh", "angry", "question", "exclaim", "music", "sleep", "money"] as const;
export const NAME_RE = /^[A-Za-z0-9_]{3,16}$/;
export const GANG_NAME_RE = /^[A-Za-z0-9][A-Za-z0-9 _]{1,14}[A-Za-z0-9]$/;
export const GANG_TAG_RE = /^[A-Z0-9]{2,4}$/;
export const GANG_PRICE = 500;
export const GANG_MAX = 30;
export const FRIENDS_MAX = 100;
