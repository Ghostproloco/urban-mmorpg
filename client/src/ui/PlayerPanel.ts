import { HATS, WEAPONS, STATUS_MAX, badgesOf, headOwned, type Appearance, type PlayerProfile } from "@urban/shared";
import { startPreview } from "./CharPreview";

/** Player card: avatar walking towards you, status, stats and actions; your own card lets you edit your look and status.
 *  All text from players is inserted as textContent. */
export class PlayerPanel {
  private backdrop = document.createElement("div");
  private content = document.createElement("div");
  private title = document.createElement("h2");
  private profile: PlayerProfile | null = null;
  private editing = false;
  private page = 0;
  private buttonsHidden = false;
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
  onInventory: () => void = () => {};
  onTrade: (id: string, name: string) => void = () => {};

  constructor() {
    this.backdrop.className = "player-panel city-profile";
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
  close() { this.stopAll(); this.editing = false; this.buttonsHidden = false; document.body.classList.remove("profile-open", "profile-hide-buttons"); this.backdrop.classList.remove("open"); this.onOpenChange(false); }
  private stopAll() { for (const s of this.stops) s(); this.stops = []; }
  showProfile(p: PlayerProfile) {
    const wasOpen = this.isOpen();
    if (!wasOpen || this.profile?.id !== p.id) this.page = 0;
    this.profile = p; if (!(wasOpen && this.editing && p.id === this.myId)) this.editing = false;
    this.render(); this.backdrop.classList.add("open"); document.body.classList.add("profile-open"); this.onOpenChange(true);
  }
  /** the server accepted a new look for us: show it */
  updateLook(look: Appearance) { if (this.profile && this.profile.id === this.myId) { this.profile.look = { ...look }; if (this.isOpen() && !this.editing) this.render(); } }

  private el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", text = "") {
    const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e;
  }
  private button(text: string, action: () => void, className = "") {
    const b = this.el("button", "panel-action " + className, text); b.addEventListener("click", action); return b;
  }
  private preview(look: () => Appearance, cls = "profile-figure") {
    const wrap = this.el("div", cls);
    const cv = this.el("canvas"); cv.width = 240; cv.height = 300;
    cv.setAttribute("role", "img"); cv.setAttribute("aria-label", "Player avatar");
    this.stops.push(startPreview(cv, this.chars.meta, look, { scale: 3.4, southOnly: true }));
    wrap.append(cv); return wrap;
  }

  private render() {
    this.stopAll();
    this.content.replaceChildren();
    const p = this.profile; if (!p) return;
    this.backdrop.classList.toggle("profile-editing", this.editing);
    this.backdrop.querySelector(".profile-footer")?.remove();
    this.title.textContent = p.name + (p.tag ? ` [${p.tag}]` : "");
    if (p.admin || p.title) {                                   // staff badges: ADMIN in red, MANAGER in gold
      const badges = this.el("span", "staff-badges");
      if (p.admin) badges.append(this.el("b", "staff-admin", "ADMIN"));
      if (p.title) badges.append(this.el("b", "staff-title", p.title.toUpperCase()));
      this.title.append(" ", badges);
    }
    if (this.editing) { this.renderEdit(); return; }
    const mine = p.id === this.myId;
    const tabs = this.el("nav", "profile-tabs"); tabs.setAttribute("aria-label", "Secciones del perfil");
    ["Ficha", "Combate", "Logros", "Estado"].forEach((label, index) => {
      const button = this.button(label, () => { this.page = index; this.render(); }); button.dataset.page = String(index);
      button.classList.toggle("selected", this.page === index); button.setAttribute("aria-current", this.page === index ? "page" : "false"); tabs.append(button);
    });
    this.content.append(tabs);
    const layout = this.el("div", "citizen-layout");
    const info = this.el("section", "citizen-info");
    info.setAttribute("aria-live", "polite");
    info.append(this.el("h3", "citizen-page-title", ["Información", "Estadísticas", "Logros", "Estado"][this.page]));
    const rows = this.el("dl", "citizen-rows");
    const row = (label: string, value: string, cls = "") => {
      rows.append(this.el("dt", "", label), this.el("dd", cls, value));
    };
    if (this.page === 0) {
      row("Tiempo", `${Math.floor(p.playSeconds / 3600)} h ${Math.floor(p.playSeconds % 3600 / 60)} min`);
      row("Conexión", p.online ? "En línea" : "Desconectado");
      row("Cuenta", p.guest ? "Invitado" : "Ciudadano");
      row("Pandilla", p.tag ? `[${p.tag}]` : "Sin pandilla");
      if (mine && p.money !== undefined) row("Dinero", "$ " + p.money.toLocaleString("es-ES"), "citizen-cash");
      if (p.hp !== undefined && p.maxHp !== undefined) row("Salud", `${Math.max(0, p.hp)}/${p.maxHp}`, p.hp < p.maxHp / 2 ? "citizen-danger" : "");
      row("Desde", new Date(p.joined).toLocaleDateString("es-ES"));
      info.append(rows);
    } else if (this.page === 1) {
      if (p.level) row("Nivel", String(p.level));
      row("Bajas", p.kills.toLocaleString("es-ES"), "citizen-danger");
      row("Bajas NPC", (p.npcKills ?? 0).toLocaleString("es-ES"), "citizen-danger");
      row("Muertes", p.deaths.toLocaleString("es-ES"));
      row("K / D", (p.kills / Math.max(1, p.deaths)).toFixed(2));
      row("Tiempo", `${Math.floor(p.playSeconds / 3600)} h ${Math.floor(p.playSeconds % 3600 / 60)} min`);
      info.append(rows);
    } else if (this.page === 2) {
      const list = this.el("div", "citizen-achievements");
      for (const badge of badgesOf(p)) {
        const card = this.el("div", "citizen-achievement" + (badge.have ? " earned" : ""));
        const icon = this.el("img"); icon.src = "assets/ui/icon_trophy.png"; icon.alt = "";
        card.append(icon, this.el("strong", "", badge.name), this.el("span", "", badge.text),
          this.el("small", "", badge.have ? "Conseguido" : "Pendiente"));
        list.append(card);
      }
      info.append(list);
    } else {
      const status = this.el("div", "citizen-status");
      status.append(this.el("p", "", p.status || "Sin estado todavía."));
      if (mine && !p.guest) status.append(this.button("Cambiar estado", () => this.editStatus(status, p)));
      info.append(status);
    }
    const pager = this.el("nav", "citizen-pager"); pager.setAttribute("aria-label", "Páginas del perfil");
    const prev = this.button("Anterior", () => { this.page = (this.page + 3) % 4; this.render(); }, "page-prev");
    const next = this.button("Siguiente", () => { this.page = (this.page + 1) % 4; this.render(); }, "page-next");
    pager.append(prev, this.el("span", "", `${this.page + 1} / 4`), next);
    info.append(pager);
    const avatar = this.el("aside", "citizen-avatar");
    avatar.append(this.preview(() => p.look, "citizen-figure"),
      this.el("span", "citizen-presence", p.online ? "En línea" : "Desconectado"));
    const equipment = this.el("div", "citizen-equipment");
    const inventory = this.button("Inventario", () => { this.close(); this.onInventory(); }, "citizen-item");
    const bag = this.el("img"); bag.src = "assets/ui/icon_bag.png"; bag.alt = ""; inventory.prepend(bag);
    if (mine) equipment.append(inventory);
    if (p.weapon && WEAPONS[p.weapon]) {
      const weapon = this.el("div", "citizen-item citizen-weapon");
      const icon = this.el("img"); icon.src = p.weapon === "fists" ? "assets/ui/btn_punch.png" : `assets/weapons/${p.weapon}_icon.png`; icon.alt = "";
      weapon.append(icon, this.el("span", "", WEAPONS[p.weapon].name)); equipment.append(weapon);
    }
    const statusButton = this.button("Estado", () => { this.page = 3; this.render(); }, "citizen-status-button");
    avatar.append(equipment, statusButton);
    layout.append(info, avatar); this.content.append(layout);
    const footer = this.el("footer", "profile-footer city-footer");
    footer.append(this.button("Atrás", () => this.close(), "footer-back"),
      this.button("Logros", () => { this.page = 2; this.render(); }, "footer-achievements"),
      this.button(this.buttonsHidden ? "Mostrar botones" : "Ocultar botones", () => {
        this.buttonsHidden = !this.buttonsHidden;
        document.body.classList.toggle("profile-hide-buttons", this.buttonsHidden); this.render();
      }, "footer-hide"));
    if (mine) footer.append(this.button("Editar", () => { this.editing = true; this.draft = { ...p.look }; this.render(); }, "footer-edit"));
    else footer.append(this.button("Añadir amigo", () => this.onFriend(p.name), "footer-edit"),
      this.button("Mensaje", () => this.onMessage(p.name), "footer-message"),
      ...(p.online ? [this.button("Intercambiar espada", () => { this.close(); this.onTrade(p.id, p.name); }, "footer-trade")] : []));
    this.backdrop.querySelector(".player-card")!.append(footer);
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
    this.title.textContent = "Editar personaje";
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
