import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { DAY_LENGTH_MS, DJ_BOOTH, type MapData, type ServerMsg, type WorldMeta } from "../shared/src";
import { Game, Player } from "../server/src/game";
import { FileStore } from "../server/src/store";

const meta = JSON.parse(readFileSync("client/public/assets/world/world.json", "utf8")) as WorldMeta;
const map = JSON.parse(readFileSync("shared/maps/city.json", "utf8")) as MapData;
const make = () => {
  const game = new Game(map, meta, new FileStore(`/tmp/urban-party-${Math.random()}.json`));
  game.looks = { head: ["default"], body: ["default"] };
  const got: ServerMsg[] = [];
  const p = new Player("d", "Dancer", { head: "default", body: "default" }, { send: (m: ServerMsg) => got.push(m), close: () => {} }, map.spawns[0].x, map.spawns[0].y, null);
  game.join(p);
  return { game, p, got };
};

describe("dancing and the DJ booth", () => {
  it("dance shows in the snapshot, bad moves are ignored, walking stops it", () => {
    const { game, p } = make();
    game.handle(p, { t: "dance", move: 2 });
    expect(p.snap().dance).toBe(2);
    game.handle(p, { t: "dance", move: 99 });
    expect(p.dance).toBeUndefined();
    game.handle(p, { t: "dance", move: 1 });
    p.lastMoveAt = Date.now() - 200;
    game.handle(p, { t: "move", x: p.x + 10, y: p.y, dir: "east", anim: "walk", seq: 1 });
    expect(p.dance).toBeUndefined();
  });

  it("drop the beat only at a booth, once per cooldown", () => {
    const { game, p, got } = make();
    game.handle(p, { t: "dj", op: "drop" });
    expect(got.some((m) => m.t === "djdrop")).toBe(false);
    const b = map.objects.find((o) => o.type === DJ_BOOTH)!;
    p.x = b.x; p.y = b.y + 30;
    game.handle(p, { t: "dj", op: "drop" });
    expect(got.filter((m) => m.t === "djdrop").length).toBe(1);
    game.handle(p, { t: "dj", op: "drop" });
    expect(got.filter((m) => m.t === "djdrop").length).toBe(1);
    expect(got.some((m) => m.t === "notice" && /espera/.test(m.text))).toBe(true);
  });

  it("the club fills up at night and people dance there", () => {
    const { game } = make();
    expect(game.walkers.spots.club.all.length).toBeGreaterThan(30);
    let now = (Math.floor(Date.now() / DAY_LENGTH_MS) + 2) * DAY_LENGTH_MS;   // midnight
    for (let i = 0; i < 20; i++) game.walkers.census(now);
    const club = [...game.walkers.list.values()].filter((w) => w.role === "club");
    expect(club.length).toBe(10);
    let danced = false;
    for (let i = 0; i < 900 && !danced; i++) { now += 100; game.walkers.tick(0.1, now); danced = club.some((w) => w.dance !== undefined); }
    expect(danced).toBe(true);
  });
});
