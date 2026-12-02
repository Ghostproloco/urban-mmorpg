// Friends, blocks, private messages and gangs. Accounts only (guests are not persisted).
import {
  CHAT_MAX, GANG_MAX, GANG_NAME_RE, GANG_PRICE, GANG_TAG_RE, FRIENDS_MAX,
  type ClientMsg, type FriendInfo, type GangInfo, type ServerMsg,
} from "@urban/shared";
import type { Rank, Store } from "./store";
import { filterChat, type Player } from "./game";

interface Host {
  players: Map<string, Player>;
  wallet(p: Player): void;
}

const INVITE_MS = 120_000;

export class Social {
  /** pending gang invites: invited user id -> invite */
  private invites = new Map<string, { gangId: string; gang: string; tag: string; from: string; exp: number }>();

  constructor(private host: Host, private store: Store) {}

  private online(uid: string) { for (const p of this.host.players.values()) if (p.userId === uid) return p; return undefined; }
  private onlineByName(name: string) {
    const n = String(name ?? "").toLowerCase();
    for (const p of this.host.players.values()) if (p.name.toLowerCase() === n) return p;
    return undefined;
  }
  private notice(p: Player, text: string) { p.conn.send({ t: "notice", text }); }
  private clean(text: unknown) {
    if (typeof text !== "string") return "";
    return filterChat(text.slice(0, CHAT_MAX).replace(/[\u0000-\u001f]/g, "").trim());
  }

  // ------------------------------------------------------------------ state push
  async build(uid: string): Promise<ServerMsg> {
    const rows = await this.store.friendRows(uid);
    const blocks = await this.store.blocksOf(uid);
    const gang = await this.store.gangOf(uid);
    const ids = [...new Set([...rows.map((r) => (r.a === uid ? r.b : r.a)), ...blocks, ...Object.keys(gang?.members ?? {})])];
    const names = await this.store.namesOf(ids);
    const friends: FriendInfo[] = rows.map((r) => {
      const other = r.a === uid ? r.b : r.a;
      const status: FriendInfo["status"] = r.ok ? "friend" : r.a === uid ? "outgoing" : "incoming";
      return { name: names[other] ?? "?", online: !!this.online(other), status };
    }).sort((a, b) => Number(b.online) - Number(a.online) || a.name.localeCompare(b.name));
    let info: GangInfo | null = null;
    if (gang) {
      const order: Rank[] = ["leader", "officer", "member"];
      info = {
        name: gang.name, tag: gang.tag, rank: gang.members[uid],
        members: Object.entries(gang.members).map(([id, rank]) => ({ name: names[id] ?? "?", rank, online: !!this.online(id) }))
          .sort((a, b) => order.indexOf(a.rank) - order.indexOf(b.rank) || Number(b.online) - Number(a.online)),
      };
    }
    const inv = this.invites.get(uid);
    const invite = inv && inv.exp > Date.now() ? { gang: inv.gang, tag: inv.tag, from: inv.from } : null;
    return { t: "social", account: true, friends, blocked: blocks.map((b) => names[b] ?? "?"), gang: info, invite };
  }

  async push(uid: string) {
    const p = this.online(uid);
    if (p) p.conn.send(await this.build(uid));
  }

  private async pushRelated(uid: string) {
    const rows = await this.store.friendRows(uid);
    const gang = await this.store.gangOf(uid);
    const ids = new Set([...rows.map((r) => (r.a === uid ? r.b : r.a)), ...Object.keys(gang?.members ?? {})]);
    ids.delete(uid);
    await Promise.all([...ids].map((id) => this.push(id)));
  }

  async onJoin(p: Player) {
    if (!p.userId) { p.conn.send({ t: "social", account: false, friends: [], blocked: [], gang: null, invite: null }); return; }
    const g = await this.store.gangOf(p.userId);
    p.tag = g?.tag; p.gangId = g?.id;
    await this.push(p.userId);
    await this.pushRelated(p.userId);
  }

  async onLeave(p: Player) { if (p.userId) await this.pushRelated(p.userId); }

  // ------------------------------------------------------------------ messages
  async handle(p: Player, m: ClientMsg) {
    if (m.t === "pm") return this.pm(p, m.to, m.text);
    if (!p.userId) return this.notice(p, "Create an account (Register) to use friends and gangs.");
    if (m.t === "friend") return this.friend(p, p.userId, m.op, m.name);
    if (m.t === "gang") return this.gang(p, p.userId, m);
    if (m.t === "gchat") return this.gchat(p, m.text);
  }

  private pm(p: Player, to: unknown, text: unknown) {
    const now = Date.now();
    if (now - p.lastChat < 800) return;
    p.lastChat = now;
    const target = this.onlineByName(String(to ?? ""));
    const clean = this.clean(text);
    if (!clean) return;
    if (!target || target === p) return this.notice(p, `${String(to ?? "")} is not online.`);
    void this.store.blocksOf(target.userId ?? "").then((blocked) => {
      if (p.userId && blocked.includes(p.userId)) return this.notice(p, `${target.name} is not available.`);
      const msg: ServerMsg = { t: "pm", from: p.name, to: target.name, text: clean };
      target.conn.send(msg); p.conn.send(msg);
    });
  }

  private async friend(p: Player, uid: string, op: string, name: unknown): Promise<void> {
    const other = await this.store.userByName(String(name ?? ""));
    if (!other || other.id === uid) return this.notice(p, "Player not found.");
    const rows = await this.store.friendRows(uid);
    const row = rows.find((r) => r.a === other.id || r.b === other.id);
    if (op === "add") {
      const [mine, theirs] = await Promise.all([this.store.blocksOf(uid), this.store.blocksOf(other.id)]);
      if (mine.includes(other.id)) return this.notice(p, `Unblock ${other.name} first.`);
      if (theirs.includes(uid)) return this.notice(p, "Could not send the request.");
      if (row?.ok) return this.notice(p, `${other.name} is already your friend.`);
      if (row && row.a === other.id) return this.friend(p, uid, "accept", other.name);
      if (row) return this.notice(p, "Request already sent.");
      if (rows.filter((r) => r.ok).length >= FRIENDS_MAX) return this.notice(p, "Your friends list is full.");
      await this.store.setFriend(uid, other.id, false);
      const o = this.online(other.id);
      if (o) this.notice(o, `${p.name} sent you a friend request. Open Menu > Players to accept.`);
      this.notice(p, `Friend request sent to ${other.name}.`);
    } else if (op === "accept") {
      if (!row || row.ok || row.a !== other.id) return;
      await this.store.setFriend(other.id, uid, true);
      const o = this.online(other.id);
      if (o) this.notice(o, `${p.name} accepted your friend request.`);
      this.notice(p, `You and ${other.name} are now friends.`);
    } else if (op === "decline" || op === "remove") {
      if (!row) return;
      await this.store.setFriend(uid, other.id, null);
    } else if (op === "block") {
      await this.store.setBlock(uid, other.id, true);
      if (row) await this.store.setFriend(uid, other.id, null);
      this.notice(p, `${other.name} is blocked. They can't message you or send requests.`);
    } else if (op === "unblock") {
      await this.store.setBlock(uid, other.id, false);
    } else return;
    await Promise.all([this.push(uid), this.push(other.id)]);
  }

  private async membersPush(gangId: string) {
    const g = await this.store.gangById(gangId);
    if (!g) return;
    for (const id of Object.keys(g.members)) {
      const o = this.online(id);
      if (o) { o.tag = g.tag; o.gangId = g.id; }
    }
    await Promise.all(Object.keys(g.members).map((id) => this.push(id)));
  }

  private async gangSay(gangId: string, text: string) {
    const g = await this.store.gangById(gangId);
    for (const id of Object.keys(g?.members ?? {})) this.online(id)?.conn.send({ t: "gchat", from: "", text });
  }

  private async gang(p: Player, uid: string, m: Extract<ClientMsg, { t: "gang" }>) {
    const g = await this.store.gangOf(uid);
    const rank = g?.members[uid];
    switch (m.op) {
      case "create": {
        const name = String(m.name ?? "").trim().replace(/\s+/g, " "), tag = String(m.tag ?? "").trim().toUpperCase();
        if (g) return this.notice(p, "Leave your gang first.");
        if (!GANG_NAME_RE.test(name) || filterChat(name) !== name) return this.notice(p, "Gang name: 3-16 letters, numbers or spaces.");
        if (!GANG_TAG_RE.test(tag) || filterChat(tag) !== tag) return this.notice(p, "Gang tag: 2-4 letters or numbers.");
        if (p.money < GANG_PRICE) return this.notice(p, `Creating a gang costs $${GANG_PRICE}.`);
        if (await this.store.gangTaken(name, tag)) return this.notice(p, "That gang name or tag is taken.");
        p.money -= GANG_PRICE;
        this.host.wallet(p);
        const ng = await this.store.createGang(name, tag, uid);
        p.tag = ng.tag; p.gangId = ng.id;
        this.notice(p, `Gang [${tag}] ${name} created! (-$${GANG_PRICE}) Invite players from Menu > Gang.`);
        return this.push(uid);
      }
      case "invite": {
        if (!g || (rank !== "leader" && rank !== "officer")) return this.notice(p, "Only the leader and officers can invite.");
        if (Object.keys(g.members).length >= GANG_MAX) return this.notice(p, `A gang can have at most ${GANG_MAX} members.`);
        const t = this.onlineByName(m.name);
        if (!t?.userId) return this.notice(p, `${m.name} must be online and have an account.`);
        if (t.gangId) return this.notice(p, `${t.name} is already in a gang.`);
        if ((await this.store.blocksOf(t.userId)).includes(uid)) return this.notice(p, "Could not send the invite.");
        this.invites.set(t.userId, { gangId: g.id, gang: g.name, tag: g.tag, from: p.name, exp: Date.now() + INVITE_MS });
        this.notice(t, `${p.name} invited you to [${g.tag}] ${g.name}. Open Menu > Gang to accept.`);
        this.notice(p, `Invite sent to ${t.name}.`);
        return this.push(t.userId);
      }
      case "accept": {
        const inv = this.invites.get(uid);
        this.invites.delete(uid);
        if (!inv || inv.exp < Date.now()) { this.notice(p, "That invite expired."); return this.push(uid); }
        if (g) return this.notice(p, "Leave your gang first.");
        const target = await this.store.gangById(inv.gangId);
        if (!target) return this.push(uid);
        if (Object.keys(target.members).length >= GANG_MAX) return this.notice(p, "That gang is full.");
        await this.store.setRank(target.id, uid, "member");
        await this.gangSay(target.id, `${p.name} joined the gang.`);
        return this.membersPush(target.id);
      }
      case "decline": this.invites.delete(uid); return this.push(uid);
      case "leave": {
        if (!g) return;
        const others = Object.entries(g.members).filter(([id]) => id !== uid);
        if (rank === "leader" && others.length) {
          const next = others.find(([, r]) => r === "officer") ?? others[0];
          await this.store.setRank(g.id, next[0], "leader");
        }
        await this.store.setRank(g.id, uid, null);
        if (!others.length) await this.store.deleteGang(g.id);
        p.tag = undefined; p.gangId = undefined;
        this.notice(p, `You left [${g.tag}] ${g.name}.`);
        await this.gangSay(g.id, `${p.name} left the gang.`);
        await this.push(uid);
        return this.membersPush(g.id);
      }
      case "disband": {
        if (!g || rank !== "leader") return this.notice(p, "Only the leader can disband the gang.");
        await this.gangSay(g.id, `[${g.tag}] ${g.name} was disbanded.`);
        await this.store.deleteGang(g.id);
        for (const id of Object.keys(g.members)) { const o = this.online(id); if (o) { o.tag = undefined; o.gangId = undefined; } }
        return Promise.all(Object.keys(g.members).map((id) => this.push(id)));
      }
      case "kick": case "promote": case "demote": {
        if (!g || !rank) return;
        const other = await this.store.userByName(String(m.name ?? ""));
        const theirs = other ? g.members[other.id] : undefined;
        if (!other || !theirs || other.id === uid) return this.notice(p, "That player is not in your gang.");
        if (m.op === "kick") {
          if (!(rank === "leader" || (rank === "officer" && theirs === "member"))) return this.notice(p, "You can't kick that member.");
          await this.store.setRank(g.id, other.id, null);
          const o = this.online(other.id);
          if (o) { o.tag = undefined; o.gangId = undefined; this.notice(o, `You were kicked from [${g.tag}] ${g.name}.`); }
          await this.gangSay(g.id, `${other.name} was kicked by ${p.name}.`);
          await this.push(other.id);
        } else {
          if (rank !== "leader") return this.notice(p, "Only the leader can change ranks.");
          if (m.op === "promote") {
            if (theirs === "member") await this.store.setRank(g.id, other.id, "officer");
            else if (theirs === "officer") {                    // hand over leadership
              await this.store.setRank(g.id, other.id, "leader");
              await this.store.setRank(g.id, uid, "officer");
              await this.gangSay(g.id, `${other.name} is the new leader.`);
            }
          } else if (theirs === "officer") await this.store.setRank(g.id, other.id, "member");
        }
        return this.membersPush(g.id);
      }
    }
  }

  private async gchat(p: Player, text: unknown) {
    const now = Date.now();
    if (now - p.lastChat < 800) return;
    p.lastChat = now;
    if (!p.gangId) return this.notice(p, "You are not in a gang.");
    const clean = this.clean(text);
    if (!clean) return;
    const g = await this.store.gangById(p.gangId);
    for (const id of Object.keys(g?.members ?? {})) this.online(id)?.conn.send({ t: "gchat", from: p.name, text: clean });
  }
}
