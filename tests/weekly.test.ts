import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { WEEKLY_PRIZES, weekEnd, weekId, type MapData, type ServerMsg, type WorldMeta } from "../shared/src";
import { Game, Player } from "../server/src/game";
import { FileStore } from "../server/src/store";

const meta = JSON.parse(readFileSync("client/public/assets/world/world.json", "utf8")) as WorldMeta;
const map = JSON.parse(readFileSync("shared/maps/city.json", "utf8")) as MapData;
const make = () => {
  const game = new Game(map, meta, new FileStore(`/tmp/urban-weekly-${Math.random()}.json`));
  game.looks = { head: ["default"], body: ["default"] };
  const mk = (id: string, uid: string | null = `u_${id}`) => {
    const got: ServerMsg[] = [];
    const p = new Player(id, id, { head: "default", body: "default" }, { send: (m: ServerMsg) => got.push(m), close: () => {} }, map.spawns[0].x, map.spawns[0].y, uid);
    game.join(p); return { p, got };
  };
  return { game, mk };
};

describe("weekly records", () => {
  it("weeks start on Monday 00:00 UTC", () => {
    const mon = Date.UTC(2026, 11, 7), sun = Date.UTC(2026, 11, 13, 23, 59);
    expect(weekId(mon)).toBe(weekId(sun));
    expect(weekId(mon - 1)).toBe(weekId(mon) - 1);
    expect(weekEnd(weekId(mon))).toBe(Date.UTC(2026, 11, 14));
  });

  it("counts per account, shows the board and pays the top three at the end of the week (later if offline)", () => {
    const { game, mk } = make(), a = mk("Ana"), b = mk("Bea"), g = mk("Guest", null), c = mk("Cris");
    const w = game.weekly;
    for (let i = 0; i < 3; i++) w.add(a.p, "fish");
    w.add(b.p, "fish"); w.add(b.p, "fish"); w.add(c.p, "fish"); w.add(g.p, "fish");
    w.add(b.p, "chests");
    const now = Date.now();
    w.tick(now);
    const msg = a.got.filter((m) => m.t === "weekly").pop();
    expect(msg && msg.t === "weekly" && msg.boards.fish.map((e) => e.name)).toEqual(["Ana", "Bea", "Cris"]);   // guests don't count
    expect(msg && msg.t === "weekly" && msg.boards.chests[0]).toEqual({ name: "Bea", n: 1 });
    game.leave(c.p.id);                                     // Cris is offline when the week ends
    const money = [a.p.money, b.p.money];
    w.tick(weekEnd(w.week) + 1000);
    expect(a.p.money - money[0]).toBe(WEEKLY_PRIZES[0]);
    expect(b.p.money - money[1]).toBe(WEEKLY_PRIZES[1] + WEEKLY_PRIZES[0]);   // 2nd in fish + 1st in chests
    const last = a.got.filter((m) => m.t === "weekly").pop();
    expect(last && last.t === "weekly" && last.boards.fish.length).toBe(0);
    expect(last && last.t === "weekly" && last.last?.fish.map((e) => e.name)).toEqual(["Ana", "Bea", "Cris"]);
    const back = mk("Cris", "u_Cris");                      // join pays what is owed
    expect(back.got.some((m) => m.t === "notice" && m.text.includes(`+$${WEEKLY_PRIZES[2]}`))).toBe(true);
  });
});
