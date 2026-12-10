import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { HOUSE_TYPES, INTERIOR_STYLES, PARTY_COOLDOWN_MS, PARTY_MS, PARTY_XP_EVERY_MS, plotAt, xpOf, type MapData, type ServerMsg, type WorldMeta } from "../shared/src";
import { Game, Player } from "../server/src/game";
import { FileStore } from "../server/src/store";

const meta = JSON.parse(readFileSync("client/public/assets/world/world.json", "utf8")) as WorldMeta;
const map0 = JSON.parse(readFileSync("shared/maps/city.json", "utf8")) as MapData;
const make = () => {
  const map = structuredClone(map0);
  const game = new Game(map, meta, new FileStore(`/tmp/urban-party-${Math.random()}.json`));
  game.looks = { head: ["default"], body: ["default"] };
  const mk = (id: string) => {
    const got: ServerMsg[] = [];
    const p = new Player(id, id, { head: "default", body: "default" }, { send: (m: ServerMsg) => got.push(m), close: () => {} }, map.spawns[0].x, map.spawns[0].y, `u_${id}`);
    game.join(p); p.tokens = 40; return { p, got };
  };
  return { game, map, mk };
};
const home = (g: Game, p: Player, op: "create" | "party" | "visit", extra: Record<string, string> = {}) => { p.lastEcon = 0; g.handle(p, { t: "home", op, ...extra }); };
const tick = () => new Promise((r) => setTimeout(r, 30));

describe("house parties", () => {
  it("the host opens the house: everybody is told, a stranger can go in, dancers get XP, it ends after 15 min", async () => {
    const { game, map, mk } = make(), host = mk("Hosty"), guest = mk("Guesty");
    home(game, host.p, "create", { type: HOUSE_TYPES[0].id, style: INTERIOR_STYLES[0].id });
    expect(host.p.home).toBeTruthy();
    home(game, guest.p, "visit", { name: "Hosty" });
    await tick();
    expect(plotAt(map, guest.p.x, guest.p.y)).not.toBe(host.p.home!.plot);           // not friends, no party: stays out
    home(game, host.p, "party");
    expect(game.parties.open(host.p.home!.plot)).toBe(true);
    expect(guest.got.some((m) => m.t === "parties" && m.list[0]?.host === "Hosty")).toBe(true);
    home(game, guest.p, "visit", { name: "Hosty" });
    await tick();
    expect(plotAt(map, guest.p.x, guest.p.y)).toBe(host.p.home!.plot);              // inside the house
    guest.p.dance = 1;
    const xp = xpOf(guest.p.inv), now = Date.now();
    game.parties.tick(now + PARTY_XP_EVERY_MS);
    expect(xpOf(guest.p.inv)).toBeGreaterThan(xp);
    expect(host.p.inv.party_guests_best).toBe(1);
    home(game, host.p, "party");                                                         // already on
    game.parties.tick(now + PARTY_MS + 1);
    expect(game.parties.open(host.p.home!.plot)).toBe(false);
    home(game, host.p, "party");                                                         // resting
    expect(game.parties.open(host.p.home!.plot)).toBe(false);
    expect(host.got.some((m) => m.t === "notice" && /Descansa/.test(m.text))).toBe(true);
    void PARTY_COOLDOWN_MS;
  });
});
