import type { Appearance, PlayerProfile } from "@urban/shared";
import { startPreview } from "./CharPreview";

/** Player card. All text from players is inserted as textContent. */
export class PlayerPanel {
  private backdrop = document.createElement("div");
  private content = document.createElement("div");
  private title = document.createElement("h2");
  private profile: PlayerProfile | null = null;
  private editing = false;
  private draft: Appearance = { head: "default", body: "default" };
  private stop: (() => void) | null = null;
  myId = "";
  /** character data for the preview and the editor */
  chars: { head: string[]; body: string[]; meta: any } = { head: [], body: [], meta: null };
  onOpenChange: (open: boolean) => void = () => {};
  onFriend: (name: string) => void = () => {};
  onMessage: (name: string) => void = () => {};
  inv = (): Record<string,number> => ({});
  onLook: (look: Appearance) => void = () => {};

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
  close() { this.stop?.(); this.stop = null; this.editing = false; this.backdrop.classList.remove("open"); this.onOpenChange(false); }
  showProfile(p: PlayerProfile) {
    const wasOpen = this.isOpen();
    this.profile = p; if (!(wasOpen && this.editing && p.id === this.myId)) this.editing = false;
    this.render(); this.backdrop.classList.add("open"); this.onOpenChange(true);
  }
  /** the server accepted a new look for us: show it */
  updateLook(look: Appearance) { if (this.profile && this.profile.id === this.myId) { this.profile.look = { ...look }; if (this.isOpen() && !this.editing) this.render(); } }

  private button(text: string, action: () => void, className = "") {
    const b = document.createElement("button"); b.className = "panel-action " + className; b.textContent = text;
    b.addEventListener("click", action); return b;
  }
  private stat(label: string, value: string) {
    const box = document.createElement("div"); box.className = "profile-stat";
    const n = document.createElement("strong"); n.textContent = value;
    const l = document.createElement("span"); l.textContent = label;
    box.append(n, l); return box;
  }
  private preview(look: () => Appearance) {
    const cv = document.createElement("canvas"); cv.width = 150; cv.height = 190; cv.className = "profile-figure";
    cv.setAttribute("role", "img"); cv.setAttribute("aria-label", "Player body and face");
    this.stop = startPreview(cv, this.chars.meta, look, 2.6);
    return cv;
  }

  private render() {
    this.stop?.(); this.stop = null;
    this.content.replaceChildren();
    const p = this.profile; if (!p) return;
    if (this.editing) return this.renderEdit();
    this.title.textContent = "CITIZEN CARD";
    const hero = document.createElement("div"); hero.className = "profile-hero";
    const info = document.createElement("div"); info.className = "profile-main";
    const name = document.createElement("h3"); name.textContent = p.name;
    const subtitle = document.createElement("p"); subtitle.textContent = `${p.tag ? `[${p.tag}] · ` : ""}${p.guest ? "Guest · stats reset on disconnect" : "Urban City citizen"} · ${p.online ? "Online" : "Offline"}`;
    const stats = document.createElement("div"); stats.className = "profile-stats";
    stats.append(this.stat("KILLS", p.kills.toLocaleString()), this.stat("DEATHS", p.deaths.toLocaleString()),
      this.stat("PLAY TIME", `${Math.floor(p.playSeconds / 3600)}h ${Math.floor(p.playSeconds % 3600 / 60)}m`),
      this.stat("K / D", (p.kills / Math.max(1, p.deaths)).toFixed(2)));
    const joined = document.createElement("p"); joined.className = "profile-joined";
    joined.textContent = `Joined ${new Date(p.joined).toLocaleDateString()} · ${p.guest ? "temporary guest" : "registered account"}`;
    const actions = document.createElement("div"); actions.className = "profile-actions";
    if (p.id === this.myId) actions.append(this.button("EDIT LOOK", () => { this.editing = true; this.draft = { ...p.look }; this.render(); }, "primary"));
    else actions.append(this.button("Add friend", () => this.onFriend(p.name)), this.button("Message", () => this.onMessage(p.name)));
    const status = document.createElement("p"); status.className="citizen-status"; status.textContent = p.tag ? `Gang • ${p.tag}` : "Independent citizen";
    info.append(name, subtitle, status, stats, joined, actions);
    hero.append(this.preview(() => p.look), info);
    this.content.append(hero);
  }

  private renderEdit() {
    this.title.textContent = "EDIT LOOK";
    const wrap = document.createElement("div"); wrap.className = "profile-hero";
    const pick = document.createElement("div"); pick.className = "profile-main look-edit";
    const labels: Record<string, HTMLElement> = {};
    const row = (k: "head" | "body", text: string) => {
      const r = document.createElement("div"); r.className = "look-row";
      const prev = document.createElement("button"); prev.textContent = "‹"; prev.setAttribute("aria-label", `Previous ${text}`);
      const next = document.createElement("button"); next.textContent = "›"; next.setAttribute("aria-label", `Next ${text}`);
      const lab = document.createElement("span"); labels[k] = lab;
      const upd = () => { lab.textContent = `${text} ${this.chars[k].indexOf(this.draft[k]) + 1}/${this.chars[k].length}`; };
      const step = (d: number) => { const l = this.chars[k].filter(id=>k==="head" || id==="default" || id===this.profile?.look.body || (this.inv()[`outfit_${id}`]??0)>0); this.draft = { ...this.draft, [k]: l[(l.indexOf(this.draft[k]) + d + l.length) % l.length] }; upd(); };
      prev.addEventListener("click", () => step(-1)); next.addEventListener("click", () => step(1)); upd();
      r.append(prev, lab, next); return r;
    };
    const note = document.createElement("p"); note.className = "profile-joined"; note.textContent = "Owned clothes can be equipped here. Buy new outfits at the Clothing Store.";
    const actions = document.createElement("div"); actions.className = "profile-actions";
    actions.append(this.button("SAVE", () => { this.onLook(this.draft); this.editing = false; if (this.profile) this.profile.look = { ...this.draft }; this.render(); }, "primary"),
      this.button("Cancel", () => { this.editing = false; this.render(); }));
    pick.append(row("head", "Face"), row("body", "Body"), note, actions);
    wrap.append(this.preview(() => this.draft), pick);
    this.content.append(wrap);
  }
}
