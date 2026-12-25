import { PAVE_PIECES } from "../world/StreetGround";
import Phaser from "phaser";
import type { MapData, WorldMeta } from "@urban/shared";
import { CAR_MODELS, FISH, FRONTS, HAT_FRAME, HATS, PETS, PET_FRAME, RIDE_COLORS, WEAPONS, armoryShowcaseOrder, tidyStreetTrees } from "@urban/shared";
import type { CharMeta } from "../char/Character";
import { session } from "../session";

const BASE = "assets/";

/** Loads metadata, then every texture it references, then the map. */
/** Tempestad effect strips (tools/import_tempest.py): name -> [frame width, frame height, frames, fps, loops] */
const TEMPEST_FX: Record<string, [number, number, number, number, boolean]> = {
  muzzle: [64, 64, 5, 30, false], dart: [72, 24, 4, 20, true], spark: [72, 72, 5, 24, false], arc: [128, 20, 3, 10, false],
  ring: [192, 192, 8, 14, false], strike: [64, 192, 7, 26, false], aura: [96, 96, 6, 14, true], beam: [128, 32, 5, 20, false],
  shock: [256, 256, 7, 16, false], scorch: [64, 64, 4, 3, false], skin: [96, 144, 8, 1, false],
};

/** Eclipse effect strips (tools/import_eclipse.py): name -> [frame width, frame height, frames, fps, loops] */
const ECLIPSE_FX: Record<string, [number, number, number, number, boolean]> = {
  slash: [176, 160, 4, 18, false], wave: [160, 112, 4, 14, true], impact: [112, 112, 5, 22, false], cut: [128, 128, 3, 24, false], puff: [96, 96, 3, 14, false],
  dash: [256, 64, 4, 22, false], ring: [192, 192, 8, 12, false], aura: [128, 112, 6, 14, true], rune: [192, 192, 6, 12, false], skin: [96, 120, 8, 1, false],
};

/** Nocturna effect strips (tools/import_nocturna.py): name -> [frame width, frame height, frames, fps, loops] */
const NOCTURNA_FX: Record<string, [number, number, number, number, boolean]> = {
  alive: [280, 120, 20, 10, false], tracer: [160, 28, 4, 24, true], puff: [64, 64, 4, 14, false], impact: [96, 96, 5, 22, false],
  bite: [96, 48, 4, 16, true], bitehit: [96, 96, 4, 14, false], pbullet: [48, 16, 3, 20, true], skin: [96, 144, 8, 1, false],
};

export class BootScene extends Phaser.Scene {
  constructor() { super("boot"); }

  preload() {
    const bar = this.add.graphics();
    const { width, height } = this.scale;
    this.load.on("progress", (p: number) => {
      bar.clear().fillStyle(0x222631).fillRect(width / 2 - 150, height / 2 - 6, 300, 12)
        .fillStyle(0xffd166).fillRect(width / 2 - 150, height / 2 - 6, 300 * p, 12);
    });
    this.load.json("world", BASE + "world/world.json");
    this.load.json("chars", BASE + "characters/characters.json");
    this.load.json("weapons", BASE + "weapons/weapons.json");
    this.load.json("cars", "assets/cars/cars.json");
    // the live map comes from the server (admins may have edited it); the bundled one is the offline fallback
    this.load.json("map", `${session.httpUrl}/api/map`);
    this.load.on("loaderror", (f: Phaser.Loader.File) => {
      if (f.key === "map") { this.cache.json.remove("map"); this.load.json("mapFallback", "maps/city.json"); }
    });
  }

  create() {
    const world = this.cache.json.get("world") as WorldMeta;
    const chars = this.cache.json.get("chars") as CharMeta;
    for (const [k, f] of Object.entries(world.ground)) this.load.image(`ground_${k}`, BASE + "world/" + f);
    for (const [k, o] of Object.entries(world.objects)) this.load.image(`obj_${k}`, BASE + "world/" + o.file);
    for (const [k, o] of Object.entries(world.building)) this.load.image(`building_${k}`, BASE + "world/" + o.file);
    for (const p of PAVE_PIECES) this.load.image(`pave_${p}`, BASE + `world/pave/${p}.png`);
    for (const id of Object.keys(FRONTS)) this.load.image(`front_${id}`, BASE + `world/fronts/${id}.png`);
    for (const b of chars.body.list) this.load.spritesheet(`body_${b}`, BASE + `characters/body_${b}.png`,
      { frameWidth: chars.body.frameWidth, frameHeight: chars.body.frameHeight });
    for (const h of chars.head.list) this.load.spritesheet(`head_${h}`, BASE + `characters/head_${h}.png`,
      { frameWidth: chars.head.frameWidth, frameHeight: chars.head.frameHeight });
    for(const id of ["pizza_box","trashpick","car","wheel"]) this.load.image(`job_${id}`,`assets/jobs/${id}.png`);
    for (const art of new Set(CAR_MODELS.map((m) => m.art))) for (const d of ["east", "south", "west", "north"]) this.load.image(`car_${art}_${d}`, `assets/cars/${art}_${d}.png`);
    for (let i = 0; i < 6; i++) this.load.image(`car_wheel_${i}`, `assets/cars/wheel_${i}.png`);
    for (const p of PETS) this.load.spritesheet(`pet_${p.id}`, `assets/pets/${p.id}.png`, { frameWidth: PET_FRAME, frameHeight: PET_FRAME });
    this.load.image("treasure_chest", "assets/treasure/chest.png");
    for (const e of ["gold_chest", "icecream", "note"]) this.load.image(`event_${e}`, `assets/events/${e}.png`);
    this.load.image("records_board", "assets/events/records_board.png");
    this.load.image("pet_heart", "assets/pets/heart.png");
    for (const r of ["skateboard", "bike"]) for (const v of ["side", "front"]) {
      this.load.image(`ride_${r}_${v}`, `assets/rides/${r}_${v}.png`);
      for (const c of RIDE_COLORS) this.load.image(`ride_${r}_${v}_${c.id}`, `assets/rides/${r}_${v}_${c.id}.png`);
    }
    this.load.image("bullet", "assets/weapons/bullet.png");
    this.load.spritesheet("admin_fx", "assets/fx/admin_fx.png", { frameWidth: 96, frameHeight: 96 });   // fireworks, confetti, sparkler (ADD blend)
    for (const id of Object.keys(HATS)) this.load.spritesheet(`hat_${id}`, `assets/hats/${id}.png`, { frameWidth: HAT_FRAME, frameHeight: HAT_FRAME });
    this.load.image("ui_bubble", "assets/ui/bubble.png");
    for (const id of Object.keys(WEAPONS).filter((k) => k !== "fists")) this.load.image(`wp_${id}`, `assets/weapons/${id}.png`);
    for (const w of Object.values(WEAPONS).filter(w => w.element)) {
      for (const dir of ["north", "south", "west", "east"]) this.load.image(`wp_${w.id}_${dir}`, `assets/weapons/${w.id}_${dir}.png`);
      for (const effect of ["shot", "trail", "impact", "ammo"]) this.load.image(`fx_${w.id}_${effect}`, `assets/weapons/${w.id}_${effect}.png`);
    }
    for (const id of armoryShowcaseOrder()) this.load.image(`wic_${id}`, `assets/weapons/${id}_icon.png`);     // armory display cases
    this.load.spritesheet("hands", "assets/weapons/hands.png", { frameWidth: 16, frameHeight: 16 });
    for (const [name, [fw, fh]] of Object.entries(ECLIPSE_FX)) this.load.spritesheet(`ex_${name}`, `assets/weapons/eclipse_fx/${name}.png`, { frameWidth: fw, frameHeight: fh });
    for (const [name, [fw, fh]] of Object.entries(TEMPEST_FX)) this.load.spritesheet(`tx_${name}`, `assets/weapons/tempest_fx/${name}.png`, { frameWidth: fw, frameHeight: fh });
    for (const [name, [fw, fh]] of Object.entries(NOCTURNA_FX)) this.load.spritesheet(`nx_${name}`, `assets/weapons/nocturna_fx/${name}.png`, { frameWidth: fw, frameHeight: fh });
    this.load.spritesheet("wpa_nocturna", "assets/weapons/nocturna_alive_hold.png", { frameWidth: 112, frameHeight: 47 });       // the rifle breathing in the hand
    this.load.image("nocturna_can", "assets/weapons/nocturna_can.png"); this.load.image("nocturna_bat", "assets/weapons/nocturna_badge.png");
    this.load.image("fx_nocturna_bite_shot", "assets/weapons/nocturna_bite_shot.png");
    this.load.image("item_icon_pizza", "assets/world/objects/item_pizza.png");
    for (const f of FISH) this.load.image(`fish_${f.id}`, `assets/ui/fish/${f.id}.png`);
    for (let i = 0; i < 8; i++) this.load.image(`ui_emote_${i}`, `assets/ui/emote_${i}.png`);
    this.load.once("complete", () => {
      const grenade=this.add.graphics();
      grenade.fillStyle(0x172b24).fillRoundedRect(2,4,10,10,3).fillStyle(0x88aa60).fillRect(4,5,6,6).fillStyle(0xb9c4cb).fillRect(5,1,6,3);
      grenade.generateTexture("grenade",16,16);grenade.destroy();
      this.makeGlowTexture();
      for (const [name, [, , n, fps, loop]] of Object.entries(TEMPEST_FX)) if (name !== "skin") this.anims.create({ key: `tx_${name}`, frames: this.anims.generateFrameNumbers(`tx_${name}`, { start: 0, end: n - 1 }), frameRate: fps, repeat: loop ? -1 : 0 });
      for (const [name, [, , n, fps, loop]] of Object.entries(ECLIPSE_FX)) if (name !== "skin") this.anims.create({ key: `ex_${name}`, frames: this.anims.generateFrameNumbers(`ex_${name}`, { start: 0, end: n - 1 }), frameRate: fps, repeat: loop ? -1 : 0 });
      for (const [name, [, , n, fps, loop]] of Object.entries(NOCTURNA_FX)) if (name !== "skin" && name !== "alive") this.anims.create({ key: `nx_${name}`, frames: this.anims.generateFrameNumbers(`nx_${name}`, { start: 0, end: n - 1 }), frameRate: fps, repeat: loop ? -1 : 0 });
      this.anims.create({ key: "nx_wake", frames: this.anims.generateFrameNumbers("nx_alive", { start: 12, end: 19 }), frameRate: 9 });
      this.anims.create({ key: "nx_alive", frames: this.anims.generateFrameNumbers("nx_alive", { start: 0, end: 11 }), frameRate: 8, repeat: -1 });
      this.anims.create({ key: "ex_ring_in", frames: this.anims.generateFrameNumbers("ex_ring", { start: 0, end: 3 }), frameRate: 12 });
      this.anims.create({ key: "ex_ring_loop", frames: this.anims.generateFrameNumbers("ex_ring", { start: 3, end: 6 }), frameRate: 10, repeat: -1 });
      this.anims.create({ key: "ex_ring_out", frames: this.anims.generateFrameNumbers("ex_ring", { start: 6, end: 7 }), frameRate: 8 });
      this.anims.create({ key: "tx_ring_in", frames: this.anims.generateFrameNumbers("tx_ring", { start: 0, end: 3 }), frameRate: 14 });
      this.anims.create({ key: "tx_ring_loop", frames: this.anims.generateFrameNumbers("tx_ring", { start: 3, end: 6 }), frameRate: 12, repeat: -1 });
      this.anims.create({ key: "tx_ring_out", frames: this.anims.generateFrameNumbers("tx_ring", { start: 6, end: 7 }), frameRate: 10 });
      const map=(this.cache.json.get("map") ?? this.cache.json.get("mapFallback")) as MapData;
      if(!this.cache.json.get("map")) tidyStreetTrees(map,world);
      this.scene.start("world", { map, world, chars });
    });
    this.load.start();
  }

  /** Soft radial light used for street lamps at night. */
  private makeGlowTexture() {
    const s = 128;
    const t = this.textures.createCanvas("glow", s, s)!;
    const ctx = t.getContext();
    const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, "rgba(255,214,140,0.9)");
    g.addColorStop(0.35, "rgba(255,190,110,0.35)");
    g.addColorStop(1, "rgba(255,170,90,0)");
    ctx.fillStyle = g; ctx.fillRect(0, 0, s, s);
    t.refresh();
  }
}
