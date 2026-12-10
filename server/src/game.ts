import { Heist } from "./heist";
import { SiegeWorld } from "./siege";
import { BurningWorld } from "./burning";
// Authoritative game simulation: validates movement, doors, combat and chat.
import { Walkers } from "./walkers";
import { MEDALS, MEDAL_BY_ID, earnedMedals, medalEarned, wornTitle } from "@urban/shared";
import { DANCES, boothNear, DJ_COOLDOWN_MS, PETS, RIDES, RIDE_BY_ID, inRoom, rideColorOf } from "@urban/shared";
import { EXPLORER_MEDAL, TREASURE_ALL_REWARD, TREASURE_BONUS, TREASURE_COUNT, TREASURE_RANGE, TREASURE_REWARD, TREASURE_XP, treasureKey, treasureSpots, treasuresFound } from "@urban/shared";
import { Lifeguard } from "./lifeguard";
import { CityEvents } from "./events";
import { Weekly } from "./weekly";
import { PetCare } from "./petcare";
import { RideTricks } from "./ridetricks";
import { HomeParties } from "./homeparty";
import { Fishing } from "./fishing";
import { MobWorld } from "./mobs";
import { CarWorld } from "./cars";
import { TurfWorld } from "./turf";
import { RaceWorld } from "./race";
import { MarketWorld } from "./market";
const SPAWN_SHIELD_MS = 3000;
import { WANTED_DECAY_MS, WANTED_MAX, COPS_PER_STAR, POLICE_ENABLED, JAIL_MAX_MIN, JAIL_ROOM, jailSpot } from "@urban/shared";
import {
  CAR_MODELS, carModel, BAG_SLOTS, CHAT_MAX, CollisionWorld, DELIVERY_BASE, DELIVERY_PER_TILE, DELIVERY_RANGE, DELIVERY_TIME_MS, EMOTES, ITEMS,
  MAX_STACK, HEAD_PRICE, OUTFIT_PRICE, headOwned, PICKUP_RANGE, RUN_SPEED, SHOP_RANGE, SHOP_STOCK, TRASH_COUNT, TRASH_RESPAWN_MS, TRASH_REWARD, invCount,
  type Pickup, applyOps, isValidMap, protectedTiles, MAX_HP, RESPAWN_MS, WEAPONS, TRADE_RANGE, TRADE_TTL_MS, TRADE_MAX_MONEY, NOC_BITE_MS, NOC_PRONE_CD, NOC_PRONE_DMG, START_WEAPONS, DEFAULT_WEAPON, rootMs, plantFactor, SWIM_SPEED, SKILLS, SKILL_MAX, aimDamage, aimRoot, toughTaken, runSpeed, levelOfInv, skillLevel, skillPoints, xpOf, SNAP_RATE, VIEW_RADIUS,
  ensureHousing, plotAt, homeAreaAt, yardAt, yardEntry, buildHomeOps, plotCount, houseLayout, houseType, interiorStyle, furnitureSpot, furnitureIn, layerFor, HOME_CHANGE_PRICE, MAX_FURNITURE, FURNITURE_IDS,
  type EditOp, type HomeInfo, HATS, STATUS_MAX, furniturePrice, FURNITURE_REFUND,
  pointInRect, validateMove, advanceContract, claimContract, recyclingPoint, TRASH_CAPACITY,
  type Anim, type Appearance, type ClientMsg, type Dir, type MapData, type PlayerState, type ServerMsg, type RcLogEntry, type SnapPlayer, type WorldMeta,
} from "@urban/shared";
import type { Store } from "./store";
import { Social } from "./social";

export interface Conn { send(m: ServerMsg): void; close(code?: number, reason?: string): void }

const ANIMS: Anim[] = ["idle", "walk", "run", "attack", "hold", "sit", "dead"];
const DIRS: Dir[] = ["south", "north", "west", "east"];

export class Player {
  burnUntil=0;
  x: number; y: number; dir: Dir = "south"; anim: Anim = "idle";
  hp = MAX_HP; money = 0;
  lastMoveAt = Date.now();
  lastPunch = 0;
  joined = Date.now(); sessionStarted = Date.now(); playSeconds = 0;
  kills = 0; deaths = 0;
  weapons: string[] = [...START_WEAPONS]; equipped = DEFAULT_WEAPON;
  ammo: Record<string, number> = {}; reloadUntil = 0;
  lastChat = 0;
  lastEmote = 0;
  deadUntil = 0;
  tokens = 40;              // rate-limit bucket (messages)
  strikes = 0;              // anti-cheat corrections
  admin = false;
  mutedUntil = 0;
  status = "";
  npcKills = 0;
  driveAcc = 0;
  wanted = 0;
  wantedUntil = 0;
  abReady: Record<string, number> = {};                                         // "weapon:ability" -> ms epoch when it can be pressed again
  abilityUntil = 0; abilityActive = false; nextStrike = 0;                      // Sobrecarga (timed ability)
  curseUntil = 0;                                                               // cursed: walks slowly
  zone: { x: number; y: number; until: number; next: number } | null = null;   // Círculo Maldito
  storm: { x: number; y: number; until: number; next: number } | null = null;  // Tormenta
  dashLeft = 0; dashUntil = 0; nextDash = 0;                                   // Corte Lunar: charges armed by the button, spent by attacking
  pending: { at: number; x: number; y: number; weapon: string } | null = null;  // Eclipse: the burst that is about to go off
  noc = { pistols: false, silent: false, prone: false, biteUntil: 0, shots: 0 };         // NOCTURNA: twin-pistol mode, silencer, lying down, armed blood bite
  /** the weapon id everybody sees in the hand (NOCTURNA turns into its twin pistols) */
  shown() { return this.equipped === "nocturna" && this.noc.pistols ? "nocturna_fangs" : this.equipped; }
  back = "";              // weapon slung on the back (shown to everybody)
  rootUntil = 0;          // planted after a shot or swing: cannot walk (or only slowly, see plantFactor) until then
  plantFactor = 0;
  /** owner id of the car this player is sitting in */
  carOf: string | null = null;
  sawMobs = false;
  sawCars = false;
  home: HomeInfo | null = null; homeReturn: { x: number; y: number; dir: Dir } | null = null;
  noclip = false; adminSpeed = 1; adminScale = 0.72; godMode = false; invisible = false; infAmmo = false;
  /** a few seconds of protection after getting back up, so nobody can kill you again right away */
  shieldUntil = 0;
  /** untouchable: admin god mode or the respawn shield (every damage path checks this) */
  get god() { return this.godMode || Date.now() < this.shieldUntil; }
  set god(v: boolean) { this.godMode = v; }
  inv: Record<string, number> = {};
  tag?: string;
  gangId?: string;
  delivery: { x: number; y: number; label: string; until: number; started: number; minMs: number; reward: number } | null = null;
  cleanup = false;
  /** dance move while standing still (index in DANCES) */
  dance: number | undefined = undefined;
  /** pet following this player (id in PETS) */
  pet: string | undefined = undefined;
  /** skateboard / bike out (RIDES id) */
  ride: string | undefined = undefined;
  medalsKnown?: Set<string>;
  lastCollect = 0;
  picking: {id:number;until:number} | null = null;
  lastEcon = 0;
  constructor(public id: string, public name: string, public look: Appearance, public conn: Conn, x: number, y: number, public userId: string | null) {
    this.x = x; this.y = y;
  }
  state(): PlayerState { return { id: this.id, name: this.name, x: this.x, y: this.y, dir: this.dir, anim: this.anim, hp: this.hp, maxHp: MAX_HP, look: this.look, money: this.money, admin: this.admin }; }
  snap(): SnapPlayer { return { burnUntil:this.burnUntil, id: this.id, name: this.name, x: Math.round(this.x), y: Math.round(this.y), dir: this.dir, anim: this.anim, hp: this.hp, look: this.look, tag: this.tag,
    carry: this.delivery && this.delivery.until>Date.now() ? "pizza" : this.cleanup ? "trashpick" : undefined, scale: this.adminScale, weapon: this.shown(), back: this.back && this.back !== this.equipped && this.weapons.includes(this.back) ? this.back : undefined, reloading: this.reloadUntil > Date.now(), dance: this.dance, pet: this.pet, ride: this.ride, rideCol: this.ride ? rideColorOf(this.inv, this.ride) : undefined, wear: wornTitle(this.inv) }; }
  timePlayed() { return this.playSeconds + Math.floor((Date.now() - this.sessionStarted) / 1000); }
}

const TUTORIAL_REWARD = 150;
export class Game {
  world: CollisionWorld;
  /** called after the map changed (index.ts saves it to disk) */
  onMapChanged: (map: MapData) => void = () => {};
  readonly players = new Map<string, Player>();
  private timers: NodeJS.Timeout[] = [];
  readonly pickups = new Map<number, Pickup>();
  private pickupSeq = 1;
  private reservedTrash = new Map<number,string>();
  private bulletSeq = 1;
  private bullets = new Map<number, { from: string; weapon: string; x: number; y: number; fx: number; fy: number; traveled: number; landAt?: number; safeHits: Set<string>; pierce?: boolean; hit?: Set<object>; mult?: number; range?: number; speed?: number; dmg?: number; wave?: boolean; nochain?: boolean; bite?: boolean }>();
  private limitedSold: Record<string, number> = {};
  private trashSpots: { x: number; y: number }[] = [];
  /** dry sand: about a quarter of the litter washes up on the beach (beach clean-up) */
  readonly beachSpots: { x: number; y: number }[] = [];
  private baseOwner: string | null = null;
  private baseTag: string | null = null;
  private baseChallenger: string | null = null;
  private readonly baseRequired = 50;
  /** heads/bodies that exist (set by index.ts from characters.json) */
  looks = { head: ["default"], body: ["default"] };
  mobs = new MobWorld(this);
  walkers!: Walkers;
  lifeguard!: Lifeguard;
  fishing!: Fishing;
  events!: CityEvents;
  readonly weekly = new Weekly(this);
  readonly petCare = new PetCare(this);
  readonly rideTricks = new RideTricks(this);
  readonly parties = new HomeParties(this);
  heist = new Heist(this);
  private nextRaid = 0;
  cars = new CarWorld(this);
  turf = new TurfWorld(this);
  siege = new SiegeWorld(this);
  burning = new BurningWorld(this);
  race = new RaceWorld(this);
  wheelRace = new RaceWorld(this, "wheels");
  market = new MarketWorld(this);
  baseOwnerId() { return this.baseOwner; }

  /** XP for the one who earns it; announces level ups (a skill point per level) */
  addXp(p: Player, n: number) {
    if (n <= 0) return;
    const before = levelOfInv(p.inv);
    p.inv.xp = xpOf(p.inv) + Math.round(n);
    const after = levelOfInv(p.inv);
    p.conn.send({ t: "xp", xp: p.inv.xp, gain: Math.round(n) });
    if (after > before) {
      p.conn.send({ t: "notice", text: `LEVEL UP! You are level ${after}. Open the phone > Skills to spend your point.` });
      this.wallet(p); this.save(p);
    }
  }
  /** damage after the attacker's gun skill and the victim's toughness */
  dmgTo(attacker: Player | null, victim: Player, dmg: number, gun: boolean) {
    const k = (gun && attacker ? aimDamage(attacker.inv) : 1) * toughTaken(victim.inv);
    return Math.max(1, Math.round(dmg * k));
  }
  private onSkill(p: Player, id: unknown) {
    const s = SKILLS.find((x) => x.id === id);
    if (!s || skillPoints(p.inv) <= 0 || skillLevel(p.inv, s.id) >= SKILL_MAX) return;
    p.inv[`sk_${s.id}`] = skillLevel(p.inv, s.id) + 1;
    this.wallet(p); this.save(p);
  }

  /** a crime (killing or running over a player, fighting police): stars go up, officers start to come */
  /** false: no stars, no officers (POLICE_ENABLED) */
  police = POLICE_ENABLED;
  addWanted(p: Player, n = 1) {
    if (!this.police || p.god || p.deadUntil) return;
    p.wanted = Math.min(WANTED_MAX, p.wanted + n); p.wantedUntil = Date.now() + WANTED_DECAY_MS;
    p.conn.send({ t: "wanted", stars: p.wanted });
  }
  /** every 2 s: officers for wanted players, and a star less after a quiet spell */
  private tickPolice() {
    const now = Date.now();
    for (const p of this.players.values()) {
      if (p.wanted <= 0) continue;
      if (now >= p.wantedUntil || p.deadUntil) {
        p.wanted = p.deadUntil ? 0 : p.wanted - 1; p.wantedUntil = now + WANTED_DECAY_MS;
        p.conn.send({ t: "wanted", stars: p.wanted });
        if (p.wanted <= 0) { this.mobs.dropCops(p.id); continue; }
      }
      if (this.inSafeZone(p.x, p.y) || homeAreaAt(this.map, p.x, p.y) >= 0) continue;
      if (this.mobs.copsOf(p.id) < p.wanted * COPS_PER_STAR) this.mobs.spawnCop(p);
    }
  }

  readonly social: Social;

  constructor(public map: MapData, readonly meta: WorldMeta, readonly store: Store) {
    this.world = new CollisionWorld(map, meta); this.siege.sync(); this.walkers = new Walkers(this); this.lifeguard = new Lifeguard(this); this.fishing = new Fishing(this); this.events = new CityEvents(this);
    this.social = new Social({ players: this.players, wallet: (p) => this.wallet(p) }, store);
    // trash can appear on any free sidewalk / paved tile of the city (not inside interiors)
    const T = map.tile, cityW = map.rooms?.length ? Math.min(...map.rooms.map((r) => r.x)) / T - 2 : map.width;
    for (let ty = 0; ty < map.height; ty++) for (let tx = 0; tx < cityW; tx++) {
      const name = map.palette[map.ground[ty * map.width + tx]] ?? "";
      const beach = name === "sand";
      if (!beach && !/^(sidewalk|pavers|cobble|plaza)/.test(name)) continue;
      const x = (tx + 0.5) * T, y = (ty + 0.75) * T;
      if (!this.world.playerBlocked(x, y) && !this.world.playerBlocked(x, y + 10)) (beach ? this.beachSpots : this.trashSpots).push({ x, y });
    }
    for (let i = 0; i < TRASH_COUNT; i++) this.spawnTrash(false);
  }

  private spawnTrash(announce = true) {
    if (!this.trashSpots.length) return;
    for (let tries = 0; tries < 20; tries++) {
      const list = this.beachSpots.length && Math.random() < 0.25 ? this.beachSpots : this.trashSpots;
      const s = list[Math.floor(Math.random() * list.length)];
      if ([...this.pickups.values()].some((p) => Math.hypot(p.x - s.x, p.y - s.y) < 200)) continue;
      const item = { id: this.pickupSeq++, x: s.x, y: s.y };
      this.pickups.set(item.id, item);
      if (announce) this.broadcast({ t: "pickup_new", item });
      return;
    }
  }

  start() {
    this.timers.push(setInterval(() => this.broadcastSnapshots(), 1000 / SNAP_RATE));
    this.timers.push(setInterval(() => { for (const p of this.players.values()) p.tokens = Math.min(40, p.tokens + 20); }, 1000));
    this.timers.push(setInterval(() => this.saveAll(), 30_000));
    this.timers.push(setInterval(() => this.tickBase(), 1000));
    this.timers.push(setInterval(() => this.tickJail(), 1000));
    this.timers.push(setInterval(() => this.turf.tick(), 1000));
    this.timers.push(setInterval(() => { this.weekly.tick(); this.petCare.tick(); this.rideTricks.tick(); this.parties.tick(); }, 1000));
    this.timers.push(setInterval(() => this.tickPolice(), 2000));
    this.timers.push(setInterval(() => { this.race.tick(); this.wheelRace.tick(); }, 500));
    this.timers.push(setInterval(() => this.heist.tick(), 500));
    this.timers.push(setInterval(() => this.expireDeliveries(), 1000));
    this.timers.push(setInterval(() => this.expireTrades(), 1000));
    this.timers.push(setInterval(() => { this.tickBullets(); this.tickAbilities(); }, 25));
    this.timers.push(setInterval(() => { this.burning.tick();this.siege.tick(); }, 100));
    this.mobs.spawnAll(); this.cars.spawnNpc();
    this.timers.push(setInterval(() => { this.mobs.tick(0.1); this.walkers.tick(0.1); this.lifeguard.tick(); this.fishing.tick(); this.events.tick(); }, 100));
    this.timers.push(setInterval(() => this.cars.tick(0.1), 100));
    // a gang raid every 6-11 minutes while somebody is online
    this.nextRaid = Date.now() + 3 * 60_000;
    this.timers.push(setInterval(() => {
      if (!this.players.size || Date.now() < this.nextRaid || this.mobs.raidZone) return;
      this.mobs.startRaid(); this.nextRaid = Date.now() + (6 + Math.random() * 5) * 60_000;
    }, 5000));
  }
  stop() { this.timers.forEach(clearInterval); }

  async initializeBase() {
    const owner = await this.store.loadBase();
    if (owner && await this.store.gangById(owner.gangId)) {
      this.baseOwner = owner.gangId;
      this.baseTag = owner.tag;
    } else if (owner) await this.store.saveBase(null);
    await this.turf.init();
    await this.market.init();
    await this.weekly.init();
    this.limitedSold = ((await this.store.loadKv("limited")) as Record<string, number> | null) ?? {};
  }

  spawnPoint() { return this.map.spawns[Math.floor(Math.random() * this.map.spawns.length)]; }

  inSafeZone(x: number, y: number) { return homeAreaAt(this.map, x, y) >= 0 || this.map.zones.some((z) => z.safe && pointInRect(x, y, z)); }

  join(p: Player) {
    const old = [...this.players.values()].find((o) => p.userId && o.userId === p.userId);
    if (old) { old.conn.send({ t: "error", code: "replaced", text: "Logged in from another device." }); this.leave(old.id); old.conn.close(4000, "replaced"); }
    if (process.env.DEV_COMMANDS === "1") p.admin = true;
    { const pet = PETS[(p.inv.pet_out ?? 0) - 1]; if (pet && p.inv[`pet_${pet.id}`]) p.pet = pet.id; }        // your pet comes back with you
    this.checkMedals(p);                                                            // what they already have (no notices)
    { const r = RIDES[(p.inv.ride_out ?? 0) - 1]; if (r && p.inv[`ride_${r.id}`]) p.ride = r.id; }             // and your board / bike
    const inPlot = homeAreaAt(this.map, p.x, p.y);
    if (this.world.playerBlocked(p.x, p.y) || (inPlot >= 0 && inPlot !== p.home?.plot)) { const s = this.spawnPoint(); p.x = s.x; p.y = s.y; }
    p.inv[`outfit_${p.look.body}`] = 1;
    if (!headOwned(p.inv, p.look.head)) p.look = { ...p.look, head: "default" };
    if (p.look.hat && !p.inv[`hat_${p.look.hat}`]) p.look = { head: p.look.head, body: p.look.body };
    this.players.set(p.id, p);
    this.rcAdd("join", `${p.name} entered${p.userId ? "" : " (guest)"}`);
    p.conn.send({ t: "welcome", you: p.state(), serverTime: Date.now(), treasures: treasureSpots(this.map, this.meta) });
    if (this.events.ev) p.conn.send({ t: "cityevent", ev: this.events.ev });
    this.cars.seat(p);
    p.conn.send({ t: "wallet", money: p.money, inv: p.inv });
    this.arsenal(p);
    p.conn.send({ t: "home", home: p.home });
    p.conn.send({ t: "pickups", items: [...this.pickups.values()] });
    p.conn.send(this.siege.message()); p.conn.send(this.baseMessage()); p.conn.send(this.turf.message()); p.conn.send(this.race.message(p, 0)); p.conn.send(this.wheelRace.message(p, 0)); if (this.fishing.tourney.on) p.conn.send(this.fishing.tourney.message()); this.market.collect(p);
    p.conn.send(this.weekly.message()); this.weekly.collect(p); p.conn.send(this.parties.message());
    this.broadcast({ t: "notice", text: `${p.name} joined the city.` }, p.id);
    if (this.jailOf(p)) this.toJail(p);
    void this.social.onJoin(p).catch((e) => console.error("social join", e));
  }

  leave(id: string) {
    const p = this.players.get(id);
    if (!p) return;
    this.cancelCollection(p);
    this.lifeguard.drop(id); this.fishing.lines.delete(id);
    this.cars.onLeave(p);
    this.players.delete(id);
    this.rcAdd("leave", `${p.name} left`);
    for(const [bulletId,bullet] of this.bullets) if(bullet.from===id){this.bullets.delete(bulletId);this.broadcast({t:"impact",id:bulletId,x:bullet.x,y:bullet.y});}
    this.save(p);
    void this.social.onLeave(p).catch(() => {});
    this.broadcast({ t: "left", id });
  }

  save(p: Player) {
    this.checkMedals(p);
    if (p.userId) this.store.saveProgress(p.userId, { x: p.x, y: p.y, hp: Math.max(1, p.hp), money: p.money, inv: p.inv, look: p.look,
      kills: p.kills, deaths: p.deaths, playSeconds: p.timePlayed(), weapons: p.weapons, equipped: p.equipped, status: p.status, npcKills: p.npcKills }).catch(() => {});
  }
  /** tell the player about medals they just earned (checked whenever their progress is saved) */
  checkMedals(p: Player) {
    const now = earnedMedals(p.inv);
    if (!p.medalsKnown) { p.medalsKnown = new Set(now); return; }
    for (const id of now) if (!p.medalsKnown.has(id)) {
      p.medalsKnown.add(id);
      p.conn.send({ t: "medal", id });
      p.conn.send({ t: "notice", text: `¡Nueva medalla: ${MEDAL_BY_ID[id].name}! Puedes llevarla como título en Móvil > Logros.` });
    }
  }
  saveAll() { for (const p of this.players.values()) this.save(p); }

  handle(p: Player, m: ClientMsg) {
    if (--p.tokens < 0) { if (p.tokens < -40) p.conn.close(4001, "rate limit"); return; }
    if (p.carOf && !["move", "chat", "car", "ping", "emote", "profile", "status"].includes(m.t)) return p.conn.send({ t: "notice", text: "Get out of the car first (hand button)." });
    switch (m.t) {
      case "contract": {
        if(!p.userId || this.econThrottle(p)) return;
        const reward=claimContract(p.inv,m.id);
        if(!reward) return p.conn.send({t:"notice",text:"Contract not complete, or already claimed today."});
        p.money+=reward;this.wallet(p,reward);this.save(p);this.addXp(p, 60);
        return p.conn.send({t:"notice",text:`Contract complete! +$${reward}`});
      }
      case "selltrash": return this.sellTrash(p);
      case "move": return this.onMove(p, m);
      case "chat": return this.onChat(p, m.text);
      case "gate": return this.siege.use(p,m.id);
      case "attack": return this.onAttack(p, m.dir);
      case "car": return this.cars.handle(p, m.op, m.id);
      case "market": if (m.op !== "refresh" && this.econThrottle(p)) return; return this.market.handle(p, m.op, m.item, m.price, m.id, m.qty);
      case "profile": return void this.onProfile(p, m.id);
      case "weapon": return this.onWeapon(p, m.op, m.id);
      case "trade": return this.onTrade(p, m);
      case "tutorial": return this.onTutorial(p);
      case "ability": return this.onAbility(p, m.n);
      case "home": return this.onHome(p, m);
      case "hat": return this.onHat(p, m.op, m.id);
      case "status": return this.onStatus(p, m.text);
      case "decor": return this.onDecor(p, m);
      case "emote": return this.onEmote(p, m.e);
      case "door": return this.onDoor(p, m.id);
      case "account": return void this.deleteAccount(p, m.confirm).catch((e) => { console.error("delete account", e); p.conn.send({ t: "notice", text: "No se pudo borrar la cuenta. Inténtalo más tarde." }); });
      case "collect": return this.onCollect(p, m.id);
      case "buy": return this.onBuy(p, m.shop, m.item, m.qty);
      case "outfit": return this.onOutfit(p, m.shop, m.look);
      case "skill": return this.onSkill(p, m.id);
      case "use": return this.onUse(p, m.item);
      case "crime": return p.conn.send({ t: "notice", text: m.op === "heist" ? this.heist.start(p) : m.op === "rob" ? this.heist.robShop(p) : m.op === "surrender" ? this.heist.surrender(p) : this.mobs.mug(p, typeof m.id === "number" ? m.id : undefined) });
      case "job": return this.onJob(p, m.shop);
      case "fish": { if (this.econThrottle(p)) return; const op = m.op; return op === "cast" ? this.fishing.cast(p) : op === "reel" ? this.fishing.reel(p) : op === "sell" ? this.fishing.sell(p) : this.fishing.stop(p); }
      case "dance": { const n = Number(m.move); p.dance = Number.isInteger(n) && n >= 0 && n < DANCES.length && !p.deadUntil && !this.cars.role(p) ? n : undefined; return; }
      case "dj": return this.onDjDrop(p);
      case "treasure": return this.onTreasure(p, m.i);
      case "pet": return this.petCare.trick(p, m.trick);
      case "ride": return m.op === "paint" ? this.rideTricks.paint(p, m.ride, m.color) : this.rideTricks.trick(p, m.trick);
      case "wear": {                                                       // wear an earned medal as your title (null = none)
        const i = MEDALS.findIndex((q) => q.id === m.medal);
        if (m.medal === null) delete p.inv.title_sel;
        else if (i >= 0 && medalEarned(MEDALS[i], p.inv)) p.inv.title_sel = i + 1;
        else return;
        this.wallet(p); this.save(p); return;
      }
      case "cityevent": if (!this.econThrottle(p)) this.events.handle(p, m.op); return;
      case "lifeguard": return m.op === "start" ? this.lifeguard.start(p) : this.lifeguard.stop(p);
      case "deliver": return this.onDeliver(p);
      case "edit": return this.onEdit(p, m.ops);
      case "friend": case "pm": case "gang": case "gchat":
        void this.social.handle(p, m).catch((e) => console.error("social", e)); return;
      case "mapload": return this.onMapLoad(p, m.map);
      case "ping": return p.conn.send({ t: "pong", c: m.c, s: Date.now() });
    }
  }

  private onMove(p: Player, m: Extract<ClientMsg, { t: "move" }>) {
    if (p.deadUntil) return;
    const now = Date.now();
    const dt = now - p.lastMoveAt;
    const role = this.cars.role(p);
    if (role === "passenger") return;                       // passengers just ride along
    if (p.noc.prone && !role) {                              // lying down with the rifle: turning only
      if (DIRS.includes(m.dir)) p.dir = m.dir;
      if (Math.hypot(m.x - p.x, m.y - p.y) > 3) p.conn.send({ t: "correct", x: p.x, y: p.y, seq: m.seq });
      p.lastMoveAt = now; return;
    }
    const planted = !role && now < p.rootUntil - 200 && !(p.admin && p.noclip);          // 200 ms of grace for lag and jitter
    if (planted && p.plantFactor === 0) {                                                // planted after firing: turning is allowed, walking is not
      if (DIRS.includes(m.dir)) p.dir = m.dir;
      if (Math.hypot(m.x - p.x, m.y - p.y) > 3) p.conn.send({ t: "correct", x: p.x, y: p.y, seq: m.seq });
      p.lastMoveAt = now; return;
    }
    const swimming = !role && this.world.isWater(m.x, m.y);
    const riding = !role && !swimming && p.ride ? RIDE_BY_ID[p.ride] : undefined;
    if (role === "driver" && this.world.isWater(m.x, m.y)) {        // cars do not go into the sea
      p.lastMoveAt = now; p.conn.send({ t: "correct", x: p.x, y: p.y, seq: m.seq }); return;
    }
    const slow = (planted ? p.plantFactor : 1) * (now < p.curseUntil ? 0.55 : 1);
    const boost = slow * (swimming ? SWIM_SPEED : role === "driver" ? this.cars.speedOf(p) / RUN_SPEED : (p.admin ? p.adminSpeed * (p.noclip ? 1.3 : 1) : 1) * runSpeed(p.inv)
      * (riding && !inRoom(this.map, p.x, p.y) ? riding.speed : 1));
    const check = p.admin && p.noclip
      ? { ok: Number.isFinite(m.x) && Number.isFinite(m.y) && m.x >= 0 && m.y >= 0 && m.x < this.map.width * this.map.tile && m.y < this.map.height * this.map.tile && Math.hypot(m.x-p.x,m.y-p.y) <= RUN_SPEED * boost * Math.max(dt,50)/1000*1.5+8 }
      : validateMove(this.world, p.x, p.y, m.x, m.y, dt * boost);
    p.lastMoveAt = now;
    if (!check.ok) {
      p.strikes++;
      p.conn.send({ t: "correct", x: p.x, y: p.y, seq: m.seq });
      return;
    }
    if (Math.hypot(m.x - p.x, m.y - p.y) > 0.5) p.dance = undefined;          // walking stops the dance
    p.x = m.x; p.y = m.y;
    if (role === "driver") this.cars.follow(p);
    if(p.picking){const bag=this.pickups.get(p.picking.id);if(!bag || Math.hypot(bag.x-p.x,bag.y-p.y)>PICKUP_RANGE)this.cancelCollection(p);}
    if (DIRS.includes(m.dir)) p.dir = m.dir;
    if (ANIMS.includes(m.anim) && m.anim !== "dead" && (m.anim !== "sit" ||
      this.map.objects.some((o) => /^(bench_|weight_bench)/.test(o.type) && Math.hypot(o.x - p.x, o.y - p.y) <= 56))) p.anim = m.anim;
  }

  private onChat(p: Player, text: unknown) {
    if (typeof text !== "string") return;
    const now = Date.now();
    const isCmd = text.startsWith("/");
    if (now - p.lastChat < (p.admin && isCmd ? 60 : 800)) return;     // admin panel buttons may be pressed quickly
    p.lastChat = now;
    if (isCmd) return this.command(p, text.slice(1).trim().split(/\s+/));
    if (now < p.mutedUntil) return p.conn.send({ t: "notice", text: "You are muted." });
    const clean = filterChat(text.slice(0, CHAT_MAX).replace(/[\u0000-\u001f]/g, "").trim());
    if (!clean) return;
    this.rcAdd("chat", `${p.name}: ${clean}`);
    const msg: ServerMsg = { t: "chat", from: p.id, name: p.name, text: clean };
    for (const o of this.players.values()) if (Math.hypot(o.x - p.x, o.y - p.y) < VIEW_RADIUS && homeAreaAt(this.map, o.x, o.y) === homeAreaAt(this.map, p.x, p.y)) o.conn.send(msg);
  }

  /** Admin commands. Permission is checked on the server, never trusted from the client. */
  private command(p: Player, args: string[]) {
    if (args[0] === "daily") {
      if (!p.userId) return p.conn.send({t:"notice",text:"Register an account to collect daily rewards."});
      const day=Math.floor(Date.now()/86400000);
      if ((p.inv.daily_claim ?? 0) >= day) return p.conn.send({t:"notice",text:"Today's reward has already been claimed."});
      p.inv.daily_streak = (p.inv.daily_claim ?? 0) === day - 1 ? Math.min(7, (p.inv.daily_streak ?? 0) + 1) : 1;   // claimed yesterday: the streak grows
      const reward = 75 + 25 * (p.inv.daily_streak - 1);                                                         // $75 on day 1 ... $225 on day 7
      p.inv.daily_claim=day; p.money+=reward; this.wallet(p,reward); this.save(p); this.addXp(p, 10);
      return p.conn.send({t:"notice",text:`Daily reward: +$${reward} (day ${p.inv.daily_streak} of your streak${p.inv.daily_streak >= 7 ? ", the maximum" : ""}). Come back tomorrow!`});
    }
    if (args[0] === "surrender" || args[0] === "entregarse") return p.conn.send({ t: "notice", text: this.heist.surrender(p) });
    const allowed = p.admin;
    if (!allowed) return p.conn.send({ t: "notice", text: "Unknown command." });
    const [cmd, a, b] = args;
    if (cmd !== "players" && cmd !== "rc") this.rcAdd("cmd", `${p.name}: /${args.join(" ")}`);
    const tp = (x: number, y: number) => {
      if (!p.invisible) { this.power("tp", p.x, p.y); this.power("tp", x, y); }
      p.x = x; p.y = y; p.lastMoveAt = Date.now();
      p.conn.send({ t: "teleport", x, y, dir: p.dir });
    };
    const byName = (n?: string) => { const q = (n ?? "").toLowerCase(); return q ? [...this.players.values()].find((o) => o.name.toLowerCase() === q) : undefined; };
    const state = () => p.conn.send({ t: "adminstate", noclip: p.noclip, speed: p.adminSpeed, scale: p.adminScale, god: p.godMode, invisible: p.invisible, infAmmo: p.infAmmo });
    const say = (text: string) => p.conn.send({ t: "notice", text });
    const free = (x: number, y: number) => { for (let r = 0; r < 120; r += 12) for (let k = 0; k < 12; k++) { const px = x + Math.cos(k / 12 * Math.PI * 2) * r, py = y + Math.sin(k / 12 * Math.PI * 2) * r; if (!this.world.playerBlocked(px, py)) return { x: px, y: py }; } return null; };
    switch (cmd) {
      case "tp": if (Number.isFinite(+a) && Number.isFinite(+b) && !this.world.playerBlocked(+a, +b)) tp(+a, +b); else say("Blocked or invalid position."); break;
      case "goto": {
        const z = this.map.zones.find((z) => z.name.toLowerCase().startsWith(args.slice(1).join(" ").toLowerCase()));
        if (!z) return say("Zone not found.");
        // nearest free spot to the zone centre
        for (let r = 0; r < 400; r += 12) for (let k = 0; k < 16; k++) {
          const x = z.x + z.w / 2 + Math.cos(k / 16 * Math.PI * 2) * r, y = z.y + z.h / 2 + Math.sin(k / 16 * Math.PI * 2) * r;
          if (!this.world.playerBlocked(x, y)) return tp(x, y);
        }
        break;
      }
      case "spawn": { const s = this.spawnPoint(); tp(s.x, s.y); break; }
      case "sorpresa": { if (this.events.ev) this.events.end(); if (!["gold", "icecream", "concert"].includes(a) || !this.events.start(a as "gold")) say("Uso: /sorpresa gold | icecream | concert"); break; }
      case "mascota": { const pet = PETS[1]; p.inv[`pet_${pet.id}`] = 1; p.pet = pet.id; p.inv.petfood = (p.inv.petfood ?? 0) + 3; this.wallet(p); say(`${pet.name} + 3 comida (prueba).`); break; }
      case "ruedas": { for (const r of RIDES) p.inv[`ride_${r.id}`] = 1; this.wallet(p); say("Monopatín y bici (prueba)."); break; }
      case "tpto": { const o = byName(a); if (!o) return say("Player not found."); const f = free(o.x, o.y + 30); if (f) tp(f.x, f.y); break; }
      case "bring": {
        const o = byName(a); if (!o || o === p) return say("Player not found.");
        const f = free(p.x, p.y + 40); if (!f) return;
        o.x = f.x; o.y = f.y; o.lastMoveAt = Date.now(); o.conn.send({ t: "teleport", x: f.x, y: f.y, dir: o.dir }); break;
      }
      case "noclip": case "speed": case "size": case "normal": {
        if (cmd === "noclip") {
          if (p.noclip && this.world.playerBlocked(p.x,p.y)) { const s=this.spawnPoint(); tp(s.x,s.y); }
          p.noclip = !p.noclip;
        }
        if (cmd === "speed" && Number.isFinite(+a)) p.adminSpeed = Math.max(1,Math.min(4,+a));
        if (cmd === "size" && Number.isFinite(+a)) p.adminScale = Math.max(0.35,Math.min(2.2,+a));
        if (cmd === "normal") { p.noclip=false; p.adminSpeed=1; p.adminScale=0.72; p.god=false; p.invisible=false; p.infAmmo=false; if(this.world.playerBlocked(p.x,p.y)){const s=this.spawnPoint();tp(s.x,s.y);} }
        state();
        break;
      }
      case "god": p.godMode = !p.godMode; state(); say(p.godMode ? "God mode ON" : "God mode OFF"); break;
      case "invis": p.invisible = !p.invisible; state(); say(p.invisible ? "You are invisible to other players" : "You are visible again"); break;
      case "ammo": p.infAmmo = !p.infAmmo; if (p.infAmmo) { p.ammo = {}; p.reloadUntil = 0; this.arsenal(p); } state(); say(p.infAmmo ? "Infinite ammo ON" : "Infinite ammo OFF"); break;
      case "arms": p.weapons = Object.keys(WEAPONS).filter((k) => !WEAPONS[k].hidden); this.arsenal(p); this.save(p); say("You now own every weapon."); break;
      case "where": say(`x=${Math.round(p.x)} y=${Math.round(p.y)}`); break;
      case "givecar": { const id = a ?? "hatch"; if (!carModel(id)) return say("Models: " + CAR_MODELS.map((c) => c.id).join(", ")); const o = byName(b) ?? p; o.inv[`car_${id}`] = 1; this.wallet(o); this.save(o); this.cars.seat(o); say(`${o.name} owns the ${id} now.`); break; }
      case "heal": case "curar": { const o = a ? byName(a) : p; if (!o || o.deadUntil) return say("Player not found."); o.hp = MAX_HP; o.conn.send({ t: "hp", hp: o.hp }); this.power("heal", o.x, o.y); if (o !== p) say(`Healed ${o.name}.`); break; }
      case "revive": { const o = byName(a) ?? p; if (!o.deadUntil) return say("Not knocked out."); o.deadUntil = 0; o.hp = MAX_HP; const s = this.spawnPoint(); o.x = s.x; o.y = s.y; this.broadcastNear(o.x, o.y, { t: "respawn", id: o.id, x: o.x, y: o.y, hp: o.hp }); o.conn.send({ t: "respawn", id: o.id, x: o.x, y: o.y, hp: o.hp }); break; }
      case "bringall": { let n = 0; for (const o of this.players.values()) { if (o === p || o.deadUntil) continue; const f = free(p.x + (Math.random() - .5) * 120, p.y + 40 + Math.random() * 60); if (!f) continue; o.x = f.x; o.y = f.y; o.lastMoveAt = Date.now(); o.conn.send({ t: "teleport", x: f.x, y: f.y, dir: o.dir }); n++; } say(`Brought ${n} players.`); break; }
      case "mobs": {
        if (a === "clear") say(`Removed ${this.mobs.clear()} fighters.`);
        else if (a === "respawn") { this.mobs.spawnAll(); say(`Fighters respawned (${this.mobs.count()}).`); }
        else say(`Fighters alive: ${this.mobs.count()}`);
        break;
      }
      case "race": say(this.race.open() ? "Street race opened." : "A race is already running."); break;
      case "torneo": say(this.fishing.tourney.start() ? "Torneo de pesca abierto." : "Ya hay un torneo."); break;
      case "carrera": say(this.wheelRace.open() ? "Carrera sobre ruedas abierta." : "Ya hay una carrera sobre ruedas."); break;
      case "raid": { const z = this.mobs.startRaid(args.slice(1).join(" ") || undefined); say(z ? `Raid started in ${z}.` : "A raid is already running, or the zone is invalid."); break; }
      case "mob": { const kind = ["thug", "enforcer", "boss"].includes(a ?? "") ? a! : "thug", n = Math.min(5, Math.max(1, Number(b) || 1)); let ok = 0; for (let i = 0; i < n; i++) if (this.mobs.spawnNear(kind, p.x, p.y + 80)) ok++; say(ok ? `Spawned ${ok} ${kind}.` : "No room here."); break; }
      case "npckills": { const n = Number(a); if (Number.isInteger(n) && n >= 0 && n <= 1e9) { p.npcKills = n; this.save(p); say(`NPC kills set to ${n}.`); } break; }
      case "setmoney": { const n = Number(a); if (Number.isInteger(n) && n >= 0 && n <= 1e9) { p.money = n; this.wallet(p); } break; }
      case "healall": for (const o of this.players.values()) if (!o.deadUntil) { o.hp = MAX_HP; o.conn.send({ t: "hp", hp: o.hp }); this.power("heal", o.x, o.y); } say("Healed everyone."); break;
      case "fireworks": case "fuegos": { const n = Math.min(12, Math.max(1, Math.floor(Number(a) || 6))); this.power("fireworks", p.x, p.y, n); break; }
      case "confetti": case "confeti": this.power("confetti", p.x, p.y); break;
      case "smite": case "rayo": {           // /smite <player> : a lightning bolt from the sky knocks them out
        const o = byName(a); if (!o || o.admin || o.deadUntil) return say("Usage: /smite <player>  (not admins)");
        this.power("smite", o.x, o.y);
        setTimeout(() => {                    // the bolt lands, then they drop
          if (!this.players.has(o.id) || o.deadUntil || this.jailOf(o)) return;
          o.hp = 0; this.broadcastNear(o.x, o.y, { t: "hit", target: o.id, from: p.id, dmg: 100, hp: 0 }); this.kill(o);
        }, 260);
        say(`⚡ ${o.name}`); break;
      }
      case "zap": { const o = byName(a) ?? p; this.power("smite", o.x, o.y); break; }      // the bolt alone, harmless (shows)
      case "xp": { const n = Number(a); if (Number.isInteger(n) && n > 0 && n <= 1e6) this.addXp(p, n); break; }
      case "money": { const n = Number(a); if (Number.isInteger(n) && Math.abs(n) <= 1_000_000) { p.money = Math.max(0, p.money + n); this.wallet(p); } break; }
      case "give": {
        const o = byName(a), n = Number(b);
        if (!o || !Number.isInteger(n) || Math.abs(n) > 1_000_000) return say("Usage: /give name amount");
        o.money = Math.max(0, o.money + n); this.wallet(o); o.conn.send({ t: "notice", text: `An admin gave you $${n}.` }); break;
      }
      case "kill": { const o = byName(a); if (!o || o.deadUntil) return say("Player not found."); o.hp = 0; this.broadcastNear(o.x, o.y, { t: "hit", target: o.id, from: p.id, dmg: 100, hp: 0 }); this.kill(o); break; }
      case "kick": { const o = byName(a); if (!o || o === p) return say("Player not found."); o.conn.send({ t: "error", code: "kicked", text: "You were removed by an admin." }); o.conn.close(4005, "kicked"); break; }
      case "announce": { const text = args.slice(1).join(" ").replace(/[\u0000-\u001f]/g, "").slice(0, 120); if (!text) return say("Usage: /announce text"); this.broadcast({ t: "notice", text: `📢 ${text}` }); break; }
      case "trash": { const n = Math.min(40, Math.max(1, Number(a) || 10)); for (let i = 0; i < n; i++) this.spawnTrash(); say(`Spawned up to ${n} trash pickups.`); break; }
      case "set": {                         // /set <player> kills|deaths|npckills|money|xp|hp|wanted <n>
        const o = byName(a), field = (args[2] ?? "").toLowerCase(), n = Number(args[3]);
        if (!o || !Number.isInteger(n) || n < 0 || n > 1e9) return say("Usage: /set <player> kills|deaths|npckills|money|xp|hp|stars <number>");
        if (field === "kills") o.kills = n; else if (field === "deaths") o.deaths = n; else if (field === "npckills") o.npcKills = n;
        else if (field === "money") o.money = n;
        else if (field === "xp") { o.inv.xp = n; o.conn.send({ t: "notice", text: "An admin set your XP." }); }
        else if (field === "hp") { o.hp = Math.max(1, Math.min(MAX_HP, n)); o.conn.send({ t: "hp", hp: o.hp }); }
        else if (field === "stars") { o.wanted = Math.min(5, n); o.wantedUntil = o.wanted ? Date.now() + 60_000 : 0; o.conn.send({ t: "wanted", stars: o.wanted }); }
        else return say("Fields: kills deaths npckills money xp hp stars");
        this.wallet(o); this.save(o); say(`${o.name}: ${field} = ${n}`); break;
      }
      case "mute": { const o = byName(a); if (!o || o === p) return say("Usage: /mute <player> [minutes]"); const m = Math.min(1440, Math.max(1, Number(b) || 10)); o.mutedUntil = Date.now() + m * 60_000; o.conn.send({ t: "notice", text: `You were muted for ${m} min.` }); say(`${o.name} muted ${m} min.`); break; }
      case "unmute": { const o = byName(a); if (!o) return say("Player not found."); o.mutedUntil = 0; o.conn.send({ t: "notice", text: "You can chat again." }); say(`${o.name} unmuted.`); break; }
      case "freeze": { const o = byName(a); if (!o) return say("Usage: /freeze <player> [seconds]"); const s = Math.min(300, Math.max(1, Number(b) || 15)); o.rootUntil = Date.now() + s * 1000; o.conn.send({ t: "notice", text: `You were frozen for ${s}s.` }); say(`${o.name} frozen ${s}s.`); break; }
      case "unfreeze": { const o = byName(a); if (!o) return say("Player not found."); o.rootUntil = 0; say(`${o.name} can move.`); break; }
      case "ban": case "jail": case "carcel": {   // /jail <player> [minutes] [reason] ; /ban does the same (the cell instead of a kick)
        const o = byName(a); if (!o || o === p || o.admin) return say(`Usage: /${cmd} <player> [minutes] [reason]  (not admins)`);
        const m = Math.min(JAIL_MAX_MIN, Math.max(1, Math.floor(Number(b) || 60)));
        const reason = args.slice(3).join(" ").replace(/[\u0000-\u001f]/g, "").slice(0, 80);
        if (!this.jail(o, m, reason, p.name)) return say("This map has no jail.");
        say(`${o.name} jailed ${m} min.`); break;
      }
      case "unban": case "unjail": {
        const o = byName(a); const key = (a ?? "").toLowerCase(); this.banned.delete(key);
        if (o) this.release(o, true); else this.jailed.delete(key);
        say(`Released ${a}.`); break;
      }
      case "giveweapon": {
        const o = byName(a) ?? p, id = (byName(a) ? b : a) ?? "";
        if (id === "all") o.weapons = Object.keys(WEAPONS).filter((k) => !WEAPONS[k].hidden); else if (WEAPONS[id] && !WEAPONS[id].hidden) { if (!o.weapons.includes(id)) o.weapons.push(id); } else return say("Usage: /giveweapon [player] <weapon|all>");
        this.arsenal(o); this.save(o); say(`${o.name} now has ${id}.`); break;
      }
      case "title": {                       // /title <player> manager|off : the gold Manager badge in the profile
        const o = byName(a) ?? p, v = ((byName(a) ? b : a) ?? "").toLowerCase();
        if (v !== "manager" && v !== "off") return say("Usage: /title [player] manager|off");
        o.inv.title_manager = v === "manager" ? 1 : 0; this.wallet(o); this.save(o); say(`${o.name}: title ${v === "manager" ? "Manager ON" : "OFF"}.`); break;
      }
      case "event": {                       // /event open <title> | pull | prize <player> <$> | close   (the Events Hall)
        const sub = (a ?? "").toLowerCase(), hall = this.map.doors.find((d) => d.id === "hall_events_in");
        if (sub === "open") {
          const title = args.slice(2).join(" ").replace(/[\u0000-\u001f]/g, "").slice(0, 80) || "Evento";
          this.broadcast({ t: "notice", text: `🎉 EVENTO: ${title} · ¡Ven a la Casa de Eventos! (cerca de la plaza)` }); break;
        }
        if (sub === "pull") {
          if (!hall) return say("There is no Events Hall on this map.");
          let n = 0; for (const o of this.players.values()) { if (o.deadUntil || o.carOf) continue; o.x = hall.to.x + (Math.random() - .5) * 360; o.y = hall.to.y - Math.random() * 120; o.lastMoveAt = Date.now(); o.conn.send({ t: "teleport", x: o.x, y: o.y, dir: "north" }); n++; }
          say(`Pulled ${n} players into the Events Hall.`); break;
        }
        if (sub === "prize") {
          const o = byName(b), n = Number(args[3]);
          if (!o || !Number.isInteger(n) || n < 1 || n > 1_000_000) return say("Usage: /event prize <player> <amount>");
          o.money += n; this.wallet(o, n); this.save(o); this.broadcast({ t: "notice", text: `🏆 ${o.name} gana $${n.toLocaleString("en-US")} en el evento.` }); break;
        }
        if (sub === "close") { this.broadcast({ t: "notice", text: "🎉 El evento ha terminado. ¡Gracias por participar!" }); break; }
        say("Usage: /event open <title> | pull | prize <player> <amount> | close"); break;
      }
      case "stats": {
        const mem = Math.round(process.memoryUsage().rss / 1048576), up = Math.round((Date.now() - this.startedAt) / 60000);
        say(`Players ${this.players.size} · uptime ${Math.floor(up / 60)}h ${up % 60}m · RAM ${mem} MB · fighters ${this.mobs.count()} · cars ${this.cars.cars.size}`); break;
      }
      case "turf": {                        // /turf list | owner <TAG> <zone> | free <zone> | hours <TAG> base|turf <h> | hp <zone> <n> | reset
        const sub = (a ?? "list").toLowerCase();
        if (sub === "list") { for (const l of this.turf.describe()) say(l); break; }
        if (sub === "reset") { this.turf.adminReset(); say("All bases freed."); break; }
        if (sub === "hours") { const g = this.turf.gangByTag(args[2] ?? ""), kind = args[3], h = Number(args[4]); if (!g || (kind !== "base" && kind !== "turf") || !(h >= 0 && h <= 100000)) return say("Usage: /turf hours <TAG> base|turf <hours>"); this.turf.adminHours(g, kind, h); say(`[${g.tag}] ${kind} hours = ${h}.`); break; }
        if (sub === "owner") { const g = this.turf.gangByTag(args[2] ?? ""), z = this.turf.zoneNamed(args.slice(3).join(" ")); if (!g || !z) return say("Usage: /turf owner <TAG> <zone>"); this.turf.adminSetOwner(z, g); say(`${z} → [${g.tag}]`); break; }
        if (sub === "free") { const z = this.turf.zoneNamed(args.slice(2).join(" ")); if (!z) return say("Usage: /turf free <zone>"); this.turf.adminSetOwner(z, null); say(`${z} is free.`); break; }
        if (sub === "hp") { const z = this.turf.zoneNamed(args.slice(3).join(" ")), n = Number(args[2]); if (!z || !Number.isFinite(n)) return say("Usage: /turf hp <1-50> <zone>"); this.turf.adminHealth(z, n); say(`${z} safe: ${this.turf.health(z)} HP.`); break; }
        say("Usage: /turf list|owner|free|hours|hp|reset"); break;
      }
      case "rc": {                          // Remote Control: /rc list | log | pm <player> <text> | say <text>
        const sub = (a ?? "list").toLowerCase();
        if (sub === "list") { p.conn.send(this.rcPlayers()); break; }
        if (sub === "log") { p.conn.send({ t: "rclog", entries: this.rcLog.slice(-120) }); break; }
        if (sub === "pm") {
          const o = byName(b), text = args.slice(3).join(" ").replace(/[\u0000-\u001f]/g, "").slice(0, 120);
          if (!o || !text) return say("Usage: /rc pm <player> <text>");
          o.conn.send({ t: "notice", text: `✉ Admin ${p.name}: ${text}` }); this.rcAdd("pm", `${p.name} → ${o.name}: ${text}`); break;
        }
        if (sub === "say") { const text = args.slice(2).join(" ").replace(/[\u0000-\u001f]/g, "").slice(0, 120); if (text) this.rcAdd("rc", `${p.name}: ${text}`); break; }
        if (sub === "warp") {
          const o = byName(b), x = Number(args[3]), y = Number(args[4]);
          if (!o || !Number.isFinite(x) || !Number.isFinite(y) || x < 0 || y < 0 || x > this.map.width * this.map.tile || y > this.map.height * this.map.tile) return say("Usage: /rc warp <player> <x> <y>");
          const f = free(x, y); if (!f) return say("That spot is blocked.");
          o.x = f.x; o.y = f.y; o.lastMoveAt = Date.now(); o.conn.send({ t: "teleport", x: f.x, y: f.y, dir: o.dir }); say(`${o.name} warped.`); break;
        }
        say("Usage: /rc list|log|pm|say|warp"); break;
      }
      case "players": p.conn.send({ t: "adminplayers", list: [...this.players.values()].map((o) => ({ id: o.id, name: o.name, hp: o.hp, money: o.money, admin: o.admin, guest: !o.userId })) }); break;
      default: say("Use the ADMIN button for the full list of powers.");
    }
  }

  // ------------------------------------------------------------------ map editor (admins only)
  private guard: Set<number> | null = null;
  private onEdit(p: Player, ops: unknown) {
    if (!p.admin) return p.conn.send({ t: "error", code: "forbidden", text: "Only admins can edit the map." });
    this.guard ??= protectedTiles(this.map);
    const applied = applyOps(this.map, this.meta, ops, this.guard);
    if (!applied.length) return;
    this.world = new CollisionWorld(this.map, this.meta); this.siege.sync();
    this.broadcast({ t: "edit", ops: applied.map((a) => a.op), by: p.id });
    this.onMapChanged(this.map);
  }

  private onMapLoad(p: Player, map: unknown) {
    if (!p.admin) return p.conn.send({ t: "error", code: "forbidden", text: "Only admins can load maps." });
    if (!isValidMap(map)) return p.conn.send({ t: "notice", text: "That file is not a valid map." });
    this.map = map;
    ensureHousing(this.map);
    this.guard = null;
    this.world = new CollisionWorld(this.map, this.meta); this.siege.sync();
    this.onMapChanged(this.map);
    this.broadcast({ t: "reload", reason: `${p.name} loaded a new map.` });
  }

  // ------------------------------------------------------------------ player homes
  /** plot index -> owner user id */
  private plotOwner = new Map<number, string>();
  async loadHomes() { for (const h of await this.store.allHomes()) this.plotOwner.set(h.plot, h.id); }

  private applyMapOps(ops: EditOp[], by: string) {
    const applied = applyOps(this.map, this.meta, ops, new Set());      // homes are not subject to the city's protected tiles
    if (!applied.length) return;
    this.world = new CollisionWorld(this.map, this.meta); this.siege.sync();
    for (let i = 0; i < applied.length; i += 1500) this.broadcast({ t: "edit", ops: applied.slice(i, i + 1500).map((a) => a.op), by });
    this.onMapChanged(this.map);
  }
  private homeBuilt(h: HomeInfo) {
    const t = houseType(h.type), s = interiorStyle(h.style); if (!t || !s || !this.map.housing) return false;
    const L = houseLayout(this.map.housing, h.plot, t), at = (x: number, y: number) => this.map.palette[this.map.ground[y * this.map.width + x]];
    return at(L.floor.x0, L.floor.y0) === s.floor && at(L.hx, L.hy) === `wall_in_${s.wall}_t` && this.map.buildings.some((b) => b.id === `home_${h.plot}_${t.id}`);
  }
  private buildHome(h: HomeInfo) {
    const t = houseType(h.type)!, s = interiorStyle(h.style)!;
    this.applyMapOps(buildHomeOps(this.map, this.meta, h.plot, t, s), "home");
  }
  /** take a player into their own house (used when they start a party) */
  enterHomeOf(p: Player) { this.enterHome(p); }
  private enterHome(p: Player, h: HomeInfo | null = p.home, where: "inside" | "yard" = "inside") {
    const t = h && houseType(h.type); if (!h || !t || !this.map.housing) return;
    if (!this.homeBuilt(h)) this.buildHome(h);
    const L = houseLayout(this.map.housing, h.plot, t), T = this.map.tile;
    if (homeAreaAt(this.map, p.x, p.y) < 0) p.homeReturn = { x: p.x, y: p.y, dir: p.dir };
    if (where === "yard") { const f = yardEntry(this.map, h.plot); p.x = f.x; p.y = f.y; p.dir = "south"; }
    else { p.x = (L.gx + 0.5) * T; p.y = (L.bottom - 1) * T + 20; p.dir = "north"; }
    p.lastMoveAt = Date.now();
    p.conn.send({ t: "teleport", x: p.x, y: p.y, dir: p.dir });
  }

  private onHome(p: Player, m: Extract<ClientMsg, { t: "home" }>) {
    if (this.econThrottle(p)) return;
    const say = (text: string) => p.conn.send({ t: "notice", text });
    if (!p.userId) return say("Register an account to own a home.");
    if (p.deadUntil || !this.map.housing) return;
    const type = houseType(m.type), style = interiorStyle(m.style);
    const publish = () => { p.conn.send({ t: "home", home: p.home }); void this.store.setHome(p.userId!, p.home).catch((e) => console.error("setHome", e)); };
    if (m.op === "enter") { if (!p.home) return say("You have no home yet."); return this.enterHome(p); }
    if (m.op === "leave") {                                   // from the phone: straight back to the city
      if (homeAreaAt(this.map, p.x, p.y) < 0 || this.jailOf(p)) return;
      const s = p.homeReturn ?? { ...this.spawnPoint(), dir: "south" as Dir }; p.homeReturn = null;
      p.x = s.x; p.y = s.y; p.dir = s.dir; p.lastMoveAt = Date.now();
      return p.conn.send({ t: "teleport", x: p.x, y: p.y, dir: p.dir });
    }
    if (m.op === "visit") return void this.visitHome(p, m.name).catch((e) => console.error("visit", e));
    if (m.op === "party") return this.parties.start(p);
    if (m.op === "create") {
      if (p.home) return say("You already have a home.");
      if (!type || !style) return;
      let plot = -1;
      for (let i = 0; i < plotCount(this.map.housing); i++) if (!this.plotOwner.has(i)) { plot = i; break; }
      if (plot < 0) return say("All home plots are taken right now.");
      this.plotOwner.set(plot, p.userId);
      p.home = { plot, type: type.id, style: style.id };
      this.buildHome(p.home); publish(); say(`Your ${type.name} is ready. Furnish it from the phone!`);
      return this.enterHome(p);
    }
    if (!p.home) return say("You have no home yet.");
    if (m.op === "style") {
      if (!style || style.id === p.home.style) return;
      p.home = { ...p.home, style: style.id }; this.buildHome(p.home); publish(); return say(`Interior changed to ${style.name}.`);
    }
    if (m.op === "change") {
      if (!type || type.id === p.home.type) return;
      if (p.money < HOME_CHANGE_PRICE) return say(`Changing house costs $${HOME_CHANGE_PRICE}.`);
      p.money -= HOME_CHANGE_PRICE; this.wallet(p);
      p.home = { ...p.home, type: type.id }; this.buildHome(p.home); publish();
      say(`You moved into a ${type.name} (-$${HOME_CHANGE_PRICE}). Furniture that fits was kept.`);
      if (plotAt(this.map, p.x, p.y) === p.home.plot) { const back = p.homeReturn; this.enterHome(p); p.homeReturn = back; }
    }
  }

  /** Visit a friend's home (admins can visit anyone's). */
  private async visitHome(p: Player, name: unknown) {
    const say = (text: string) => p.conn.send({ t: "notice", text });
    if (typeof name !== "string" || !p.userId) return;
    const online = [...this.players.values()].find((o) => o.userId && o.name.toLowerCase() === name.toLowerCase());
    const u = online ? null : await this.store.userByName(name);
    const uid = online?.userId ?? u?.id, home = online ? online.home : u?.home ?? null, shown = online?.name ?? u?.name ?? name;
    if (!uid) return say("No player with that name.");
    if (uid === p.userId) return this.enterHome(p);
    if (!home) return say(`${shown} has no home yet.`);
    const party = this.parties.open(home.plot);                                // a party: everybody is welcome
    if (!p.admin && !party && !(await this.store.friendRows(p.userId)).some((f) => f.ok && (f.a === uid || f.b === uid))) return say(`You can only visit your friends' homes. Add ${shown} as a friend first.`);
    if (p.deadUntil || !this.players.has(p.id)) return;
    this.enterHome(p, home, party ? "inside" : "yard");
    say(party ? `¡Bienvenido a la fiesta de ${shown}! Baila (botón de emociones, abajo los bailes) para ganar XP.` : `Welcome to ${shown}'s home. Use the door to leave.`);
  }

  private onDecor(p: Player, m: Extract<ClientMsg, { t: "decor" }>) {
    if (this.econThrottle(p) && !p.admin) return;
    const h = p.home, t = h && houseType(h.type);
    if (!h || !t || !this.map.housing || p.deadUntil || plotAt(this.map, p.x, p.y) !== h.plot) return;
    if (typeof m.type !== "string" || !FURNITURE_IDS.has(m.type)) return;
    if (m.op === "add") {
      const spot = furnitureSpot(this.map, this.meta, h.plot, t, m.type, m.tx, m.ty);
      if (!spot) return;
      if (furnitureIn(this.map, h.plot).length >= MAX_FURNITURE) return p.conn.send({ t: "notice", text: `Your home is full (${MAX_FURNITURE} pieces).` });
      const price = furniturePrice(m.type);
      if (p.money < price) return p.conn.send({ t: "notice", text: `That costs $${price}.` });
      p.money -= price; this.wallet(p);
      this.applyMapOps([{ k: "obj+", layer: spot.layer, type: m.type, x: spot.x, y: spot.y }], p.id);
    } else if (m.op === "remove") {
      const x = Math.round(Number(m.x)), y = Math.round(Number(m.y));
      if (!furnitureIn(this.map, h.plot).some((o) => o.type === m.type && o.x === x && o.y === y)) return;
      this.applyMapOps([{ k: "obj-", layer: layerFor(this.meta, m.type), type: m.type, x, y }], p.id);
      const back = Math.floor(furniturePrice(m.type) * FURNITURE_REFUND);
      if (back) { p.money += back; this.wallet(p); }
    }
  }

  // ------------------------------------------------------------------ economy
  wallet(p: Player, earned?: number) { p.conn.send({ t: "wallet", money: p.money, inv: p.inv, earned, kills: p.kills }); }

  /** Hats: the cap is sold at the Hat Shop; the PK hats are claimed at PK Rewards with enough knockouts. */
  private onHat(p: Player, op: unknown, id: unknown) {
    if (this.econThrottle(p)) return;
    const say = (text: string) => p.conn.send({ t: "notice", text });
    const hat = typeof id === "string" ? HATS[id] : undefined;
    const near = (kind: string) => this.map.shops?.some((s) => s.kind === kind && Math.hypot(s.x - p.x, s.y - p.y) <= SHOP_RANGE);
    if (op === "wear") {
      if (id === undefined || id === null || id === "") { if (!p.look.hat) return; p.look = { head: p.look.head, body: p.look.body }; }
      else if (!hat || !p.inv[`hat_${hat.id}`] || p.look.hat === hat.id) return;
      else p.look = { ...p.look, hat: hat.id };
      this.broadcastNear(p.x, p.y, { t: "look", id: p.id, look: p.look }); this.save(p); return;
    }
    if (!hat || p.deadUntil) return;
    if (p.inv[`hat_${hat.id}`]) return say("You already own that hat.");
    if (op === "buy") {
      if (!hat.price || !near("hats")) return;
      if (p.money < hat.price) return say(`${hat.name} costs $${hat.price}.`);
      p.money -= hat.price;
    } else if (op === "claim") {
      if (!hat.kills || !near("pk")) return;
      if (p.kills < hat.kills) return say(`You need ${hat.kills.toLocaleString("en-US")} knockouts (you have ${p.kills.toLocaleString("en-US")}).`);
    } else return;
    p.inv[`hat_${hat.id}`] = 1;
    p.look = { ...p.look, hat: hat.id };
    this.wallet(p); this.save(p);
    this.broadcastNear(p.x, p.y, { t: "look", id: p.id, look: p.look });
    say(op === "buy" ? `Bought ${hat.name}!` : `Unlocked ${hat.name}!`);
  }

  private onStatus(p: Player, text: unknown) {
    if (typeof text !== "string" || this.econThrottle(p)) return;
    p.status = filterChat(text.replace(/[\u0000-\u001f]/g, "").trim().slice(0, STATUS_MAX));
    this.save(p);
    p.conn.send({ t: "notice", text: p.status ? "Status updated." : "Status cleared." });
  }
  private nearShop(p: Player, id: unknown) {
    const s = this.map.shops?.find((x) => x.id === id);
    return s && !p.deadUntil && Math.hypot(s.x - p.x, s.y - p.y) <= SHOP_RANGE ? s : null;
  }
  private econThrottle(p: Player) {
    const now = Date.now();
    if (now - p.lastEcon < 150) return true;
    p.lastEcon = now; return false;
  }

  private onCollect(p: Player, id: unknown) {
    const item = typeof id === "number" ? this.pickups.get(id) : undefined;
    if (!item || p.deadUntil || p.picking || this.reservedTrash.has(item.id) || Math.hypot(item.x - p.x, item.y - p.y) > PICKUP_RANGE) return;
    if(p.delivery && p.delivery.until>Date.now()) return p.conn.send({t:"notice",text:"Finish your pizza delivery first."});
    if(p.delivery) p.delivery=null;
    if(Date.now()-p.lastCollect<450) return;
    if((p.inv.trash_bag??0)>=TRASH_CAPACITY) return p.conn.send({t:"notice",text:"Trash bag full! Sell it at the Recycling Depot."});
    if(!p.inv.trash_bag && invCount(p.inv)>=BAG_SLOTS) return p.conn.send({t:"notice",text:"Your backpack is full."});
    p.lastCollect=Date.now();p.cleanup=true;
    const until=Date.now()+650;
    p.picking={id:item.id,until};this.reservedTrash.set(item.id,p.id);
    this.broadcastNear(p.x,p.y,{t:"work",from:p.id,until});
    const timer=setTimeout(()=>{if(p.picking?.id===item.id && p.picking.until===until)this.finishCollection(p);},650);
    this.timers.push(timer);
  }

  /** starting another job (lifeguard): drop the pizza and the trash round */
  stopOtherJobs(p: Player) {
    if (p.delivery) { p.delivery = null; p.conn.send({ t: "job", target: null }); }
    this.cancelCollection(p); p.cleanup = false;
  }
  private cancelCollection(p:Player){
    if(!p.picking)return;
    this.reservedTrash.delete(p.picking.id);p.picking=null;
    this.broadcastNear(p.x,p.y,{t:"work",from:p.id,until:0});
  }

  private finishCollection(p:Player){
    const pending=p.picking;if(!pending || Date.now()<pending.until)return;
    const item=this.pickups.get(pending.id);
    this.cancelCollection(p);
    if(!item || !this.players.has(p.id) || p.deadUntil || p.delivery || Math.hypot(item.x-p.x,item.y-p.y)>PICKUP_RANGE || (p.inv.trash_bag??0)>=TRASH_CAPACITY || (!p.inv.trash_bag && invCount(p.inv)>=BAG_SLOTS))return;
    this.pickups.delete(item.id);
    p.inv.trash_bag=(p.inv.trash_bag??0)+1;
    if(p.userId) advanceContract(p.inv,"cleanup");
    this.addXp(p, 10);
    this.wallet(p);
    this.save(p);
    this.broadcast({ t: "pickup_gone", id: item.id, by: p.id });
    const t = setTimeout(() => this.spawnTrash(), TRASH_RESPAWN_MS);
    this.timers.push(t);
  }

  private sellTrash(p: Player) {
    const depot=recyclingPoint(this.map);
    if(!depot || p.deadUntil || Math.hypot(p.x-depot.x,p.y-depot.y)>100 || this.econThrottle(p)) return;
    const count=Math.max(0,Math.floor(p.inv.trash_bag??0));
    if(!count) return p.conn.send({t:"notice",text:"Collect street trash with your trash picker, then bring it here."});
    delete p.inv.trash_bag;p.cleanup=false;p.money+=count*TRASH_REWARD;
    this.wallet(p,count*TRASH_REWARD);this.save(p);
    p.conn.send({t:"notice",text:`Recycled ${count} bags: +$${count*TRASH_REWARD}`});
  }

  private onBuy(p: Player, shopId: unknown, itemId: unknown, qty: unknown) {
    if (this.econThrottle(p)) return;
    const shop = this.nearShop(p, shopId);
    const def = typeof itemId === "string" ? ITEMS[itemId] : undefined;
    const n = qty === undefined ? 1 : Number(qty);
    if (!shop || !def || !SHOP_STOCK[shop.kind].includes(def.id) || !Number.isInteger(n) || n < 1 || n > 5) return;
    const have = p.inv[def.id] ?? 0;
    if ((def.id.startsWith("pet_") || def.id.startsWith("ride_")) && (have || n > 1)) return p.conn.send({ t: "notice", text: `Ya tienes ${def.name}.` });
    if (have + n > MAX_STACK) return p.conn.send({ t: "notice", text: `You can carry at most ${MAX_STACK} ${def.name}.` });
    if (!have && invCount(p.inv) >= BAG_SLOTS) return p.conn.send({ t: "notice", text: "Your backpack is full." });
    const cost = def.price * n;
    if (p.money < cost) return p.conn.send({ t: "notice", text: `Not enough money: ${def.name} costs $${cost}.` });
    p.money -= cost;
    p.inv[def.id] = have + n;
    this.wallet(p);
    p.conn.send({ t: "notice", text: `Bought ${n} ${def.name} for $${cost}.` });
  }

  private onOutfit(p: Player, shopId: unknown, look: unknown) {
    if (this.econThrottle(p)) return;
    const shop = this.nearShop(p, shopId);
    const l = (look ?? {}) as Partial<Appearance>;
    const free = shopId === "self";                       // editing your own look from the profile is free
    if ((!free && (!shop || shop.kind !== "clothes")) || typeof l.head !== "string" || typeof l.body !== "string"
      || !this.looks.head.includes(l.head) || !this.looks.body.includes(l.body)) return;
    if (l.head === p.look.head && l.body === p.look.body && (!free || !("hat" in l) || l.hat === p.look.hat)) return;
    const owned = l.body === "default" || (p.inv[`outfit_${l.body}`] ?? 0) > 0, headOk = headOwned(p.inv, l.head);
    if (free && (!owned || !headOk) && !p.admin) return p.conn.send({ t: "notice", text: "Buy this look at the Clothing Store first." });
    const cost = (owned ? 0 : OUTFIT_PRICE) + (headOk ? 0 : HEAD_PRICE);
    if (!free && p.money < cost) return p.conn.send({ t: "notice", text: `That look costs $${cost}.` });
    if (!free) { p.money -= cost; if (!owned) p.inv[`outfit_${l.body}`] = 1; }
    if (!headOk) p.inv[`head_${l.head}`] = 1;
    const hat = free && "hat" in l ? (typeof l.hat === "string" && p.inv[`hat_${l.hat}`] ? l.hat : undefined) : p.look.hat;
    p.look = hat ? { head: l.head, body: l.body, hat } : { head: l.head, body: l.body };
    this.wallet(p); this.save(p);
    this.broadcastNear(p.x, p.y, { t: "look", id: p.id, look: p.look });
    p.conn.send({ t: "notice", text: free ? "Look updated!" : `New look!${cost ? ` (-$${cost})` : ""}` });
  }

  private onUse(p: Player, itemId: unknown) {
    if (this.econThrottle(p)) return;
    const def = typeof itemId === "string" ? ITEMS[itemId] : undefined;
    if (def && def.id.startsWith("pet_") && p.inv[def.id] > 0) {             // pets are not used up: they come along / go home
      const id = def.id.slice(4);
      p.pet = p.pet === id ? undefined : id; if (p.userId) p.inv.pet_out = PETS.findIndex((q) => q.id === p.pet) + 1;
      return p.conn.send({ t: "notice", text: p.pet ? `${def.name} te acompaña.` : `${def.name} se ha ido a casa.` });
    }
    if (def && def.id === "petfood" && p.inv.petfood > 0) return this.petCare.feed(p);
    if (def && def.id.startsWith("ride_") && p.inv[def.id] > 0) {           // skateboard / bike: get on, get off (not used up)
      const id = def.id.slice(5);
      if (p.ride !== id && (inRoom(this.map, p.x, p.y) || this.world.isWater(p.x, p.y))) return p.conn.send({ t: "notice", text: "Aquí no puedes montar: sal a la calle." });
      p.ride = p.ride === id ? undefined : id; if (p.userId) p.inv.ride_out = RIDES.findIndex((q) => q.id === p.ride) + 1;
      return p.conn.send({ t: "notice", text: p.ride ? `¡Montado en ${def.name}!` : `Te bajas de ${def.name}.` });
    }
    if (!def || !def.heal || !(p.inv[def.id] > 0) || p.deadUntil) return;
    if (def.heal && p.hp >= MAX_HP) return p.conn.send({ t: "notice", text: "You are already at full health." });
    p.inv[def.id]--;
    if (!p.inv[def.id]) delete p.inv[def.id];
    if (def.heal) p.hp = Math.min(MAX_HP, p.hp + def.heal);
    this.wallet(p);
    p.conn.send({ t: "hp", hp: p.hp });
  }

  private onJob(p: Player, shopId: unknown) {
    const shop = this.nearShop(p, shopId);
    if (!shop || shop.kind !== "food" || p.deadUntil) return;
    if (p.delivery && p.delivery.until > Date.now()) return p.conn.send({ t: "notice", text: "Finish your current delivery first." });
    if (this.lifeguard.shifts.has(p.id)) return p.conn.send({ t: "notice", text: "Termina antes tu turno de socorrista (en la torre de la playa)." });
    const homes = this.map.doors.filter((d) => d.id.startsWith("door_") && (d.label === "House" || d.label === "Apartments"));
    const cands = homes.filter((d) => Math.hypot(d.rect.x - p.x, d.rect.y - p.y) > 600);
    const d = (cands.length ? cands : homes)[Math.floor(Math.random() * (cands.length || homes.length))];
    if (!d) return;
    const x = d.rect.x + d.rect.w / 2, y = d.rect.y + d.rect.h;
    // distance from the restaurant's front door, in tiles
    const front = this.map.doors.find((e) => e.label === shop.title && e.id.startsWith("door_"));
    const fx = front ? front.rect.x : p.x, fy = front ? front.rect.y : p.y;
    const tiles = Math.hypot(x - fx, y - fy) / this.map.tile;
    const reward = Math.round(DELIVERY_BASE + tiles * DELIVERY_PER_TILE);
    const now = Date.now();
    this.cancelCollection(p);p.cleanup=false;
    p.delivery = { x, y, label: "Pizza delivery", until: now + DELIVERY_TIME_MS, started: now,
      minMs: (tiles * this.map.tile / RUN_SPEED) * 1000 * 0.6, reward };
    p.conn.send({ t: "job", target: { x, y, label: "Deliver the pizza" }, until: p.delivery.until, reward });
  }

  // ------------------------------------------------------------------ trading swords between players
  private trades = new Map<number, { id: number; from: string; to: string; give: string; askWeapon?: string; askMoney: number; until: number }>();
  private tradeSeq = 1;
  private tradeGone(t: { id: number; from: string; to: string }, reason: string) {
    this.trades.delete(t.id);
    for (const pid of [t.from, t.to]) this.players.get(pid)?.conn.send({ t: "trade", ev: "gone", id: t.id, reason });
  }
  private expireTrades() { const now = Date.now(); for (const t of [...this.trades.values()]) if (t.until <= now) this.tradeGone(t, "La oferta caducó."); }
  /** why this trade cannot happen right now (null = fine); checked again when the offer is accepted */
  private tradeProblem(seller: Player, buyer: Player, t: { give: string; askWeapon?: string; askMoney: number }): string | null {
    if (!WEAPONS[t.give]?.tradable || (t.askWeapon && !WEAPONS[t.askWeapon]?.tradable)) return "Solo se pueden intercambiar espadas.";
    if (!seller.weapons.includes(t.give)) return `${seller.name} ya no tiene esa espada.`;
    if (buyer.weapons.includes(t.give)) return `${buyer.name} ya tiene esa espada.`;
    if (t.askWeapon) {
      if (!buyer.weapons.includes(t.askWeapon)) return `${buyer.name} no tiene la espada que se pide a cambio.`;
      if (seller.weapons.includes(t.askWeapon)) return `${seller.name} ya tiene la espada que pide a cambio.`;
    }
    if (buyer.money < t.askMoney) return `${buyer.name} no tiene $${t.askMoney.toLocaleString("en-US")}.`;
    if (seller.id === buyer.id) return "No puedes tradear contigo.";
    if (Date.now() < seller.deadUntil || Date.now() < buyer.deadUntil) return "Alguien está inconsciente.";
    if (Math.hypot(seller.x - buyer.x, seller.y - buyer.y) > TRADE_RANGE || homeAreaAt(this.map, seller.x, seller.y) !== homeAreaAt(this.map, buyer.x, buyer.y)) return "Estáis demasiado lejos.";
    return null;
  }
  /** move one sword from `a` to `b`; a limited edition keeps its serial number with the sword */
  private moveSword(a: Player, b: Player, id: string) {
    a.weapons = a.weapons.filter((w) => w !== id); b.weapons.push(id);
    if (a.equipped === id) a.equipped = DEFAULT_WEAPON;
    if (a.back === id) a.back = "";
    const key = `serial_${id}`;
    if (a.inv[key]) { b.inv[key] = a.inv[key]; a.inv[key] = 0; }
  }
  private onTrade(p: Player, m: Extract<ClientMsg, { t: "trade" }>) {
    const say = (text: string) => p.conn.send({ t: "notice", text });
    if (m.op === "offer") {
      const to = this.players.get(String(m.to ?? "")), give = String(m.give ?? ""), askWeapon = m.askWeapon ? String(m.askWeapon) : undefined;
      const askMoney = Math.floor(Number(m.askMoney ?? 0));
      if (!to || to === p) return say("Jugador no encontrado.");
      if (!Number.isFinite(askMoney) || askMoney < 0 || askMoney > TRADE_MAX_MONEY) return say("Precio no válido.");
      const t = { give, askWeapon, askMoney };
      // the buyer's money is only checked when they accept, so the price may be above what they carry; everything else must hold now
      const problem = this.tradeProblem(p, to, { ...t, askMoney: 0 }); if (problem) return say(problem);
      for (const o of [...this.trades.values()]) if (o.from === p.id) this.tradeGone(o, "Cancelaste la oferta anterior.");
      if ([...this.trades.values()].some((o) => o.to === to.id)) return say(`${to.name} está atendiendo otra oferta.`);
      const trade = { id: this.tradeSeq++, from: p.id, to: to.id, give, askWeapon, askMoney, until: Date.now() + TRADE_TTL_MS };
      this.trades.set(trade.id, trade);
      const serial = p.inv[`serial_${give}`] || undefined;
      to.conn.send({ t: "trade", ev: "incoming", id: trade.id, fromName: p.name, give, askWeapon, askMoney, serial });
      p.conn.send({ t: "trade", ev: "sent", id: trade.id, toName: to.name, give, askWeapon, askMoney });
      return;
    }
    const t = this.trades.get(Number(m.id));
    if (!t) return;
    if (m.op === "cancel") { if (t.from === p.id) this.tradeGone(t, "Oferta cancelada."); return; }
    if (m.op === "decline") { if (t.to === p.id) this.tradeGone(t, `${p.name} rechazó la oferta.`); return; }
    if (m.op !== "accept" || t.to !== p.id) return;
    const seller = this.players.get(t.from);
    if (!seller) return this.tradeGone(t, "El otro jugador se fue.");
    const problem = this.tradeProblem(seller, p, t);
    if (problem) { this.tradeGone(t, problem); return; }
    // everything checked: the swap happens in one step (nothing awaits in between)
    const serial = seller.inv[`serial_${t.give}`] || undefined;
    this.moveSword(seller, p, t.give);
    if (t.askWeapon) this.moveSword(p, seller, t.askWeapon);
    p.money -= t.askMoney; seller.money += t.askMoney;
    this.trades.delete(t.id);
    for (const me of [seller, p]) {
      me.conn.send({ t: "trade", ev: "done", id: t.id, fromName: seller.name, toName: p.name, give: t.give, askWeapon: t.askWeapon, askMoney: t.askMoney, serial });
      this.arsenal(me); this.wallet(me, me === seller ? t.askMoney : undefined); this.save(me);
    }
    this.rcAdd("trade", `${seller.name} → ${p.name}: ${WEAPONS[t.give].name}${serial ? ` #${serial}` : ""}${t.askWeapon ? ` ⇄ ${WEAPONS[t.askWeapon].name}` : ""}${t.askMoney ? ` por $${t.askMoney}` : ""}`);
  }

  /** the first-steps reward: once per registered account, after buying a first weapon */
  private onTutorial(p: Player) {
    const say = (text: string) => p.conn.send({ t: "notice", text });
    if (!p.userId) return say("Regístrate para cobrar la recompensa del tutorial.");
    if (p.inv.tutorial_done) return say("Ya cobraste la recompensa del tutorial.");
    if (!p.weapons.some((w) => !START_WEAPONS.includes(w))) return say("Compra tu primera arma para cobrar la recompensa.");
    p.inv.tutorial_done = 1; p.money += TUTORIAL_REWARD; this.wallet(p, TUTORIAL_REWARD); this.save(p);
    say(`¡Tutorial completado! +$${TUTORIAL_REWARD}`);
  }

  private expireDeliveries(){
    for(const p of this.players.values()) if(p.delivery && p.delivery.until<=Date.now()){
      p.delivery=null;p.conn.send({t:"job",target:null});p.conn.send({t:"notice",text:"The pizza got cold. Return to a restaurant for a new delivery."});
    }
  }

  private onDeliver(p: Player) {
    const d = p.delivery;
    if (!d || p.deadUntil) return;
    const now = Date.now();
    if (now > d.until) { p.delivery = null; p.conn.send({ t: "job", target: null }); return p.conn.send({ t: "notice", text: "Too late! The pizza got cold." }); }
    if (Math.hypot(d.x - p.x, d.y - p.y) > DELIVERY_RANGE) return;
    if (now - d.started < d.minMs) return p.conn.send({ t: "notice", text: "That was suspiciously fast..." });
    p.delivery = null;
    if(p.userId) advanceContract(p.inv,"courier");
    this.addXp(p, 15);
    p.money += d.reward;
    this.wallet(p, d.reward);
    p.conn.send({ t: "job", target: null });
    p.conn.send({ t: "notice", text: `Delivered! +$${d.reward}` });
  }

  private djAt = new Map<string, number>();
  /** at a DJ booth: drop the beat (lights flash and confetti for everybody around), once every DJ_COOLDOWN_MS per booth */
  /** open a hidden chest: you must be standing on it, each one only once per account */
  private onTreasure(p: Player, i: unknown) {
    if (this.econThrottle(p) || !Number.isInteger(i) || p.deadUntil) return;
    const n = i as number, spot = treasureSpots(this.map, this.meta)[n];
    if (!spot || p.inv[treasureKey(n)] || Math.hypot(spot.x - p.x, spot.y - p.y) > TREASURE_RANGE) return;
    p.inv[treasureKey(n)] = 1; this.weekly.add(p, "chests");
    const found = treasuresFound(p.inv), all = found >= TREASURE_COUNT;
    const reward = TREASURE_REWARD + (found % 5 === 0 ? TREASURE_BONUS : 0) + (all ? TREASURE_ALL_REWARD : 0);
    if (all) p.inv[EXPLORER_MEDAL] = 1;
    p.money += reward; this.wallet(p, reward); this.addXp(p, TREASURE_XP); this.save(p);
    p.conn.send({ t: "treasure", i: n, x: spot.x, y: spot.y, found, reward, medal: all || undefined });
    if (all) this.broadcast({ t: "notice", text: `${p.name} ha encontrado los ${TREASURE_COUNT} tesoros escondidos y gana la medalla de Explorador.` });
  }
  private onDjDrop(p: Player) {
    const b = boothNear(this.map, p.x, p.y); if (!b || p.deadUntil) return;
    const key = `${b.x},${b.y}`, now = Date.now();
    if (now < (this.djAt.get(key) ?? 0)) return p.conn.send({ t: "notice", text: `La pista necesita respirar: espera ${Math.ceil(((this.djAt.get(key) ?? 0) - now) / 1000)} s.` });
    this.djAt.set(key, now + DJ_COOLDOWN_MS);
    p.inv.dj_drops = (p.inv.dj_drops ?? 0) + 1; this.save(p);
    this.broadcastNear(b.x, b.y, { t: "djdrop", x: b.x, y: b.y, by: p.name });
  }
  private onEmote(p: Player, e: unknown) {
    const now = Date.now();
    if (!Number.isInteger(e) || (e as number) < 0 || (e as number) >= EMOTES.length || now - p.lastEmote < 700) return;
    p.lastEmote = now;
    this.broadcastNear(p.x, p.y, { t: "emote", from: p.id, e: e as number });
  }

  private async onProfile(viewer: Player, id: unknown) {
    if (typeof id !== "string") return;
    const target = this.players.get(id);
    // Only the player's own profile and nearby visible players may be requested.
    if (!target || (target !== viewer && Math.hypot(target.x - viewer.x, target.y - viewer.y) > VIEW_RADIUS)) return;
    try {
      const registered = target.userId ? await this.store.userById(target.userId) : null;
      if (!this.players.has(viewer.id) || !this.players.has(target.id)) return;
      viewer.conn.send({ t: "profile", profile: {
        id: target.id, name: target.name, look: target.look, tag: target.tag, online: true, admin: target.admin, title: target.inv.title_manager ? "Manager" : target.inv[EXPLORER_MEDAL] ? "Explorador" : undefined,
        kills: target.kills, deaths: target.deaths, playSeconds: target.timePlayed(),
        level: levelOfInv(target.inv), joined: registered?.created ?? target.joined, guest: !target.userId, status: target.status, npcKills: target.npcKills,
        hp: target.hp, maxHp: MAX_HP, weapon: target.equipped,
        ...(target === viewer ? { money: target.money } : {}),
      } });
    } catch (e) { console.error("profile", e); }
  }

  // ------------------------------------------------------------------ weapons
  private ammoOf(p: Player, id: string) { return p.ammo[id] ?? WEAPONS[id]?.magazine ?? 0; }
  /** the weapon whose stats, magazine and bullets count right now */
  private cur(p: Player) { return WEAPONS[p.shown()] ?? WEAPONS[DEFAULT_WEAPON]; }
  /** NOCTURNA: put everything back (switching weapon, dying, driving): rifle, no silencer, standing */
  private nocReset(p: Player) {
    const n = p.noc; if (!n.pistols && !n.silent && !n.prone && !n.biteUntil) return;
    n.pistols = n.silent = n.prone = false; n.biteUntil = 0; this.nocSync(p);
  }
  private nocSync(p: Player) {
    this.broadcastNear(p.x, p.y, { t: "noc", from: p.id, pistols: p.noc.pistols, silent: p.noc.silent, prone: p.noc.prone, bite: p.noc.biteUntil > Date.now() });
  }
  /** a silenced shot is only heard and seen by those who are close */
  private broadcastWithin(x: number, y: number, r: number, m: ServerMsg) {
    const space = homeAreaAt(this.map, x, y);
    for (const q of this.players.values()) if (Math.hypot(q.x - x, q.y - y) < r && homeAreaAt(this.map, q.x, q.y) === space) q.conn.send(m);
  }

  arsenal(p: Player) {
    const left: Record<string, number> = {}, serial: Record<string, number> = {};
    for (const w of Object.values(WEAPONS)) if (w.limited) { left[w.id] = Math.max(0, w.limited - (this.limitedSold[w.id] ?? 0)); if (p.inv[`serial_${w.id}`]) serial[w.id] = p.inv[`serial_${w.id}`]; }
    p.conn.send({ t: "arsenal", owned: p.weapons, equipped: p.equipped, ammo: this.ammoOf(p, this.cur(p).id), reloadUntil: p.reloadUntil, left, serial });
  }

  private onWeapon(p: Player, op: string, id: unknown) {
    if (p.deadUntil) return;
    if (op === "reload") {
      const cur = this.cur(p);
      if (!cur || cur.kind !== "gun" || this.ammoOf(p, cur.id) >= cur.magazine || p.reloadUntil) return;
      p.reloadUntil = Date.now() + cur.reload;
      this.arsenal(p);
      setTimeout(() => {
        if (!this.players.has(p.id) || p.shown() !== cur.id || !p.reloadUntil) return;
        p.ammo[cur.id] = cur.magazine; p.reloadUntil = 0; this.arsenal(p);
      }, cur.reload);
      return;
    }
    if (op === "back") { p.back = typeof id === "string" && id !== "fists" && p.weapons.includes(id) ? id : ""; return; }
    const w = typeof id === "string" ? WEAPONS[id] : undefined;
    if (!w || w.hidden) return;
    if (op === "buy") {
      const kind = w.shop ?? "weapons";
      const shop = this.map.shops?.find((s) => s.kind === kind && Math.hypot(s.x - p.x, s.y - p.y) <= SHOP_RANGE);
      if (!shop || p.deadUntil) return p.conn.send({ t: "notice", text: kind === "armory" ? "That gun is sold at the Armory (Southside, across the bridge)." : "Weapons are sold at the Gun Shop." });
      if (p.weapons.includes(w.id)) return;
      if (w.limited && (this.limitedSold[w.id] ?? 0) >= w.limited) { p.conn.send({ t: "notice", text: `${w.name}: SOLD OUT. All ${w.limited} copies are taken.` }); this.arsenal(p); return; }
      if (p.money < w.price) return p.conn.send({ t: "notice", text: `You need $${w.price.toLocaleString("en-US")} for the ${w.name}.` });
      p.money -= w.price; p.weapons.push(w.id);
      if (w.limited) {                                       // limited edition: numbered copy, counted for everybody and saved
        const n = (this.limitedSold[w.id] ?? 0) + 1; this.limitedSold[w.id] = n; p.inv[`serial_${w.id}`] = n;
        void this.store.saveKv("limited", this.limitedSold).catch((e) => console.error("save limited", e));
        this.broadcast({ t: "notice", text: `${p.name} bought ${w.name} #${n} of ${w.limited}!` });
      }
      this.wallet(p); this.arsenal(p); this.save(p);
    } else if (op === "equip" && p.weapons.includes(w.id) ) {
      this.cancelCollection(p);p.cleanup=false;
      if (p.equipped !== w.id) this.nocReset(p);
      p.equipped = w.id; p.reloadUntil = 0;        // switching cancels a reload; each gun keeps its own ammo
      this.arsenal(p); this.save(p);
    }
  }

  private onAttack(p: Player, dir?: Dir) {
    if (dir !== undefined && !DIRS.includes(dir)) return;
    const now = Date.now();
    const w = this.cur(p);
    if(p.delivery && p.delivery.until<=now) p.delivery=null;
    if (p.delivery || p.cleanup) return;
    if (p.dashLeft > 0 && now < p.dashUntil && w.id === "eclipse" && !p.deadUntil && p.anim !== "sit" && !this.cars.role(p) && !this.world.isWater(p.x, p.y)) { this.doDash(p, dir ?? p.dir, now); return; }
    const charged = p.abilityActive && now < p.abilityUntil && this.hasOvercharge(w);          // Sobrecarga: faster, piercing, free ammo
    if (p.deadUntil || p.anim === "sit" || now - p.lastPunch < (charged ? w.cooldown * 0.55 : w.id === "nocturna" && p.noc.prone ? NOC_PRONE_CD : w.cooldown) || p.reloadUntil) return;
    if (this.world.isWater(p.x, p.y)) return;          // no fighting while swimming
    if (w.kind === "gun" && !charged && this.ammoOf(p, w.id) <= 0) { this.onWeapon(p, "reload", undefined); return; }
    if (dir) p.dir = dir;
    p.lastPunch = now;
    if (!this.cars.role(p)) { p.rootUntil = now + rootMs(w.id) * aimRoot(p.inv); p.plantFactor = plantFactor(w.id); }
    if (this.inSafeZone(p.x, p.y)) { p.conn.send({ t: "notice", text: "Combat is disabled in safe zones." }); return; }
    const freeShot = w.id === "nocturna" && p.noc.prone && (++p.noc.shots % 3 !== 0);   // lying down: only every third shot spends a bullet
    if (w.kind === "gun" && !p.infAmmo && !charged && !freeShot) { p.ammo[w.id] = this.ammoOf(p, w.id) - 1; this.arsenal(p); }
    const fx = p.dir === "west" ? -1 : p.dir === "east" ? 1 : 0;
    const fy = p.dir === "north" ? -1 : p.dir === "south" ? 1 : 0;
    const safeHits = new Set<string>();
    // NOCTURNA: silencer, lying down and the armed blood bite change the bullet (the rifle only)
    const rifle = w.id === "nocturna", silent = (rifle || w.id === "nocturna_fangs") && p.noc.silent;
    const bite = rifle && p.noc.biteUntil > now; if (rifle && p.noc.biteUntil) p.noc.biteUntil = 0;
    const lying = rifle && p.noc.prone;
    const noc: { range?: number; dmg?: number; pierce?: boolean; bite?: boolean } = { bite };
    if (silent || lying || bite) {
      noc.dmg = w.damage * (silent ? .9 : 1) * (lying ? NOC_PRONE_DMG : 1) * (bite ? 1.4 : 1);
      noc.range = w.range * (silent ? .9 : 1) * (lying ? 1.25 : 1); noc.pierce = lying;
    }
    if (bite) this.nocSync(p);
    if (w.kind === "gun") {
      const count = w.pellets ?? 1;
      for (let pellet = 0; pellet < count; pellet++) {
        const angle = Math.atan2(fy, fx) + (count > 1 ? (pellet / (count - 1) - .5) * (w.spread ?? 0) : 0);
        const dx = Math.cos(angle), dy = Math.sin(angle), id = this.bulletSeq++;
        let reach = w.range;
        if (w.blastRadius) {
          let landing=0;
          for(let d=8;d<reach+8;d+=8){
            const dist=Math.min(d,reach),x=p.x+dx*dist,y=p.y+dy*dist;
            if(this.world.lobBlocked(x,y,this.map)||this.inSafeZone(x,y))break;
            if(!this.world.playerBlocked(x,y))landing=dist;
          }
          reach=landing;
        }
        const endX = p.x + dx*reach, endY = p.y + dy*reach;
        this.bullets.set(id,{safeHits,from:p.id,weapon:w.id,x:w.blastRadius ? endX : p.x,y:w.blastRadius ? endY : p.y,fx:dx,fy:dy,traveled:0,landAt:w.blastRadius ? now + (w.flightMs ?? 850) : undefined,pierce:charged||noc.pierce||undefined,hit:charged||noc.pierce?new Set<object>():undefined,mult:charged?1.3:undefined,range:noc.range,dmg:noc.dmg,nochain:noc.pierce||undefined,bite:noc.bite||undefined});
        { const sw: ServerMsg = {t:"swing",projectile:id,pellet,flightMs:w.flightMs,from:p.id,weapon:w.id,x:p.x,y:p.y,dir:p.dir,endX,endY,silent:silent||undefined,bite:bite||undefined}; if (silent) this.broadcastWithin(p.x,p.y,260,sw); else this.broadcastNear(p.x,p.y,sw); }
      }
      return;
    }
    let best: Player | null = null, bestD = Infinity;
    for (const o of this.players.values()) {
      if (o === p || o.deadUntil || this.inSafeZone(o.x, o.y)) continue;
      const dx = o.x - p.x, dy = o.y - p.y;
      const forward = dx * fx + dy * fy;
      const lateral = Math.abs(dx * fy - dy * fx);
      const d = Math.hypot(dx, dy);
      if (d > w.range || forward < 0 || lateral > w.tolerance) continue;
      if (d < bestD) { best = o; bestD = d; }
    }
    const mh = this.mobs.pick(p, fx, fy, w.range, w.tolerance);
    // Sweep melee toward the safe; walls and nearer opponents still intercept the attack.
    for(let d=0;d<=Math.min(w.range,bestD,mh?.d??Infinity);d+=4){
      const x=p.x+fx*d,y=p.y+fy*d, zone=this.turf.at(x,y), gate=this.siege.at(x,y);
      if(gate){this.siege.hit(gate,p,w.id,safeHits);this.broadcastNear(p.x,p.y,{t:'swing',from:p.id,weapon:w.id,x:p.x,y:p.y,dir:p.dir,endX:x,endY:y});return;}
      if(zone){this.turf.hit(zone,p,safeHits);this.broadcastNear(p.x,p.y,{t:'swing',from:p.id,weapon:w.id,x:p.x,y:p.y,dir:p.dir,endX:x,endY:y});return;}
      if(d>0&&this.world.playerBlocked(x,y))break;
    }
    // everybody near sees the attack, hit or miss; the end point is where the shot stops
    const reach = w.range, useMob = !!mh && (!best || mh.d < bestD);
    this.broadcastNear(p.x, p.y, { t: "swing", from: p.id, weapon: w.id, x: p.x, y: p.y, dir: p.dir,
      endX: useMob ? mh!.mob.x : best?.x ?? p.x + fx * reach, endY: useMob ? mh!.mob.y : best?.y ?? p.y + fy * reach });
    if (useMob) { const md = w.id === "shotgun" ? Math.max(12, Math.round(w.damage * (1 - mh!.d / (w.range * 1.4)))) : w.damage; this.mobs.damage(p, mh!.mob, md); this.drain(p, w.id, md, mh!.mob); return; }
    if (!best) return;
    if (best.god) return;                                   // admin god mode
    const dmg = this.dmgTo(p, best, w.id === "shotgun" ? Math.max(12, Math.round(w.damage * (1 - bestD / (w.range * 1.4)))) : w.damage, false);
    best.hp = Math.max(0, best.hp - dmg);
    // knockback, validated against collision
    const kb = this.world.move(best.x, best.y, fx * 14, fy * 14);
    best.x = kb.x; best.y = kb.y; best.lastMoveAt = Date.now();
    best.conn.send({ t: "correct", x: best.x, y: best.y, seq: -1 });
    this.broadcastNear(best.x, best.y, { t: "hit", target: best.id, from: p.id, dmg, hp: best.hp });
    this.drain(p, w.id, dmg, best);
    if (best.hp <= 0) { p.kills++; this.addWanted(p); this.addXp(p, 40); this.kill(best); }
  }

  /** Small swept steps prevent bullets tunnelling through players or walls. */
  private tickBullets() {
    for (const [id,b] of this.bullets) {
      const shooter=this.players.get(b.from), w=WEAPONS[b.weapon];
      if (!shooter) { this.bullets.delete(id); continue; }
      if (b.landAt) {
        if (Date.now() >= b.landAt) { this.bullets.delete(id); this.explode(id, b, shooter); }
        continue;
      }
      for(let step=0;step<4;step++) {
        const range=b.range ?? w.range, stepDistance=(b.speed ?? w.projectileSpeed ?? 650)*.025/4;
        b.x+=b.fx*stepDistance; b.y+=b.fy*stepDistance; b.traveled+=stepDistance;
        const gate=this.siege.at(b.x,b.y);
        if(gate && b.traveled<=w.range)this.siege.hit(gate,shooter,w.id,b.safeHits);
        const safe=this.turf.at(b.x,b.y);
        if(safe && b.traveled<=range && !this.inSafeZone(b.x,b.y))this.turf.hit(safe,shooter,b.safeHits);
        let stop=!!gate || !!safe || this.world.playerBlocked(b.x,b.y) || this.inSafeZone(b.x,b.y) || b.traveled>=range;
        const mob = stop ? null : this.mobs.at(b.x, b.y);
        const raw = (b.dmg ?? Math.ceil(w.damage / (w.pellets ?? 1))) * (b.mult ?? 1);
        if (mob && !b.hit?.has(mob)) {
          if(w.element==="fire")this.burning.ignite(shooter,"mob",mob.id);
          const md = Math.round(raw * aimDamage(shooter.inv)); this.mobs.damage(shooter, mob, md); this.drain(shooter, w.id, md, mob);
          if (b.bite) this.biteHeal(shooter, md, mob);
          if (b.pierce) { b.hit!.add(mob); if (!b.wave && !b.nochain) this.chain(shooter, mob.x, mob.y, b.hit!, w.id, raw); } else stop = true;
        }
        if(!stop) for(const target of this.players.values()) {
          if(target===shooter || target.god || target.deadUntil || this.inSafeZone(target.x,target.y)) continue;
          if(Math.hypot(target.x-b.x,target.y-b.y)>(b.wave?30:14) || b.hit?.has(target)) continue;
          const dmg=this.dmgTo(shooter,target,Math.round(raw),true);
          if(w.element==="fire")this.burning.ignite(shooter,"player",target.id);
          target.hp=Math.max(0,target.hp-dmg);
          this.broadcastNear(target.x,target.y,{t:"hit",target:target.id,from:shooter.id,dmg,hp:target.hp});
          this.drain(shooter,w.id,dmg,target);
          if(b.bite)this.biteHeal(shooter,dmg,target);
          if(target.hp<=0){shooter.kills++;this.addWanted(shooter);this.addXp(shooter,40);this.kill(target);}
          if (b.pierce) { b.hit!.add(target); if (!b.wave && !b.nochain) this.chain(shooter, target.x, target.y, b.hit!, w.id, raw); continue; }
          stop=true; break;
        }
        if(stop){this.bullets.delete(id);this.broadcast({t:"impact",id,x:b.x,y:b.y,weapon:b.weapon});break;}
      }
    }
  }

  // ---------------------------------------------------------------- weapon abilities (Sobrecarga)
  /** nearest valid victims around a point: alive, not in a safe zone, no wall in between */
  private zapTargets(shooter: Player, x: number, y: number, radius: number, skip: Set<object>) {
    const out: { o: Player | NonNullable<ReturnType<MobWorld["at"]>>; x: number; y: number; d: number }[] = [];
    const clear = (tx: number, ty: number) => {
      const d = Math.hypot(tx - x, ty - y), steps = Math.max(1, Math.ceil(d / 8));
      for (let j = 1; j < steps; j++) if (this.world.playerBlocked(x + (tx - x) * j / steps, y + (ty - y) * j / steps)) return false;
      return true;
    };
    for (const t of this.players.values()) {
      if (t === shooter || skip.has(t) || t.god || t.deadUntil || this.inSafeZone(t.x, t.y)) continue;
      const d = Math.hypot(t.x - x, t.y - y); if (d <= radius && clear(t.x, t.y)) out.push({ o: t, x: t.x, y: t.y, d });
    }
    for (const m of this.mobs.mobs.values()) {
      if (m.deadUntil || skip.has(m) || this.inSafeZone(m.x, m.y)) continue;
      const d = Math.hypot(m.x - x, m.y - y); if (d <= radius && clear(m.x, m.y)) out.push({ o: m, x: m.x, y: m.y, d });
    }
    return out.sort((a, b) => a.d - b.d);
  }
  private zapHit(shooter: Player, o: Player | NonNullable<ReturnType<MobWorld["at"]>>, raw: number) {
    if (o instanceof Player) {
      const dmg = this.dmgTo(shooter, o, Math.max(1, Math.round(raw)), true);
      o.hp = Math.max(0, o.hp - dmg);
      this.broadcastNear(o.x, o.y, { t: "hit", target: o.id, from: shooter.id, dmg, hp: o.hp });
      this.drain(shooter, shooter.equipped, dmg, o);
      if (o.hp <= 0) { shooter.kills++; this.addWanted(shooter); this.addXp(shooter, 40); this.kill(o); }
    } else { const md = Math.max(1, Math.round(raw * aimDamage(shooter.inv))); this.mobs.damage(shooter, o, md); this.drain(shooter, shooter.equipped, md, o); }
  }
  /** lifesteal weapons (ECLIPSE curse, TEMPESTAD blue drain): part of the damage heals the attacker; everybody nearby sees it */
  private drain(p: Player, weapon: string, dealt: number, v: { x: number; y: number; curseUntil?: number; id?: number | string }) {
    const def = WEAPONS[weapon], k = def?.lifesteal; if (!k || dealt <= 0 || p.deadUntil) return;
    const now = Date.now();
    if (def.curse) {                                                  // curse: purple flames on the victim and a slow walk
      if ((v.curseUntil ?? 0) - now < 1500) this.broadcastNear(v.x, v.y, { t: "curse", who: v instanceof Player ? "p" : "m", id: String(v.id), ms: 2500 });
      v.curseUntil = now + 2500;
    }
    const heal = Math.max(1, Math.round(dealt * k)); p.hp = Math.min(MAX_HP, p.hp + heal);
    this.broadcastNear(v.x, v.y, { t: "drain", x: v.x, y: v.y, kind: weapon, from: p.id, hp: p.hp, heal, fx: p.x, fy: p.y });
  }
  /** Mordisco de sangre: half of the damage comes back as health, and everybody nearby sees the blood fly to the shooter */
  private biteHeal(p: Player, dealt: number, v: { x: number; y: number }) {
    if (dealt <= 0 || p.deadUntil) return;
    const heal = Math.max(1, Math.round(dealt * .5)); p.hp = Math.min(MAX_HP, p.hp + heal);
    this.broadcastNear(v.x, v.y, { t: "drain", x: v.x, y: v.y, kind: "nocturna", from: p.id, hp: p.hp, heal, fx: p.x, fy: p.y });
  }
  /** chain lightning: up to 3 jumps to the nearest victim within 140 px, 60% damage and less each jump */
  private chain(shooter: Player, x: number, y: number, hit: Set<object>, weapon: string, raw: number) {
    let cx = x, cy = y, dmg = raw * 0.6;
    for (let j = 0; j < 3; j++) {
      const next = this.zapTargets(shooter, cx, cy, 140, hit)[0]; if (!next) break;
      hit.add(next.o);
      this.broadcastNear(cx, cy, { t: "arc", weapon, x1: cx, y1: cy, x2: next.x, y2: next.y });
      this.zapHit(shooter, next.o, dmg); cx = next.x; cy = next.y; dmg *= 0.75;
    }
  }
  private hasOvercharge(w?: { abilities?: { id: string }[] }) { return !!w?.abilities?.some((a) => a.id === "overcharge"); }
  /** every victim whose body is within `half` px of the segment (walls were already cut out of the segment by the caller) */
  private lineHit(p: Player, x1: number, y1: number, x2: number, y2: number, half: number, dmg: number, marks: boolean) {
    const L2 = (x2 - x1) ** 2 + (y2 - y1) ** 2 || 1;
    const dist = (px: number, py: number) => {
      const t = Math.max(0, Math.min(1, ((px - x1) * (x2 - x1) + (py - y1) * (y2 - y1)) / L2));
      return Math.hypot(px - (x1 + t * (x2 - x1)), py - (y1 + t * (y2 - y1)));
    };
    const victims: (Player | NonNullable<ReturnType<MobWorld["at"]>>)[] = [];
    for (const t of this.players.values()) if (t !== p && !t.god && !t.deadUntil && !this.inSafeZone(t.x, t.y) && dist(t.x, t.y) <= half) victims.push(t);
    for (const m of this.mobs.mobs.values()) if (!m.deadUntil && !this.inSafeZone(m.x, m.y) && dist(m.x, m.y) <= half) victims.push(m);
    for (const v of victims) { if (marks) this.broadcastNear(v.x, v.y, { t: "cut", x: v.x, y: v.y }); this.zapHit(p, v, dmg); }
    return victims.length;
  }
  /** one Corte Lunar dash toward `dir`: up to 230 px, stops at walls / water / safe zones, cuts everybody within 34 px of the line */
  private doDash(p: Player, dir: Dir, now: number) {
    if (!DIRS.includes(dir) || now < p.nextDash) return;
    p.dir = dir;
    const fx = dir === "west" ? -1 : dir === "east" ? 1 : 0, fy = dir === "north" ? -1 : dir === "south" ? 1 : 0;
    let reach = 0;
    for (let d = 8; d <= 230; d += 8) {
      const x = p.x + fx * d, y = p.y + fy * d;
      if (this.world.playerBlocked(x, y) || this.world.isWater(x, y) || this.inSafeZone(x, y)) break;
      reach = d;
    }
    if (reach < 32) { p.conn.send({ t: "notice", text: "No hay sitio para el Corte Lunar." }); return; }
    const x1 = p.x, y1 = p.y, x2 = x1 + fx * reach, y2 = y1 + fy * reach;
    p.dashLeft--; p.nextDash = now + 330;
    this.broadcastNear(x1, y1, { t: "dash", from: p.id, x1, y1, x2, y2, left: p.dashLeft });
    this.lineHit(p, x1, y1, x2, y2, 34, 12, true);
    p.x = x2; p.y = y2; p.lastMoveAt = now; p.rootUntil = now + 200; p.plantFactor = 0;
    if (p.dashLeft <= 0) { p.dashUntil = 0; p.abReady["eclipse:dash"] = now + 7000; p.conn.send({ t: "cooldown", weapon: "eclipse", id: "dash", ready: 7000, active: 0 }); }
  }
  private onAbility(p: Player, n = 0) {
    const now = Date.now(), w = WEAPONS[p.equipped], ab = w?.abilities?.[Number.isInteger(n) ? n : 0];
    if (!ab || p.deadUntil || p.pending || p.anim === "sit" || this.cars.role(p) || this.world.isWater(p.x, p.y)) return;
    if (ab.id === "bite" && p.noc.biteUntil > now) return;                                       // already armed
    if (p.delivery && p.delivery.until > now || p.cleanup) return;
    const key = `${w.id}:${ab.id}`;
    if (now < (p.abReady[key] ?? 0) || (ab.id === "overcharge" && p.abilityActive)) return;
    const stance = ab.id === "pistols" || ab.id === "silencer" || ab.id === "prone";            // NOCTURNA stances may change anywhere
    if (!stance && this.inSafeZone(p.x, p.y)) { p.conn.send({ t: "notice", text: "Combat is disabled in safe zones." }); return; }
    const fx = p.dir === "west" ? -1 : p.dir === "east" ? 1 : 0, fy = p.dir === "north" ? -1 : p.dir === "south" ? 1 : 0;
    const announce = (ms: number) => this.broadcastNear(p.x, p.y, { t: "ability", from: p.id, weapon: w.id, id: ab.id, x: p.x, y: p.y, ms, dir: p.dir });
    switch (ab.id) {
      case "overcharge":
        p.abilityActive = true; p.abilityUntil = now + ab.duration; p.nextStrike = now + 400;
        if (p.reloadUntil) { p.reloadUntil = 0; this.arsenal(p); }
        announce(ab.duration); break;
      case "beam": {                                           // Riel: a long beam that pierces everybody on the line
        let reach = 560;
        for (let d = 8; d <= 560; d += 8) if (this.world.playerBlocked(p.x + fx * d, p.y + fy * d)) { reach = Math.max(0, d - 8); break; }
        const x2 = p.x + fx * reach, y2 = p.y + fy * reach;
        announce(0);
        this.broadcastNear(p.x, p.y, { t: "beam", weapon: w.id, from: p.id, x1: p.x, y1: p.y, x2, y2 });
        this.lineHit(p, p.x, p.y, x2, y2, 20, 22, false);
        p.rootUntil = now + 380; p.plantFactor = 0; break;
      }
      case "dash":                                             // Corte Lunar: arms 3 dashes for 6 s; every ATTACK then dashes where you point
        p.dashLeft = 3; p.dashUntil = now + ab.duration; p.nextDash = 0;
        announce(ab.duration); break;
      case "wave": {                                           // Media Luna: a crescent that travels 420 px piercing everybody
        const id = this.bulletSeq++, sx = p.x + fx * 26, sy = p.y + fy * 26;
        this.bullets.set(id, { safeHits: new Set(), from: p.id, weapon: w.id, x: sx, y: sy, fx, fy, traveled: 0, pierce: true, hit: new Set<object>(), range: 420, speed: 520, dmg: 14, wave: true });
        announce(0);
        this.broadcastNear(p.x, p.y, { t: "wave", id, from: p.id, x: sx, y: sy, dir: p.dir, range: 420, speed: 520 });
        p.rootUntil = now + 300; p.plantFactor = 0; break;
      }
      case "curse":                                            // Círculo Maldito: a rune circle that curses, slows and drains for 4.5 s
        p.zone = { x: p.x, y: p.y, until: now + 4500, next: now + 300 };
        announce(4500);
        this.broadcastNear(p.x, p.y, { t: "zone", from: p.id, x: p.x, y: p.y, radius: 110, ms: 4500 });
        p.rootUntil = now + 300; p.plantFactor = 0; break;
      case "storm": {                                          // Tormenta: bolts fall for 1.8 s on the ground in front of you
        const cx = p.x + fx * 170, cy = p.y + fy * 170;
        p.storm = { x: cx, y: cy, until: now + 1800, next: now + 250 };
        announce(1800); p.rootUntil = now + 500; p.plantFactor = 0; break;
      }
      case "eclipse":                                          // Eclipse: a showy spin, then the burst around the owner
        p.pending = { at: now + 850, x: p.x, y: p.y, weapon: w.id }; p.rootUntil = now + 900; p.plantFactor = 0;
        announce(850); break;
      case "pistols":                                          // Colmillos: the rifle becomes the twin pistols (own magazine) and back
        p.noc.pistols = !p.noc.pistols; if (p.noc.pistols) { p.noc.prone = false; p.noc.biteUntil = 0; }
        p.reloadUntil = 0; p.rootUntil = now + 250; p.plantFactor = 0; this.nocSync(p); this.arsenal(p); announce(0); break;
      case "silencer":
        p.noc.silent = !p.noc.silent; this.nocSync(p); announce(0); break;
      case "prone":                                            // Francotirador: lie down (cannot walk), more damage and range, bullets pierce
        if (p.noc.pistols) { p.conn.send({ t: "notice", text: "Vuelve al rifle para tirarte al suelo." }); return; }
        p.noc.prone = !p.noc.prone; p.rootUntil = now + 350; p.plantFactor = 0; this.nocSync(p); announce(0); break;
      case "bite":                                             // Mordisco de sangre: the next rifle shot is a blood bullet that heals you
        if (p.noc.pistols) { p.conn.send({ t: "notice", text: "El mordisco es del rifle: vuelve al rifle." }); return; }
        p.noc.biteUntil = now + NOC_BITE_MS; this.nocSync(p); announce(NOC_BITE_MS); break;
      default: return;
    }
    p.abReady[key] = now + ab.cooldown;
    p.conn.send({ t: "cooldown", weapon: w.id, id: ab.id, ready: ab.cooldown, active: ab.duration });
  }
  /** Sobrecarga: a bolt from the sky hits somebody near the owner every 0.33 s, a shockwave at the end. Eclipse: the delayed burst */
  private tickAbilities() {
    const now = Date.now();
    for (const p of this.players.values()) {
      if (p.dashLeft > 0 && now >= p.dashUntil) p.dashLeft = 0;
      if (p.zone) {
        const z = p.zone;
        if (now >= z.until || p.deadUntil || p.equipped !== "eclipse") p.zone = null;
        else if (now >= z.next) { z.next = now + 500; for (const t of this.zapTargets(p, z.x, z.y, 110, new Set())) this.zapHit(p, t.o, 2); }
      }
      if (p.storm) {
        const s = p.storm;
        if (now >= s.until || p.deadUntil) p.storm = null;
        else if (now >= s.next) {
          s.next = now + 130;
          const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * 100, bx = s.x + Math.cos(a) * r, by = s.y + Math.sin(a) * r;
          this.broadcastNear(bx, by, { t: "strike", weapon: "tempest", x: bx, y: by });
          for (const t of this.zapTargets(p, bx, by, 40, new Set())) this.zapHit(p, t.o, 5);
        }
      }
      if (p.pending && now >= p.pending.at) {
        const pd = p.pending; p.pending = null;
        if (!p.deadUntil && p.equipped === pd.weapon && !this.inSafeZone(p.x, p.y)) {
          const radius = 150;
          this.broadcastNear(p.x, p.y, { t: "shock", weapon: pd.weapon, x: p.x, y: p.y, radius });
          for (const t of this.zapTargets(p, p.x, p.y, radius, new Set())) { this.broadcastNear(t.x, t.y, { t: "cut", x: t.x, y: t.y }); this.zapHit(p, t.o, 22 * (1 - 0.5 * t.d / radius)); }
        }
      }
      if (!p.abilityActive) continue;
      const w = WEAPONS[p.equipped], oc = this.hasOvercharge(w);
      if (!oc || p.deadUntil || now >= p.abilityUntil) {
        p.abilityActive = false;
        if (oc && !p.deadUntil && !this.inSafeZone(p.x, p.y)) {
          const radius = 130;
          this.broadcastNear(p.x, p.y, { t: "shock", weapon: w.id, x: p.x, y: p.y, radius });
          for (const t of this.zapTargets(p, p.x, p.y, radius, new Set())) this.zapHit(p, t.o, 13 * (1 - 0.5 * t.d / radius));
        }
        continue;
      }
      if (now < p.nextStrike) continue;
      p.nextStrike = now + 330;
      const near = this.zapTargets(p, p.x, p.y, 240, new Set()), t = near[Math.floor(Math.random() * Math.min(3, near.length))];
      if (t) { this.broadcastNear(t.x, t.y, { t: "strike", weapon: w.id, x: t.x, y: t.y }); this.zapHit(p, t.o, 8); }
      else if (Math.random() < 0.5) { const a = Math.random() * Math.PI * 2, r = 60 + Math.random() * 110; this.broadcastNear(p.x, p.y, { t: "strike", weapon: w.id, x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r }); }
    }
  }

  private explode(id: number, b: {x:number;y:number;weapon:string;safeHits?:Set<string>}, shooter: Player) {
    const w=WEAPONS[b.weapon], radius=w.blastRadius!;
    this.broadcastNear(b.x,b.y,{t:"blast",id,x:b.x,y:b.y,radius,weapon:b.weapon});
    const hits=b.safeHits??new Set<string>();
    this.siege.blast(b.x,b.y,radius,shooter,w.id,hits);
    this.turf.blast(b.x,b.y,radius,shooter,hits);
    const damageAt=(x:number,y:number) => {
      const d=Math.hypot(x-b.x,y-b.y);
      if(d>radius || this.inSafeZone(x,y)) return 0;
      const steps=Math.max(1,Math.ceil(d/6));
      for(let j=0;j<=steps;j++) if(this.world.playerBlocked(b.x+(x-b.x)*j/steps,b.y+(y-b.y)*j/steps)) return 0;
      return Math.round(w.damage*(1-.65*d/radius));
    };
    for(const target of this.players.values()) {
      if(target.deadUntil || target.god) continue;
      const raw=damageAt(target.x,target.y); if(!raw) continue;
      const dmg=this.dmgTo(shooter,target,raw,true);
      target.hp=Math.max(0,target.hp-dmg);
      this.broadcastNear(target.x,target.y,{t:"hit",target:target.id,from:shooter.id,dmg,hp:target.hp});
      if(!target.hp){if(target!==shooter){shooter.kills++;this.addWanted(shooter);this.addXp(shooter,40);}this.kill(target);}
    }
    for(const mob of this.mobs.mobs.values()) { if(mob.deadUntil)continue;const dmg=damageAt(mob.x,mob.y);if(dmg)this.mobs.damage(shooter,mob,Math.round(dmg*aimDamage(shooter.inv))); }
  }

  kill(p: Player) {
    this.nocReset(p);
    this.burning.clear("player",p.id);
    this.cancelCollection(p);
    this.cars.leaveCar(p);
    for(const [id,b] of this.bullets) if(b.from===p.id){this.bullets.delete(id);this.broadcast({t:"impact",id,x:b.x,y:b.y,weapon:b.weapon});}
    if (p.wanted > 0) {                         // taken down while wanted: pay a fine and the record is wiped
      const fine = Math.min(500, Math.floor(p.money * 0.1) + p.wanted * 20);
      if (fine > 0 && p.money >= fine) { p.money -= fine; this.wallet(p, -fine); p.conn.send({ t: "notice", text: `Police fine: -$${fine}` }); }
      p.wanted = 0; this.mobs.dropCops(p.id); p.conn.send({ t: "wanted", stars: 0 });
    }
    p.deaths++;
    p.anim = "dead";
    p.deadUntil = Date.now() + RESPAWN_MS;
    this.broadcastNear(p.x, p.y, { t: "died", id: p.id });
    const id = p.id;
    setTimeout(() => {
      const q = this.players.get(id);
      if (!q) return;
      // you get back up where you fell (only a spot you can't stand on sends you to a spawn point)
      const s = this.world.playerBlocked(q.x, q.y) ? this.spawnPoint() : { x: q.x, y: q.y };
      q.x = s.x; q.y = s.y; q.hp = MAX_HP; q.anim = "idle"; q.deadUntil = 0; q.shieldUntil = Date.now() + SPAWN_SHIELD_MS;
      this.broadcastNear(q.x, q.y, { t: "respawn", id: q.id, x: q.x, y: q.y, hp: q.hp, shield: SPAWN_SHIELD_MS });
      q.conn.send({ t: "respawn", id: q.id, x: q.x, y: q.y, hp: q.hp, shield: SPAWN_SHIELD_MS });
    }, RESPAWN_MS);
  }

  private onDoor(p: Player, id: string) {
    const d = this.map.doors.find((x) => x.id === id);
    if (!d || p.deadUntil || this.jailOf(p)) return;
    if (d.admin && !p.admin) return p.conn.send({ t: "notice", text: "Solo los admins pueden entrar aquí." });
    const r = d.rect, pad = 24;
    if (!pointInRect(p.x, p.y, { x: r.x - pad, y: r.y - pad, w: r.w + 2 * pad, h: r.h + 2 * pad })) return;
    let to = d.to;
    if (d.id.startsWith("home_exit_")) { if (plotAt(this.map, p.x, p.y) !== Number(d.id.slice(10))) return; }         // inside -> yard
    else if (d.id.startsWith("home_door_")) { if (yardAt(this.map, p.x, p.y) !== Number(d.id.slice(10))) return; }  // yard -> inside
    else if (d.id.startsWith("home_gate_")) {                                                                     // yard -> city, where you came from
      if (yardAt(this.map, p.x, p.y) !== Number(d.id.slice(10))) return;
      if (p.homeReturn) { to = p.homeReturn; p.homeReturn = null; }
    }
    p.x = to.x; p.y = to.y; p.dir = to.dir;
    p.lastMoveAt = Date.now();
    p.conn.send({ t: "teleport", x: p.x, y: p.y, dir: p.dir });
  }

  private baseMessage(): Extract<ServerMsg, { t: "base" }> {
    return { t: "base", owner: this.baseOwner, tag: this.baseTag, challenger: this.baseChallenger,
      progress: 50-this.turf.health("Industrial Zone"), required: this.baseRequired };
  }

  baseOwnerTag() { return this.baseTag; }
  /** admin: hand the main base to a gang, or free it */
  setBaseOwner(gang: { id: string; tag: string } | null) {
    this.baseOwner = gang?.id ?? null; this.baseTag = gang?.tag ?? null;
    void this.store.saveBase(gang ? { gangId: gang.id, tag: gang.tag } : null).catch((e) => console.error("save base", e));
    this.broadcast(this.baseMessage());
  }
  /** an admin power's visual effect for everybody nearby */
  power(kind: string, x: number, y: number, n?: number) { this.broadcastNear(x, y, { t: "power", kind, x: Math.round(x), y: Math.round(y), ...(n ? { n } : {}) }); }
  /** the player erases their own account (required by app stores): leave the gang, drop the player, delete the data */
  async deleteAccount(p: Player, confirm: string) {
    const uid = p.userId;
    if (!uid) return p.conn.send({ t: "notice", text: "Las cuentas de invitado no guardan datos: no hay nada que borrar." });
    if (String(confirm ?? "").trim().toLowerCase() !== p.name.toLowerCase()) return p.conn.send({ t: "notice", text: "Escribe tu nombre exacto para confirmar el borrado." });
    if (p.gangId) await this.social.handle(p, { t: "gang", op: "leave" });
    p.userId = null;                                  // nothing is saved for this player from now on
    this.rcAdd("leave", `${p.name} deleted their account`);
    p.conn.send({ t: "error", code: "deleted", text: "Tu cuenta y tus datos se han borrado. ¡Gracias por jugar!" });
    this.leave(p.id);
    p.conn.close(4006, "account deleted");
    await this.store.deleteUser(uid);
  }
  private banned = new Map<string, number>();
  /** players in the jail cell: lower-case name -> release time and reason (guests too); accounts also keep inv.jail_until */
  private jailed = new Map<string, { until: number; reason: string }>();
  jailOf(p: Player) {
    const now = Date.now(), key = p.name.toLowerCase();
    let j = this.jailed.get(key);
    if (!j && (p.inv.jail_until ?? 0) > now) { j = { until: p.inv.jail_until, reason: "" }; this.jailed.set(key, j); }
    if (!j) return null;
    if (j.until <= now) return null;
    return j;
  }
  /** send a player to the cell for `min` minutes */
  jail(o: Player, min: number, reason: string, by: string) {
    if (!this.map.rooms?.some((r) => r.title === JAIL_ROOM)) return false;
    const until = Date.now() + min * 60_000;
    this.jailed.set(o.name.toLowerCase(), { until, reason });
    if (o.userId) { o.inv.jail_until = until; this.save(o); }
    if (o.carOf) this.cars.leaveCar(o);
    if (o.deadUntil) { o.deadUntil = 0; o.hp = MAX_HP; o.conn.send({ t: "respawn", id: o.id, x: o.x, y: o.y, hp: o.hp }); }
    o.wanted = 0; o.wantedUntil = 0;
    this.power("jail", o.x, o.y);
    this.toJail(o);
    this.broadcast({ t: "notice", text: `⛓ ${o.name} ha ido a la cárcel (${min} min)${reason ? `: ${reason}` : ""}.` });
    return true;
  }
  private toJail(o: Player) {
    const j = this.jailOf(o), s = jailSpot(this.map);
    if (!j || !s) return;
    o.x = s.x + (Math.random() - 0.5) * this.map.tile * 6; o.y = s.y; o.dir = "south"; o.lastMoveAt = Date.now();
    o.conn.send({ t: "teleport", x: o.x, y: o.y, dir: o.dir });
    o.conn.send({ t: "jail", until: j.until, reason: j.reason });
  }
  release(o: Player, early = false) {
    this.jailed.delete(o.name.toLowerCase());
    if (o.inv.jail_until) { delete o.inv.jail_until; if (o.userId) this.save(o); }
    const s = this.spawnPoint();
    o.x = s.x; o.y = s.y; o.dir = "south"; o.lastMoveAt = Date.now();
    o.conn.send({ t: "teleport", x: o.x, y: o.y, dir: o.dir });
    o.conn.send({ t: "jail", until: 0, reason: "" });
    o.conn.send({ t: "notice", text: early ? "Un admin te ha sacado de la cárcel." : "Has cumplido tu condena. Eres libre." });
  }
  /** once a second: free those who served their time, put back anyone who left the cell (respawn, phone, bugs) */
  private tickJail() {
    const room = this.map.rooms?.find((r) => r.title === JAIL_ROOM);
    if (!room) return;
    const now = Date.now();
    for (const o of this.players.values()) {
      const j = this.jailed.get(o.name.toLowerCase()) ?? ((o.inv.jail_until ?? 0) ? { until: o.inv.jail_until, reason: "" } : null);
      if (!j) continue;
      if (j.until <= now) { this.release(o); continue; }
      if (o.deadUntil) continue;
      if (!pointInRect(o.x, o.y, room)) this.toJail(o);
    }
    for (const [k, j] of this.jailed) if (j.until <= now && ![...this.players.values()].some((o) => o.name.toLowerCase() === k)) this.jailed.delete(k);
  }
  /** Remote Control activity log (joins, leaves, admin commands, chat, PMs); only admins receive it */
  private rcLog: RcLogEntry[] = [];
  private rcAdd(kind: RcLogEntry["kind"], text: string) {
    const e: RcLogEntry = { at: Date.now(), kind, text: text.slice(0, 200) };
    this.rcLog.push(e); if (this.rcLog.length > 300) this.rcLog.shift();
    for (const o of this.players.values()) if (o.admin) o.conn.send({ t: "rclog", entries: [e], add: true });
  }
  private rcPlayers(): ServerMsg {
    const now = Date.now();
    return { t: "rcplayers",
      list: [...this.players.values()].map((o) => ({ id: o.id, name: o.name, hp: o.hp, money: o.money, admin: o.admin, guest: !o.userId, x: Math.round(o.x), y: Math.round(o.y),
        zone: this.map.zones.find((z) => pointInRect(o.x, o.y, z))?.name ?? "", weapon: o.equipped, level: levelOfInv(o.inv), kills: o.kills, deaths: o.deaths, npcKills: o.npcKills,
        wanted: o.wanted, mutedSec: Math.max(0, Math.ceil((o.mutedUntil - now) / 1000)), frozenSec: Math.max(0, Math.ceil((o.rootUntil - now) / 1000)),
        sessionMin: Math.floor((now - o.joined) / 60000), tag: o.tag ?? "", inCar: !!o.carOf, dead: now < o.deadUntil })),
      bans: [...this.jailed].filter(([, j]) => j.until > now).map(([name, j]) => ({ name, mins: Math.ceil((j.until - now) / 60000) })),
      stats: { players: this.players.size, upMin: Math.round((now - this.startedAt) / 60000), ramMb: Math.round(process.memoryUsage().rss / 1048576), mobs: this.mobs.count(), cars: this.cars.cars.size } };
  }
  isBanned(name: string) { const t = this.banned.get(name.toLowerCase()); if (!t) return false; if (t < Date.now()) { this.banned.delete(name.toLowerCase()); return false; } return true; }
  private startedAt = Date.now();
  captureBase(p: Player) {
    if(!p.gangId)return;
    this.baseOwner=p.gangId; this.baseTag=p.tag??'Gang';
    void this.store.saveBase({gangId:p.gangId,tag:this.baseTag}).catch(e=>console.error('save base',e));
    this.broadcast(this.baseMessage());
  }
  /** Ownership only changes when the safe reaches zero; standing still never captures a base. */
  private tickBase() { this.broadcast(this.baseMessage()); }

  /** Interest management: each player only receives players within VIEW_RADIUS. */
  private broadcastSnapshots() {
    const time = Date.now();
    const all = [...this.players.values()];
    for (const p of all) {
      const near = all.filter((o) => (o === p || !o.invisible) && homeAreaAt(this.map, o.x, o.y) === homeAreaAt(this.map, p.x, p.y) && Math.abs(o.x - p.x) < VIEW_RADIUS && Math.abs(o.y - p.y) < VIEW_RADIUS).map((o) => { const s = o.snap(), b = this.fishing.bobOf(o.id); if (b) s.bob = b; return s; });
      p.conn.send({ t: "snap", time, players: near });
      const mobs = this.mobs.snapFor(p);
      if (homeAreaAt(this.map, p.x, p.y) < 0) mobs.push(...this.walkers.snapFor(p.x, p.y));
      const cars = this.cars.snapFor(p);
      if (cars.length || p.sawCars) { p.conn.send({ t: "cars", list: cars }); p.sawCars = cars.length > 0; }
      if (mobs.length || p.sawMobs) { p.conn.send({ t: "mobs", list: mobs }); p.sawMobs = mobs.length > 0; }
    }
  }

  broadcast(m: ServerMsg, except?: string) { for (const p of this.players.values()) if (p.id !== except) p.conn.send(m); }
  broadcastNear(x: number, y: number, m: ServerMsg) {
    const space = homeAreaAt(this.map, x, y);
    for (const p of this.players.values()) if (Math.abs(p.x - x) < VIEW_RADIUS && Math.abs(p.y - y) < VIEW_RADIUS && homeAreaAt(this.map, p.x, p.y) === space) p.conn.send(m);
  }
}

const BLOCKED = ["nigger", "faggot", "retard"];
export function filterChat(s: string): string {
  let out = s;
  for (const w of BLOCKED) out = out.replace(new RegExp(w, "gi"), (m) => "*".repeat(m.length));
  return out;
}
