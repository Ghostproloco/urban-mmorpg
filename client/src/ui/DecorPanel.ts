// Furniture bar shown while decorating your home: pick a piece, tap the floor to place it, or switch to Remove.
import { FURNITURE, FURNITURE_REFUND, furniturePrice, type WorldMeta } from "@urban/shared";

export class DecorPanel {
  private root = document.createElement("div");
  private tabs = document.createElement("div");
  private list = document.createElement("div");
  private count = document.createElement("span");
  active = false;
  mode: "place" | "remove" = "place";
  selected = "sofa";
  private cat = FURNITURE[0].id;
  onChange: (active: boolean) => void = () => {};

  constructor(private meta: WorldMeta) {
    this.root.className = "decor"; this.root.hidden = true;
    const top = document.createElement("div"); top.className = "decor-top";
    const place = this.modeBtn("Place", "place"), remove = this.modeBtn("Remove", "remove");
    const done = document.createElement("button"); done.className = "decor-done"; done.textContent = "Done";
    done.addEventListener("click", () => this.toggle(false));
    this.count.className = "decor-count";
    top.append(place, remove, this.count, done);
    this.tabs.className = "decor-tabs"; this.list.className = "decor-list";
    this.root.append(top, this.tabs, this.list);
    for (const ev of ["pointerdown", "keydown", "keyup"]) this.root.addEventListener(ev, (e) => e.stopPropagation());
    document.body.append(this.root);
    this.renderTabs(); this.renderList();
  }

  private modeBtn(label: string, mode: "place" | "remove") {
    const b = document.createElement("button"); b.textContent = label; b.dataset.mode = mode; b.className = "decor-mode";
    b.addEventListener("click", () => { this.mode = mode; this.syncModes(); });
    return b;
  }
  private syncModes() { this.root.querySelectorAll<HTMLButtonElement>(".decor-mode").forEach((b) => b.classList.toggle("on", b.dataset.mode === this.mode)); this.list.classList.toggle("dim", this.mode === "remove"); this.onChange(this.active); }
  setCount(n: number, max: number) { this.count.textContent = `${n}/${max}`; }

  toggle(on = !this.active) {
    this.active = on; this.root.hidden = !on; document.body.classList.toggle("decorating", on);
    this.syncModes(); this.onChange(on);
  }

  private renderTabs() {
    this.tabs.replaceChildren();
    for (const c of FURNITURE) {
      const b = document.createElement("button"); b.textContent = c.name; b.className = c.id === this.cat ? "on" : "";
      b.addEventListener("click", () => { this.cat = c.id; this.renderTabs(); this.renderList(); });
      this.tabs.append(b);
    }
  }
  private renderList() {
    this.list.replaceChildren();
    const c = FURNITURE.find((x) => x.id === this.cat)!;
    this.list.title = `Removing a piece gives back ${FURNITURE_REFUND * 100}% of its price.`;
    for (const id of c.items) {
      const o = this.meta.objects[id]; if (!o) continue;
      const b = document.createElement("button"); b.className = "decor-item" + (id === this.selected ? " on" : ""); b.title = id.replace(/_/g, " ");
      const img = document.createElement("img"); img.src = `assets/world/${o.file}`; img.alt = id;
      const tag = document.createElement("small"); tag.textContent = `$${furniturePrice(id)}`; b.append(img, tag);
      b.addEventListener("click", () => { this.selected = id; this.mode = "place"; this.renderList(); this.syncModes(); });
      this.list.append(b);
    }
  }
}
