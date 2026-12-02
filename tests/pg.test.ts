// Runs only when PG_TEST_URL points to an empty PostgreSQL database:
//   PG_TEST_URL=postgres://user@127.0.0.1:5433/db npx vitest run tests/pg.test.ts
import { describe, expect, it } from "vitest";
import { PgStore } from "../server/src/store";

const url = process.env.PG_TEST_URL;

describe.skipIf(!url)("PostgreSQL store", () => {
  it("users, sessions, progress, leaderboard, friends, blocks and gangs", async () => {
    const s = new PgStore(url!);
    await s.init();
    await s.init();                                         // idempotent schema creation
    const tag = Math.random().toString(36).slice(2, 7);
    const a = await s.createUser(`a_${tag}`, "hash", { head: "default", body: "default" });
    const b = await s.createUser(`b_${tag}`, "hash", { head: "braids", body: "red_jacket" });
    expect((await s.userByName(`A_${tag}`))!.id).toBe(a.id);   // case-insensitive
    expect(a.money).toBe(250);
    await s.createSession(`tok_${tag}`, a.id);
    expect(await s.sessionUser(`tok_${tag}`)).toBe(a.id);
    await s.saveProgress(a.id, { x: 10, y: 20, hp: 50, money: 999, inv: { coffee: 2 }, look: { head: "braids", body: "default" } });
    const a2 = (await s.userById(a.id))!;
    expect([a2.x, a2.y, a2.hp, a2.money, a2.inv, a2.look]).toEqual([10, 20, 50, 999, { coffee: 2 }, { head: "braids", body: "default" }]);
    expect((await s.topMoney(50)).some((r) => r.name === `a_${tag}` && r.money === 999)).toBe(true);

    await s.setFriend(a.id, b.id, false);
    expect(await s.friendRows(b.id)).toEqual([{ a: a.id, b: b.id, ok: false }]);
    await s.setFriend(a.id, b.id, true);
    expect((await s.friendRows(a.id))[0].ok).toBe(true);
    await s.setFriend(b.id, a.id, null);
    expect(await s.friendRows(a.id)).toEqual([]);
    await s.setBlock(b.id, a.id, true); await s.setBlock(b.id, a.id, true);
    expect(await s.blocksOf(b.id)).toEqual([a.id]);
    await s.setBlock(b.id, a.id, false);
    expect(await s.blocksOf(b.id)).toEqual([]);
    expect(await s.namesOf([a.id, b.id])).toEqual({ [a.id]: `a_${tag}`, [b.id]: `b_${tag}` });

    const gname = `G ${tag}`, gtag = tag.slice(0, 4).toUpperCase();
    const g = await s.createGang(gname, gtag, a.id);
    expect(await s.gangTaken(gname.toLowerCase(), "ZZZZ")).toBe(true);
    await s.setRank(g.id, b.id, "member");
    await s.setRank(g.id, b.id, "officer");
    expect((await s.gangOf(b.id))!.members).toEqual({ [a.id]: "leader", [b.id]: "officer" });
    expect((await s.topGangs(50)).find((x) => x.tag === gtag)!.members).toBe(2);
    await s.setRank(g.id, b.id, null);
    expect(await s.gangOf(b.id)).toBeNull();
    await s.deleteGang(g.id);
    expect(await s.gangOf(a.id)).toBeNull();
  });
});
