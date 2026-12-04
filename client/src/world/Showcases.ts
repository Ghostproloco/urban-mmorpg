// Armory display cases: every `arm_showcase` object of the map holds one weapon on sale (price order, see
// armoryShowcaseOrder). The weapon floats in the lit glass with its price on the plate; tapping the case (or pressing
// E next to it) opens that weapon's buy card in the shop window. The server still decides every purchase.
import Phaser from "phaser";
import { WEAPONS, armoryShowcaseOrder, type MapData } from "@urban/shared";

interface Item { id: string; x: number; y: number; img: Phaser.GameObjects.Image; glow: Phaser.GameObjects.Image; price: Phaser.GameObjects.Text }
const money = (n: number) => "$" + n.toLocaleString("en-US");

export class Showcases {
  private items: Item[] = [];
  onPick: (weapon: string) => void = () => {};

  constructor(scene: Phaser.Scene, map: MapData) {
    const order = armoryShowcaseOrder();
    map.objects.filter((o) => o.type === "arm_showcase").forEach((o, i) => {
      const id = order[i]; if (!id || !scene.textures.exists(`wic_${id}`)) return;
      const w = WEAPONS[id];
      // spotlight behind the weapon, so the glass looks lit
      const glow = scene.add.image(o.x, o.y - 38, "glow").setDepth(o.y + 0.1).setBlendMode(Phaser.BlendModes.ADD).setAlpha(w.limited ? 0.55 : 0.3).setScale(0.55, 0.4);
      if (w.limited) glow.setTint(0xffc860);
      const img = scene.add.image(o.x, o.y - 36, `wic_${id}`).setDepth(o.y + 0.2);
      const k = Math.min(46 / img.width, 24 / img.height); img.setScale(k);
      img.setInteractive({ useHandCursor: true, pixelPerfect: false });
      img.on("pointerover", () => img.setScale(k * 1.12)); img.on("pointerout", () => img.setScale(k));
      img.on("pointerdown", (_p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => { ev.stopPropagation(); this.onPick(id); });
      scene.tweens.add({ targets: [img], y: img.y - 2, duration: 1400 + (i % 5) * 160, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
      const price = scene.add.text(o.x, o.y - 13, "", { fontFamily: "Inter, system-ui, sans-serif", fontSize: "9px", fontStyle: "800", color: "#f5d27a" }).setOrigin(0.5).setDepth(o.y + 0.3);
      this.items.push({ id, x: o.x, y: o.y, img, glow, price });
    });
    this.refresh([], "");
  }

  /** price plate: the price, or "Tuya" / "En la mano" when you already own it */
  refresh(owned: string[], equipped: string, left?: Record<string, number>) {
    for (const it of this.items) {
      const w = WEAPONS[it.id], mine = owned.includes(it.id), gone = !!w.limited && left?.[it.id] === 0 && !mine;
      it.price.setText(it.id === equipped ? "EN LA MANO" : mine ? "TUYA" : gone ? "AGOTADA" : money(w.price))
        .setColor(mine ? "#7fe0b4" : gone ? "#ff7b7b" : w.limited ? "#ffd98a" : "#f5d27a");
      it.img.setAlpha(gone ? 0.35 : 1);
    }
  }

  /** closest case to a point, if within `range` px */
  nearest(x: number, y: number, range = 62): { id: string; name: string } | null {
    let best: Item | null = null, bd = range;
    for (const it of this.items) { const d = Math.hypot(it.x - x, it.y + 6 - y); if (d < bd) { bd = d; best = it; } }
    return best ? { id: best.id, name: WEAPONS[best.id].name } : null;
  }
}
