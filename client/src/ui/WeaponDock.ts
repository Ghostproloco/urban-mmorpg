import { WEAPONS } from "@urban/shared";

/** Stable DOM: ammunition updates cannot replace a button under the player's finger. */
export class WeaponDock {
  private el = document.createElement("div");
  private picker = document.createElement("div");
  private slots = ["fists", "knife"];
  private owned: string[] = [];
  private equipped = "fists";
  private editing = -1;
  private equips: HTMLButtonElement[] = [];
  private reload = document.createElement("button");
  private ammoIcon = document.createElement("img");
  private ammoText = document.createElement("span");
  onEquip: (id: string) => void = () => {};
  onReload: () => void = () => {};
  onBack: (id: string) => void = () => {};
  private backSent = "?";
  onOpenChange: (open: boolean) => void = () => {};

  constructor() {
    try {
      const saved = JSON.parse(localStorage.getItem("urban.weaponSlots") ?? "null");
      if (Array.isArray(saved) && saved.length === 2 && saved.every(id => typeof id === "string" && WEAPONS[id])) this.slots = saved;
    } catch { /* use starter shortcuts */ }
    this.el.className = "weapon-dock"; this.el.setAttribute("aria-label", "Armas rápidas");
    this.picker.className = "weapon-picker"; this.picker.hidden = true;
    this.picker.setAttribute("role", "dialog"); this.picker.setAttribute("aria-label", "Elegir arma");
    for (let i=0;i<2;i++) {
      const wrap = document.createElement("div"); wrap.className = "dock-slot";
      const equip = document.createElement("button"); equip.className = "dock-equip";
      equip.innerHTML = '<img alt="" /><span class="dock-name"></span>';
      equip.onclick = () => this.onEquip(this.slots[i]); this.equips.push(equip);
      const edit = document.createElement("button"); edit.className = "dock-edit"; edit.textContent = "+";
      edit.setAttribute("aria-label", `Cambiar arma ${i+1}`);
      edit.onclick = () => this.editing === i ? this.close() : this.showPicker(i);
      wrap.append(equip, edit); this.el.append(wrap);
    }
    this.reload.className = "dock-reload"; this.reload.setAttribute("aria-label", "Recargar arma");
    this.reload.hidden = true; this.ammoIcon.alt = "";
    this.reload.append(this.ammoIcon, this.ammoText); this.reload.onclick = () => this.onReload(); this.el.append(this.reload);
    document.getElementById("hud")!.append(this.el, this.picker);
    document.addEventListener("keydown", e => { if (e.key === "Escape") this.close(); });
    this.paint();
  }
  private paint() {
    this.equips.forEach((equip,i) => {
      const id=this.slots[i], name=WEAPONS[id]?.name ?? id;
      equip.classList.toggle("selected",id===this.equipped); equip.setAttribute("aria-pressed",String(id===this.equipped));
      equip.setAttribute("aria-label",`Equipar ${name}`); equip.title=name; equip.disabled=!this.owned.includes(id);
      const img=equip.querySelector("img")!;
      const url=id==="fists"?"assets/ui/btn_punch.png":`assets/weapons/${id}_icon.png`;
      if(img.getAttribute("src")!==url)img.src=url;
      equip.querySelector("span")!.textContent=name;
    });
  }
  setArsenal(owned:string[],equipped:string,ammo:number,reloadUntil:number,shown=equipped) {
    const changed=this.owned.join(",")!==owned.join(",");
    this.owned=owned.filter(id=>!!WEAPONS[id]);this.equipped=equipped;
    this.slots=this.slots.map((id,i)=>this.owned.includes(id)?id:this.owned[i]??this.owned[0]??"fists");
    if (!this.slots.includes(equipped) && this.owned.includes(equipped)) this.slots[0] = equipped;
    this.paint();
    const w=WEAPONS[shown]??WEAPONS[equipped]??WEAPONS.fists;
    this.reload.hidden=w.kind!=="gun";this.reload.disabled=reloadUntil>Date.now();
    this.ammoText.textContent=reloadUntil>Date.now()?"…":`${ammo}/${w.magazine}`;
    this.reload.title=`${w.ammoName??"Balas"} · tocar para recargar`;
    this.ammoIcon.hidden=!w.element;
    if(w.element)this.ammoIcon.src=`assets/weapons/${w.id}_ammo.png`;
    const pad=document.getElementById("attack-pad");pad?.classList.toggle("armed",equipped!=="fists");
    pad?.style.setProperty("--held-icon",`url("assets/weapons/${equipped}_icon.png")`);
    pad?.setAttribute("aria-label",`Atacar con ${w.name}: desliza para apuntar`);
    // the quick slot that is not in the hand rides on the back (not for fists / knife)
    const back = this.slots.find(id => id !== equipped && this.owned.includes(id) && id !== "fists" && id !== "knife") ?? "";
    if (back !== this.backSent) { this.backSent = back; this.onBack(back); }
    if(changed && this.editing>=0)this.showPicker(this.editing);
  }
  isOpen() { return this.editing >= 0; }
  close() { const open=this.editing>=0;this.editing=-1;this.picker.hidden=true;if(open)this.onOpenChange(false); }
  private showPicker(index:number) {
    this.editing=index;this.picker.hidden=false;this.picker.replaceChildren();this.onOpenChange(true);
    const title=document.createElement("strong");title.textContent=`RANURA ${index+1}`;
    const close=document.createElement("button");close.textContent="Cerrar";close.onclick=()=>this.close();this.picker.append(title,close);
    for(const id of this.owned) {
      const b=document.createElement("button");b.className="weapon-choice";
      const img=document.createElement("img");img.alt="";img.src=id==="fists"?"assets/ui/btn_punch.png":`assets/weapons/${id}_icon.png`;
      b.append(img,document.createTextNode(WEAPONS[id].name));
      b.onclick=()=>{this.slots[index]=id;try{localStorage.setItem("urban.weaponSlots",JSON.stringify(this.slots));}catch{/* session only */}this.paint();this.close();this.onEquip(id);};
      this.picker.append(b);
    }
  }
}
