// In-game map editor for admins. Every change is sent to the server, which validates the
// admin role, applies it and echoes the accepted operations to all players.
import Phaser from "phaser";
import { inverseOps, layerFor, type EditOp, type MapData, type WorldMeta } from "@urban/shared";
import type { WorldRenderer } from "../world/WorldRenderer";

type Tool = "brush" | "rect" | "pick" | "object" | "erase";
type Tab = "ground" | "objects" | "decals";

const CAM_SPEED = 600;   // px/s at zoom 1

export class Editor {
  active = false;
  private root: HTMLDivElement;
  private tool: Tool = "brush";
  private tab: Tab = "ground";
  private ground = "grass1";
  private object = "tree_city";
  private grid!: Phaser.GameObjects.Graphics;
  private hover!: Phaser.GameObjects.Graphics;
  private ghost?: Phaser.GameObjects.Image;
  private down = false;
  private rectStart: { x: number; y: number } | null = null;
  private stroke: EditOp[] = [];
  private strokeInv: EditOp[] = [];
  private painted = new Set<number>();
  private undoStack: { ops: EditOp[]; inv: EditOp[] }[] = [];
  private redoStack: { ops: EditOp[]; inv: EditOp[] }[] = [];
  private showGrid = true;
  onToggle: (active: boolean) => void = () => {};

  constructor(private scene: Phaser.Scene, private map: () => MapData, private meta: WorldMeta,
    private renderer: () => WorldRenderer, private send: (ops: EditOp[]) => void, private sendMap: (m: MapData) => void) {
    this.root = document.createElement("div");
    this.root.className = "editor";
    this.root.innerHTML = `
      <div class="ed-head"><img class="ic" src="assets/ui/icon_tools.png" alt="" /><b>Map editor</b><span class="ed-pos"></span>
        <button class="ed-close" title="Exit (F2)">✕</button></div>
      <div class="ed-tools">
        <button data-tool="brush" title="Brush (B)">🖌️</button><button data-tool="rect" title="Rectangle fill (R)">▭</button>
        <button data-tool="pick" title="Pick tile (I)">💧</button><button data-tool="object" title="Place object (O)">🌳</button>
        <button data-tool="erase" title="Erase object (X)">🧽</button><button data-act="grid" title="Grid (G)">#</button>
      </div>
      <div class="ed-tabs"><button data-tab="ground">Ground</button><button data-tab="objects">Objects</button><button data-tab="decals">Flat</button></div>
      <input class="ed-search" placeholder="Search..." />
      <div class="ed-pal"></div>
      <div class="ed-foot">
        <button data-act="undo" title="Undo (Ctrl+Z)">↶</button><button data-act="redo" title="Redo (Ctrl+Y)">↷</button>
        <button data-act="export" title="Download map JSON">Export</button><button data-act="import" title="Load map JSON">Import</button>
        <input type="file" accept=".json,application/json" hidden />
      </div>
      <div class="ed-help muted">Move the camera with WASD / arrows / joystick. Buildings, doors and spawns are protected.</div>`;
    document.body.append(this.root);
    this.root.querySelector(".ed-close")!.addEventListener("click", () => this.toggle(false));
    this.root.querySelectorAll<HTMLButtonElement>("[data-tool]").forEach((b) => b.addEventListener("click", () => this.setTool(b.dataset.tool as Tool)));
    this.root.querySelectorAll<HTMLButtonElement>("[data-tab]").forEach((b) => b.addEventListener("click", () => this.setTab(b.dataset.tab as Tab)));
    this.root.querySelector(".ed-search")!.addEventListener("input", () => this.renderPalette());
    this.root.querySelectorAll<HTMLButtonElement>("[data-act]").forEach((b) => b.addEventListener("click", () => this.action(b.dataset.act!)));
    const file = this.root.querySelector<HTMLInputElement>("input[type=file]")!;
    file.addEventListener("change", async () => {
      const f = file.files?.[0]; file.value = "";
      if (!f) return;
      try {
        const m = JSON.parse(await f.text()) as MapData;
        if (confirm(`Replace the whole map for everyone with "${f.name}"? (${m.width}x${m.height})`)) this.sendMap(m);
      } catch { alert("That file is not valid JSON."); }
    });
    window.addEventListener("keydown", (e) => this.onKey(e));

    this.grid = scene.add.graphics().setDepth(999_990).setVisible(false);
    this.hover = scene.add.graphics().setDepth(999_991).setVisible(false);
    scene.input.on("pointerdown", (p: Phaser.Input.Pointer) => this.pointer("down", p));
    scene.input.on("pointermove", (p: Phaser.Input.Pointer) => this.pointer("move", p));
    scene.input.on("pointerup", (p: Phaser.Input.Pointer) => this.pointer("up", p));
    this.setTool("brush"); this.setTab("ground");
  }

  toggle(on = !this.active) {
    this.active = on;
    this.root.classList.toggle("open", on);
    this.grid.setVisible(on && this.showGrid);
    this.hover.setVisible(on);
    this.ghost?.setVisible(false);
    document.body.classList.toggle("editing", on);
    this.onToggle(on);
  }

  private setTool(t: Tool) {
    this.tool = t;
    this.root.querySelectorAll<HTMLButtonElement>("[data-tool]").forEach((b) => b.classList.toggle("on", b.dataset.tool === t));
    if ((t === "object") !== (this.tab !== "ground")) this.setTab(t === "object" ? "objects" : "ground", false);
  }

  private setTab(t: Tab, switchTool = true) {
    this.tab = t;
    this.root.querySelectorAll<HTMLButtonElement>("[data-tab]").forEach((b) => b.classList.toggle("on", b.dataset.tab === t));
    if (switchTool) { if (t === "ground" && (this.tool === "object" || this.tool === "erase")) this.setTool("brush"); if (t !== "ground" && this.tool !== "erase") this.setTool("object"); }
    this.renderPalette();
  }

  private renderPalette() {
    const q = this.root.querySelector<HTMLInputElement>(".ed-search")!.value.trim().toLowerCase();
    const pal = this.root.querySelector<HTMLDivElement>(".ed-pal")!;
    pal.innerHTML = "";
    const items: { name: string; src: string }[] = this.tab === "ground"
      ? Object.entries(this.meta.ground).map(([n, f]) => ({ name: n, src: `assets/world/${f}` }))
      : Object.entries(this.meta.objects).filter(([n]) => (layerFor(this.meta, n) === "decals") === (this.tab === "decals"))
        .map(([n, o]) => ({ name: n, src: `assets/world/${o.file}` }));
    for (const it of items.filter((i) => !q || i.name.includes(q))) {
      const b = document.createElement("button");
      b.className = "ed-item" + ((this.tab === "ground" ? this.ground : this.object) === it.name ? " on" : "");
      b.title = it.name;
      b.innerHTML = `<img src="${it.src}" alt="" loading="lazy" /><span>${it.name.replace(/_/g, " ")}</span>`;
      b.addEventListener("click", () => {
        if (this.tab === "ground") { this.ground = it.name; if (this.tool !== "rect") this.setTool("brush"); }
        else { this.object = it.name; this.setTool("object"); }
        this.renderPalette();
      });
      pal.append(b);
    }
  }

  private action(a: string) {
    if (a === "grid") { this.showGrid = !this.showGrid; this.grid.setVisible(this.active && this.showGrid); }
    else if (a === "undo") { const e = this.undoStack.pop(); if (e) { this.redoStack.push(e); this.send(e.inv); } }
    else if (a === "redo") { const e = this.redoStack.pop(); if (e) { this.undoStack.push(e); this.send(e.ops); } }
    else if (a === "export") {
      const blob = new Blob([JSON.stringify(this.map())], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url; link.download = `map-${new Date().toISOString().slice(0, 10)}.json`; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } else if (a === "import") this.root.querySelector<HTMLInputElement>("input[type=file]")!.click();
  }

  private onKey(e: KeyboardEvent) {
    if (e.key === "F2") { e.preventDefault(); if (this.enabled()) this.toggle(); return; }
    if (!this.active || document.activeElement instanceof HTMLInputElement) return;
    const k = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && k === "z") { e.preventDefault(); this.action(e.shiftKey ? "redo" : "undo"); }
    else if ((e.ctrlKey || e.metaKey) && k === "y") { e.preventDefault(); this.action("redo"); }
    else if (k === "b") this.setTool("brush"); else if (k === "r") this.setTool("rect"); else if (k === "i") this.setTool("pick");
    else if (k === "o") this.setTool("object"); else if (k === "x") this.setTool("erase"); else if (k === "g") this.action("grid");
    else if (k === "escape") this.toggle(false);
  }
  /** set by the scene: only admins may open the editor */
  enabled = () => false;

  // ------------------------------------------------------------------ painting
  private tileAt(p: Phaser.Input.Pointer) {
    const w = this.scene.cameras.main.getWorldPoint(p.x, p.y);
    const T = this.map().tile;
    return { wx: w.x, wy: w.y, tx: Math.floor(w.x / T), ty: Math.floor(w.y / T) };
  }

  private paint(tx: number, ty: number) {
    const m = this.map();
    if (tx < 0 || ty < 0 || tx >= m.width || ty >= m.height) return;
    const i = ty * m.width + tx;
    if (this.painted.has(i) || m.palette[m.ground[i]] === this.ground) return;
    this.painted.add(i);
    const op: EditOp = { k: "tile", x: tx, y: ty, name: this.ground };
    this.strokeInv.push(...inverseOps(m, [op]));
    this.stroke.push(op);
  }

  private flush(final: boolean) {
    if (this.stroke.length) {
      this.send(this.stroke);
      const last = this.undoStack[this.undoStack.length - 1];
      if (last && !final && (last as { open?: boolean }).open) { last.ops.push(...this.stroke); last.inv.unshift(...this.strokeInv); }
      else this.undoStack.push(Object.assign({ ops: [...this.stroke], inv: [...this.strokeInv] }, { open: !final }));
      this.redoStack.length = 0;
      this.stroke = []; this.strokeInv = [];
    }
    if (final) { const last = this.undoStack[this.undoStack.length - 1] as { open?: boolean } | undefined; if (last) last.open = false; this.painted.clear(); }
  }

  private commit(ops: EditOp[]) {
    if (!ops.length) return;
    const inv = inverseOps(this.map(), ops);
    this.send(ops);
    this.undoStack.push({ ops, inv });
    this.redoStack.length = 0;
  }

  private pointer(kind: "down" | "move" | "up", p: Phaser.Input.Pointer) {
    if (!this.active) return;
    const { wx, wy, tx, ty } = this.tileAt(p);
    const m = this.map(), T = m.tile;
    this.root.querySelector(".ed-pos")!.textContent = `${tx}, ${ty}`;
    // hover / previews
    this.hover.clear().lineStyle(2, 0xffd166, 1);
    if (this.rectStart && this.down) {
      const x0 = Math.min(this.rectStart.x, tx), y0 = Math.min(this.rectStart.y, ty);
      this.hover.fillStyle(0xffd166, 0.18).fillRect(x0 * T, y0 * T, (Math.abs(tx - this.rectStart.x) + 1) * T, (Math.abs(ty - this.rectStart.y) + 1) * T)
        .strokeRect(x0 * T, y0 * T, (Math.abs(tx - this.rectStart.x) + 1) * T, (Math.abs(ty - this.rectStart.y) + 1) * T);
    } else if (this.tool === "erase") {
      const hit = this.renderer().pick(wx, wy);
      if (hit) { const o = m[hit.layer][hit.index]; const om = this.meta.objects[o.type]; this.hover.lineStyle(2, 0xff5a5a, 1).strokeRect(o.x - om.w / 2, o.y - om.h, om.w, om.h); }
    } else this.hover.strokeRect(tx * T, ty * T, T, T);
    if (this.tool === "object") {
      if (!this.ghost || this.ghost.texture.key !== `obj_${this.object}`) { this.ghost?.destroy(); this.ghost = this.scene.add.image(0, 0, `obj_${this.object}`).setOrigin(0.5, 1).setAlpha(0.6).setDepth(999_992); }
      this.ghost.setVisible(true).setPosition(Math.round((tx + 0.5) * T), Math.round((ty + 1) * T - 6));
    } else this.ghost?.setVisible(false);

    if (kind === "down") {
      this.down = true;
      if (this.tool === "brush") { this.paint(tx, ty); this.flush(false); }
      else if (this.tool === "rect") this.rectStart = { x: tx, y: ty };
      else if (this.tool === "pick") {
        const name = m.palette[m.ground[ty * m.width + tx]];
        if (name && this.meta.ground[name]) { this.ground = name; this.setTool("brush"); this.setTab("ground", false); }
      } else if (this.tool === "object") {
        this.commit([{ k: "obj+", layer: layerFor(this.meta, this.object), type: this.object, x: Math.round((tx + 0.5) * T), y: Math.round((ty + 1) * T - 6) }]);
      } else if (this.tool === "erase") {
        const hit = this.renderer().pick(wx, wy);
        if (hit) { const o = m[hit.layer][hit.index]; this.commit([{ k: "obj-", layer: hit.layer, type: o.type, x: o.x, y: o.y }]); }
      }
    } else if (kind === "move" && this.down && this.tool === "brush") {
      this.paint(tx, ty);
      if (this.stroke.length >= 40) this.flush(false);
    } else if (kind === "up") {
      if (this.tool === "brush") this.flush(true);
      if (this.tool === "rect" && this.rectStart) {
        const ops: EditOp[] = [];
        const x0 = Math.max(0, Math.min(this.rectStart.x, tx)), x1 = Math.min(m.width - 1, Math.max(this.rectStart.x, tx));
        const y0 = Math.max(0, Math.min(this.rectStart.y, ty)), y1 = Math.min(m.height - 1, Math.max(this.rectStart.y, ty));
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++)
          if (m.palette[m.ground[y * m.width + x]] !== this.ground) ops.push({ k: "tile", x, y, name: this.ground });
        this.commit(ops.slice(0, 4000));
      }
      this.rectStart = null;
      this.down = false;
    }
  }

  /** per-frame: camera movement and grid */
  update(dt: number, v: { x: number; y: number }) {
    if (!this.active) return;
    const cam = this.scene.cameras.main;
    cam.scrollX += (v.x * CAM_SPEED * dt) / cam.zoom;
    cam.scrollY += (v.y * CAM_SPEED * dt) / cam.zoom;
    if (this.showGrid) {
      const T = this.map().tile, view = cam.worldView;
      this.grid.clear().lineStyle(1, 0xffffff, 0.12);
      for (let x = Math.floor(view.x / T) * T; x <= view.right; x += T) this.grid.lineBetween(x, view.y, x, view.bottom);
      for (let y = Math.floor(view.y / T) * T; y <= view.bottom; y += T) this.grid.lineBetween(view.x, y, view.right, y);
    }
  }
}
