import { HATS, STATUS_MAX, badgesOf, headOwned, type Appearance, type PlayerProfile } from "@urban/shared";
import { startPreview } from "./CharPreview";

/** Player card: avatar walking towards you, status, stats and actions; your own card lets you edit your look and status.
 *  All text from players is inserted as textContent. */
export class PlayerPanel {
  private backdrop = document.createElement("div");
  private content = document.createElement("div");
  private title = document.createElement("h2");
  private profile: PlayerProfile | null = null;
  private editing = false;
  private draft: Appearance = { head: "default", body: "default" };
  private stops: (() => void)[] = [];
  myId = "";
  /** character data for the preview and the editor */
  chars: { head: string[]; body: string[]; meta: any } = { head: [], body: [], meta: null };
  onOpenChange: (open: boolean) => void = () => {};
  onFriend: (name: string) => void = () => {};
  onMessage: (name: string) => void = () => {};
  inv = (): Record<string,number> => ({});
  onLook: (look: Appearance) => void = () => {};
  onStatus: (text: string) => void = () => {};

  constructor() {
    this.backdrop.className = "player-panel";
    this.backdrop.innerHTML = '<div class="player-card" role="dialog" aria-modal="true"><div class="player-card-top"></div><div class="player-card-content"></div></div>';
    const top = this.backdrop.querySelector(".player-card-top")!;
    const close = document.createElement("button"); close.textContent = "✕"; close.className = "player-close"; close.setAttribute("aria-label", "Close");
    top.append(this.title, close);
    this.content = this.backdrop.querySelector(".player-card-content")!;
    close.addEventListener("click", () => this.close());
    this.backdrop.addEventListener("click", (e) => { if (e.target === this.backdrop) this.close(); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && this.isOpen()) this.close(); });
    document.body.append(this.backdrop);
  }

  isOpen() { return this.backdrop.classList.contains("open"); }
  close() { this.stopAll(); this.editing = false; this.backdrop.classList.remove("open"); this.onOpenChange(false); }
  private stopAll() { for (const s of this.stops) s(); this.stops = []; }
  showProfile(p: PlayerProfile) {
    const wasOpen = this.isOpen();
    this.profile = p; if (!(wasOpen && this.editing && p.id === this.myId)) this.editing = false;
    this.render(); this.backdrop.classList.add("open"); this.onOpenChange(true);
  }
  /** the server accepted a new look for us: show it */
  updateLook(look: Appearance) { if (this.profile && this.profile.id === this.myId) { this.profile.look = { ...look }; if (this.isOpen() && !this.editing) this.render(); } }

  private el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", text = "") {
    const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e;
  }
  private button(text: string, action: () => void, className = "") {
    const b = this.el("button", "panel-action " + className, text); b.addEventListener("click", action); return b;
  }
  private stat(label: string, value: string) {
    const box = this.el("div", "profile-stat"); box.append(this.el("strong", "", value), this.el("span", "", label)); return box;
  }
  private preview(look: () => Appearance, cls = "profile-figure") {
    const wrap = this.el("div", cls);
    const cv = this.el("canvas"); cv.width = 150; cv.height = 180;
    cv.setAttribute("role", "img"); cv.setAttribute("aria-label", "Player avatar");
    this.stops.push(startPreview(cv, this.chars.meta, look, { scale: 2.5, southOnly: true }));
    wrap.append(cv); return wrap;
  }

  private render() {
    this.stopAll();
    this.content.replaceChildren();
    const p = this.profile; if (!p) return;
    if (this.editing) return this.renderEdit();
    const mine = p.id === this.myId;
    this.title.textContent = mine ? "MY PROFILE" : "CITIZEN CARD";
    const hero = this.el("div", "profile-hero");
    const left = this.el("div", "profile-left");
    left.append(this.preview(() => p.look));
    const badge = this.el("span", "profile-badge " + (p.online ? "on" : ""), p.online ? "● Online" : "○ Offline");
    left.append(badge);

    const info = this.el("div", "profile-main");
    const head = this.el("div", "profile-name");
    head.append(this.el("h3", "", p.name));
    if (p.tag) head.append(this.el("span", "profile-tag", `[${p.tag}]`));
    const sub = this.el("p", "profile-sub", `${p.guest ? "Guest" : "Citizen"} · joined ${new Date(p.joined).toLocaleDateString()}`);
    const status = this.el("div", "profile-status");
    status.append(this.el("span", "profile-status-label", "STATUS"), this.el("p", "", p.status || (mine ? "Tap ✎ to write a status…" : "No status yet.")));
    if (mine && !p.guest) {
      const edit = this.el("button", "status-edit", "✎"); edit.setAttribute("aria-label", "Edit status");
      edit.addEventListener("click", () => this.editStatus(status, p));
      status.append(edit);
    }
    const stats = this.el("div", "profile-stats");
    stats.append(this.stat("KILLS", p.kills.toLocaleString()), this.stat("NPC KILLS", (p.npcKills ?? 0).toLocaleString()), this.stat("DEATHS", p.deaths.toLocaleString()),
      this.stat("K / D", (p.kills / Math.max(1, p.deaths)).toFixed(2)),
      this.stat("PLAY TIME", `${Math.floor(p.playSeconds / 3600)}h ${Math.floor(p.playSeconds % 3600 / 60)}m`));
    const hat = p.look.hat ? HATS[p.look.hat] : null;
    const wear = this.el("p", "profile-wear", hat ? `Wearing: ${hat.name}` : "No hat");
    const actions = this.el("div", "profile-actions");
    if (mine) actions.append(this.button("✎ EDIT CHARACTER", () => { this.editing = true; this.draft = { ...p.look }; this.render(); }, "primary"));
    else actions.append(this.button("＋ Add friend", () => this.onFriend(p.name), "primary"), this.button("✉ Message", () => this.onMessage(p.name)));
    actions.append(this.button("Close", () => this.close(), "ghost"));
    const badges = this.el("div", "profile-badges");
    for (const b of badgesOf(p)) { const e = this.el("span", "pbadge" + (b.have ? " have" : ""), b.icon); e.title = `${b.name}: ${b.text}`; e.setAttribute("aria-label", `${b.name}${b.have ? "" : " (locked)"}: ${b.text}`); badges.append(e); }
    info.append(head, sub, status, stats, badges, wear, actions);
    hero.append(left, info);
    this.content.append(hero);
  }

  private editStatus(box: HTMLElement, p: PlayerProfile) {
    box.replaceChildren();
    const input = this.el("input", "status-input"); input.maxLength = STATUS_MAX; input.value = p.status ?? ""; input.placeholder = "What are you up to?";
    const save = this.el("button", "status-save", "Save");
    const done = () => { const v = input.value.trim(); this.onStatus(v); p.status = v; this.render(); };
    save.addEventListener("click", done);
    input.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Enter") done(); if (e.key === "Escape") this.render(); });
    box.append(input, save); input.focus();
  }

  private renderEdit() {
    this.title.textContent = "EDIT CHARACTER";
    const wrap = this.el("div", "profile-hero");
    const left = this.el("div", "profile-left");
    left.append(this.preview(() => this.draft));
    const pick = this.el("div", "profile-main look-edit");
    const owned = (k: "head" | "body" | "hat") => {
      if (k === "hat") return ["", ...Object.keys(HATS).filter((id) => (this.inv()[`hat_${id}`] ?? 0) > 0)];
      return this.chars[k].filter((id) => k === "head" ? headOwned(this.inv(), id) || id === this.profile?.look.head : id === "default" || id === this.profile?.look.body || (this.inv()[`outfit_${id}`] ?? 0) > 0);
    };
    const name = (k: "head" | "body" | "hat", id: string) => k === "hat" ? (id ? HATS[id]?.name ?? id : "No hat")
      : k === "head" ? `Face ${this.chars.head.indexOf(id) + 1}` : id.replace(/_/g, " ");
    const row = (k: "head" | "body" | "hat", text: string) => {
      const r = this.el("div", "look-row");
      const prev = this.el("button", "", "‹"); prev.setAttribute("aria-label", `Previous ${text}`);
      const next = this.el("button", "", "›"); next.setAttribute("aria-label", `Next ${text}`);
      const lab = this.el("span");
      const cur = () => (k === "hat" ? this.draft.hat ?? "" : this.draft[k]);
      const upd = () => { const l = owned(k); lab.replaceChildren(this.el("small", "", text), this.el("b", "", name(k, cur()))); lab.title = `${l.indexOf(cur()) + 1}/${l.length}`; };
      const step = (d: number) => {
        const l = owned(k), v = l[(l.indexOf(cur()) + d + l.length) % l.length];
        if (k === "hat") { const { hat: _old, ...rest } = this.draft; this.draft = v ? { ...rest, hat: v } : rest; }
        else this.draft = { ...this.draft, [k]: v };
        upd();
      };
      prev.addEventListener("click", () => step(-1)); next.addEventListener("click", () => step(1)); upd();
      r.append(prev, lab, next); return r;
    };
    const note = this.el("p", "profile-sub", "Only what you own is listed. Heads and outfits: Clothing Store · Hats: Hat Shop · Rare hats: PK Rewards.");
    const actions = this.el("div", "profile-actions");
    actions.append(this.button("SAVE", () => { this.onLook({ ...this.draft, hat: this.draft.hat ?? "" }); this.editing = false; if (this.profile) this.profile.look = { ...this.draft }; this.render(); }, "primary"),
      this.button("Cancel", () => { this.editing = false; this.render(); }, "ghost"));
    pick.append(row("head", "FACE"), row("body", "OUTFIT"), row("hat", "HAT"), note, actions);
    wrap.append(left, pick);
    this.content.append(wrap);
  }
}
