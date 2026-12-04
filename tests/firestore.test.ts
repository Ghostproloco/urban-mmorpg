// Run only with the official Firebase Emulator Suite. Never points at a real project.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { initializeTestEnvironment, assertFails, type RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { readFileSync } from "node:fs";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { FirestoreStore } from "../server/src/firestore-store";
import { firebaseAdmin } from "../server/src/firebase";
const enabled = process.env.FIRESTORE_EMULATOR_HOST && process.env.FIREBASE_PROJECT_ID?.startsWith("demo-");
let env: RulesTestEnvironment;
const look = { head: "default", body: "default" };
describe.skipIf(!enabled)("private Firestore economy (official emulator)", () => {
  beforeAll(async () => { env = await initializeTestEnvironment({ projectId: process.env.FIREBASE_PROJECT_ID!, firestore: { rules: readFileSync("firebase/firestore.rules", "utf8") } }); });
  afterAll(async () => { await env?.clearFirestore(); await env?.cleanup(); await firebaseAdmin().db.terminate(); });
  it("denies wallet reads/writes, role escalation and all session access even to logged-in owners", async () => {
    for (const ctx of [env.unauthenticatedContext(), env.authenticatedContext("owner")]) {
      const db = ctx.firestore();
      for (const path of ["users/owner", "sessions/bearer", "identities/owner", "kv/market", "runtime/authority"]) {
        await assertFails(setDoc(doc(db, path), { money: 1e9, role: "admin" }));
        await assertFails(getDoc(doc(db, path)));
      }
    }
  }, 20_000);
  it("creates player-only accounts, reserves names atomically, persists wallet and prevents identity theft", async () => {
    const s = new FirestoreStore(firebaseAdmin().db, false), tag = Date.now().toString(36);
    const outcomes = await Promise.allSettled([s.registerFirebase("uid-a-"+tag, "User_"+tag, look), s.registerFirebase("uid-b-"+tag, "USER_"+tag, look)]);
    expect(outcomes.filter(x => x.status === "fulfilled")).toHaveLength(1);
    const u = (outcomes.find(x => x.status === "fulfilled") as PromiseFulfilledResult<Awaited<ReturnType<typeof s.registerFirebase>>>).value;
    expect(u.role).toBe("player"); expect(u.money).toBe(250);
    await expect(s.linkFirebase("different-identity", u.id)).rejects.toThrow("ALREADY_LINKED");
    const p = { x: 10, y: 20, hp: 100, money: 200, inv: { coffee: 1 }, look, kills: 0, deaths: 0, playSeconds: 30, weapons: ["fists"], equipped: "fists", status: "", npcKills: 0 };
    const first = s.saveProgress(u.id, p); p.money = 175; p.inv.coffee = 2;
    const second = s.saveProgress(u.id, p); const market = s.saveKv("market", { credit: { seller: 25 } });
    await Promise.all([first, second, market]);
    const fresh = new FirestoreStore(firebaseAdmin().db, false);
    expect((await fresh.userById(u.id))?.money).toBe(175);
    expect((await fresh.userById(u.id))?.inv).toEqual({ coffee: 2 });
    expect(await fresh.loadKv("market")).toEqual({ credit: { seller: 25 } });
    await expect(s.saveProgress(u.id, { ...p, money: -1 })).rejects.toThrow("Invalid economy");
    const g = await s.createGang("Gang_"+tag, tag, u.id); expect((await s.gangOf(u.id))?.id).toBe(g.id);
    await s.setRank(g.id, "another", "member"); expect((await s.gangOf("another"))?.members.another).toBe("member");
    await s.deleteGang(g.id); expect(await s.gangOf(u.id)).toBeNull();
    await s.setFriend(u.id,"another",true); expect((await s.friendRows("another"))[0].ok).toBe(true);
    await s.setBlock(u.id,"another",true); expect(await s.blocksOf(u.id)).toEqual(["another"]);
  }, 20_000);
});
