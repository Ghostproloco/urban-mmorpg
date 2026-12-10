// Fish Market window: sell everything you caught and see your fishing album (species found, how many).
import { FISH, fishDexKey, fishItem } from "@urban/shared";

export class FishAlbum {
  private root = document.createElement("div");
  private grid: HTMLElement;
  private summary: HTMLElement;
  private sell: HTMLButtonElement;
  inv: () => Record<string, number> = () => ({});
  onSell = () => {};
  onOpenChange = (_open: boolean) => {};

  constructor() {
    this.root.className = "recycler-dialog fish-album";
    this.root.innerHTML = `<section role="dialog" aria-modal="true" aria-label="Fish Market">
      <button class="recycler-close" aria-label="Cerrar">×</button>
      <h2>Fish Market · Álbum de pesca</h2>
      <p class="fish-summary"></p><button class="recycler-sell"></button>
      <div class="fish-grid"></div>
      <p class="muted">Pesca en la orilla o en el muelle mirando al agua: pulsa E, espera a que pique y vuelve a pulsar E rápido. Algunos peces solo salen de noche o de día.</p>
    </section>`;
    this.grid = this.root.querySelector(".fish-grid")!;
    this.summary = this.root.querySelector(".fish-summary")!;
    this.sell = this.root.querySelector(".recycler-sell")!;
    this.sell.onclick = () => this.onSell();
    this.root.querySelector(".recycler-close")!.addEventListener("click", () => this.close());
    this.root.addEventListener("click", (e) => { if (e.target === this.root) this.close(); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && this.isOpen()) this.close(); });
    document.body.append(this.root);
  }
  isOpen() { return this.root.classList.contains("open"); }
  open() { this.root.classList.add("open"); this.refresh(); this.onOpenChange(true); }
  close() { this.root.classList.remove("open"); this.onOpenChange(false); }
  refresh() {
    if (!this.isOpen()) return;
    const inv = this.inv();
    let n = 0, total = 0, found = 0;
    for (const f of FISH) { const c = inv[fishItem(f.id)] ?? 0; n += c; total += c * f.price; if (inv[fishDexKey(f.id)]) found++; }
    this.summary.textContent = `Álbum: ${found}/${FISH.length} especies · En la mochila: ${n} (${"$" + total})`;
    this.sell.textContent = n ? `Vender todo · $${total}` : "No llevas pescado";
    this.sell.disabled = !n;
    this.grid.innerHTML = FISH.map((f) => {
      const got = inv[fishDexKey(f.id)] ?? 0;
      const when = f.when === "night" ? " · de noche" : f.when === "day" ? " · de día" : "";
      return `<div class="fish-card ${got ? "" : "unknown"} r-${f.rarity.replace(/\s/g, "-")}">
        <img src="assets/ui/fish/${f.id}.png" alt="">
        <b>${got ? f.name : "???"}</b><small>${f.rarity}${when}</small><small>${got ? `pescados: ${got} · $${f.price}` : "sin descubrir"}</small></div>`;
    }).join("");
  }
}
