import { createHash, randomUUID } from "node:crypto";
import { FieldPath, FieldValue, Timestamp, type Firestore, type Transaction, type DocumentData } from "firebase-admin/firestore";
import type { Appearance } from "@urban/shared";
import type { BaseOwner, FriendRow, GangRow, Progress, Rank, Store, UserRow } from "./store";
import { firebaseAdmin, firebasePublicConfig } from "./firebase";

const key = (s: string) => createHash("sha256").update(s).digest("hex");
const pair = (a: string, b: string) => key(JSON.stringify([a, b].sort()));
const value = <T>(s: { exists: boolean; data(): unknown }) => s.exists ? s.data() as T : null;
const TTL = 60 * 60 * 1000;

/** Private database. The game server is the sole economic authority, not a Firestore web client. */
export class FirestoreStore implements Store {
  readonly db: Firestore;
  private pending = new Map<string, { collection: string; id: string; patch: DocumentData; update: boolean }>();
  private waiters: { resolve(): void; reject(e: unknown): void }[] = [];
  private scheduled?: NodeJS.Immediate;
  private writes: Promise<void> = Promise.resolve();
  private failure: unknown;
  /** Group synchronous economic changes (wallet + market/limited stock) in one atomic commit. */
  private queue(collection: string, id: string, patch: DocumentData, update = false): Promise<void> {
    if (this.failure) return Promise.reject(this.failure);
    const k = `${collection}/${id}`, old = this.pending.get(k);
    this.pending.set(k, { collection, id, update, patch: { ...old?.patch, ...structuredClone(patch) } });
    const result = new Promise<void>((resolve, reject) => this.waiters.push({ resolve, reject }));
    this.scheduled ??= setImmediate(() => this.flushPending());
    return result;
  }
  private flushPending() {
    if (this.scheduled) clearImmediate(this.scheduled);
    this.scheduled = undefined;
    if (!this.pending.size) return;
    const rows = [...this.pending.values()], waiters = this.waiters;
    this.pending.clear(); this.waiters = [];
    this.writes = this.writes.then(async () => {
      if (this.failure) throw this.failure;
      if (rows.length > 450) throw new Error("Economic batch too large");
      await this.transaction(async tx => {
        for (const row of rows) {
          const ref = this.ref(row.collection, row.id);
          if (row.update) tx.update(ref, row.patch); else tx.set(ref, row.patch);
        }
      });
      waiters.forEach(w => w.resolve());
    }).catch(e => {
      this.failure = e; waiters.forEach(w => w.reject(e));
      if (this.lease) { console.error("Persistent economic write failed; stopping to protect progress"); process.exit(1); }
    });
  }
  async drain() { this.flushPending(); await this.writes; if (this.failure) throw this.failure; }
  async close() {
    if (this.heartbeat) clearInterval(this.heartbeat);
    await this.heartbeatJob;
    await this.drain();
    if (this.lease) await this.db.runTransaction(async tx => {
      const ref = this.ref("runtime", "authority"), l = (await tx.get(ref)).data();
      if (l?.owner === this.owner) tx.delete(ref);
    });
  }
  private owner = randomUUID();
  private heartbeat?: NodeJS.Timeout;
  private heartbeatJob?: Promise<void>;
  constructor(db?: Firestore, private lease = true) { this.db = db ?? firebaseAdmin().db; }
  private ref(collection: string, id: string) { return this.db.collection(collection).doc(id); }
  async init() {
    if (!this.lease) return; // isolated emulator tests and offline migration only
    firebasePublicConfig();
    if (process.env.FIREBASE_DATA_READY !== "1") throw new Error("Migrate/verify data first, then set FIREBASE_DATA_READY=1");
    const migration = (await this.db.doc("migrations/legacy").get()).data();
    if (migration?.status !== "complete") throw new Error("Run and verify the offline migration/bootstrap first");
    await this.claimLease();
    this.heartbeat = setInterval(() => { this.heartbeatJob = this.claimLease().catch(() => {
      // Continuing with a lost writer lock could duplicate money or overwrite another server.
      console.error("Firestore authority lease lost; stopping to protect progress"); process.exit(1);
    }); }, 10_000);
    this.heartbeat.unref();
  }
  private async claimLease() {
    const ref = this.ref("runtime", "authority");
    await this.db.runTransaction(async tx => {
      const old = (await tx.get(ref)).data();
      if (old && old.owner !== this.owner && old.until > Date.now()) throw new Error("Another game server owns this database");
      tx.set(ref, { owner: this.owner, until: Date.now() + 40_000 });
    });
  }
  private async transaction<T>(fn: (tx: Transaction) => Promise<T>) {
    return this.db.runTransaction(async tx => {
      if (this.lease) {
        const l = (await tx.get(this.ref("runtime", "authority"))).data();
        if (!l || l.owner !== this.owner || l.until <= Date.now()) throw new Error("Authority lease expired");
      }
      return fn(tx);
    });
  }
  async userByName(name: string) {
    const r = (await this.ref("usernames", key(name.toLowerCase())).get()).data();
    return r ? this.userById(r.userId) : null;
  }
  async userById(id: string) { return value<UserRow>(await this.ref("users", id).get()); }
  async createUser(_name: string, _pass: string, _look: Appearance): Promise<UserRow> {
    throw new Error("Use Firebase registration");
  }
  async firebaseUser(uid: string) {
    const r = (await this.ref("identities", key(uid)).get()).data();
    return r ? this.userById(r.userId) : null;
  }
  async registerFirebase(uid: string, name: string, look: Appearance) {
    return this.transaction(async tx => {
      const identity = this.ref("identities", key(uid)), username = this.ref("usernames", key(name.toLowerCase()));
      const [i, n] = await Promise.all([tx.get(identity), tx.get(username)]);
      if (i.exists) return (await tx.get(this.ref("users", i.data()!.userId))).data() as UserRow;
      if (n.exists) throw new Error("NAME_TAKEN");
      const u: UserRow = { id: `u${randomUUID()}`, name, pass: "", role: "player", x: null, y: null,
        hp: 100, money: 250, look, created: Date.now(), firebaseUid: uid };
      tx.create(this.ref("users", u.id), u); tx.create(username, { userId: u.id });
      tx.create(identity, { userId: u.id }); return u;
    });
  }
  /** Caller MUST verify both the Firebase token and the old password before this atomic bind. */
  async linkFirebase(uid: string, userId: string) {
    return this.transaction(async tx => {
      const identity = this.ref("identities", key(uid)), user = this.ref("users", userId);
      const [i, snapshot] = await Promise.all([tx.get(identity), tx.get(user)]);
      const u = value<UserRow>(snapshot);
      if (!u || (i.exists && i.data()!.userId !== userId) || (u.firebaseUid && u.firebaseUid !== uid)) throw new Error("ALREADY_LINKED");
      // Invalidate the legacy password after binding; old bearer sessions are rejected below too.
      tx.set(identity, { userId }); tx.update(user, { firebaseUid: uid, pass: "" });
      return { ...u, firebaseUid: uid, pass: "" };
    });
  }
  async saveProgress(id: string, p: Progress) {
    const snapshot = structuredClone(p); // never keep references to a live player's wallet/inventory
    if (!Number.isSafeInteger(snapshot.money) || snapshot.money < 0 || Object.values(snapshot.inv).some(n => !Number.isSafeInteger(n) || n < 0)) throw new Error("Invalid economy state");
    await this.queue("users", id, snapshot, true);
  }
  async setHome(id: string, home: UserRow["home"]) { await this.queue("users", id, { home: home ?? null }, true); }
  async allHomes() { return (await this.db.collection("users").get()).docs.flatMap(d => { const u = d.data() as UserRow; return u.home ? [{ id: u.id, plot: u.home.plot }] : []; }); }
  async topMoney(n: number) { return (await this.db.collection("users").orderBy("money", "desc").limit(n).get()).docs.map(d => ({ name: d.data().name as string, money: Number(d.data().money) })); }
  async createSession(token: string, userId: string) {
    const u = await this.userById(userId);
    if (!u) throw new Error("Unknown account");
    await this.ref("sessions", key(token)).set({ user: userId, firebaseUid: u.firebaseUid ?? null, created: Date.now(), expires: Timestamp.fromMillis(Date.now() + TTL) });
  }
  async sessionUser(token: string) {
    const s = (await this.ref("sessions", key(token)).get()).data();
    if (!s || s.expires.toMillis() <= Date.now()) return null;
    const u = await this.userById(s.user);
    if (!u || (u.firebaseUid ?? null) !== s.firebaseUid) return null;
    if (s.firebaseUid) {
      try {
        const fb = await firebaseAdmin().auth.getUser(s.firebaseUid);
        if (fb.disabled || (fb.tokensValidAfterTime && new Date(fb.tokensValidAfterTime).getTime() > s.created)) return null;
      } catch { return null; }
    }
    return u.id;
  }
  async friendRows(uid: string) {
    const [a, b] = await Promise.all([this.db.collection("friends").where("a", "==", uid).get(), this.db.collection("friends").where("b", "==", uid).get()]);
    return [...new Map([...a.docs, ...b.docs].map(d => [d.id, d.data() as FriendRow])).values()];
  }
  async setFriend(a: string, b: string, ok: boolean | null) { const r = this.ref("friends", pair(a, b)); if (ok === null) await r.delete(); else await r.set({ a, b, ok }); }
  async blocksOf(uid: string) { return (await this.db.collection("blocks").where("by", "==", uid).get()).docs.map(d => d.data().who as string); }
  async setBlock(by: string, who: string, on: boolean) { const r = this.ref("blocks", key(JSON.stringify([by, who]))); if (on) await r.set({ by, who }); else await r.delete(); }
  async namesOf(ids: string[]) { const users = await Promise.all([...new Set(ids)].map(id => this.userById(id))); return Object.fromEntries(users.filter((u): u is UserRow => !!u).map(u => [u.id, u.name])); }
  async gangOf(uid: string) { const m = (await this.ref("memberships", uid).get()).data(); return m ? this.gangById(m.gangId) : null; }
  async gangById(id: string) { return value<GangRow>(await this.ref("gangs", id).get()); }
  async gangTaken(name: string, tag: string) {
    const docs = await Promise.all([this.ref("gangNames", key(name.toLowerCase())).get(), this.ref("gangTags", key(tag)).get()]);
    return docs.some(d => d.exists);
  }
  async createGang(name: string, tag: string, leader: string) {
    const g: GangRow = { id: `g${randomUUID()}`, name, tag, created: Date.now(), members: { [leader]: "leader" } };
    await this.transaction(async tx => {
      const nr = this.ref("gangNames", key(name.toLowerCase())), tr = this.ref("gangTags", key(tag)), mr = this.ref("memberships", leader);
      const docs = await Promise.all([tx.get(nr), tx.get(tr), tx.get(mr)]);
      if (docs.some(d => d.exists)) throw new Error("Gang name, tag or membership already taken");
      tx.create(nr, { gangId: g.id }); tx.create(tr, { gangId: g.id }); tx.create(mr, { gangId: g.id }); tx.create(this.ref("gangs", g.id), g);
    }); return g;
  }
  async setRank(gangId: string, uid: string, rank: Rank | null) {
    await this.transaction(async tx => {
      const gr = this.ref("gangs", gangId), mr = this.ref("memberships", uid);
      const [g, m] = await Promise.all([tx.get(gr), tx.get(mr)]);
      if (!g.exists) throw new Error("Unknown gang");
      if (rank && m.exists && m.data()!.gangId !== gangId) throw new Error("Already in another gang");
      tx.update(gr, new FieldPath("members", uid), rank ?? FieldValue.delete());
      if (rank) tx.set(mr, { gangId }); else if (m.data()?.gangId === gangId) tx.delete(mr);
    });
  }
  async deleteGang(id: string) {
    await this.transaction(async tx => {
      const gr = this.ref("gangs", id), g = value<GangRow>(await tx.get(gr)); if (!g) return;
      tx.delete(gr); tx.delete(this.ref("gangNames", key(g.name.toLowerCase()))); tx.delete(this.ref("gangTags", key(g.tag)));
      for (const uid of Object.keys(g.members)) tx.delete(this.ref("memberships", uid));
    });
  }
  async deleteUser(id: string) {
    const u = await this.userById(id); if (!u) return;
    const g = await this.gangOf(id);
    if (g) { if (Object.keys(g.members).length <= 1) await this.deleteGang(g.id); else await this.setRank(g.id, id, null); }
    const docs = (await Promise.all([
      this.db.collection("sessions").where("user", "==", id).get(),
      this.db.collection("friends").where("a", "==", id).get(), this.db.collection("friends").where("b", "==", id).get(),
      this.db.collection("blocks").where("by", "==", id).get(), this.db.collection("blocks").where("who", "==", id).get(),
    ])).flatMap((q) => q.docs.map((d) => d.ref));
    for (let i = 0; i < docs.length; i += 400) { const b = this.db.batch(); for (const r of docs.slice(i, i + 400)) b.delete(r); await b.commit(); }
    const b = this.db.batch();
    b.delete(this.ref("users", id)); b.delete(this.ref("usernames", key(u.name.toLowerCase())));
    if (u.firebaseUid) b.delete(this.ref("identities", key(u.firebaseUid)));
    await b.commit();
    if (u.firebaseUid) { try { await firebaseAdmin().auth.deleteUser(u.firebaseUid); } catch (e) { console.error("firebase deleteUser", e); } }
  }
  async topGangs(n: number) { return (await this.db.collection("gangs").get()).docs.map(d => d.data() as GangRow).map(g => ({ name: g.name, tag: g.tag, members: Object.keys(g.members).length })).sort((a,b) => b.members-a.members).slice(0,n); }
  async loadBase() { return await this.loadKv("city_base") as BaseOwner | null; }
  async saveBase(owner: BaseOwner | null) { await this.saveKv("city_base", owner); }
  async loadKv(k: string) { return (await this.ref("kv", key(k)).get()).data()?.value ?? null; }
  async saveKv(k: string, v: unknown) { await this.queue("kv", key(k), { key: k, value: v }); }
}
