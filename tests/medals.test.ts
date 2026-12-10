import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { MEDALS, earnedMedals, wornTitle, fishDexKey, type MapData, type ServerMsg, type WorldMeta } from "../shared/src";
import { Game, Player } from "../server/src/game";
import { FileStore } from "../server/src/store";

const meta = JSON.parse(readFileSync("client/public/assets/world/world.json", "utf8")) as WorldMeta;
const map = JSON.parse(readFileSync("shared/maps/city.json", "utf8")) as MapData;
const make = () => {
  const game = new Game(map, meta, new FileStore(`/tmp/urban-medals-${Math.random()}.json`));
  game.looks = { head: ["default"], body: ["default"] };
  const got: ServerMsg[] = [];
  const p = new Player("m", "Medi", { head: "default", body: "default" }, { send: (m: ServerMsg) => got.push(m), close: () => {} }, map.spawns[0].x, map.spawns[0].y, null);
  game.join(p);
  return { game, p, got };
};

describe("medals and titles", () => {
  it("progress comes from the server's counters", () => {
    expect(earnedMedals({})).toEqual([]);
    expect(earnedMedals({ [fishDexKey("sardine")]: 25 })).toContain("angler");
    expect(earnedMedals({ wheel_wins: 1 })).toContain("racer");
    expect(earnedMedals({ pet_cat_black: 1 })).toContain("petlover");
  });

  it("a new medal is announced once; only earned medals can be worn", () => {
    const { game, p, got } = make();
    p.inv.wheel_wins = 1; game.save(p);
    expect(got.filter((m) => m.t === "medal" && m.id === "racer").length).toBe(1);
    game.save(p);
    expect(got.filter((m) => m.t === "medal").length).toBe(1);
    game.handle(p, { t: "wear", medal: "explorer" });                  // not earned
    expect(p.snap().wear).toBeUndefined();
    game.handle(p, { t: "wear", medal: "racer" });
    expect(p.snap().wear).toBe("Corredor");
    game.handle(p, { t: "wear", medal: null });
    expect(p.snap().wear).toBeUndefined();
    expect(wornTitle({ title_sel: MEDALS.length + 5 })).toBeUndefined();
  });
});
