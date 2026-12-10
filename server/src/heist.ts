// Bank heist: stand next to a vault in the City Bank for 45 s while the police burst in through the door.
// Everything is decided here: the timer, where you must stay, and the loot (paid only if you are still alive and inside).
import { SURRENDER_MAX_STARS, SURRENDER_ROOT_MS, advanceContract, REGISTER_TYPES, SHOP_ROB_COOLDOWN_MS, SHOP_ROB_LOOT, SHOP_ROB_RANGE, SHOP_ROB_STARS, BANK_ROOM, HEIST_COOLDOWN_MS, HEIST_LOOT, HEIST_MS, HEIST_RANGE, HEIST_STARS, DEFAULT_WEAPON, pointInRect, type Rect } from "@urban/shared";
import type { Game, Player } from "./game";

export class Heist {
  by: string | null = null;
  until = 0;
  cooldownUntil = 0;
  private nextCop = 0;
  constructor(private g: Game) {}

  room(): (Rect & { title: string }) | null { return this.g.map.rooms?.find((r) => r.title === BANK_ROOM) ?? null; }
  /** the vault objects inside the bank room */
  vaults() {
    const r = this.room(); if (!r) return [];
    return this.g.map.objects.filter((o) => o.type === "safe" && pointInRect(o.x, o.y, r));
  }
  /** where the officers come in: the inside end of the bank's door */
  entry() {
    const r = this.room(); if (!r) return null;
    const d = this.g.map.doors.find((dd) => pointInRect(dd.to.x, dd.to.y, r));
    return d ? { x: d.to.x, y: d.to.y } : { x: r.x + r.w / 2, y: r.y + r.h - 40 };
  }

  start(p: Player): string {
    const r = this.room();
    if (!r) return "There is no bank here.";
    if (this.by) return this.by === p.id ? "You are already robbing the bank." : "Someone is already robbing it.";
    if (p.deadUntil || !pointInRect(p.x, p.y, r)) return "You have to be inside the bank.";
    if (p.equipped === DEFAULT_WEAPON) return "Pull out a weapon to rob the bank.";
    const v = this.vaults().find((o) => Math.hypot(o.x - p.x, o.y - p.y) < HEIST_RANGE);
    if (!v) return "Get next to a vault.";
    const now = Date.now();
    if (now < this.cooldownUntil) return `The vaults are empty. Back in ${Math.ceil((this.cooldownUntil - now) / 60000)} min.`;
    this.by = p.id; this.until = now + HEIST_MS; this.nextCop = now + 3000;
    if (p.wanted < HEIST_STARS) this.g.addWanted(p, HEIST_STARS - p.wanted);
    this.g.broadcast({ t: "notice", text: `🚨 BANK ROBBERY at ${BANK_ROOM}!${this.g.police ? " Police are on their way." : ""}` });
    p.conn.send({ t: "heist", sec: Math.ceil(HEIST_MS / 1000) });
    return "Hold the vault: stay inside for 45 seconds!";
  }

  /** give yourself up: fine, stars cleared, you wait a few seconds outside the police station */
  surrender(p: Player): string {
    if (p.deadUntil) return "You can't do that now.";
    if (p.wanted <= 0) return "You are not wanted.";
    if (p.wanted > SURRENDER_MAX_STARS) return "They are not taking prisoners at this level!";
    if (this.by === p.id) return "You can't give up in the middle of a heist.";
    if (!this.g.mobs.copsOf(p.id)) return "No officer is close enough to arrest you.";
    const fine = Math.min(800, Math.floor(p.money * 0.05) + p.wanted * 60), paid = Math.min(fine, p.money);
    if (paid > 0) { p.money -= paid; this.g.wallet(p, -paid); }
    p.wanted = 0; p.wantedUntil = 0; this.g.mobs.dropCops(p.id); p.conn.send({ t: "wanted", stars: 0 });
    this.g.cars.leaveCar(p);
    const pr = this.g.map.rooms?.find((r) => r.title === "Police Station");
    const door = pr ? this.g.map.doors.find((d) => pointInRect(d.to.x, d.to.y, pr)) : undefined;
    if (door) {
      const x = door.rect.x + door.rect.w / 2, y = door.rect.y + door.rect.h + 24;
      p.x = x; p.y = y; p.lastMoveAt = Date.now(); p.conn.send({ t: "teleport", x, y, dir: "south" });
    }
    p.rootUntil = Date.now() + SURRENDER_ROOT_MS;
    return `You were arrested. Fine: $${paid}. Your record is clean.`;
  }

  private robbed = new Map<string, number>();
  /** threaten the clerk at a shop register: instant, small take, police on the way */
  robShop(p: Player): string {
    if (p.deadUntil) return "You can't do that now.";
    if (p.equipped === DEFAULT_WEAPON) return "Pull out a weapon to rob the register.";
    const room = this.g.map.rooms?.find((r) => pointInRect(p.x, p.y, r));
    if (!room || room.title === BANK_ROOM) return "There is no register here.";
    const reg = this.g.map.objects.find((o) => REGISTER_TYPES.includes(o.type) && pointInRect(o.x, o.y, room) && Math.hypot(o.x - p.x, o.y - p.y) < SHOP_ROB_RANGE);
    if (!reg) return "Get next to the register.";
    const key = `${reg.x},${reg.y}`, now = Date.now();
    if ((this.robbed.get(key) ?? 0) > now) return "The register is empty. Come back later.";
    this.robbed.set(key, now + SHOP_ROB_COOLDOWN_MS);
    const loot = Math.round(SHOP_ROB_LOOT[0] + Math.random() * (SHOP_ROB_LOOT[1] - SHOP_ROB_LOOT[0]));
    p.money += loot; this.g.wallet(p, loot); this.g.addXp(p, 12);
    if (p.userId) advanceContract(p.inv, "mugger");
    if (p.wanted < SHOP_ROB_STARS) this.g.addWanted(p, SHOP_ROB_STARS - p.wanted);
    const d = this.g.map.doors.find((dd) => pointInRect(dd.to.x, dd.to.y, room));
    if (d) this.g.mobs.spawnCopAt(p, d.to.x, d.to.y);
    return `You emptied the ${room.title} register: +$${loot}. Run!`;
  }

  private end(p: Player | undefined, ok: boolean, why = "") {
    const now = Date.now();
    this.cooldownUntil = now + HEIST_COOLDOWN_MS;
    if (p && ok) {
      const loot = Math.round(HEIST_LOOT[0] + Math.random() * (HEIST_LOOT[1] - HEIST_LOOT[0]));
      p.money += loot; this.g.wallet(p, loot); this.g.addXp(p, 150); if (p.userId) advanceContract(p.inv, "heist");
      p.conn.send({ t: "notice", text: `💰 Heist done: +$${loot}. Now get away!` });
      this.g.broadcast({ t: "notice", text: `${p.name} cleaned out the ${BANK_ROOM}!` });
    } else if (p) p.conn.send({ t: "notice", text: `Heist failed${why ? ": " + why : ""}.` });
    p?.conn.send({ t: "heist", sec: 0 });
    this.by = null; this.until = 0;
  }

  tick() {
    if (!this.by) return;
    const p = this.g.players.get(this.by), r = this.room(), now = Date.now();
    if (!p || !r) return this.end(undefined, false);
    if (p.deadUntil) return this.end(p, false, "you went down");
    if (!pointInRect(p.x, p.y, r)) return this.end(p, false, "you left the bank");
    if (now >= this.nextCop) {                      // an officer through the door every 5 s, never more than 3 + stars at once
      this.nextCop = now + 5000;
      const e = this.entry();
      if (e && this.g.mobs.copsOf(p.id) < 3 + p.wanted) this.g.mobs.spawnCopAt(p, e.x, e.y);
    }
    if (now >= this.until) this.end(p, true);
  }
}
