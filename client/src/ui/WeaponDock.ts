import { WEAPONS } from "@urban/shared";

/** Two player-selected shortcuts. Equipment and ammunition remain server-owned. */
export class WeaponDock {
  private el = document.createElement("div");
  private picker = document.createElement("div");
  private slots = ["fists", "knife"];
  private owned: string[] = [];
  private equipped = "fists";
  private editing = -1;
  onEquip: (id: string) => void = () => {};
  onReload: () => void = () => {};
  onOpenChange: (open: boolean) => void = () => {};

  constructor() {
    try {
      const saved = JSON.parse(localStorage.getItem("urban.weaponSlots") ?? "null");
      if (Array.isArray(saved) && saved.length === 2 && saved.every(id => typeof id === "string" && WEAPONS[id])) this.slots = saved;
    } catch { /* use starter shortcuts */ }
    this.el.className = "weapon-dock";
    this.picker.className = "weapon-picker";
    this.picker.hidden = true;
    this.picker.setAttribute("role", "dialog");
    this.picker.setAttribute("aria-label", "Choose a shortcut weapon");
    document.getElementById("hud")!.append(this.el, this.picker);
    document.addEventListener("keydown", e => { if (e.key === "Escape") this.close(); });
    this.render();
  }

  setArsenal(owned: string[], equipped: string, ammo: number, reloadUntil: number) {
    this.owned = owned.filter(id => !!WEAPONS[id]); this.equipped = equipped;
    this.slots = this.slots.map((id, i) => this.owned.includes(id) ? id : this.owned[i] ?? this.owned[0] ?? "fists");
    this.render();
    const weapon = WEAPONS[equipped] ?? WEAPONS.fists;
    const reload = this.el.querySelector<HTMLButtonElement>(".dock-reload")!;
    reload.hidden = weapon.kind !== "gun";
    reload.textContent = reloadUntil > Date.now() ? "Reloading…" : `${ammo}/${weapon.magazine}`;
    reload.disabled = reloadUntil > Date.now();
    const pad = document.getElementById("attack-pad");
    pad?.classList.toggle("armed", equipped !== "fists");
    pad?.style.setProperty("--held-icon", `url("assets/weapons/${equipped}_icon.png")`);
    pad?.setAttribute("aria-label", `Attack with ${weapon.name}: drag up, down, left or right`);
    if (this.editing >= 0) this.showPicker(this.editing);
  }

  private render() {
    this.el.replaceChildren();
    this.slots.forEach((id, i) => {
      const wrap = document.createElement("div"); wrap.className = "dock-slot";
      const equip = document.createElement("button"); equip.className = "dock-equip";
      equip.classList.toggle("selected", id === this.equipped);
      equip.setAttribute("aria-pressed", String(id === this.equipped));
      equip.setAttribute("aria-label", `Equip shortcut ${i + 1}: ${WEAPONS[id]?.name ?? id}`);
      const img = document.createElement("img"); img.alt = "";
      img.src = id === "fists" ? "assets/ui/btn_punch.png" : `assets/weapons/${id}_icon.png`;
      equip.append(img); equip.disabled = !this.owned.includes(id);
      equip.onclick = () => this.onEquip(id);
      const edit = document.createElement("button"); edit.className = "dock-edit"; edit.textContent = "…";
      edit.setAttribute("aria-label", `Choose weapon for shortcut ${i + 1}`);
      edit.onclick = () => this.editing === i ? this.close() : this.showPicker(i);
      wrap.append(equip, edit); this.el.append(wrap);
    });
    const reload = document.createElement("button"); reload.className = "dock-reload"; reload.hidden = true;
    reload.setAttribute("aria-label", "Reload equipped weapon"); reload.onclick = () => this.onReload(); this.el.append(reload);
  }

  private close() {
    const open = this.editing >= 0;
    this.editing = -1; this.picker.hidden = true;
    if (open) this.onOpenChange(false);
  }

  private showPicker(index: number) {
    this.editing = index; this.picker.hidden = false; this.picker.replaceChildren(); this.onOpenChange(true);
    const title = document.createElement("strong"); title.textContent = `Weapon ${index + 1}`;
    const close = document.createElement("button"); close.textContent = "Close"; close.onclick = () => this.close();
    this.picker.append(title, close);
    for (const id of this.owned) {
      const b = document.createElement("button"); b.className = "weapon-choice";
      const img = document.createElement("img"); img.alt = ""; img.src = id === "fists" ? "assets/ui/btn_punch.png" : `assets/weapons/${id}_icon.png`;
      b.append(img, document.createTextNode(WEAPONS[id].name));
      b.onclick = () => {
        this.slots[index] = id;
        try { localStorage.setItem("urban.weaponSlots", JSON.stringify(this.slots)); } catch { /* session-only */ }
        this.close(); this.onEquip(id);
      };
      this.picker.append(b);
    }
  }
}
