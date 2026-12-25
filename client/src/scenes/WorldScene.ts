import { NICO, NICO_RANGE, introTarget } from "@urban/shared";
import { cameraFlash, framePhoto, showSelfie } from "../ui/Selfie";
import { logoutFirebase } from "../net/firebaseAuth";
import { GateLayer } from "../world/GateLayer";
import Phaser from "phaser";
import { MEDAL_BY_ID, EVENT_NAME, weatherAt, isWet, type Weather, RIDE_BY_ID, inRoom,
  CollisionWorld, pointInRect, RUN_SPEED, WALK_SPEED, PICKUP_RANGE, SHOP_RANGE, DELIVERY_RANGE, TRASH_REWARD,
  type Pickup, type HomeInfo, plotAt, homeAreaAt, exteriorBuilding, houseType, furnitureSpot, furnitureIn, MAX_FURNITURE, applyOps, WEAPONS, recyclingPoint, TRASH_CAPACITY,
  type Anim, type Dir, type MapData, type PlayerState, type ServerMsg, type SnapPlayer, type WorldMeta, type Zone,
  CAR_RANGE, carModel, type TurfInfo, SWIM_SPEED, rootMs, NOC_PRONE_CD, BANK_ROOM, HEIST_RANGE, REGISTER_TYPES, SHOP_ROB_RANGE, MUG_RANGE, plantFactor, runSpeed, aimRoot, levelOfInv,
  dayTime, nightFactor, boothNear, DJ_RANGE, PARTY_RADIUS, DANCE_BEAT_MS, lifeguardTower, LIFEGUARD_RANGE, castPoint, fishMarket, FISH, FISH_BY_ID, FISH_MARKET_RANGE, fishItem,
  weeklyBoardSpot, WEEKLY_BOARD_RANGE, type HomeParty, PET_BY_ID, RIDE_TRICKS, RIDE_COMBO_MAX_MULT, RIDE_TRICK_ZONE,
} from "@urban/shared";
import { Character, type CharMeta } from "../char/Character";
import { CityMotion } from "../world/CityMotion";
import { WorldRenderer, OVERLAY_DEPTH } from "../world/WorldRenderer";
import { Controls } from "../input/Controls";
import { cardinalFacing } from "../input/direction";
import { WeaponDock } from "../ui/WeaponDock";
import { AbilityBar } from "../ui/AbilityBar";
import { Hud } from "../ui/Hud";
import { Menu, type Settings } from "../ui/Menu";
import { GameAudio } from "../audio/GameAudio";
import { Recycler } from "../ui/Recycler";
import { FishAlbum } from "../ui/FishAlbum";
import { ShopWindow } from "../ui/Shop";
import { Editor } from "../ui/Editor";
import { AdminPanel } from "../ui/AdminPanel";
import { RemotePanel } from "../ui/RemotePanel";
import { Showcases } from "../world/Showcases";
import { Treasures } from "../world/Treasures";
import { CityEventLayer } from "../world/CityEventLayer";
import { MobLayer } from "../char/MobLayer";
import { CarLayer } from "../char/CarLayer";
import { DecorPanel } from "../ui/DecorPanel";
import { PlayerPanel } from "../ui/PlayerPanel";
import { Trade } from "../ui/Trade";
import { IntroUi } from "../ui/Intro";
import { helpSeen, showHelp } from "../ui/Help";
import { isTouchDevice } from "../device";
import { Net } from "../net/Net";
import { session } from "../session";

interface Remote { ch: Character; tx: number; ty: number; bob?: [number, number, number] }


/** who stands behind each counter: [head, body] */
const SHOP_LOOKS: Record<string, [string, string]> = {
  clothes: ["bob_pink", "skater"], cafe: ["glam_blonde", "chef"], food: ["big_beard", "vendor"], hats: ["blue_hair", "skater"], weapons: ["scarred_veteran", "guard"],
  pharmacy: ["office_woman", "doctor"], pets: ["blue_hair", "vendor"], rides: ["punk", "skater"], pk: ["punk", "firefighter"], cars: ["latino_slick", "office"], armory: ["grey_beard", "guard"], bait: ["old_man", "builder"],
};

export class WorldScene extends Phaser.Scene {
  private map!: MapData;
  private meta!: WorldMeta;
  private chars!: CharMeta;
  private world!: CollisionWorld;
  private renderer_!: WorldRenderer;
  private cityMotion!: CityMotion;
  private player!: Character;
  private controls!: Controls;
  private hud!: Hud;
  private weaponDock!: WeaponDock;
  private abilityBar!: AbilityBar;
  private slashFlip = false;
  private dashLeft = 0; private dashUntil = 0; private lastDashSend = 0;
  private drainAt = 0; private slowUntil = 0;
  private curseTimers = new Map<Character, Phaser.Time.TimerEvent>();
  private chargedUntil = 0;
  /** players whose Sobrecarga is on: ground ring + electric skin follow them */
  private charge = new Map<string, { ring: Phaser.GameObjects.Sprite; ch: Character; until: number }>();
  private menu!: Menu;
  private panel!: PlayerPanel;
  /** NOCTURNA stance of everybody we know about (the server sends it when it changes) */
  private nocState = new Map<string, { pistols: boolean; silent: boolean; prone: boolean; bite: boolean }>();
  private myNoc = { pistols: false, silent: false, prone: false, bite: false };
  private scope!: HTMLDivElement; private scopeFlash = 0; private look = { x: 0, y: 0 }; private nextBeat = 0;
  private heldBefore = "fists";
  private trade!: Trade;
  private intro!: IntroUi;
  private nico!: Character;
  private nicoMark!: Phaser.GameObjects.Text;
  private guide!: Phaser.GameObjects.Graphics;
  private myArsenal = { owned: [] as string[], equipped: "fists" };
  private ammo = 0;
  private reloadUntil = 0;
  private lastEmpty = 0;
  private lastAttack = 0;
  private wantedStars = 0;
  private heistEnd = 0;
  private nextCopShout = 0;
  private plantF = 0;
  private rootUntil = 0;       // planted after a shot or swing (weapon's ROOT_MS): the character can turn but not walk
  private predicted = false;
  private shopWin!: ShopWindow;
  private showcases: Showcases | null = null;
  private audio!: GameAudio;
  private recycler!: Recycler;
  private bagStatus=document.createElement("button");
  private editor!: Editor;
  private admin = false;
  private adminPanel: AdminPanel | null = null;
  private remote: RemotePanel | null = null;
  private kills = 0;
  private mobLayer!: MobLayer;
  private carLayer!: CarLayer;
  private carId: string | null = null;
  private carRole: "driver" | "passenger" | null = null;
  private carSpeed = 0;
  private activeCar: string | null = null;
  private home: HomeInfo | null = null;
  private decor!: DecorPanel;
  private ghost: Phaser.GameObjects.Image | null = null;
  private timeMode: "auto" | "day" | "night" = "auto";
  private miniDirty = 0;
  private lastInviteFrom = "";
  private money = 0;
  private inv: Record<string, number> = {};
  private treasures?: Treasures;
  private boardSpot: { x: number; y: number } | null = null;
  /** next board trick to try (cycles ollie → kickflip → 360) */
  private trickIdx = 0;
  /** house parties going on (lights and music inside those houses) */
  private homeParties: HomeParty[] = [];
  private cityEv?: CityEventLayer;
  private evMusic = 0;
  private pickups = new Map<number, { data: Pickup; img: Phaser.GameObjects.Image }>();
  private job: { x: number; y: number; until: number; reward: number; kind: "pizza" | "rescue"; label: string; marker: Phaser.GameObjects.Container } | null = null;
  /** lifeguard shift: end time and rescues so far (null = off duty) */
  private guard: { until: number; rescues: number } | null = null;
  /** walk-through doors: armed again only once you've stepped out of every door area (no ping-pong after arriving) */
  private doorArmed = false; private doorAt = 0;
  /** fishing: my line (bobber position, biting since) and the layer that draws every rod/line/bobber */
  private fishLine: { x: number; y: number; bite: number } | null = null;
  private fishG!: Phaser.GameObjects.Graphics;
  private fishAlbum!: FishAlbum;
  private biteEl: HTMLElement | null = null;
  /** party lights at a DJ booth, and the strobe after a drop */
  private partyG!: Phaser.GameObjects.Graphics;
  private dropUntil = 0;
  private partyMask!: Phaser.GameObjects.Graphics;
  private net!: Net;
  private remotes = new Map<string, Remote>();
  private myId = "";
  private myName = "";
  private seq = 0;
  private lastSent = { x: 0, y: 0, dir: "south" as Dir, anim: "idle" as Anim, t: 0 };
  private currentZone: Zone | null = null;
  private currentRoom: NonNullable<MapData["rooms"]>[number] | null = null;
  private roomMask!: Phaser.GameObjects.Graphics;
  private nightOverlay!: Phaser.GameObjects.Rectangle;
  private serverTimeOffset = 0;
  private dead = false;
  private sitting = false;
  private gps: {name:string;x:number;y:number} | null = null;
  private gpsLabel = document.createElement("button");
  private projectiles = new Map<number, Phaser.GameObjects.Image>();
  private adminPowers = { noclip: false, speed: 1, scale: 0.72 };
  private raceMsgs: Record<string, Extract<ServerMsg, { t: "race" }>> = {};
  private raceGfx: Phaser.GameObjects.GameObject[] = [];
  private turfList: TurfInfo[] = [];
  private gates!:GateLayer;
  private turfViews = new Map<string, { bar: Phaser.GameObjects.Rectangle; title: Phaser.GameObjects.Text; hp: number }>();
  private npcs: { ch: Character; x: number; y: number; line: string }[] = [];

  constructor() { super("world"); }

  init(data: { map: MapData; world: WorldMeta; chars: CharMeta }) {
    this.map = data.map; this.meta = data.world; this.chars = data.chars;
  }

  create() {
    this.audio=new GameAudio();this.events.once(Phaser.Scenes.Events.SHUTDOWN,()=>this.audio.destroy());
    this.world = new CollisionWorld(this.map, this.meta);this.gates?.rebind();
    this.renderer_ = new WorldRenderer(this, this.map, this.meta);
    this.renderer_.build();
    this.gates=new GateLayer(this,this.map,()=>this.world);
    this.gates.apply((this.map.baseGates??[]).map(d=>({id:d.id,hp:d.maxHp,maxHp:d.maxHp,open:false,rebuildAt:0})));
    this.cityMotion=new CityMotion(this,this.map);

    const spawn = this.map.spawns[Math.floor(Math.random() * this.map.spawns.length)];
    this.player = new Character(this, spawn.x, spawn.y, session.name, session.look, this.chars, true);
    this.buildCityLife();

    const cam = this.cameras.main;
    cam.setBounds(0, 0, this.map.width * this.map.tile, this.map.height * this.map.tile);
    cam.startFollow(this.player, true, 0.18, 0.18);
    cam.setRoundPixels(true);
    this.fitZoom();
    this.scale.on("resize", () => this.fitZoom());
    this.input.on("wheel", (_p: unknown, _o: unknown, _dx: number, dy: number) => this.zoomBy(dy > 0 ? -1 : 1));

    this.nightOverlay = this.add.rectangle(0, 0, 10, 10, 0x0a1030, 0).setOrigin(0).setScrollFactor(0).setDepth(OVERLAY_DEPTH);
    // hides everything outside the current interior room
    this.roomMask = this.add.graphics().setDepth(1_000_025).setVisible(false);

    this.fishG = this.add.graphics().setDepth(1_000_005);
    this.partyG = this.add.graphics().setDepth(1_000_004).setBlendMode(Phaser.BlendModes.ADD);
    this.partyMask = this.make.graphics({}, false);
    this.partyG.setMask(this.partyMask.createGeometryMask());
    this.fishAlbum = new FishAlbum(); this.fishAlbum.inv = () => this.inv;
    this.fishAlbum.onSell = () => this.net.send({ t: "fish", op: "sell" });
    this.fishAlbum.onOpenChange = (open) => { this.controls.enabled = !open && !this.menu.isOpen() && !this.shopWin.isOpen() && !this.panel.isOpen(); };
    this.recycler=new Recycler();this.recycler.count=()=>this.inv.trash_bag??0;
    this.recycler.onSell=()=>this.net.send({t:"selltrash"});
    this.recycler.onOpenChange=open=>{this.controls.enabled=!open && !this.menu.isOpen() && !this.shopWin.isOpen() && !this.panel.isOpen();};
    this.bagStatus.className="work-bag-status";this.bagStatus.hidden=true;
    this.bagStatus.onclick=()=>{const depot=recyclingPoint(this.map);if(depot)this.menu.onNavigate({name:"Recycling Depot",...depot});};
    document.getElementById("hud")!.append(this.bagStatus);
    this.controls = new Controls(this);
    this.hud = new Hud();
    this.weaponDock = new WeaponDock();
    this.weaponDock.onEquip = id => this.net.send({ t: "weapon", op: "equip", id });
    this.weaponDock.onReload = () => this.net.send({ t: "weapon", op: "reload" });
    this.weaponDock.onBack = id => { this.player.setBack(id); this.net.send({ t: "weapon", op: "back", id: id || undefined }); };
    this.abilityBar = new AbilityBar();
    this.abilityBar.onPress = n => this.pressAbility(n);
    this.abilityBar.onReady = () => this.audio.tempest("ready");
    this.scope = document.createElement("div"); this.scope.className = "noc-scope"; document.body.append(this.scope);
    this.weaponDock.onOpenChange = open => { this.controls.enabled = !open && !this.menu.isOpen() && !this.shopWin.isOpen() && !this.panel.isOpen(); };
    this.hud.buildMinimap(this.map, this.renderer_.paletteColors, 101);
    this.hud.onFocusChange = (typing) => { this.controls.enabled = !typing && !this.menu?.isOpen() && !this.panel?.isOpen() && !this.shopWin?.isOpen() && !this.weaponDock.isOpen(); };
    this.hud.onZoom = (d) => this.zoomBy(d);
    this.menu = new Menu();
    this.menu.isAdmin = () => this.admin;
    this.menu.onAdmin = () => this.adminPanel?.toggle(true);
    this.panel = new PlayerPanel();
    this.trade = new Trade(); this.trade.send = (m) => this.net.send(m); this.trade.owned = () => this.myArsenal.owned;
    this.trade.onOpenChange = (open) => { this.controls.enabled = !open && !this.recycler.isOpen() && !this.menu.isOpen() && !this.shopWin?.isOpen() && !this.panel.isOpen(); };
    this.intro = new IntroUi(); this.intro.account = () => !!this.menu?.social?.account;
    this.intro.onLater = () => this.net.send({ t: "intro", op: "later" }); this.intro.onQuit = () => this.net.send({ t: "intro", op: "quit" });
    this.intro.onGang = () => this.menu.open("fight");
    this.panel.onOpenChange = (open) => { this.controls.enabled = !open && !this.recycler.isOpen() && !this.menu.isOpen() && !this.shopWin.isOpen(); };
    this.panel.chars = { head: this.chars.head.list, body: this.chars.body.list, meta: this.chars };
    this.panel.inv=()=>this.inv;
    this.panel.onInventory = () => this.menu.open("bag");
    this.panel.onLook = (look) => this.net.send({ t: "outfit", shop: "self", look });
    this.panel.onStatus = (text) => this.net.send({ t: "status", text });
    this.panel.onFriend = (name) => { if (name !== this.player.playerName) this.net.send({ t: "friend", op: "add", name }); this.panel.close(); };
    this.panel.onTrade = (id, name) => this.trade.offer(id, name);
    this.panel.onMessage = (name) => { this.panel.close(); this.hud.setChannel("pm", name); document.querySelector<HTMLInputElement>(".chat input")?.focus(); };
    this.menu.onChat = () => { this.hud.setChannel("pm"); this.hud.setChatOpen(true); };
    this.menu.onProfile = () => { if (this.myId) this.net.send({ t: "profile", id: this.myId }); };   // the PROFILE button is gone: phone app or tap yourself
    this.mobLayer = new MobLayer(this, this.chars);
    this.mobLayer.water = (x, y) => this.world.isWater(x, y);
    this.carLayer = new CarLayer(this);
    this.carLayer.onCrash = (_id, x, y) => this.audio.carCrash(Math.hypot(x - this.player.x, y - this.player.y));
    this.decor = new DecorPanel(this.meta);
    this.decor.onChange = () => this.refreshDecor();
    this.input.on("pointermove", (pointer: Phaser.Input.Pointer) => this.moveGhost(pointer));
    this.input.on("pointerdown", (pointer: Phaser.Input.Pointer) => {
      if (this.decor.active) { this.decorTap(pointer); return; }
      if (this.recycler.isOpen() || this.editor.active || this.panel.isOpen() || this.menu.isOpen() || this.shopWin.isOpen()) return;
      const pt = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
      const all = [{ id: this.myId, ch: this.player }, ...[...this.remotes].map(([id, r]) => ({ id, ch: r.ch }))];
      const bench = this.nearestBench(pt.x, pt.y, 30);
      if (bench && Math.hypot(this.player.x - bench.x, this.player.y - bench.y) < 60) {
        this.sitting = !this.sitting; return;
      }
      const hit = all.filter(({ ch }) => Math.abs(ch.x - pt.x) < 21 && pt.y >= ch.y - 55 && pt.y <= ch.y + 12)
        .sort((a, b) => Math.abs(a.ch.x - pt.x) - Math.abs(b.ch.x - pt.x))[0];
      if (hit?.id && this.net.online) this.net.send({ t: "profile", id: hit.id });
    });
    this.gpsLabel.className="gps-status";this.gpsLabel.hidden=true;
    this.gpsLabel.onclick=()=>{this.gps=null;this.hud.gpsTarget=null;this.gpsLabel.hidden=true;};
    document.getElementById("hud")!.append(this.gpsLabel);
    const allDest=this.map.doors.filter(d=>d.id.startsWith("door_")).map(d=>({name:d.label,x:d.rect.x+d.rect.w/2,y:d.rect.y+d.rect.h/2}));
    for(const b of this.map.safehouses ?? [])allDest.unshift({name:b.name,...b.entrance});
    const depot=recyclingPoint(this.map);if(depot)allDest.unshift({name:"Recycling Depot",...depot});
    // the GPS lists every name once (there are a dozen "House" doors) and points to the closest one when chosen
    this.menu.destinations=allDest.filter((d,i)=>allDest.findIndex(o=>o.name===d.name)===i);
    this.menu.onNavigate=picked=>{
      const same=picked?allDest.filter(d=>d.name===picked.name):[];
      const point=picked&&same.length>1?same.reduce((a,b)=>Math.hypot(a.x-this.player.x,a.y-this.player.y)<=Math.hypot(b.x-this.player.x,b.y-this.player.y)?a:b):picked;
      this.gps=point;this.hud.gpsTarget=point;this.gpsLabel.hidden=!point;
    };
    this.menu.onContract=id=>this.net.send({t:"contract",id});
    this.menu.onDaily=()=>this.net.send({t:"chat",text:"/daily"});
    this.menu.onSelfie = () => this.takeSelfie();
    this.menu.petOut = () => this.player.pet?.id;
    this.menu.onPaint = (ride, color) => this.net.send({ t: "ride", op: "paint", ride, color });
    this.menu.onPet = (op, trick) => { if (op === "feed") this.net.send({ t: "use", item: "petfood" }); else this.net.send({ t: "pet", op: "trick", trick: trick ?? "" }); };
    this.menu.onWear = (id) => this.net.send({ t: "wear", medal: id });
    this.menu.homeCtx = () => ({
      home: this.home, money: this.money, account: !!this.menu.social?.account, inside: this.insideHome(),
      friends: (this.menu.social?.friends ?? []).filter((f) => f.status === "friend"),
      outside: homeAreaAt(this.map, this.player.x, this.player.y) >= 0 && !this.insideHome(),
      exterior: (id) => { const t = houseType(id); return t && this.map.housing ? exteriorBuilding(this.map, this.meta, 0, t) : null; },
      piece: (name) => { const m = this.meta.building[name]; return { url: `assets/world/${m.file}`, w: m.w, h: m.h }; },
      send: (m) => this.net.send(m), decorate: () => setTimeout(() => this.decor.toggle(true), 700), close: () => this.menu.toggle(false),
    });
    this.menu.money = () => this.money;
    this.menu.inv = () => this.inv;
    this.menu.weapons = () => this.myArsenal;
    this.menu.onEquip = (id) => this.net.send({ t: "weapon", op: "equip", id });
    this.menu.onUse = (item) => this.net.send({ t: "use", item });
    this.menu.leaderboardUrl = `${session.httpUrl}/api/leaderboard`;
    this.shopWin = new ShopWindow();
    this.showcases = new Showcases(this, this.map);
    this.treasures = new Treasures(this);
    this.boardSpot = weeklyBoardSpot(this.map);
    if (this.boardSpot) this.add.image(this.boardSpot.x, this.boardSpot.y, "records_board").setOrigin(.5, 1).setDepth(this.boardSpot.y);
    this.cityEv = new CityEventLayer(this, (n, v) => this.audio.sample(n, v));
    this.showcases.onPick = (id) => {
      const shop = this.map.shops?.find((s) => s.kind === "armory");
      if (!shop || this.shopWin.isOpen()) return;
      if (this.net.online) this.shopWin.open(shop, session.look, id); else this.hud.addChat("", "Shops need a connection to the server.", true);
    };
    this.shopWin.money = () => this.money;
    this.shopWin.inv = () => this.inv;
    this.shopWin.hasJob = () => !!this.job;
    this.shopWin.kills = () => this.kills;
    this.shopWin.look_ = () => session.look;
    this.shopWin.onHat = (op, id) => this.net.send({ t: "hat", op, id });
    this.shopWin.chars = { head: this.chars.head.list, body: this.chars.body.list, meta: this.chars };
    this.shopWin.onCar = (op, id) => this.net.send({ t: "car", op, id });
    this.menu.onSkill = (id) => this.net.send({ t: "skill", id });
    this.menu.onCar = (op, id) => this.net.send({ t: "car", op, id });
    this.menu.onMarket = (m) => this.net.send({ t: "market", ...m });
    this.menu.ownedWeapons = () => this.myArsenal?.owned ?? [];
    this.menu.carState = () => ({ active: this.activeCar, role: this.carRole });
    this.shopWin.onBuy = (shop, item) => this.net.send({ t: "buy", shop, item });
    this.shopWin.onOutfit = (shop, look) => this.net.send({ t: "outfit", shop, look });
    this.shopWin.onWeapon = (op, id) => this.net.send({ t: "weapon", op, id });
    this.shopWin.onJob = (shop) => this.net.send({ t: "job", shop });
    this.editor = new Editor(this, () => this.map, this.meta, () => this.renderer_,
      (ops) => this.net.send({ t: "edit", ops }), (map) => this.net.send({ t: "mapload", map }));
    this.editor.enabled = () => this.admin && this.net.online;
    this.editor.onToggle = (on) => {
      const cam = this.cameras.main;
      if (on) { cam.stopFollow(); this.applyCameraBounds(); }
      else { cam.startFollow(this.player, true, 0.18, 0.18); this.currentRoom = null; this.applyCameraBounds(); }
      edBtn.classList.toggle("on", on);
    };
    const edBtn = document.createElement("button");
    edBtn.className = "editor-btn";
    edBtn.title = "Map editor (F2)";
    edBtn.setAttribute("aria-label", "Map editor");
    edBtn.addEventListener("click", () => { if (this.editor.enabled()) this.editor.toggle(); });
    document.getElementById("hud")!.append(edBtn);
    this.shopWin.onOpenChange = (open) => { this.controls.enabled = !open && !this.recycler.isOpen() && !this.menu.isOpen() && !this.panel.isOpen(); };
    this.menu.nearby = () => [...this.remotes.values()].map((r) => r.ch.playerName);
    this.menu.selfName = () => this.player.playerName;
    this.menu.onFriend = (op, name) => this.net.send({ t: "friend", op, name });
    this.menu.onGang = (op, a, b) => {
      if (op === "create") this.net.send({ t: "gang", op: "create", name: a ?? "", tag: b ?? "" });
      else if (op === "invite" || op === "kick" || op === "promote" || op === "demote") this.net.send({ t: "gang", op, name: a ?? "" });
      else this.net.send({ t: "gang", op: op as "accept" | "decline" | "leave" | "disband" });
    };
    this.menu.onPm = (name) => { this.hud.setChannel("pm", name); document.querySelector<HTMLInputElement>(".chat input")?.focus(); };
    this.hud.onFriendsTab = () => this.menu.open("people");
    this.menu.onlineUrl = `${session.httpUrl}/api/health`;
    this.menu.onOpenChange = (open) => { if (open) { this.weaponDock.close(); } this.controls.enabled = !open && !this.recycler.isOpen() && !this.shopWin?.isOpen() && !this.panel.isOpen(); };
    this.menu.onSettings = (s) => this.applySettings(s);
    this.menu.onLogout = () => {
      try { localStorage.removeItem("urban.token"); localStorage.removeItem("urban.name"); } catch { /* ignore */ }
      this.net.close();
      void logoutFirebase().finally(() => location.reload());
    };
    this.menu.onDeleteAccount = (confirm) => this.net.send({ t: "account", op: "delete", confirm });
    this.applySettings(this.menu.settings);
    this.hud.onDance = (d) => { this.player.dance = d; if (this.net.online) this.net.send({ t: "dance", move: d }); };
    this.hud.onEmote = (e) => {
      if (this.net.online) this.net.send({ t: "emote", e });
      else this.player.showEmote(e);
    };
    // keys 1-8 = emotes
    this.input.keyboard!.on("keydown", (ev: KeyboardEvent) => {
      if (ev.key.toLowerCase() === "r" && this.controls.enabled && !this.panel.isOpen()) this.net.send({ t: "weapon", op: "reload" });
      if (ev.key.toLowerCase() === "p" && this.controls.enabled && !this.panel.isOpen() && !document.querySelector(".selfie")) this.takeSelfie();   // P: selfie
      if (ev.key.toLowerCase() === "b" && this.controls.enabled && !this.panel.isOpen()) this.hud.onDance(((this.player.dance ?? -1) + 1) % 4);   // B: dance (again = next move)
      if (!this.controls.enabled) return;
      const n = Number(ev.key);
      if (n >= 1 && n <= 8) this.hud.onEmote(n - 1);
    });
    this.hud.onChat = (text, channel) => {
      if (text.startsWith("/")) { this.net.send({ t: "chat", text }); return; }   // commands work from any tab
      if (channel === "gang") { this.net.send({ t: "gchat", text }); return; }
      if (channel === "pm") {
        const m = /^@(\S+)\s+(.+)$/.exec(text);
        const to = m ? m[1] : this.hud.pmTo, body = m ? m[2] : text;
        if (!to) { this.hud.addChat("", "Write @name message to start a private chat.", true, "pm"); return; }
        this.hud.setChannel("pm", to);
        this.net.send({ t: "pm", to, text: body });
        return;
      }
      if (this.net.online) this.net.send({ t: "chat", text });
      else { this.player.say(text); this.hud.addChat(session.name, text); }
    };
    this.hud.setHp(100, 100);
    const touch = isTouchDevice();
    if (touch && !helpSeen()) setTimeout(showHelp, 1200);
    this.hud.addChat("", touch ? "Mueve a la izquierda; apunta a la derecha. CIUDAD abre tus opciones. + cambia tus armas." : "Welcome! WASD to move, E to interact or sit near a bench, Space to attack, I for your phone.", true);

    this.net = new Net(session.wsUrl, () => session.token
      ? { t: "hello", token: session.token }
      : { t: "hello", guest: { name: session.name, look: session.look } });
    this.net.onStatus = (on) => this.hud.setOnline(on);
    this.net.on((m) => this.onServer(m));
    this.net.connect();
    // expose for automated tests / debugging
    (window as unknown as { __game: unknown }).__game = {
      scene: this, player: () => ({ x: this.player.x, y: this.player.y, dir: this.player.dir, anim: this.player.anim, name: this.myName }),
      remotes: () => [...this.remotes.keys()], online: () => this.net.online,
      teleport: (x: number, y: number) => {
        if (this.net.online) this.net.send({ t: "chat", text: `/tp ${Math.round(x)} ${Math.round(y)}` });
        else this.player.setPosition(x, y);
      },
    };
  }

  // ---------------------------------------------------------------- camera
  private zoomLevel = 2;
  private fitZoom() {
    const { width, height } = this.scale;
    // show roughly 20x12 tiles; snap to 0.5 steps to keep pixels crisp
    const z = Math.min(width / (20 * this.map.tile), height / (12 * this.map.tile));
    this.zoomLevel = Phaser.Math.Clamp(Math.round(z * 2) / 2, 0.5, 3);
    this.cameras.main.setZoom(this.zoomLevel);
    this.nightOverlay?.setSize(width, height);
    this.applyCameraBounds();
  }

  /** World bounds for the camera. Inside a house the room is centred on screen (not stuck to a corner). */
  private applyCameraBounds() {
    const cam = this.cameras.main, W = this.map.width * this.map.tile, H = this.map.height * this.map.tile;
    const r = this.currentRoom;
    if (!r || this.editor?.active) { cam.setBounds(0, 0, W, H); return; }
    const pad = 48, vw = cam.width / cam.zoom, vh = cam.height / cam.zoom;
    const bw = Math.max(r.w + pad * 2, vw), bh = Math.max(r.h + pad * 2, vh);
    cam.setBounds(r.x + r.w / 2 - bw / 2, r.y + r.h / 2 - bh / 2, bw, bh);
  }
  private zoomBy(d: number) {
    this.zoomLevel = Phaser.Math.Clamp(this.zoomLevel + d * 0.5, 0.5, 3);
    this.cameras.main.zoomTo(this.zoomLevel, 150, "Linear", false, (_c: unknown, p: number) => { if (p >= 1) this.applyCameraBounds(); });
  }

  /** where you are, for the selfie caption: the room you are in, else the smallest district around you */
  private placeName() {
    if (this.currentRoom?.title) return this.currentRoom.title;
    const p = this.player, z = this.map.zones.filter((z) => p.x >= z.x && p.x < z.x + z.w && p.y >= z.y && p.y < z.y + z.h).sort((a, b) => a.w * a.h - b.w * b.h)[0];
    return z?.name ?? "Urban City";
  }
  private takeSelfie() {
    if (document.querySelector(".selfie")) return;
    this.hud.onEmote(1);                                       // a smile for the camera (others see it too)
    const name = this.player.playerName, place = this.placeName();
    this.time.delayedCall(350, () => {
      this.audio.shutter(); cameraFlash();
      this.game.renderer.snapshot((shot) => {
        const wasOn = this.controls.enabled; this.controls.enabled = false;
        const cam = this.cameras.main, v = cam.worldView;
        const fx = (this.player.x - v.x) / v.width, fy = (this.player.y - 30 - v.y) / v.height;
        showSelfie(framePhoto(shot as HTMLImageElement, { name, place, fx, fy }), () => { this.controls.enabled = wasOn; });
      });
    });
  }

  private nearestBench(x: number, y: number, range: number) {
    return this.map.objects.filter((o) => /^(bench_|weight_bench)/.test(o.type))
      .sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))
      .find((o) => Math.hypot(o.x - x, o.y - y) <= range) ?? null;
  }

  private buildCityLife() {
    const depot=recyclingPoint(this.map);
    if(depot){
      const worker=new Character(this,depot.x+48,depot.y,"Milo",{head:this.chars.head.list[1]??"default",body:"teal_bomber"},this.chars);
      worker.setState_("west","idle");
      this.npcs.push({ch:worker,x:depot.x,y:depot.y,line:"Bring your trash here and I will pay you for recycling it."});
      this.add.text(depot.x,depot.y-112,"RECYCLING DEPOT\n$15 / bag",{fontSize:"12px",color:"#b7ffe0",backgroundColor:"#15372b",align:"center",padding:{x:6,y:4}}).setOrigin(.5).setDepth(depot.y+1);
    }
    this.nico = new Character(this, NICO.x, NICO.y, NICO.name, { head: NICO.head, body: NICO.body }, this.chars);
    this.nico.setState_("south", "idle"); this.nico.refresh(0);
    this.nicoMark = this.add.text(NICO.x, NICO.y - 74, "!", { fontFamily: "Inter, system-ui, sans-serif", fontStyle: "bold", fontSize: "26px", color: "#ffd166", stroke: "#1a1420", strokeThickness: 6, resolution: 3 }).setOrigin(.5, 1).setDepth(OVERLAY_DEPTH + 2);
    this.guide = this.add.graphics().setDepth(OVERLAY_DEPTH + 2);
    const names: Record<string, [string, string]> = {
      cafe: ["Mara", "Fresh coffee is on the menu!"], food: ["Toni", "Hungry? Take a look at today's food."],
      clothes: ["Nia", "New looks are waiting for you."], pharmacy: ["Dr. Sol", "Take care of yourself out there."],
      weapons: ["Rex", "Need new equipment? Check the counter."], bait: ["Kai", "The harbor's got plenty of surprises."], armory: ["Ghost", "Premium hardware. No refunds, no questions."], cars: ["Dante", "Pick a ride. Keys are on the house — the car is not."],
      hats: ["Lou", "A good cap finishes any look."], pk: ["Vex", "Only real legends leave here with a reward."],
    };
    for (const [i, shop] of (this.map.shops ?? []).entries()) {
      const [name, line] = names[shop.kind] ?? ["Clerk", "Welcome!"];
      const look = SHOP_LOOKS[shop.kind], has = (k: "head" | "body", v?: string) => !!v && this.chars[k].list.includes(v);
      const head = has("head", look?.[0]) ? look![0] : this.chars.head.list[(i + 1) % this.chars.head.list.length];
      const body = has("body", look?.[1]) ? look![1] : this.chars.body.list[i % this.chars.body.list.length];
      const ch = new Character(this, shop.npc?.x ?? shop.x + 25, shop.npc?.y ?? shop.y - 27, name, { head, body }, this.chars);
      ch.setState_(shop.npc ? "south" : i % 2 ? "west" : "south", "idle");        // behind the counter, looking at the customer
      ch.refresh(0);
      this.npcs.push({ ch, x: shop.x, y: shop.y, line });
    }
  }

  // ---------------------------------------------------------------- network
  private onServer(m: ServerMsg) {
    switch (m.t) {
      case "welcome": {
        this.myId = m.you.id; this.myName = m.you.name; this.panel.myId = m.you.id;
        this.admin = !!m.you.admin;
        document.body.classList.toggle("is-admin", this.admin);
        this.serverTimeOffset = m.serverTime - Date.now(); Character.clock = this.serverTimeOffset; this.hud.serverOffset = this.serverTimeOffset;
        this.applySelf(m.you);
        this.treasures?.place(m.treasures ?? []); this.treasures?.sync(this.inv);
        if (this.admin && !this.adminPanel) {
          this.adminPanel = new AdminPanel(document.getElementById("hud")!);
          this.adminPanel.run = (cmd) => this.net.send({ t: "chat", text: cmd });
          this.remote = new RemotePanel(document.getElementById("hud")!);
          this.remote.run = (cmd) => this.net.send({ t: "chat", text: cmd });
          this.adminPanel.onRemote = () => this.remote?.toggle(true);
          this.adminPanel.onTime = (mode) => { this.timeMode = mode; };
          this.adminPanel.setZones(this.map.zones.filter((z) => !/^(safe)/i.test(z.name)).map((z) => z.name).slice(0, 16));
        }
        this.hud.addChat("", `Connected as ${m.you.name}.`, true);
        window.setTimeout(() => this.menu.showNewsIfNew(), 1500);
        break;
      }
      case "profile": this.panel.showProfile(m.profile); break;
      case "trade": this.trade.onMsg(m, (t) => this.hud.addChat("", t, true)); break;
      case "home": this.home = m.home; this.menu.refreshHome(); break;
      case "adminstate": this.adminPowers = m; this.player.setScale(m.scale); this.player.setAlpha(m.invisible ? 0.45 : 1); this.adminPanel?.setState(m); break;
      case "rcplayers": this.remote?.setData(m); break;
      case "rclog": this.remote?.setLog(m.entries, m.add); break;
      case "adminplayers": this.adminPanel?.setPlayers(m.list); break;
      case "arsenal": {
        this.shopWin.setArsenal(m); this.myArsenal = { owned: m.owned, equipped: m.equipped }; this.showcases?.refresh(m.owned, m.equipped, m.left); if (this.menu.isOpen()) this.menu.refresh();
        if (m.equipped !== "nocturna" && (this.myNoc.pistols || this.myNoc.prone || this.myNoc.silent)) this.setMyNoc({ pistols: false, silent: false, prone: false, bite: false });
        if (m.equipped === "nocturna" && this.heldBefore !== "nocturna") this.nocWake();
        this.heldBefore = m.equipped;
        this.player.setWeapon(this.heldId(m.equipped)); this.player.reloading = m.reloadUntil > Date.now();
        if (m.reloadUntil > Date.now() && m.reloadUntil !== this.reloadUntil) this.audio.reload(m.equipped, m.reloadUntil - Date.now());
        this.ammo = m.ammo; this.reloadUntil = m.reloadUntil;
        this.weaponDock.setArsenal(m.owned, m.equipped, m.ammo, m.reloadUntil, this.heldId(m.equipped)); this.abilityBar.setWeapon(m.equipped);
        break;
      }
      case "swing": {
        const w = WEAPONS[m.weapon] ?? WEAPONS.fists;
        const ch = m.from === this.myId ? this.player : this.remotes.get(m.from)?.ch;
        if (!m.pellet && !(m.from === this.myId && this.predicted)) ch?.playAttack(w.style);      // our own swing already started locally
        if (m.from === this.myId) this.predicted = false;
        const distance=Math.hypot(m.x-this.player.x,m.y-this.player.y);
        if(!m.pellet){if(w.kind==="gun"){if(m.silent)this.audio.nocturna("silent",distance);else this.audio.shot(m.weapon,distance);}else if(w.id==="eclipse")this.audio.eclipse("slash",distance);else this.audio.melee(distance,m.weapon);}
        if (w.id === "eclipse" && !m.pellet) this.eclipseSlash(m.x, m.y, m.dir, m.from);
        if (w.kind === "gun") {                                                       // originate at the actual held barrel
          ch?.refresh(0);
          const [sx, sy] = ch?.muzzleWorld() ?? [m.x, m.y - 22];
          const ex = m.endX, ey = m.endY - 22;
          const texture = m.bite ? "fx_nocturna_bite_shot" : w.element ? `fx_${w.id}_shot` : w.blastRadius ? "grenade" : "bullet";
          const bullet = this.add.image(sx, sy, texture).setDepth(1_000_025)
            .setRotation(Math.atan2(ey - sy, ex - sx));
          const hot = this.charge.has(m.from) && !!w.abilities?.some(a => a.id === "overcharge");                              // Sobrecarga: bigger, brighter bolts
          const size = (w.id === "nocturna" ? (m.bite ? 96 : 120) : w.id === "nocturna_fangs" ? 40 : w.element === "fire" ? 40 : w.element ? 28 : w.blastRadius ? 14 : 16) * (hot ? 1.6 : 1);
          if (w.id === "tempest") {
            const flash = this.add.sprite(sx, sy, "tx_muzzle").setDepth(1_000_026).setBlendMode(Phaser.BlendModes.ADD).setScale(hot ? .9 : .6).setRotation(Math.atan2(ey - sy, ex - sx));
            flash.play("tx_muzzle"); flash.once("animationcomplete", () => flash.destroy());
          }
          if (w.id === "nocturna" || w.id === "nocturna_fangs") {                           // vampire gun: muzzle flash (a thin smoke puff when silenced), kick, tracer
            const key = m.silent ? "nx_puff" : "nx_impact", f = this.add.sprite(sx, sy, key).setDepth(1_000_026).setBlendMode(Phaser.BlendModes.ADD)
              .setScale(m.silent ? .6 : w.id === "nocturna" ? .5 : .28).setRotation(Math.atan2(ey - sy, ex - sx));
            f.play(key); f.once("animationcomplete", () => f.destroy());
            if (m.silent) bullet.setAlpha(.55);
            if (w.id === "nocturna" && this.textures.exists("glow")) {                       // blood sparks left along the bullet's path, bats from the rifle
              const n = Math.min(10, Math.floor(Math.hypot(ex - sx, ey - sy) / 60));
              for (let i = 1; i <= n; i++) {
                const u = i / (n + 1), sp = this.add.image(sx + (ex - sx) * u + (Math.random() - .5) * 8, sy + (ey - sy) * u + (Math.random() - .5) * 8, "glow").setTint(i % 2 ? 0xff2a4a : 0xc23cff)
                  .setBlendMode(Phaser.BlendModes.ADD).setDepth(1_000_022).setScale(.08 + Math.random() * .06).setAlpha(.8);
                this.tweens.add({ targets: sp, alpha: 0, scale: .02, y: sp.y - 8, duration: 360 + i * 40, delay: i * 18, onComplete: () => sp.destroy() });
              }
              if (!m.silent) ch?.batFly(m.bite ? 4 : 1);
              if (m.bite && m.from === this.myId) this.cameras.main.flash(220, 255, 20, 60, true);
            }
            if (m.from === this.myId) { if (this.myNoc.prone) this.scopeFlash = Date.now() + 140; if (w.id === "nocturna") this.cameras.main.shake(80, .0025); }
          }
          bullet.setDisplaySize(size, w.element ? size * bullet.height / bullet.width : w.blastRadius ? 14 : 6).setData("weapon", w.id);
          if (w.element && !w.blastRadius) {
            const trail = this.add.image(sx, sy, `fx_${w.id}_trail`).setDepth(1_000_023).setAlpha(.28).setDisplaySize(w.id === "nocturna" ? 90 : 24, w.id === "nocturna" ? 14 : 16).setRotation(bullet.rotation);
            bullet.setData("trail",trail);
            this.tweens.add({ targets: trail, x: ex, y: ey, alpha: 0, duration: Math.max(100, Math.hypot(ex-sx,ey-sy)/(w.projectileSpeed ?? 650)*1000), onComplete: () => trail.destroy() });
          }
          if(m.projectile !== undefined) this.projectiles.set(m.projectile,bullet);
          if(w.blastRadius) {
            this.tweens.addCounter({from:0,to:1,duration:m.flightMs ?? 850,onUpdate:t=>{const u=t.getValue() ?? 0;if(bullet.active)bullet.setPosition(sx+(ex-sx)*u,sy+(ey-sy)*u-Math.sin(Math.PI*u)*100).setRotation(u*8);},onComplete:()=>{if(bullet.active)bullet.setPosition(ex,ey);}});
            break;
          }
          this.tweens.add({ targets: bullet, x: ex, y: ey, duration: Math.max(70, Math.hypot(ex - sx, ey - sy) / (w.projectileSpeed ?? 650) * 1000),
            onComplete: () => { if(m.projectile !== undefined) this.projectiles.delete(m.projectile); bullet.destroy(); this.weaponImpact(w.id, ex, ey); } });
        }
        break;
      }
      case "ability": {
        const ch = m.from === this.myId ? this.player : this.remotes.get(m.from)?.ch;
        const dist = Math.hypot(m.x - this.player.x, m.y - this.player.y);
        if (m.id === "overcharge") {
          if (ch) this.chargeFx(m.from, ch, m.ms);
          this.audio.tempest("overcharge", dist);
          if (m.from === this.myId) this.cameras.main.shake(260, 0.006);
        } else if (m.id === "eclipse") this.eclipseShow(ch, m.x, m.y, m.ms, dist);
        else if (m.id === "beam") this.audio.tempest("beam", dist);
        else if (m.id === "curse") { ch?.playAttack("swing"); this.audio.eclipse("show", dist); }
        else if (m.id === "storm") {
          const v = { east: [1, 0], west: [-1, 0], north: [0, -1], south: [0, 1] }[m.dir ?? "south"];
          const ring = this.add.sprite(m.x + v[0] * 170, m.y + v[1] * 170 - 6, "tx_ring").setBlendMode(Phaser.BlendModes.ADD).setScale(1.1, .72).setDepth(OVERLAY_DEPTH - 1);
          ring.play("tx_ring_in"); ring.chain("tx_ring_loop");
          this.time.delayedCall(m.ms, () => { ring.play("tx_ring_out"); ring.once("animationcomplete", () => ring.destroy()); });
          this.audio.tempest("overcharge", dist);
        }
        else if (m.id === "dash") {                                  // Corte Lunar armed: the next 3 attacks are dashes
          const puff = this.add.sprite(m.x, m.y - 12, "ex_puff").setDepth(1_000_026).setBlendMode(Phaser.BlendModes.ADD).setScale(1.3);
          puff.play("ex_puff"); puff.once("animationcomplete", () => puff.destroy());
          if (m.from === this.myId) { this.dashLeft = 3; this.dashUntil = Date.now() + m.ms; this.abilityBar.setCount("dash", 3); }
          this.audio.eclipse("show", dist);
        }
        else if (m.id === "wave") { ch?.playAttack("swing"); this.audio.eclipse("wave", dist); }
        else if (m.id === "pistols" || m.id === "silencer" || m.id === "prone") { if (m.from !== this.myId) this.audio.nocturna(m.id, dist); }
        else if (m.id === "bite") { if (m.from !== this.myId) this.audio.nocturna("bite", dist); }
        break;
      }
      case "noc": {
        const st = { pistols: m.pistols, silent: m.silent, prone: m.prone, bite: m.bite };
        this.nocState.set(m.from, st);
        if (m.from === this.myId) {
          const was = this.myNoc;
          this.setMyNoc(st);
          const d = Math.hypot(0, 0);
          if (st.pistols !== was.pistols) this.audio.nocturna("pistols", d);
          else if (st.silent !== was.silent) this.audio.nocturna("silencer", d);
          else if (st.prone !== was.prone) this.audio.nocturna("prone", d);
          else if (st.bite && !was.bite) this.audio.nocturna("bite", d);
        } else this.remotes.get(m.from)?.ch.setNoc(st);
        break;
      }
      case "cooldown": this.abilityBar.start(m.weapon, m.id, m.ready, m.active); if (m.id === "overcharge") this.chargedUntil = Date.now() + m.active; break;
      case "beam": this.beamFx(m.x1, m.y1 - 22, m.x2, m.y2 - 22, m.from === this.myId); break;
      case "dash":
        this.dashFx(m.from, m.x1, m.y1, m.x2, m.y2); this.audio.eclipse("dash", Math.hypot(m.x1 - this.player.x, m.y1 - this.player.y));
        if (m.from === this.myId) { this.dashLeft = m.left; this.abilityBar.setCount("dash", m.left); }
        break;
      case "drain": this.drainFx(m); break;
      case "curse": {
        const ch = m.who === "p" ? (m.id === this.myId ? this.player : this.remotes.get(m.id)?.ch) : this.mobLayer.char(Number(m.id));
        if (m.who === "p" && m.id === this.myId) this.slowUntil = Date.now() + m.ms;
        if (ch) {
          this.curseTimers.get(ch)?.remove(); ch.setCurse(true);
          this.curseTimers.set(ch, this.time.delayedCall(m.ms, () => { if (ch.active) ch.setCurse(false); this.curseTimers.delete(ch); }));
        }
        break;
      }
      case "zone": this.zoneFx(m.x, m.y, m.radius, m.ms); break;
      case "wave": this.waveFx(m.id, m.x, m.y - 26, m.dir, m.range, m.speed); break;
      case "cut": this.cutFx(m.x, m.y - 26); break;
      case "arc": this.arcFx(m.x1, m.y1 - 22, m.x2, m.y2 - 22); break;
      case "strike": this.strikeFx(m.x, m.y); break;
      case "shock": if (m.weapon === "eclipse") this.eclipseBurst(m.x, m.y, m.radius); else this.shockFx(m.x, m.y, m.radius); break;
      case "blast": {
        const grenade=this.projectiles.get(m.id);grenade?.destroy();this.projectiles.delete(m.id);
        this.audio.explosion(Math.hypot(m.x-this.player.x,m.y-this.player.y));
        if (m.weapon && WEAPONS[m.weapon]?.element) { this.weaponImpact(m.weapon, m.x, m.y-22, true); break; }
        const blast=this.add.circle(m.x,m.y-22,8,0xffb84d,.8).setDepth(1_000_025);
        this.tweens.add({targets:blast,radius:m.radius,alpha:0,duration:350,onComplete:()=>blast.destroy()});
        const ring=this.add.circle(m.x,m.y-22,m.radius).setStrokeStyle(3,0xffdf8d,.8).setDepth(1_000_024);
        this.tweens.add({targets:ring,alpha:0,duration:450,onComplete:()=>ring.destroy()});
        break;
      }
      case "impact": {
        const bullet=this.projectiles.get(m.id);
        if(bullet){const trail=bullet.getData("trail") as Phaser.GameObjects.Image|undefined;if(trail){this.tweens.killTweensOf(trail);trail.destroy();}this.tweens.killTweensOf(bullet);bullet.destroy();this.projectiles.delete(m.id);}
        this.weaponImpact(m.weapon ?? "pistol", m.x, m.y - 22);
        break;
      }
      case "snap": {
        const seen = new Set<string>();
        for (const p of m.players) {
          if (p.id === this.myId) { this.syncSelf(p); continue; }
          seen.add(p.id);
          this.upsertRemote(p);
        }
        for (const [id, r] of this.remotes) if (!seen.has(id)) { r.ch.destroy(); this.remotes.delete(id); }
        break;
      }
      case "left": { const r = this.remotes.get(m.id); r?.ch.destroy(); this.remotes.delete(m.id); break; }
      case "chat": {
        this.hud.addChat(m.name, m.text);
        (m.from === this.myId ? this.player : this.remotes.get(m.from)?.ch)?.say(m.text);
        break;
      }
      case "emote": (m.from === this.myId ? this.player : this.remotes.get(m.from)?.ch)?.showEmote(m.e); break;
      case "correct": this.player.setPosition(m.x, m.y); break;
      case "teleport": this.player.setPosition(m.x, m.y); this.player.setState_(m.dir, "idle"); this.cameras.main.flash(180, 0, 0, 0); break;
      case "social": {
        this.menu.setSocial(m);
        this.player.setDisplayName(this.player.playerName, m.gang?.tag);
        if (m.invite && m.invite.from !== this.lastInviteFrom) { this.lastInviteFrom = m.invite.from; }
        break;
      }
      case "market": this.menu.setMarket(m.listings, m.credit); break;
      case "race": {
        this.raceMsgs[m.kind ?? "car"] = m; this.drawRace();
        this.menu.destinations = this.menu.destinations.filter((d) => !d.name.startsWith("CARRERA · "));
        const wr = this.raceMsgs.wheels;
        if (wr && wr.state !== "idle" && wr.start) {
          const c = wr.state === "racing" ? wr.checkpoints[wr.next] ?? wr.start : wr.start;
          this.menu.destinations.unshift({ name: wr.state === "racing" ? `CARRERA · control ${wr.next + 1}/${wr.checkpoints.length}` : "CARRERA · salida (bici o monopatín)", x: c.x, y: c.y });
        }
        break;
      }
      case "mugged": {
        if (m.by === this.myId) { const ch = this.mobLayer.char(m.id); if (ch) this.floatText(ch.x, ch.y - 60, `+$${m.loot}`, "#7dff9a"); this.audio.reward(); }
        break;
      }
      case "heist": { this.heistEnd = m.sec > 0 ? Date.now() + m.sec * 1000 : 0; break; }
      case "jail": { this.showJail(m.until, m.reason); break; }
      case "power": {
        const d = Math.hypot(m.x - this.player.x, m.y - this.player.y);
        if (m.kind === "jail") this.jailFx(m.x, m.y);
        else if (m.kind === "fireworks") this.fireworksFx(m.x, m.y, m.n ?? 6, d);
        else if (m.kind === "confetti") this.confettiFx(m.x, m.y, d);
        else if (m.kind === "smite") this.smiteFx(m.x, m.y, d);
        else if (m.kind === "tp") this.tpFx(m.x, m.y, d);
        else if (m.kind === "heal") this.healFx(m.x, m.y, d);
        break;
      }
      case "wanted": {
        let el = document.getElementById("wanted");
        if (!el) { el = document.createElement("div"); el.id = "wanted"; document.body.append(el); }
        el.hidden = m.stars <= 0; el.textContent = "WANTED " + "★".repeat(m.stars) + "☆".repeat(5 - m.stars) + (m.stars <= 3 ? " · toca para entregarte" : "");
        el.style.pointerEvents = "auto"; el.style.cursor = "pointer"; el.onclick = () => { if (this.wantedStars >= 1 && this.wantedStars <= 3) this.net.send({ t: "crime", op: "surrender" }); };
        if (m.stars > this.wantedStars) { this.audio.siren(0); window.setTimeout(() => this.audio.voice(`wanted_${m.stars}`, true), 900); }
        else if (m.stars === 0 && this.wantedStars > 0) this.audio.voice("wanted_clear", true);
        this.wantedStars = m.stars;
        if (m.stars > 0) this.hud.addChat("", `Police are after you! Run to a safe zone (${"★".repeat(m.stars)})`, true);
        break;
      }
      case "turfs": {
        this.turfList = m.list; this.menu.setTurfs(m.list, m.ranking); this.drawTurfs();
        break;
      }
      case "base": {
        break;
      }
      case "pm": {
        const mine = m.from === this.player.playerName;
        this.hud.addChat(mine ? `→ ${m.to}` : `${m.from} →`, m.text, false, "pm");
        if (!mine) this.hud.pmTo = this.hud.pmTo || m.from;
        break;
      }
      case "gchat": {
        if (m.from) this.hud.addChat(`[Gang] ${m.from}`, m.text, false, "gang");
        else this.hud.addChat("", `[Gang] ${m.text}`, true, "gang");
        break;
      }
      case "edit": {
        const applied = applyOps(this.map, this.meta, m.ops, new Set());
        for (const a of applied) {
          if (a.op.k === "tile") this.renderer_.setTile(a.op.x, a.op.y, a.op.name);
          else if (a.op.k === "obj+") this.renderer_.addObject(a.op.layer, a.index!);
          else if (a.op.k === "obj-") this.renderer_.removeObject(a.op.layer, a.index!);
          else if (a.op.k === "bld+") this.renderer_.addBuilding(a.op.b);
          else this.renderer_.removeBuilding(a.op.id);
        }
        if (applied.length) { this.world = new CollisionWorld(this.map, this.meta);this.gates?.rebind(); this.miniDirty = Date.now() + 400; this.refreshDecor(); }
        break;
      }
      case "reload": this.hud.addChat("", m.reason + " Reloading...", true); setTimeout(() => location.reload(), 1500); break;
      case "xp": {
        const lvBefore = levelOfInv(this.inv);
        this.inv = { ...this.inv, xp: m.xp };
        if (levelOfInv(this.inv) > lvBefore) this.audio.levelUp();
        this.floatText(this.player.x, this.player.y - 90, `+${m.gain} XP`, "#8fd0ff");
        this.menu.refresh(); break;
      }
      case "wallet": {
        this.money = m.money; this.inv = m.inv; this.intro.sync(m.inv); this.fishAlbum?.refresh(); this.treasures?.sync(this.inv); if (typeof m.kills === "number") this.kills = m.kills;
        this.hud.setMoney(m.money);
        if (m.earned) this.audio.reward();
        if (m.earned) this.floatText(this.player.x, this.player.y - 70, `+$${m.earned}`, "#7dff9a");
        this.menu.refresh(); this.shopWin.refresh();this.recycler.refresh();
        const bags=m.inv.trash_bag??0;this.bagStatus.hidden=!bags;
        this.bagStatus.textContent=`Trash ${bags}/${TRASH_CAPACITY} · $${bags*TRASH_REWARD} · Find depot`;
        break;
      }
      case "intro": this.intro.changed(m.earned, m.won); break;
      case "hp": this.player.hp = m.hp; this.hud.setHp(m.hp, this.player.maxHp); this.floatText(this.player.x, this.player.y - 70, "+HP", "#ff8fb1"); break;
      case "pickups": for (const p of this.pickups.values()) p.img.destroy(); this.pickups.clear(); for (const it of m.items) this.addPickup(it); break;
      case "pickup_new": this.addPickup(m.item); break;
      case "work": {
        const ch=m.from===this.myId?this.player:this.remotes.get(m.from)?.ch;
        if(ch){ch.carry="trashpick";ch.playPickup(m.until?Math.max(0,m.until-Date.now()-this.serverTimeOffset):0);}
        break;
      }
      case "pickup_gone": {
        if(m.by===this.myId)this.audio.pickup();
        const collector=m.by===this.myId?this.player:this.remotes.get(m.by)?.ch;
        if(collector){collector.carry="trashpick";collector.playPickup(0);}
        const p = this.pickups.get(m.id);
        if (p) { this.tweens.add({ targets: p.img, y: p.img.y - 24, alpha: 0, duration: 250, onComplete: () => p.img.destroy() }); this.pickups.delete(m.id); }
        break;
      }
      case "job": if(m.target)this.audio.acceptJob();this.setJob(m.target ? { x: m.target.x, y: m.target.y, until: m.until ?? 0, reward: m.reward ?? 0, kind: m.kind ?? "pizza", label: m.target.label } : null); break;
      case "fish": {
        if (m.state === "wait") { this.fishLine = { x: m.x ?? 0, y: m.y ?? 0, bite: 0 }; this.audio.fish("cast"); }
        else if (m.state === "bite" && this.fishLine) {
          this.fishLine.bite = Date.now(); this.audio.fish("bite");
          try { navigator.vibrate?.(120); } catch { /* not supported */ }
          this.biteEl?.remove(); const el = document.createElement("div"); el.className = "fish-bite"; el.textContent = "¡PICA! · E"; document.body.append(el); this.biteEl = el;
          setTimeout(() => { if (this.biteEl === el) { el.remove(); this.biteEl = null; } }, m.window ?? 900);
          this.splashFx(this.fishLine.x, this.fishLine.y);
        } else if (m.state === "none") { this.fishLine = null; this.biteEl?.remove(); this.biteEl = null; }
        break;
      }
      case "fishcaught": {
        const ch = m.id === this.myId ? this.player : this.remotes.get(m.id)?.ch, f = FISH_BY_ID[m.fish];
        if (!ch || !f) break;
        const rare = f.price >= 90, mine = m.id === this.myId;
        if (mine) this.audio.fish("catch", rare);
        const icon = this.add.image(ch.x, ch.y - 40, `fish_${f.id}`).setDepth(1_000_031).setScale(rare ? 2 : 1.5);
        this.tweens.add({ targets: icon, y: ch.y - 100, angle: { from: -20, to: 15 }, duration: 700, ease: "Back.easeOut" });
        this.tweens.add({ targets: icon, alpha: 0, delay: 1500, duration: 500, onComplete: () => icon.destroy() });
        this.floatText(ch.x, ch.y - 120, `${f.name}${m.first && mine ? " · ¡NUEVO!" : ""}`, rare ? "#ffd54a" : "#bfe9ff");
        if (f.rarity === "legendaria") this.fireworksFx(ch.x, ch.y - 40, 5, 0);
        break;
      }
      case "treasure": {
        this.treasures?.open(m.i); this.audio.reward();
        const of = this.treasures?.count ?? 20;
        this.floatText(m.x, m.y - 50, `¡Tesoro! ${m.found}/${of} · +$${m.reward}`, "#ffe27a");
        this.hud.addChat("", m.medal ? `¡Has encontrado los ${m.found} tesoros! Medalla de Explorador y +$${m.reward}.`
          : `Tesoro escondido ${m.found}/${of}: +$${m.reward}.${m.found % 5 === 0 ? ` ¡Bonus por llevar ${m.found}!` : ""}`, true);
        if (m.medal) { this.cameras.main.flash(300, 255, 226, 122); this.confettiFx(m.x, m.y - 40, 0); }
        break;
      }
      case "tourney": this.hud.setTourney(m.on ? m : null); break;
      case "weekly": this.menu.setWeekly(m); break;
      case "parties": this.homeParties = m.list; this.menu.setParties(m.list); break;
      case "ridetrick": {
        const ch = m.id === this.myId ? this.player : this.remotes.get(m.id)?.ch; if (!ch) break;
        ch.doRideTrick(m.trick);
        const name = RIDE_TRICKS.find((q) => q.id === m.trick)?.name ?? "";
        this.floatText(ch.x, ch.y - 92, m.combo > 1 ? `${name} x${Math.min(m.combo, RIDE_COMBO_MAX_MULT)} · ${m.pts}` : `${name} · ${m.pts}`, m.combo >= 3 ? "#ffd56b" : "#ffffff");
        this.audio.sample("skate_trick", m.id === this.myId ? .7 : .35);
        break;
      }
      case "pettrick": {
        const ch = m.id === this.myId ? this.player : this.remotes.get(m.id)?.ch, pet = ch?.pet; if (!pet) break;
        pet.trick(m.trick);
        if (m.trick === "coin") {
          this.floatText(pet.sprite.x, pet.sprite.y - 40, `+$${m.amount ?? 0}`, "#ffe27a");
          const c = this.add.image(pet.sprite.x, pet.sprite.y - 20, "glow").setTint(0xffe27a).setBlendMode(Phaser.BlendModes.ADD).setScale(.1).setDepth(1_000_004);
          this.tweens.add({ targets: c, scale: .35, alpha: 0, duration: 600, onComplete: () => c.destroy() });
          if (m.id === this.myId) { this.audio.reward(); this.hud.addChat("", `¡${PET_BY_ID[pet.id]?.name ?? "Tu mascota"} ha encontrado $${m.amount ?? 0}!`, true); }
        }
        break;
      }
      case "medal": {
        const md = MEDAL_BY_ID[m.id]; if (!md) break;
        this.floatText(this.player.x, this.player.y - 80, `¡Medalla: ${md.name}!`, "#ffd56b");
        this.confettiFx(this.player.x, this.player.y - 40, 0); this.audio.reward();
        break;
      }
      case "cityevent": {
        const old = this.cityEv?.ev;
        if (m.fx === "gold" && old) { this.cityEv!.goldBurst(old.x, old.y); this.audio.reward(); this.floatText(old.x, old.y - 60, `${m.by} · +$${m.amount}`, "#ffd84a"); }
        if (m.fx === "tip") this.floatText(this.player.x, this.player.y - 70, `Propina +$${m.amount}`, "#e7b3ff");
        if (m.fx === "icecream") this.audio.reward();
        this.cityEv?.set(m.ev);
        this.menu.destinations = this.menu.destinations.filter((d) => !d.name.startsWith("EVENTO · "));
        if (m.ev) this.menu.destinations.unshift({ name: `EVENTO · ${EVENT_NAME[m.ev.kind]} (${m.ev.zone})`, x: m.ev.x, y: m.ev.y });
        break;
      }
      case "djdrop": {
        this.dropUntil = Date.now() + 3000;
        const dist = Math.hypot(m.x - this.player.x, m.y - this.player.y);
        this.confettiFx(m.x, m.y - 40, dist); this.audio.power("confetti", dist);
        if (dist < PARTY_RADIUS) { this.cameras.main.flash(220, 190, 120, 255); this.floatText(m.x, m.y - 90, `¡DROP! · DJ ${m.by}`, "#e7b3ff"); }
        break;
      }
      case "lifeguard": this.guard = m.on ? { until: m.until ?? 0, rescues: m.rescues ?? 0 } : null; if (!m.on) this.hud.setJob(null); break;
      case "look": {
        const ch = m.id === this.myId ? this.player : this.remotes.get(m.id)?.ch;
        ch?.setLook(m.look);
        if (m.id === this.myId) { session.look = m.look; this.panel.updateLook(m.look); }
        break;
      }
      case "gates": this.gates.apply(m.list); break;
      case "mobs": {
        this.mobLayer.apply(m.list,this.serverTimeOffset);
        const now = Date.now();
        if (now > this.nextCopShout && m.list.some((c) => c.k === "cop" && Math.hypot(c.x - this.player.x, c.y - this.player.y) < 260)) {
          if (this.audio.voice(`cop_${1 + Math.floor(Math.random() * 4)}`)) this.nextCopShout = now + 9000;
        }
        break;
      }
      case "cars": this.carLayer.apply(m.list); break;
      case "carseat": {
        const was = this.carRole;
        this.carId = m.car; this.carRole = m.role; this.carSpeed = m.speed; this.activeCar = m.active;
        if (was && !m.role) this.cameras.main.flash(120, 0, 0, 0);
        if (!!was !== !!m.role) this.audio.carDoor();
        this.menu.refreshGarage();
        break;
      }
      case "mobhit": { const pos = this.mobLayer.hit(m.id, m.hp); if (pos) this.hitFx(pos.x, pos.y - 30, m.dmg); break; }
      case "mobdie": {
        const pos = this.mobLayer.die(m.id);
        if (pos && m.by === this.myId && m.reward > 0) { this.floatText(pos.x, pos.y - 60, `+$${m.reward}`, "#7dff9a"); this.audio.reward(); }
        break;
      }
      case "hit": {
        const ch = m.target === this.myId ? this.player : this.remotes.get(m.target)?.ch;
        if (ch) { ch.hp = m.hp; ch.flashHurt(); this.hitFx(ch.x, ch.y - 30, m.dmg); }
        if (m.target === this.myId) { this.audio.hit();this.hud.setHp(m.hp, this.player.maxHp); this.cameras.main.shake(90, 0.004); }
        break;
      }
      case "died": {
        const who = m.id === this.myId ? this.player : this.remotes.get(m.id)?.ch;
        this.audio.death(who ? Math.hypot(who.x - this.player.x, who.y - this.player.y) : 0);
      }
      if (m.id === this.myId) { this.dead = true; this.player.setState_(this.player.dir, "dead"); this.hud.addChat("", "You were knocked out. Respawning...", true); } break;
      case "respawn": {
        const ch = m.id === this.myId ? this.player : this.remotes.get(m.id)?.ch;
        if (ch && m.shield) this.shieldFx(ch, m.shield);
      }
      if (m.id === this.myId) {
        this.dead = false; this.player.hp = m.hp; this.player.setPosition(m.x, m.y); this.player.setState_("south", "idle");
        this.hud.setHp(m.hp, this.player.maxHp);
      } break;
      case "notice":
        this.hud.addChat("", m.text, true);
        if (m.text.startsWith("🏁 STREET RACE opens")) this.audio.voice("race_open");
        else if (m.text.startsWith("🏆")) this.audio.voice("race_win");
        else if (m.text.startsWith("🚨 GANG RAID")) this.audio.voice("raid");
        break;
      case "error":
        this.hud.addChat("", m.text, true);
        if (m.code === "auth") { try { localStorage.removeItem("urban.token"); localStorage.removeItem("urban.name"); } catch { /* ignore */ } this.net.close(); setTimeout(() => location.reload(), 1200); break; }
        if (m.code === "deleted") {                  // the account is gone: forget the session and go back to the title screen
          alert(m.text);
          try { localStorage.removeItem("urban.token"); localStorage.removeItem("urban.name"); } catch { /* ignore */ }
          this.net.close(); void logoutFirebase().finally(() => location.reload()); break;
        }
        if (m.code === "kicked") { this.net.close(); this.hud.addChat("", "Disconnected. Reload the page to come back.", true); }   // do not reconnect in a loop
        break;
    }
  }

  private applySelf(p: PlayerState) {
    this.player.setPosition(p.x, p.y);
    if (p.look) { session.look = { ...p.look }; this.player.setLook(p.look); this.panel.updateLook(p.look); }   // the saved outfit comes from the server
    this.player.hp = p.hp; this.player.maxHp = p.maxHp;
    this.player.setDisplayName(p.name, this.player.tag);
    this.hud.setHp(p.hp, p.maxHp);
    this.hud.setMoney(p.money);
    this.money = p.money;
  }

  private syncSelf(p: SnapPlayer) {
    this.player.burning=(p.burnUntil??0)>Date.now()+this.serverTimeOffset;
    this.player.carry=p.carry; this.player.setPet(p.pet); this.player.ride = p.ride; this.player.rideCol = p.rideCol; this.player.setWear(p.wear);
    this.player.hp = p.hp;
    if (p.anim === "dead" && !this.dead) { this.dead = true; this.player.setState_(this.player.dir, "dead"); }
  }

  private upsertRemote(p: SnapPlayer) {
    let r = this.remotes.get(p.id);
    if (!r) {
      r = { ch: new Character(this, p.x, p.y, p.name, p.look, this.chars), tx: p.x, ty: p.y };
      r.ch.label.setVisible(this.menu.settings.names);
      this.remotes.set(p.id, r);
    }
    r.tx = p.x; r.ty = p.y;
    r.ch.burning=(p.burnUntil??0)>Date.now()+this.serverTimeOffset;
    r.ch.carry=p.carry;
    r.ch.hp = p.hp; if (!this.tweens.isTweening(r.ch)) r.ch.setScale(p.scale ?? 0.72);
    r.ch.setWeapon(p.weapon ?? "fists"); r.ch.setBack(p.back);
    r.ch.reloading = !!p.reloading; r.bob = p.bob; r.ch.dance = p.dance; r.ch.setPet(p.pet); r.ch.ride = p.ride; r.ch.rideCol = p.rideCol; r.ch.setWear(p.wear);
    r.ch.setState_(p.dir, p.anim);
    if ((p.tag ?? "") !== r.ch.tag) r.ch.setDisplayName(p.name, p.tag);
    r.ch.setSwimming(this.world.isWater(r.ch.x, r.ch.y));
    if (r.ch.look.head !== p.look.head || r.ch.look.body !== p.look.body || r.ch.look.hat !== p.look.hat) r.ch.setLook(p.look);
  }

  /** rods, lines and bobbers (mine and everybody's around) */
  private drawFishing() {
    const g = this.fishG.clear(), t = Date.now();
    const one = (ch: Character, bx: number, by: number, biting: boolean) => {
      const v = ({ north: [0, -1], south: [0, 1], east: [1, 0], west: [-1, 0] } as Record<string, number[]>)[ch.dir] ?? [0, 1];
      const hx = ch.x + v[0] * 8, hy = ch.y - 24, tx = hx + v[0] * 26, ty = hy - 18 + v[1] * 10;
      g.lineStyle(4, 0x6b4426, 1).lineBetween(hx, hy, tx, ty);                         // rod
      const dip = biting ? 3 + Math.sin(t / 40) * 2 : Math.sin(t / 380) * 1.5;
      g.lineStyle(1.6, 0xffffff, .85).lineBetween(tx, ty, bx, by + dip - 3);                  // line
      g.fillStyle(0xffffff, 1).fillCircle(bx, by + dip - 4, 5).fillStyle(0xe5383b, 1).fillCircle(bx, by + dip - 1, 5);
      g.lineStyle(1, 0xffffff, biting ? .7 : .25).strokeEllipse(bx, by + 2, 22 + (t / 25) % 14, 8);
    };
    if (this.fishLine) one(this.player, this.fishLine.x, this.fishLine.y, !!this.fishLine.bite);
    for (const r of this.remotes.values()) if (r.bob) one(r.ch, r.bob[0], r.bob[1], !!r.bob[2]);
  }
  /** at a DJ booth (inside a room): coloured beams on the beat, the club music, and a strobe after a drop */
  private drawParty() {
    const g = this.partyG.clear(), p = this.player;
    if (p.anim !== "idle" && this.player.dance !== undefined) this.player.dance = undefined;     // walking stops your dance
    const plot = plotAt(this.map, p.x, p.y), hp = plot >= 0 ? this.homeParties.find((q) => q.plot === plot) : undefined;   // a house party
    const b = hp ? { x: hp.x + hp.w / 2, y: hp.y + 30 } : this.currentRoom ? boothNear(this.map, p.x, p.y, PARTY_RADIUS) : null;
    this.audio.musicTo(hp ? 0.5 : Math.max(this.currentRoom ? 0 : this.evMusic, b ? 0.55 * (1 - Math.hypot(b.x - p.x, b.y - p.y) / PARTY_RADIUS * 0.5) : 0));   // club, house party or plaza concert
    if (!b) return;
    const room = hp ?? this.currentRoom!;
    this.partyMask.clear().fillStyle(0xffffff).fillRect(room.x, room.y, room.w, room.h);           // the lights stay inside the room
    const beat = (Date.now() + this.serverTimeOffset) / DANCE_BEAT_MS, k = Math.floor(beat), pulse = 1 - (beat - k);
    const drop = Date.now() < this.dropUntil, cols = [0xff3fa4, 0x3fd8ff, 0xb46bff, 0xffd23f];
    for (let i = 0; i < 4; i++) {
      const a = beat * Math.PI / 4 + i * Math.PI / 2, a1 = a - 0.16, a2 = a + 0.16, L = 460;
      g.fillStyle(cols[(i + k) % 4], (drop ? 0.2 : 0.09) + pulse * 0.06);
      g.fillTriangle(b.x, b.y - 30, b.x + Math.cos(a1) * L, b.y - 30 + Math.sin(a1) * L * 0.6, b.x + Math.cos(a2) * L, b.y - 30 + Math.sin(a2) * L * 0.6);
    }
    for (let i = 0; i < 6; i++) {                       // light spots sweeping the dance floor
      const a = beat * 0.7 + i * 1.05, r = 90 + 60 * Math.sin(beat * 0.5 + i);
      g.fillStyle(cols[(i + k) % 4], 0.16 + pulse * 0.1).fillEllipse(b.x + Math.cos(a) * r * 1.6, b.y + 120 + Math.sin(a) * r * 0.5, 70, 28);
    }
    if (drop && k % 2 === 0) { const cam = this.cameras.main; g.fillStyle(0xffffff, 0.08 * pulse).fillRect(cam.worldView.x, cam.worldView.y, cam.worldView.width, cam.worldView.height); }
  }
  private splashFx(x: number, y: number) {
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI / 2 + (Math.random() - .5) * 1.8, d = this.add.circle(x, y - 2, 2 + Math.random() * 2, 0xdff6ff, .9).setDepth(1_000_006);
      this.tweens.add({ targets: d, x: x + Math.cos(a) * 18, y: y + Math.sin(a) * 18, alpha: 0, duration: 380, ease: "Quad.easeOut", onComplete: () => d.destroy() });
    }
  }
  private hitFx(x: number, y: number, dmg: number) {
    const t = this.add.text(x, y, `-${dmg}`, { fontFamily: "Inter, system-ui", fontStyle: "bold", fontSize: "14px", color: "#ff5a5a", stroke: "#000", strokeThickness: 3, resolution: 3 })
      .setOrigin(0.5).setDepth(1_000_030);
    this.tweens.add({ targets: t, y: y - 26, alpha: 0, duration: 650, onComplete: () => t.destroy() });
    const s = this.add.circle(x, y + 8, 6, 0xffffff, 0.9).setDepth(1_000_029);
    this.tweens.add({ targets: s, scale: 2.2, alpha: 0, duration: 180, onComplete: () => s.destroy() });
  }

  // ---------------------------------------------------------------- loop
  update(_t: number, dtMs: number) {
    const dt = Math.min(dtMs, 50) / 1000;
    this.abilityBar.tick(); this.updateCharge();
    this.updateLocal(dt, dtMs);
    for (const r of this.remotes.values()) {
      const k = Math.min(1, dt * 12);
      if (Math.hypot(r.tx - r.ch.x, r.ty - r.ch.y) > 240) r.ch.setPosition(r.tx, r.ty);
      else r.ch.setPosition(r.ch.x + (r.tx - r.ch.x) * k, r.ch.y + (r.ty - r.ch.y) * k);
      r.ch.rideOn = !inRoom(this.map, r.ch.x, r.ch.y);
      r.ch.refresh(dtMs);
    }
    for (const n of this.npcs) n.ch.refresh(dtMs);
    this.mobLayer.update(dt, dtMs);
    this.drawFishing();
    this.drawParty();
    this.carLayer.update(dt, this.carId, this.player);
    if (this.carRole === "passenger") { const c = this.carLayer.pos(this.carId); if (c) this.player.setPosition(c.x, c.y); }
    for (const [id, r] of this.remotes) { const hide = this.carLayer.inside.has(id); r.ch.setVisible(!hide); r.ch.label.setVisible(!hide && this.menu.settings.names); }
    { const hide = !!this.carRole; this.player.setVisible(!hide); this.player.label.setVisible(!hide && this.menu.settings.names); }
    this.drawGuide();
    if(this.gps){
      const distance=Math.hypot(this.gps.x-this.player.x,this.gps.y-this.player.y);
      this.gpsLabel.textContent=`GPS · ${this.gps.name} · ${Math.round(distance/this.map.tile)} m · ×`;
      if(distance<55){this.hud.addChat("",`Arrived: ${this.gps.name}`,true);this.gps=null;this.hud.gpsTarget=null;this.gpsLabel.hidden=true;}
    }
    const fountainDistance=Math.min(Infinity,...this.map.objects.filter(o=>o.type==="fountain").map(o=>Math.hypot(o.x-this.player.x,o.y-this.player.y)));
    this.audio.update(this.player.x,this.player.y,this.player.anim,fountainDistance);
    this.updateEngines();
    this.cityMotion.update(Date.now()+this.serverTimeOffset);
    this.updateDayNight();
    this.hud.drawMinimap(this.player.x, this.player.y, [...this.remotes.values()].map((r) => r.ch));
  }

  private updateLocal(dt: number, dtMs: number) {
    const p = this.player;
    if (this.editor.active) {
      // editing: the joystick / WASD move the camera instead of the player
      this.editor.update(dt, this.controls.vector());
      p.setState_(p.dir, "idle"); p.refresh(dtMs);
      this.controls.consume("interact"); this.controls.consume("attack");
      if (this.miniDirty && Date.now() > this.miniDirty) { this.miniDirty = 0; this.hud.buildMinimap(this.map, this.renderer_.paletteColors, 101); }
      return;
    }
    this.treasures?.update(Date.now());
    p.rideOn = !this.carRole && !this.currentRoom;
    if (this.net.online && !this.dead) { const ti = this.treasures?.touching(p.x, p.y); if (ti != null) this.net.send({ t: "treasure", i: ti }); }
    const v = this.controls.vector();
    let anim: Anim = "idle";
    let dir = p.dir;
    if (this.dead) anim = "dead";
    else {
      const planted = !this.carRole && Date.now() < this.rootUntil;
      if ((this.myNoc.prone && !this.carRole || planted && this.plantF === 0) && (v.x || v.y)) {      // heavy weapon: turn on the spot
        dir = cardinalFacing(dir, v.x, v.y);
      } else if ((v.x || v.y) && this.carRole !== "passenger") {
        this.sitting = false;
        const run = this.controls.running();
        const swim = !this.carRole && this.world.isWater(p.x, p.y);
        const ride = !this.carRole && !swim && !this.currentRoom && this.player.ride ? RIDE_BY_ID[this.player.ride] : undefined;
        if (ride) this.player.dance = undefined;
        const speed = (planted ? this.plantF : 1) * (this.carRole === "driver" ? this.carSpeed : ride ? RUN_SPEED * ride.speed * runSpeed(this.inv) * this.adminPowers.speed : (run && !swim ? RUN_SPEED : WALK_SPEED) * (swim ? SWIM_SPEED : 1) * runSpeed(this.inv) * this.adminPowers.speed * (this.adminPowers.noclip ? 1.3 : 1)) * (Date.now() < this.slowUntil ? 0.55 : 1);
        const next = this.admin && this.adminPowers.noclip
          ? { x: Phaser.Math.Clamp(p.x + v.x*speed*dt, 1, this.map.width*this.map.tile-1), y: Phaser.Math.Clamp(p.y+v.y*speed*dt,1,this.map.height*this.map.tile-1) }
          : this.world.move(p.x, p.y, v.x * speed * dt, v.y * speed * dt);
        if (!(this.carRole === "driver" && this.world.isWater(next.x, next.y))) p.setPosition(next.x, next.y);   // cars stay out of the sea
        anim = ride ? "idle" : run && !swim ? "run" : "walk";                              // on wheels you glide
        // cardinal facing with hysteresis: no flicker when the joystick rests near a diagonal
        dir = cardinalFacing(dir, v.x, v.y);
      } else if (this.sitting) anim = "sit";
      this.controls.showMoveDir((v.x || v.y) && this.carRole !== "passenger" ? dir : null);
      dir = this.controls.attackFacing() ?? dir;
      const wNow = WEAPONS[p.weapon] ?? WEAPONS.fists, tapped = this.controls.consume("attack");
      const burst = (!!wNow.auto || (wNow.id === "nocturna" && this.myNoc.prone)) && this.controls.holding("attack");                  // automatic weapons keep firing while held
      if ((tapped || burst) && !this.sitting && !p.carry && !this.carRole && wNow.id === "eclipse" && this.dashLeft > 0 && Date.now() < this.dashUntil) {
        const now = Date.now();                                                       // Corte Lunar armed: attacking = dashing that way
        if (now - this.lastDashSend >= 330 && this.net.online) { this.lastDashSend = now; this.net.send({ t: "attack", dir }); }
      } else if ((tapped || burst) && !this.sitting && !p.carry && !this.carRole) {
        const w = wNow, now = Date.now();
        const hot = !!w.abilities?.some(a => a.id === "overcharge") && now < this.chargedUntil;                                // Sobrecarga: faster, free ammo
        const ready = !this.world.isWater(p.x, p.y) && now - this.lastAttack >= (hot ? w.cooldown * 0.56 : w.id === "nocturna" && this.myNoc.prone ? NOC_PRONE_CD : w.cooldown) && now >= this.reloadUntil && (w.kind !== "gun" || this.ammo > 0 || hot)
          && !this.map.zones.some((z) => z.safe && pointInRect(p.x, p.y, z)) && !this.insideAnyHome();
        if (!tapped && !ready) { /* holding an automatic weapon between shots */ } else {
        if (ready || !this.net.online) { this.lastAttack = now; this.rootUntil = now + rootMs(w.id) * aimRoot(this.inv); this.plantF = plantFactor(w.id); this.predicted = this.net.online; p.playAttack(w.style); }   // start at once, the server confirms
        if (this.net.online) this.net.send({ t: "attack", dir });
        if (w.kind === "gun" && this.ammo <= 0 && now >= this.reloadUntil && now - this.lastEmpty > 450) { this.lastEmpty = now; this.audio.empty(); }
        }
      }
    }
    p.setSwimming(!this.carRole && !this.dead && this.world.isWater(p.x, p.y));
    p.setState_(dir, anim);
    p.refresh(dtMs);
    this.nocFrame(p, dtMs);

    // interactions, in priority order: pizza delivery > door > trash > shop counter
    const gate=this.gates.nearest(p.x,p.y);
    const door = this.map.doors.find((d) => pointInRect(p.x, p.y, d.rect));
    const market = fishMarket(this.map), atMarket = !!market && !this.currentRoom && Math.hypot(market.x - p.x, market.y - p.y) < FISH_MARKET_RANGE;
    const canFish = !this.fishLine && !this.carRole && !this.currentRoom && !!castPoint((x, y) => this.world.isWater(x, y), p.x, p.y, p.dir);
    const fishWares = FISH.reduce((s, f) => s + (this.inv[fishItem(f.id)] ?? 0) * f.price, 0);
    const tower = lifeguardTower(this.map), atTower = !!tower && !this.currentRoom && Math.hypot(tower.x - p.x, tower.y - p.y) < LIFEGUARD_RANGE;
    const deliver = this.job?.kind === "pizza" && Math.hypot(this.job.x - p.x, this.job.y - p.y) < DELIVERY_RANGE ? this.job : null;
    let pick: { data: Pickup } | null = null;
    for (const it of this.pickups.values()) if (Math.hypot(it.data.x - p.x, it.data.y - p.y) < PICKUP_RANGE) { pick = it; break; }
    const shop = this.map.shops?.find((s) => Math.hypot(s.x - p.x, s.y - p.y) < SHOP_RANGE) ?? null;
    const bench = this.nearestBench(p.x, p.y, 56);
    const npc = this.npcs.find((n) => Math.hypot(n.x - p.x, n.y - p.y) < SHOP_RANGE) ?? null;
    const atNico = !this.carRole && Math.hypot(NICO.x - p.x, NICO.y - p.y) < NICO_RANGE - 10;
    const depot=recyclingPoint(this.map);
    const atDepot=depot && Math.hypot(depot.x-p.x,depot.y-p.y)<100;
    const nearCar = this.carRole ? null : this.carLayer.nearest(p.x, p.y, CAR_RANGE - 10);
    const nearCase = this.showcases?.nearest(p.x, p.y) ?? null;
    const bank = this.map.rooms?.find((r) => r.title === BANK_ROOM) ?? null;
    const nearVault = !!bank && pointInRect(p.x, p.y, bank) && this.map.objects.some((o) => o.type === "safe" && pointInRect(o.x, o.y, bank) && Math.hypot(o.x - p.x, o.y - p.y) < HEIST_RANGE);
    const armed = this.myArsenal.equipped !== "fists";
    const shopRoom = this.map.rooms?.find((r) => pointInRect(p.x, p.y, r)) ?? null;
    const nearReg = armed && !!shopRoom && shopRoom.title !== BANK_ROOM && this.map.objects.some((o) => REGISTER_TYPES.includes(o.type) && pointInRect(o.x, o.y, shopRoom) && Math.hypot(o.x - p.x, o.y - p.y) < SHOP_ROB_RANGE);
    const mugId = this.carRole || !armed ? null : this.mobLayer.nearestCivilian(p.x, p.y, MUG_RANGE);
    const heistLeft = this.heistEnd > Date.now() ? Math.ceil((this.heistEnd - Date.now()) / 1000) : 0;
    const booth = this.carRole ? null : boothNear(this.map, p.x, p.y, DJ_RANGE);
    const skatePark = this.map.zones.find((z) => z.name === RIDE_TRICK_ZONE);
    const canTrick = !this.carRole && !!this.player.ride && !this.currentRoom && !!skatePark && pointInRect(p.x, p.y, skatePark);
    const atBoard = !this.carRole && !!this.boardSpot && Math.hypot(this.boardSpot.x - p.x, this.boardSpot.y + 10 - p.y) < WEEKLY_BOARD_RANGE;
    const evNow = this.cityEv?.update(p.x, p.y, Date.now()) ?? { prompt: null, touchGold: false, music: 0 };
    this.evMusic = evNow.music;
    if (evNow.touchGold && this.net.online && !this.dead) this.net.send({ t: "cityevent", op: "gold" });
    const fishPrompt = evNow.prompt && !this.fishLine ? evNow.prompt : booth && !this.fishLine ? "E · DJ: ¡suelta el ritmo!" : this.fishLine ? (this.fishLine.bite ? "¡PICA! · E" : "Pescando… · E recoge el sedal") : atMarket ? (fishWares ? `E · Fish Market · vender ($${fishWares})` : "E · Fish Market · álbum de pesca") : atBoard ? "E · Récords de la semana" : canTrick && !shop && !npc ? `E · Truco (${RIDE_TRICKS[this.trickIdx % RIDE_TRICKS.length].name})` : null;
    const prompt = this.carRole ? null : this.intro.talking ? null : atNico ? "E · Hablar con Nico" : fishPrompt ? fishPrompt : heistLeft ? `ATRACO · aguanta dentro del banco ${heistLeft}s` : nearVault && armed ? "E · Robar la caja del banco" : nearReg && !shop ? "E · Atracar la caja" : mugId !== null && !door && !shop ? "E · Atracar" : atDepot ? `Talk to Milo · Recycling Depot` : deliver ? "Deliver the pizza" : atTower ? (this.guard ? "E · Terminar turno de socorrista" : "E · Trabajar de socorrista") : gate ? (this.player.tag && this.turfList.find(t=>t.zone===gate.zone)?.owner===this.player.tag ? "Tu puerta · USAR para abrir" : "Rompe la puerta con tu arma") : door ? door.label : pick ? `Trash picker · collect (${this.inv.trash_bag??0}/${TRASH_CAPACITY})` : nearCase ? `Ver vitrina · ${nearCase.name}` : shop ? `Talk to ${npc?.ch.playerName ?? "shopkeeper"}` : nearCar ? (nearCar.owner.startsWith("npc") ? "E · Robar este coche" : `Get in · ${nearCar.name}'s car`) : bench ? this.sitting ? "Stand up" : "Sit on bench" : canFish ? "E · Pescar" : null;
    this.hud.setPrompt(prompt);
    // doors open by themselves: walking into a doorway takes you through (no E needed)
    if (!door) this.doorArmed = true;
    else if (this.doorArmed && !this.carRole && !this.dead && (p.anim === "walk" || p.anim === "run") && Date.now() > this.doorAt && this.net.online
      && (/^(stairs|combat)_/.test(door.id) || p.dir === door.to.dir)) {          // walking INTO it (not just along the front of a building)
      this.doorArmed = false; this.doorAt = Date.now() + 900;
      this.net.send({ t: "door", id: door.id });
    }
    for (const [i, a] of (["ability", "ability2", "ability3", "ability4"] as const).entries()) if (this.controls.consume(a)) this.pressAbility(i);
    if (this.controls.consume("interact") && !this.dead) {
      if (this.carRole) this.net.send({ t: "car", op: "exit" });
      else if (this.intro.talking && !(atNico && /^(meet|end)$/.test(this.intro.step?.id ?? ""))) this.intro.close();
      else if (atNico) { const s = this.intro.step?.id; if (s === "meet" || s === "end") this.net.send({ t: "intro", op: "talk" }); else if (s) this.intro.changed(0, false); else this.intro.chat(); }
      else if (evNow.prompt && !this.fishLine) this.net.send({ t: "cityevent", op: "icecream" });
      else if (booth && !this.fishLine) this.net.send({ t: "dj", op: "drop" });
      else if (this.fishLine) this.net.send({ t: "fish", op: this.fishLine.bite ? "reel" : "stop" });
      else if (atMarket) this.fishAlbum.open();
      else if (atBoard) this.menu.open("weekly");
      else if (canTrick && !shop && !npc) { this.net.send({ t: "ride", op: "trick", trick: RIDE_TRICKS[this.trickIdx % RIDE_TRICKS.length].id }); this.trickIdx++; }
      else if (nearVault && armed && !heistLeft) this.net.send({ t: "crime", op: "heist" });
      else if (nearReg && !shop) this.net.send({ t: "crime", op: "rob" });
      else if (mugId !== null && !door && !shop) this.net.send({ t: "crime", op: "mug", id: mugId });
      else if (atDepot) { this.npcs.find(n=>n.ch.playerName==="Milo")?.ch.say("Hello! Ready to recycle your collection?");this.recycler.open(); }
      else if (deliver) this.net.send({ t: "deliver" });
      else if (atTower) this.net.send({ t: "lifeguard", op: this.guard ? "stop" : "start" });
      else if(gate)this.net.send({t:"gate",id:gate.id});
      else if (door) {
        if (this.net.online) this.net.send({ t: "door", id: door.id });
        else { p.setPosition(door.to.x, door.to.y); p.setState_(door.to.dir, "idle"); this.cameras.main.flash(180, 0, 0, 0); }
      } else if (pick) this.net.send({ t: "collect", id: pick.data.id });
      else if (nearCase) {
        const armory = this.map.shops?.find((s) => s.kind === "armory");
        if (armory && this.net.online) this.shopWin.open(armory, session.look, nearCase.id); else this.hud.addChat("", "Shops need a connection to the server.", true);
      } else if (shop) {
        npc?.ch.say(npc.line);
        if (this.net.online) this.shopWin.open(shop, session.look);
        else this.hud.addChat("", "Shops need a connection to the server.", true);
      } else if (nearCar) this.net.send({ t: "car", op: "enter" });
      else if (bench) this.sitting = !this.sitting;
      else if (canFish) this.net.send({ t: "fish", op: "cast" });
    }
    this.updateJobHud();
    if (this.decor.active && !this.insideHome()) this.decor.toggle(false);        // left the house: stop decorating
    const room = this.map.rooms?.find((r) => pointInRect(p.x, p.y, r)) ?? null;
    if (room !== this.currentRoom) {
      this.currentRoom = room;
      this.applyCameraBounds();
      this.roomMask.clear().setVisible(!!room);
      if (room) {
        const big = 6000;
        this.roomMask.fillStyle(0x07080c, 1)
          .fillRect(room.x - big, room.y - big, big * 2 + room.w, big)          // above
          .fillRect(room.x - big, room.y + room.h, big * 2 + room.w, big)       // below
          .fillRect(room.x - big, room.y, big, room.h)                          // left
          .fillRect(room.x + room.w, room.y, big, room.h);                      // right
      }
      if (room) this.hud.toastZone(room.title, false);
    }
    const zone = room ? null : this.map.zones.find((z) => pointInRect(p.x, p.y, z)) ?? null;
    if (zone !== this.currentZone) {
      this.currentZone = zone;
      if (zone) this.hud.toastZone(zone.name, !!zone.safe);
    }

    // send state at ~15 Hz when it changed
    const now = Date.now();
    const ls = this.lastSent;
    const changed = Math.abs(ls.x - p.x) > 0.5 || Math.abs(ls.y - p.y) > 0.5 || ls.dir !== p.dir || ls.anim !== p.anim;
    if (this.net.online && changed && now - ls.t > 66) {
      this.net.send({ t: "move", seq: ++this.seq, x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10, dir: p.dir, anim: p.anim });
      Object.assign(ls, { x: p.x, y: p.y, dir: p.dir, anim: p.anim, t: now });
    }
  }

  private addPickup(it: Pickup) {
    if (this.pickups.has(it.id)) return;
    const img = this.add.image(it.x, it.y, "obj_trash_bags").setOrigin(0.5, 1).setDepth(it.y).setScale(0.85);
    this.tweens.add({ targets: img, scaleY: 0.8, yoyo: true, repeat: -1, duration: 600 + Math.random() * 300, ease: "Sine.InOut" });
    this.pickups.set(it.id, { data: it, img });
  }

  private setJob(j: { x: number; y: number; until: number; reward: number; kind: "pizza" | "rescue"; label: string } | null) {
    this.job?.marker.destroy();
    this.job = null;
    this.hud.jobTarget = null;
    this.player.carry = j?.kind === "pizza" ? "pizza" : undefined;
    if (!j) { this.hud.setJob(null); return; }
    const rescue = j.kind === "rescue";
    const ring = this.add.ellipse(0, 0, 54, 20, rescue ? 0xff5b6e : 0xffd166, 0.25).setStrokeStyle(2, rescue ? 0xff5b6e : 0xffd166);
    const pin = rescue && this.textures.exists("obj_bch_lifebuoy") ? this.add.image(0, -70, "obj_bch_lifebuoy").setScale(0.5) : this.add.image(0, -70, "item_icon_pizza").setScale(0.9);
    const marker = this.add.container(j.x, j.y, [ring, pin]).setDepth(j.y + 1);
    this.tweens.add({ targets: pin, y: -82, yoyo: true, repeat: -1, duration: 500, ease: "Sine.InOut" });
    this.tweens.add({ targets: ring, scale: 1.25, alpha: 0.5, yoyo: true, repeat: -1, duration: 600 });
    this.job = { ...j, marker };
    this.hud.jobTarget = { x: j.x, y: j.y };
    if (!rescue) this.hud.addChat("", `Pizza delivery: take it to the house marked on your minimap. Reward $${j.reward}.`, true);
  }

  /** first mission: an arrow beside the player that turns towards the goal, and the mark over Nico when he is waiting for you */
  private drawGuide() {
    const s = this.intro.step, p = this.player, g = this.guide.clear(), t = this.time.now;
    const waiting = s?.id === "meet" || s?.id === "end";
    this.nicoMark.setVisible(waiting && !this.intro.talking).setY(NICO.y - 74 + Math.sin(t / 220) * 4);
    const to = s && !this.dead ? introTarget(this.map, s.id, p, this.job?.kind === "pizza" ? this.job : null) : null;
    if (!this.gps) this.hud.gpsTarget = to;
    if (!to || Math.hypot(to.x - p.x, to.y - p.y) < 75) return;
    const a = Math.atan2(to.y - p.y, to.x - p.x), d = 62 + Math.sin(t / 180) * 4, x = p.x + Math.cos(a) * d, y = p.y - 26 + Math.sin(a) * d;
    const at = (r: number, k: number): [number, number] => [x + Math.cos(a + k) * r, y + Math.sin(a + k) * r];
    for (const [c, m] of [[0x1a1420, 1.45], [0xffd166, 1]] as const) { g.fillStyle(c, 1); g.fillTriangle(...at(13 * m, 0), ...at(10 * m, 2.45), ...at(10 * m, -2.45)); }
  }

  private updateJobHud() {
    if (!this.job) {
      if (this.guard) { const s = Math.max(0, Math.ceil((this.guard.until - (Date.now() + this.serverTimeOffset)) / 1000)); this.hud.setJob(`Socorrista  ·  ${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}  ·  rescates ${this.guard.rescues}`); }
      return;
    }
    const left = Math.max(0, this.job.until - (Date.now() + this.serverTimeOffset));
    const s = Math.ceil(left / 1000);
    const dist = Math.round(Math.hypot(this.job.x - this.player.x, this.job.y - this.player.y) / this.map.tile);
    this.hud.setJob(`${this.job.kind === "rescue" ? this.job.label : "Pizza delivery"}  ·  ${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}  ·  ${dist} m  ·  $${this.job.reward}`);
    if (left <= 0 && this.job.kind === "pizza") { this.setJob(null); this.hud.addChat("", "Too late! The pizza got cold.", true); }
  }

  // ---------------------------------------------------------------- Eclipse / Riel effects
  /** the big crescent of every Eclipse swing (mirrored each time) */
  /** per frame: the scope overlay (locks red when somebody is in line), the camera looking ahead while lying down, the rifle's heartbeat */
  private nocFrame(p: Character, dtMs: number) {
    const now = Date.now(), cam = this.cameras.main;
    if (this.myNoc.prone) {
      const v = ({ east: [1, 0], west: [-1, 0], north: [0, -1], south: [0, 1] } as Record<string, number[]>)[p.dir] ?? [0, 1];
      const k = Math.min(1, dtMs / 160); this.look.x += (v[0] * 150 - this.look.x) * k; this.look.y += (v[1] * 150 - this.look.y) * k;
      cam.setFollowOffset(-this.look.x, -this.look.y);
      let lock = false;
      for (const r of this.remotes.values()) {
        const dx = r.ch.x - p.x, dy = r.ch.y - p.y, fwd = dx * v[0] + dy * v[1], side = Math.abs(dx * v[1] - dy * v[0]);
        if (fwd > 20 && fwd < 880 && side < 24) { lock = true; break; }
      }
      const frame = now < this.scopeFlash ? 2 : lock ? 1 : 0;
      this.scope.style.backgroundImage = `url(assets/weapons/nocturna_fx/scope_${frame}.png)`;
    }
    if ((this.heldBefore === "nocturna") && !this.dead && now >= this.nextBeat) { this.nextBeat = now + 7000 + Math.random() * 3000; this.audio.nocturna("heartbeat"); }
  }
  /** the weapon drawn in the hand: NOCTURNA turns into its twin pistols in Colmillos mode */
  private heldId(equipped: string) { return equipped === "nocturna" && this.myNoc.pistols ? "nocturna_fangs" : equipped; }
  private setMyNoc(st: { pistols: boolean; silent: boolean; prone: boolean; bite: boolean }) {
    this.myNoc = st; this.nocState.set(this.myId, st);
    this.player.setNoc(st); this.player.setWeapon(this.heldId(this.myArsenal.equipped));
    for (const id of ["pistols", "silencer", "prone"]) this.abilityBar.setOn(id, id === "pistols" ? st.pistols : id === "silencer" ? st.silent : st.prone);
    this.scope.classList.toggle("show", st.prone);
    if (!st.prone) { this.look.x = this.look.y = 0; this.cameras.main.setFollowOffset(0, 0); }
  }
  /** the rifle wakes up above the owner when it is drawn: the supplied awakening animation, a heartbeat */
  private nocWake() {
    const p = this.player, s = this.add.sprite(p.x, p.y - 62, "nx_alive", 12).setDepth(1_000_028).setScale(.5).setBlendMode(Phaser.BlendModes.ADD);
    s.play("nx_wake"); s.once("animationcomplete", () => this.tweens.add({ targets: s, alpha: 0, y: s.y - 12, duration: 300, onComplete: () => s.destroy() }));
    this.audio.nocturna("wake");
  }
  /** Mordisco de sangre: blood from the victim flows back into the shooter */
  private biteFx(m: Extract<ServerMsg, { t: "drain" }>) {
    if (m.from === this.myId) { this.player.hp = m.hp; this.hud.setHp(m.hp, this.player.maxHp); this.floatText(this.player.x, this.player.y - 70, `+${m.heal}`, "#ff6b86"); }
    const heart = this.add.sprite(m.x, m.y - 28, "nx_bitehit").setDepth(1_000_028).setBlendMode(Phaser.BlendModes.ADD).setScale(.8);
    heart.play("nx_bitehit"); heart.once("animationcomplete", () => heart.destroy());
    for (let i = 0; i < 4; i++) {
      const orb = this.add.sprite(m.x + (Math.random() - .5) * 12, m.y - 26 + (Math.random() - .5) * 12, "nx_impact", 1).setDepth(1_000_028).setBlendMode(Phaser.BlendModes.ADD).setScale(.22).setTint(0xff3356);
      this.tweens.add({ targets: orb, x: m.fx, y: m.fy - 30, alpha: .2, duration: 380 + i * 90, delay: i * 45, ease: "Sine.easeIn", onComplete: () => orb.destroy() });
    }
    this.audio.nocturna("bitehit", Math.hypot(m.x - this.player.x, m.y - this.player.y));
  }
  private eclipseSlash(x: number, y: number, dir: Dir, from: string) {
    const f = { east: [1, 0], west: [-1, 0], north: [0, -1], south: [0, 1] }[dir]; this.slashFlip = !this.slashFlip;
    const s = this.add.sprite(x + f[0] * 36, y - 26 + f[1] * 30, "ex_slash").setDepth(1_000_027).setBlendMode(Phaser.BlendModes.ADD).setScale(.95)
      .setRotation(dir === "east" ? 0 : dir === "west" ? Math.PI : dir === "north" ? -Math.PI / 2 : Math.PI / 2).setFlipY(this.slashFlip !== (dir === "west"));
    s.play("ex_slash"); s.once("animationcomplete", () => s.destroy());
    if (from === this.myId) this.cameras.main.shake(70, 0.002);
  }
  /** lifesteal: a curse (Eclipse, purple flames and ribbons) or a blue drain (Tempestad) on the victim; orbs of life fly to the attacker */
  private drainFx(m: Extract<ServerMsg, { t: "drain" }>) {
    if (m.kind === "nocturna") return this.biteFx(m);
    const eclipse = m.kind === "eclipse", now = this.time.now;
    if (m.from === this.myId) { this.player.hp = m.hp; this.hud.setHp(m.hp, this.player.maxHp); }
    if (now - this.drainAt < 120) return; this.drainAt = now;
    const tint = eclipse ? 0xd36bff : 0x66ccff;
    const curse = this.add.sprite(m.x, m.y + 2, eclipse ? "ex_skin" : "tx_skin", Math.floor(Math.random() * 2)).setOrigin(.5, 1).setDepth(1_000_027)
      .setBlendMode(Phaser.BlendModes.ADD).setScale(eclipse ? .55 : .5).setAlpha(.95);
    this.tweens.add({ targets: curse, y: m.y - 14, alpha: 0, duration: 650, onComplete: () => curse.destroy() });
    for (let i = 0; i < 3; i++) {
      const orb = this.add.sprite(m.x + (Math.random() - .5) * 14, m.y - 24 + (Math.random() - .5) * 14, "ex_impact", 0).setDepth(1_000_028).setBlendMode(Phaser.BlendModes.ADD).setScale(.35).setTint(tint);
      this.tweens.add({ targets: orb, x: m.fx, y: m.fy - 30, alpha: .2, duration: 320 + i * 90, delay: i * 50, ease: "Sine.easeIn", onComplete: () => orb.destroy() });
    }
    if (m.from === this.myId && m.heal > 0) this.floatText(this.player.x, this.player.y - 70, `+${m.heal}`, eclipse ? "#e29bff" : "#8fdcff");
  }
  /** Corte Lunar: a streak along the dash, dust at the start, a flash at the end */
  private dashFx(from: string, x1: number, y1: number, x2: number, y2: number) {
    const len = Math.hypot(x2 - x1, y2 - y1), ang = Math.atan2(y2 - y1, x2 - x1), cx = (x1 + x2) / 2, cy = (y1 + y2) / 2 - 24;
    const streak = this.add.sprite(cx, cy, "ex_dash").setDepth(1_000_027).setBlendMode(Phaser.BlendModes.ADD).setRotation(ang).setDisplaySize(len + 90, 54);
    streak.play("ex_dash"); streak.once("animationcomplete", () => streak.destroy());
    const dust = this.add.sprite(x1, y1 - 12, "ex_puff").setDepth(1_000_026).setBlendMode(Phaser.BlendModes.ADD).setScale(1.2);
    dust.play("ex_puff"); dust.once("animationcomplete", () => dust.destroy());
    const flash = this.add.sprite(x2, y2 - 24, "ex_impact").setDepth(1_000_027).setBlendMode(Phaser.BlendModes.ADD).setScale(1.1);
    flash.play("ex_impact"); flash.once("animationcomplete", () => flash.destroy());
    const ch = from === this.myId ? this.player : this.remotes.get(from)?.ch;
    if (from === this.myId) { this.player.setPosition(x2, y2); this.cameras.main.shake(140, 0.005); }
    if (ch) { ch.setAlpha(.3); this.tweens.add({ targets: ch, alpha: 1, duration: 260 }); }
  }
  /** Media Luna: a travelling crescent (the server does the hitting; this only draws it) */
  private waveFx(id: number, x: number, y: number, dir: Dir, range: number, speed: number) {
    const v = { east: [1, 0], west: [-1, 0], north: [0, -1], south: [0, 1] }[dir];
    const s = this.add.sprite(x, y, "ex_wave").setDepth(1_000_027).setBlendMode(Phaser.BlendModes.ADD).setScale(1.15)
      .setRotation(dir === "east" ? 0 : dir === "west" ? Math.PI : dir === "north" ? -Math.PI / 2 : Math.PI / 2);
    s.play("ex_wave"); this.projectiles.set(id, s);
    this.tweens.add({ targets: s, x: x + v[0] * range, y: y + v[1] * range, duration: range / speed * 1000, onComplete: () => { if (s.active) { this.projectiles.delete(id); this.tweens.add({ targets: s, alpha: 0, duration: 120, onComplete: () => s.destroy() }); } } });
  }
  /** a slash mark on a victim */
  private cutFx(x: number, y: number) {
    const s = this.add.sprite(x, y, "ex_cut").setDepth(1_000_028).setBlendMode(Phaser.BlendModes.ADD).setScale(.8).setRotation((Math.random() - .5) * .8);
    s.play("ex_cut"); s.once("animationcomplete", () => s.destroy());
    this.audio.melee(Math.hypot(x - this.player.x, y - this.player.y), "sword");
  }
  /** Círculo Maldito: the rune circle burns on the ground with purple flames around it */
  private zoneFx(x: number, y: number, radius: number, ms: number) {
    const k = radius * 2.2 / 192;
    const rune = this.add.sprite(x, y - 2, "ex_rune").setDepth(OVERLAY_DEPTH - 1).setBlendMode(Phaser.BlendModes.ADD).setScale(k, k * .7);
    rune.play("ex_rune"); rune.once("animationcomplete", () => { if (rune.active) rune.setFrame(3); });
    const things: Phaser.GameObjects.Sprite[] = [rune];
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2, f = this.add.sprite(x + Math.cos(a) * radius * .9, y + Math.sin(a) * radius * .6, "ex_aura").setOrigin(.5, .9).setScale(.8)
        .setDepth(1_000_021).setBlendMode(Phaser.BlendModes.ADD).setAlpha(.9);
      f.play({ key: "ex_aura", startFrame: i % 6 }); things.push(f);
    }
    this.tweens.add({ targets: rune, alpha: { from: 1, to: .65 }, yoyo: true, repeat: -1, duration: 500 });
    this.time.delayedCall(ms - 400, () => this.tweens.add({ targets: things, alpha: 0, duration: 400, onComplete: () => things.forEach((t) => t.destroy()) }));
  }
  /** Eclipse, part 1 — the show-off: spin with the sword, flames and a rune circle at the feet */
  private eclipseShow(ch: Character | undefined, x: number, y: number, ms: number, dist: number) {
    this.audio.eclipse("show", dist);
    if (!ch) return;
    ch.spin(ms); ch.setCharged(true, "ex");
    // the sword leaves the hand, spins up high and comes down stuck in the ground
    const sw = this.add.image(x, y - 40, "wp_eclipse").setDepth(1_000_028).setScale(2.4);
    this.tweens.add({ targets: sw, y: y - 140, duration: 300, ease: "Quad.easeOut" });
    this.tweens.add({ targets: sw, rotation: Math.PI * 6, duration: 520, ease: "Cubic.easeOut" });
    this.time.delayedCall(520, () => {
      this.tweens.killTweensOf(sw);
      sw.setOrigin(1, .5).setRotation(Math.PI / 2).setPosition(x, y - 150);
      this.tweens.add({ targets: sw, y: y + 4, duration: 150, ease: "Quad.easeIn", onComplete: () => {
        const dust = this.add.sprite(x, y - 6, "ex_puff").setDepth(1_000_027).setBlendMode(Phaser.BlendModes.ADD).setScale(1.3);
        dust.play("ex_puff"); dust.once("animationcomplete", () => dust.destroy());
        this.cameras.main.shake(120, 0.004);
      } });
    });
    this.time.delayedCall(ms + 1100, () => this.tweens.add({ targets: sw, alpha: 0, duration: 400, onComplete: () => sw.destroy() }));
    const rune = this.add.sprite(x, y - 2, "ex_rune").setDepth(ch.depth - 1).setBlendMode(Phaser.BlendModes.ADD).setScale(1.15, .72);
    rune.play("ex_rune"); this.tweens.add({ targets: rune, alpha: 0, delay: ms - 100, duration: 400, onComplete: () => rune.destroy() });
    this.time.delayedCall(ms + 1300, () => { if (ch.active) ch.setCharged(false, "ex"); });
  }
  /** Eclipse, part 2 — the burst: a dark eclipse ring, sparks and a big shake */
  private eclipseBurst(x: number, y: number, radius: number) {
    const k = radius * 1.9 / 192;
    const ring = this.add.sprite(x, y - 8, "ex_ring").setDepth(1_000_024).setBlendMode(Phaser.BlendModes.ADD).setScale(k, k * .75);
    ring.play("ex_ring"); ring.once("animationcomplete", () => ring.destroy());
    for (let i = 0; i < 7; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.random() * radius * .8;
      const sc = .8 + Math.random() * .8, sx = x + Math.cos(a) * r, sy = y - 18 + Math.sin(a) * r * .6;
      this.time.delayedCall(i * 55, () => { const s = this.add.sprite(sx, sy, "ex_impact").setDepth(1_000_027).setBlendMode(Phaser.BlendModes.ADD).setScale(sc); s.play("ex_impact"); s.once("animationcomplete", () => s.destroy()); });
    }
    const near = Math.hypot(x - this.player.x, y - this.player.y);
    this.audio.eclipse("burst", near);
    if (near < 320) this.cameras.main.shake(380, 0.011);
  }
  /** Riel: a long beam with a muzzle flash and a spark where it ends */
  private beamFx(x1: number, y1: number, x2: number, y2: number, mine: boolean) {
    const len = Math.hypot(x2 - x1, y2 - y1), ang = Math.atan2(y2 - y1, x2 - x1);
    const b = this.add.sprite(x1, y1, "tx_beam").setOrigin(0, .5).setDepth(1_000_027).setBlendMode(Phaser.BlendModes.ADD).setRotation(ang).setDisplaySize(len, 46);
    b.play("tx_beam"); b.once("animationcomplete", () => this.tweens.add({ targets: b, alpha: 0, duration: 150, onComplete: () => b.destroy() }));
    const m = this.add.sprite(x1, y1, "tx_muzzle").setDepth(1_000_028).setBlendMode(Phaser.BlendModes.ADD).setScale(1.2).setRotation(ang);
    m.play("tx_muzzle"); m.once("animationcomplete", () => m.destroy());
    const e = this.add.sprite(x2, y2, "tx_spark").setDepth(1_000_028).setBlendMode(Phaser.BlendModes.ADD).setScale(1.3);
    e.play("tx_spark"); e.once("animationcomplete", () => e.destroy());
    if (mine) this.cameras.main.shake(180, 0.006);
  }

  // ---------------------------------------------------------------- Tempestad: Sobrecarga effects
  private pressAbility(n = 0) {
    if (!this.net.online || this.dead || this.sitting || this.carRole || !WEAPONS[this.player.weapon]?.abilities?.[n]) return;
    if (this.menu.isOpen() || this.shopWin.isOpen()) return;
    this.net.send({ t: "ability", n });
  }
  /** ground ring (grows, spins, fades) + electric skin and aura on the character for `ms` */
  private chargeFx(id: string, ch: Character, ms: number) {
    this.endCharge(id);
    const ring = this.add.sprite(ch.x, ch.y - 4, "tx_ring").setBlendMode(Phaser.BlendModes.ADD).setScale(.95, .62).setDepth(ch.depth - 1);
    ring.play("tx_ring_in"); ring.chain("tx_ring_loop");
    ch.setCharged(true);
    this.charge.set(id, { ring, ch, until: this.time.now + ms });
    this.time.delayedCall(ms, () => {
      const c = this.charge.get(id); if (!c || c.ring !== ring) return;
      ring.play("tx_ring_out"); ring.once("animationcomplete", () => ring.destroy()); this.charge.delete(id);
      if (ch.active) ch.setCharged(false);
    });
  }
  private endCharge(id: string) {
    const c = this.charge.get(id); if (!c) return;
    c.ring.destroy(); if (c.ch.active) c.ch.setCharged(false); this.charge.delete(id);
  }
  private updateCharge() {
    for (const [id, c] of this.charge) {
      if (!c.ch.active) { c.ring.destroy(); this.charge.delete(id); continue; }
      c.ring.setPosition(c.ch.x, c.ch.y - 4).setDepth(c.ch.depth - 1);
    }
  }
  /** chain lightning between two victims */
  private arcFx(x1: number, y1: number, x2: number, y2: number) {
    const d = Math.hypot(x2 - x1, y2 - y1); if (d < 4) return;
    const a = this.add.sprite(x1, y1, "tx_arc", Math.floor(Math.random() * 3)).setOrigin(0, .5).setDepth(1_000_027).setBlendMode(Phaser.BlendModes.ADD)
      .setRotation(Math.atan2(y2 - y1, x2 - x1)).setDisplaySize(d, 26);
    this.tweens.add({ targets: a, alpha: 0, duration: 220, onComplete: () => a.destroy() });
    this.audio.tempest("arc", Math.hypot(x1 - this.player.x, y1 - this.player.y));
  }
  /** a bolt from the sky onto a victim */
  private strikeFx(x: number, y: number) {
    const b = this.add.sprite(x, y - 4, "tx_strike").setOrigin(.5, 1).setDepth(1_000_028).setBlendMode(Phaser.BlendModes.ADD).setScale(1.5);
    b.play("tx_strike"); b.once("animationcomplete", () => b.destroy());
    const near = Math.hypot(x - this.player.x, y - this.player.y);
    this.audio.tempest("thunder", near);
    if (near < 260) this.cameras.main.shake(90, 0.003);
  }
  /** the closing shockwave and a scorch mark on the ground */
  private shockFx(x: number, y: number, radius: number) {
    const k = radius * 2.3 / 256;
    const s = this.add.sprite(x, y - 6, "tx_shock").setDepth(1_000_024).setBlendMode(Phaser.BlendModes.ADD).setScale(k, k * .7);
    s.play("tx_shock"); s.once("animationcomplete", () => s.destroy());
    const burn = this.add.sprite(x, y - 2, "tx_scorch", 0).setDepth(OVERLAY_DEPTH - 1).setScale(radius * 1.5 / 64, radius * 1.05 / 64).setAlpha(.8);
    this.tweens.add({ targets: burn, alpha: 0, duration: 3500, delay: 600, onComplete: () => burn.destroy() });
    const near = Math.hypot(x - this.player.x, y - this.player.y);
    this.audio.tempest("shock", near);
    if (near < 300) this.cameras.main.shake(300, 0.01);
  }

  private weaponImpact(weapon: string, x: number, y: number, large = false) {
    const def = WEAPONS[weapon];
    if (weapon === "eclipse") {
      const s = this.add.sprite(x, y, "ex_impact").setDepth(1_000_026).setBlendMode(Phaser.BlendModes.ADD).setScale(.9);
      s.play("ex_impact"); s.once("animationcomplete", () => s.destroy());
    } else if (weapon === "nocturna" || weapon === "nocturna_fangs") {
      const s = this.add.sprite(x, y, "nx_impact").setDepth(1_000_026).setBlendMode(Phaser.BlendModes.ADD).setScale(weapon === "nocturna" ? .8 : .4);
      s.play("nx_impact"); s.once("animationcomplete", () => s.destroy());
    } else if (def?.element) {
      const fx = this.add.image(x, y, `fx_${weapon}_impact`).setDepth(1_000_026);
      const size = large ? 110 : def.element === "fire" ? 38 : 28;
      fx.setDisplaySize(size, size * fx.height / fx.width);
      this.tweens.add({ targets: fx, scaleX: fx.scaleX * 1.25, scaleY: fx.scaleY * 1.25, alpha: 0, duration: large ? 420 : 220, onComplete: () => fx.destroy() });
    } else {
      const spark = this.add.circle(x, y, 3, 0xffd166).setDepth(1_000_025);
      this.tweens.add({ targets: spark, alpha: 0, duration: 130, onComplete: () => spark.destroy() });
    }
  }

  private floatText(x: number, y: number, text: string, color: string) {
    const t = this.add.text(x, y, text, { fontFamily: "Inter, system-ui", fontStyle: "bold", fontSize: "15px", color, stroke: "#000", strokeThickness: 4, resolution: 3 })
      .setOrigin(0.5).setDepth(1_000_030);
    this.tweens.add({ targets: t, y: y - 30, alpha: 0, duration: 1100, ease: "Cubic.Out", onComplete: () => t.destroy() });
  }

  private applySettings(s: Settings) {
    this.audio.setEnabled(s.sound);
    this.player.label.setVisible(s.names);
    for (const r of this.remotes.values()) r.ch.label.setVisible(s.names);
    const hud = document.getElementById("hud")!;
    hud.classList.toggle("no-minimap", !s.minimap);
    hud.classList.toggle("no-chat", !s.chat);
  }

  // ---------------------------------------------------------------- player home
  private insideAnyHome() { return homeAreaAt(this.map, this.player.x, this.player.y) >= 0; }
  private insideHome() { return !!this.home && plotAt(this.map, this.player.x, this.player.y) === this.home.plot; }
  private homeType() { return this.home ? houseType(this.home.type) ?? null : null; }
  private refreshDecor() {
    if (this.home && this.map.housing) this.decor.setCount(furnitureIn(this.map, this.home.plot).length, MAX_FURNITURE);
    if (!this.decor.active || this.decor.mode !== "place") { this.ghost?.setVisible(false); }
  }
  private decorSpot(pointer: Phaser.Input.Pointer) {
    const t = this.homeType(); if (!t || !this.home || !this.insideHome()) return null;
    const pt = this.cameras.main.getWorldPoint(pointer.x, pointer.y), T = this.map.tile;
    return furnitureSpot(this.map, this.meta, this.home.plot, t, this.decor.selected, Math.floor(pt.x / T), Math.floor(pt.y / T));
  }
  private moveGhost(pointer: Phaser.Input.Pointer) {
    if (!this.decor.active || this.decor.mode !== "place") { this.ghost?.setVisible(false); return; }
    const spot = this.decorSpot(pointer);
    if (!spot) { this.ghost?.setVisible(false); return; }
    this.ghost ??= this.add.image(0, 0, `obj_${this.decor.selected}`).setOrigin(0.5, 1).setAlpha(0.6).setDepth(OVERLAY_DEPTH - 10);
    this.ghost.setTexture(`obj_${this.decor.selected}`).setPosition(spot.x, spot.y).setVisible(true);
  }
  private decorTap(pointer: Phaser.Input.Pointer) {
    if (!this.insideHome() || !this.net.online) return;
    const pt = this.cameras.main.getWorldPoint(pointer.x, pointer.y), T = this.map.tile;
    if (this.decor.mode === "place") {
      this.net.send({ t: "decor", op: "add", type: this.decor.selected, tx: Math.floor(pt.x / T), ty: Math.floor(pt.y / T) });
    } else {
      const hit = this.renderer_.pick(pt.x, pt.y); if (!hit) return;
      const o = this.map[hit.layer][hit.index];
      if (o && this.home && furnitureIn(this.map, this.home.plot).includes(o)) this.net.send({ t: "decor", op: "remove", type: o.type, x: o.x, y: o.y });
    }
  }

  /** race markers: the start ring while a race is open, the next checkpoint while racing, plus a small status line */
  private drawRace() {
    for (const o of this.raceGfx) o.destroy();
    this.raceGfx = [];
    document.getElementById("racehud")?.remove();                // no text on screen: only the rings in the world
    for (const m of Object.values(this.raceMsgs)) {
    if (m.state === "idle" || !m.start) continue;
    const wheels = m.kind === "wheels";
    const ring = (x: number, y: number, color: number) => {
      const c = this.add.circle(x, y, 110, color, 0.12).setStrokeStyle(4, color, 0.95).setDepth(y - 2);
      this.tweens.add({ targets: c, scale: 1.12, yoyo: true, repeat: -1, duration: 600 });
      this.raceGfx.push(c);
    };
    if (m.state === "open") ring(m.start.x, m.start.y, wheels ? 0xff6fb5 : 0xffd166);
    else if (m.checkpoints[m.next]) { const c = m.checkpoints[m.next]; ring(c.x, c.y, wheels ? 0x6fd8ff : 0x70deba); }
    }
  }
  /** World art draws the safe; these are its authoritative owner label and health bar. */
  private drawTurfs() {
    for (const t of this.turfList) {
      let v=this.turfViews.get(t.zone);
      if(!v){
        const title=this.add.text(t.x,t.y-91,'',{fontFamily:'Inter, sans-serif',fontSize:'16px',color:'#ffffff',backgroundColor:'#101e2fee',align:'center',padding:{x:8,y:5}}).setOrigin(.5).setDepth(t.y+2);
        this.add.rectangle(t.x,t.y-58,86,9,0x101924).setStrokeStyle(1,0x8194ad).setDepth(t.y+2);
        const bar=this.add.rectangle(t.x-40,t.y-58,80,5,0x58e4bb).setOrigin(0,.5).setDepth(t.y+3);
        v={title,bar,hp:t.hp??50};this.turfViews.set(t.zone,v);
      }
      const hp=t.hp??50;
      this.renderer_.safeHealth(t.x,t.y,hp);
      if(hp<v.hp && Math.hypot(this.player.x-t.x,this.player.y-t.y)<700){
        const n=this.add.text(t.x+30,t.y-45,'−1',{fontSize:'18px',fontStyle:'bold',color:'#ffcc76',stroke:'#172131',strokeThickness:3}).setDepth(t.y+10);
        this.tweens.add({targets:n,y:n.y-32,alpha:0,duration:500,onComplete:()=>n.destroy()});
        this.audio.hit();
      }
      v.hp=hp;
      v.title.setText(`${t.zone==='Industrial Zone'?'INDUSTRIAL':t.zone.toUpperCase()} BASE\n${t.owner?`[${t.owner}]`:'SIN DUEÑO'} · ${hp}/50 HP`);
      v.bar.setDisplaySize(80*hp/50,5).setFillStyle(hp<=15?0xff667c:0x58e4bb);
    }
  }

  /** engine loops: my own car (volume by speed, idling when still) and the closest other car that is moving */
  private updateEngines() {
    const mine = this.carRole ? this.carLayer.motion(this.carId) : null, mod = mine ? carModel(mine.model) : null;
    if (mine && mod) this.audio.engine("me", mod.engine, Math.min(1, mine.speed / mod.speed), 1); else this.audio.engineOff("me");
    const other = this.carLayer.moving(this.player.x, this.player.y, 520, this.carRole ? this.carId : null)[0], om = other ? carModel(other.model) : null;
    if (other && om) this.audio.engine("other", om.engine, Math.min(1, other.speed / om.speed), Math.max(0, 1 - other.d / 520) * .8); else this.audio.engineOff("other");
  }

  /** Weather (shared/src/weather.ts): 5-minute slots from the server clock, so everybody sees the same sky. */
  private rainDrops: { x: number; y: number; v: number }[] = [];
  private rainGfx?: Phaser.GameObjects.Graphics;
  private rainLevel = 0; private stormLevel = 0; private fogLevel = 0;
  private fogImgs: Phaser.GameObjects.Image[] = [];
  private puddles: Phaser.GameObjects.Ellipse[] = [];
  private nextBolt = 0; private nextRipple = 0;
  private lastSky?: Weather;
  /** browser tests only: force the sky on this screen */
  skyOverride?: Weather;
  isRaining(now = Date.now() + this.serverTimeOffset) { return isWet(weatherAt(now)); }
  private updateRain(interior: boolean) {
    const sky = this.skyOverride ?? weatherAt(Date.now() + this.serverTimeOffset), fx = this.menu.settings.night && !interior;
    if (this.lastSky && sky !== this.lastSky && this.net.online) this.hud.addChat("", {
      rain: "Empieza a llover: los peces raros pican más.", storm: "¡Tormenta! Los peces raros pican muchísimo. Cuidado con los rayos.",
      fog: "Ha bajado la niebla sobre la ciudad.", clear: "Se ha despejado el cielo.",
    }[sky], true);
    this.lastSky = sky;
    const k = this.game.loop.delta / 1000;
    this.rainLevel += ((fx && isWet(sky) ? 1 : 0) - this.rainLevel) * Math.min(1, k * 1.2);
    this.stormLevel += ((fx && sky === "storm" ? 1 : 0) - this.stormLevel) * Math.min(1, k * 1.2);
    this.fogLevel += ((fx && sky === "fog" ? 1 : 0) - this.fogLevel) * Math.min(1, k * .6);
    this.audio.rain(this.rainLevel * (1 + this.stormLevel * .6));
    const w = this.scale.width, h = this.scale.height, dt = k, z = this.cameras.main.zoom || 1;
    if (!this.rainGfx) {
      this.rainGfx = this.add.graphics().setScrollFactor(0).setDepth(9e6);
      for (let i = 0; i < 300; i++) this.rainDrops.push({ x: Math.random() * w, y: Math.random() * h, v: 520 + Math.random() * 300 });
    }
    const sx = (x: number) => (x - w / 2) / z + w / 2, sy = (y: number) => (y - h / 2) / z + h / 2;   // screen -> scrollFactor-0 coordinates
    const g = this.rainGfx; g.clear();
    if (this.rainLevel >= 0.03) {
      const n = Math.round(140 + 160 * this.stormLevel), slant = .18 + .22 * this.stormLevel;
      g.lineStyle(2 / z, 0x5f7fb8, 0.75 * this.rainLevel);
      for (const d of this.rainDrops.slice(0, n)) {
        d.y += d.v * dt * (1 + this.stormLevel * .3); d.x -= d.v * dt * slant;
        if (d.y > h) { d.y = -10; d.x = Math.random() * (w + 160); }
        if (d.x < -20) d.x = w + 20;
        g.lineBetween(sx(d.x), sy(d.y), sx(d.x + 3 + slant * 10), sy(d.y - 16));
      }
      this.nightOverlay.setFillStyle(0x16233a, (0.12 + 0.14 * this.stormLevel) * this.rainLevel + (this.nightOverlay.fillAlpha ?? 0));
    }
    // lightning: a flash, then the thunder a moment later
    const now = Date.now();
    if (this.stormLevel > .6 && now > this.nextBolt) {
      if (this.nextBolt) {
        this.cameras.main.flash(160, 220, 230, 255, true);
        this.time.delayedCall(90, () => this.cameras.main.flash(260, 200, 215, 255, true));
        this.time.delayedCall(300 + Math.random() * 1200, () => this.audio.thunder());
      }
      this.nextBolt = now + 7000 + Math.random() * 9000;
    }
    this.updatePuddles();
    this.updateFog(w, h, sx, sy);
  }
  /** puddles on the ground while it rains, with drops rippling in them */
  private updatePuddles() {
    const v = this.cameras.main.worldView, on = this.rainLevel > .05;
    if (!this.puddles.length) for (let i = 0; i < 18; i++) this.puddles.push(this.add.ellipse(0, 0, 80, 26, 0x4d6a8c, 0).setDepth(2).setVisible(false));
    for (const p of this.puddles) {
      p.setVisible(on);
      if (!on) { p.setData("set", false); continue; }
      if (!p.getData("set") || !v.contains(p.x, p.y)) {                // (re)place it somewhere in view on open ground
        for (let t = 0; t < 14; t++) {
          const x = v.x + Math.random() * v.width, y = v.y + Math.random() * v.height;
          if (this.world.playerBlocked(x, y) || this.world.isWater(x, y) || this.currentRoom) continue;
          const T = this.map.tile, tile = this.map.palette[this.map.ground[Math.floor(y / T) * this.map.width + Math.floor(x / T)]] ?? "";
          if (!/asphalt|road|sidewalk|pavers|cobble|plaza|parking|crosswalk|brick_paving/.test(tile)) continue;     // on hard ground only
          const s = .7 + Math.random() * 1.1;
          p.setPosition(x, y).setScale(s, s).setData("set", true); break;
        }
      }
      p.setFillStyle(0x3c5a7e, .4 * this.rainLevel).setStrokeStyle(2, 0x9fc0e0, .3 * this.rainLevel);
    }
    const now = Date.now();
    if (on && now > this.nextRipple) {
      this.nextRipple = now + 90 - 50 * this.stormLevel;
      const p = this.puddles[Math.floor(Math.random() * this.puddles.length)];
      if (p.getData("set")) {
        const r = this.add.ellipse(p.x + (Math.random() - .5) * p.width * .6, p.y + (Math.random() - .5) * p.height * .5, 4, 2).setStrokeStyle(1.2, 0xbcd6f0, .8).setDepth(3);
        this.tweens.add({ targets: r, scaleX: 4, scaleY: 4, alpha: 0, duration: 520, onComplete: () => r.destroy() });
      }
    }
  }
  /** fog: big soft patches drifting across the screen */
  private updateFog(w: number, h: number, sx: (x: number) => number, sy: (y: number) => number) {
    if (this.fogLevel < .02 && !this.fogImgs.length) return;
    if (!this.textures.exists("fogpuff")) {                              // soft grey-white puff
      const c = this.textures.createCanvas("fogpuff", 256, 256)!, g = c.getContext(), gr = g.createRadialGradient(128, 128, 10, 128, 128, 128);
      gr.addColorStop(0, "rgba(226,232,240,.9)"); gr.addColorStop(.55, "rgba(220,228,236,.45)"); gr.addColorStop(1, "rgba(220,228,236,0)");
      g.fillStyle = gr; g.fillRect(0, 0, 256, 256); c.refresh();
    }
    if (!this.fogImgs.length) for (let i = 0; i < 9; i++)
      this.fogImgs.push(this.add.image(Math.random() * w, Math.random() * h, "fogpuff").setScrollFactor(0).setDepth(9e6 - 1).setData("v", 8 + Math.random() * 14));
    const z = this.cameras.main.zoom || 1, dt = this.game.loop.delta / 1000;
    for (const [i, f] of this.fogImgs.entries()) {
      let x = (f.getData("x") as number | undefined) ?? Math.random() * w; x += (f.getData("v") as number) * dt; if (x > w + 300) x = -300;
      f.setData("x", x);
      const y = (i % 3 + .5) / 3 * h + Math.sin(Date.now() / 7000 + i) * 30;
      f.setPosition(sx(x), sy(y)).setScale((1.6 + (i % 4) * .35) / z).setAlpha(.6 * this.fogLevel).setVisible(this.fogLevel > .02);
    }
  }
  private updateDayNight() {
    const t = dayTime(Date.now() + this.serverTimeOffset);   // 0..1, 0 = midnight
    let n = nightFactor(t);
    if (this.timeMode === "day") n = 0; else if (this.timeMode === "night") n = 1;
    const interior = !!this.currentRoom;
    const night = interior || !this.menu.settings.night ? 0 : n;
    const cam = this.cameras.main, vw = cam.width / cam.zoom, vh = cam.height / cam.zoom;      // always the whole screen, at any zoom
    this.nightOverlay.setPosition((cam.width - vw) / 2 - 2, (cam.height - vh) / 2 - 2).setSize(Math.ceil(vw) + 4, Math.ceil(vh) + 4);
    this.nightOverlay.setFillStyle(0x0a1030, night * 0.5);
    this.updateRain(interior);
    this.renderer_.setNight(night, this.timeMode === "auto" ? t : 0.5);
  }

  private jailTimer = 0;
  /** the jail banner with a live countdown (until = 0 hides it) */
  private showJail(until: number, reason: string) {
    let el = document.getElementById("jailbar");
    if (!el) { el = document.createElement("div"); el.id = "jailbar"; document.body.append(el); }
    window.clearInterval(this.jailTimer);
    if (!until) { el.hidden = true; return; }
    el.hidden = false;
    const draw = () => {
      const left = Math.max(0, until - Date.now()), m = Math.floor(left / 60000), sec = Math.floor(left / 1000) % 60;
      const h = Math.floor(m / 60), t = h ? `${h}h ${m % 60}m` : `${m}:${String(sec).padStart(2, "0")}`;
      el!.innerHTML = `<b>EN LA CÁRCEL</b><span>${t}</span>${reason ? `<i></i>` : ""}`;
      const i = el!.querySelector("i"); if (i) i.textContent = reason;
    };
    draw(); this.jailTimer = window.setInterval(draw, 1000);
  }
  /** admin jail power: steel bars slam down around the player, with sparks and dust */
  private jailFx(x: number, y: number) {
    const W = 84, H = 104, top = y - H + 14, g = this.add.graphics().setDepth(y + 40);
    const bars = 7, t0 = this.time.now;
    const upd = () => {
      const k = Math.min(1, (this.time.now - t0) / 260), drop = (1 - k * k) * -260, fade = Math.max(0, 1 - Math.max(0, this.time.now - t0 - 1300) / 500);
      g.clear().setAlpha(fade);
      g.fillStyle(0x000000, 0.25 * k).fillEllipse(x, y + 6, W + 16, 22);
      for (let i = 0; i < bars; i++) {
        const bx = x - W / 2 + (i * W) / (bars - 1);
        g.fillStyle(0x2a2f38, 1).fillRect(bx - 3, top + drop, 6, H);
        g.fillStyle(0x9aa3b2, 1).fillRect(bx - 2, top + drop, 2, H);
      }
      g.fillStyle(0x2a2f38, 1).fillRect(x - W / 2 - 6, top + drop - 6, W + 12, 9).fillRect(x - W / 2 - 6, top + drop + H - 10, W + 12, 9);
      g.fillStyle(0xc8ced8, 1).fillRect(x - W / 2 - 5, top + drop - 5, W + 10, 2).fillRect(x - W / 2 - 5, top + drop + H - 9, W + 10, 2);
      if (fade <= 0) { this.events.off("update", upd); g.destroy(); }
    };
    this.events.on("update", upd);
    this.time.delayedCall(260, () => {
      this.cameras.main.shake(140, 0.006);
      for (let i = 0; i < 22; i++) {
        const a = Math.random() * Math.PI * 2, r = 20 + Math.random() * 50, d = this.add.circle(x + Math.cos(a) * 30, y, 2 + Math.random() * 3, i % 3 ? 0xb8b0a0 : 0xffd27a).setDepth(y + 41);
        this.tweens.add({ targets: d, x: d.x + Math.cos(a) * r, y: d.y - 10 - Math.random() * 30, alpha: 0, scale: 0.3, duration: 500 + Math.random() * 300, ease: "Cubic.easeOut", onComplete: () => d.destroy() });
      }
      this.audio.carDoor();
    });
  }

  /** respawn protection: a soft shimmering bubble that follows the character and fades out */
  private shieldFx(ch: Phaser.GameObjects.Components.Transform & Phaser.GameObjects.GameObject, ms: number) {
    const g = this.add.graphics(), t0 = this.time.now;
    const upd = () => {
      const t = this.time.now - t0, left = ms - t;
      if (left <= 0 || !ch.active) { this.events.off("update", upd); g.destroy(); return; }
      const blink = left < 800 ? (Math.floor(t / 90) % 2 ? 0.25 : 1) : 1, pulse = 0.5 + 0.5 * Math.sin(t / 140);
      const cx = ch.x, cy = ch.y - 26, r = 30 + pulse * 2;
      g.clear().setDepth(ch.y + 2).setAlpha(blink);
      g.fillStyle(0x7fe8ff, 0.10 + pulse * 0.05).fillCircle(cx, cy, r);
      g.lineStyle(2, 0xbff6ff, 0.55 + pulse * 0.3).strokeCircle(cx, cy, r);
      g.lineStyle(1, 0xffffff, 0.5).beginPath().arc(cx, cy, r - 5, -2.4 + t / 400, -1.6 + t / 400).strokePath();
      for (let i = 0; i < 3; i++) {
        const a = t / 350 + (i * Math.PI * 2) / 3;
        g.fillStyle(0xffffff, 0.8).fillCircle(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.9, 2);
      }
    };
    this.events.on("update", upd);
  }

  // ---------------------------------------------------------------- admin powers (visual only; the server decides)
  private fxFrame(row: string) { return { fw_red: 0, fw_gold: 1, fw_purple: 2, fw_blue: 3, fw_green: 4, fw_pink: 5, confetti: 6, sparkler: 7 }[row] ?? 0; }
  /** play one row of the admin_fx sheet as a glowing (ADD) sprite */
  private fxBurst(row: string, x: number, y: number, scale: number, frames = 6, frameMs = 70, depth = 1e6) {
    const r = this.fxFrame(row), img = this.add.image(x, y, "admin_fx", r * 6).setBlendMode(Phaser.BlendModes.ADD).setScale(scale).setDepth(depth);
    let f = 0;
    const ev = this.time.addEvent({ delay: frameMs, repeat: frames - 1, callback: () => { f++; if (f < frames) img.setFrame(r * 6 + f); } });
    this.tweens.add({ targets: img, alpha: 0, scale: scale * 1.15, delay: frames * frameMs, duration: 650, ease: "Quad.easeIn", onComplete: () => { ev.remove(); img.destroy(); } });
    return img;
  }
  /** rockets fly up from the admin, leave a sparkling trail and burst in colour */
  private fireworksFx(x: number, y: number, n: number, dist: number) {
    const colours = ["fw_red", "fw_gold", "fw_purple", "fw_blue", "fw_green", "fw_pink"];
    const tint: Record<string, number> = { fw_red: 0xff5a5a, fw_gold: 0xffc94a, fw_purple: 0xc77dff, fw_blue: 0x5ab0ff, fw_green: 0x6dff8a, fw_pink: 0xff6fd0 };
    for (let i = 0; i < n; i++) {
      this.time.delayedCall(i * 380 + Math.random() * 200, () => {
        const c = colours[Math.floor(Math.random() * colours.length)];
        const tx = x + (Math.random() - 0.5) * 420, ty = y - 170 - Math.random() * 160;
        const rocket = this.add.circle(x + (Math.random() - 0.5) * 30, y - 10, 3, 0xfff3c4).setBlendMode(Phaser.BlendModes.ADD).setDepth(1e6);
        const trail = this.time.addEvent({ delay: 30, loop: true, callback: () => {
          const s = this.add.circle(rocket.x + (Math.random() - .5) * 3, rocket.y + 4, 2 + Math.random() * 1.5, tint[c]).setBlendMode(Phaser.BlendModes.ADD).setDepth(1e6 - 1);
          this.tweens.add({ targets: s, alpha: 0, y: s.y + 14, scale: .2, duration: 380, onComplete: () => s.destroy() });
        } });
        this.audio.power("firework", dist);
        this.tweens.add({ targets: rocket, x: tx, y: ty, duration: 650, ease: "Sine.easeOut", onComplete: () => {
          trail.remove(); rocket.destroy();
          this.fxBurst(c, tx, ty, 2.6 + Math.random() * 0.8);
          const flash = this.add.circle(tx, ty, 70, tint[c], 0.35).setBlendMode(Phaser.BlendModes.ADD).setDepth(1e6 - 2);
          this.tweens.add({ targets: flash, alpha: 0, scale: 2.2, duration: 420, onComplete: () => flash.destroy() });
          for (let k = 0; k < 14; k++) {      // falling glitter after the burst
            const a = Math.random() * Math.PI * 2, r = 40 + Math.random() * 70;
            const g = this.add.circle(tx + Math.cos(a) * r, ty + Math.sin(a) * r, 1.6, tint[c]).setBlendMode(Phaser.BlendModes.ADD).setDepth(1e6);
            this.tweens.add({ targets: g, y: g.y + 60 + Math.random() * 60, alpha: 0, delay: 350, duration: 900 + Math.random() * 500, ease: "Quad.easeIn", onComplete: () => g.destroy() });
          }
        } });
      });
    }
  }
  /** a confetti cannon: the burst sprite plus paper pieces that flutter down */
  private confettiFx(x: number, y: number, dist: number) {
    this.audio.power("confetti", dist);
    this.fxBurst("confetti", x, y - 90, 3, 5, 90).setAlpha(.9);
    const cols = [0xff4d6d, 0xffd23f, 0x3ec1ff, 0x7dff6a, 0xc77dff, 0xff9f1c, 0xffffff];
    for (let i = 0; i < 70; i++) {
      const p = this.add.rectangle(x, y - 30, 5, 3, cols[i % cols.length]).setDepth(1e6).setAngle(Math.random() * 360);
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2, v = 120 + Math.random() * 180;
      const tx = x + Math.cos(a) * v, ty = y - 30 + Math.sin(a) * v;
      this.tweens.add({ targets: p, x: tx, y: ty, angle: p.angle + 360, duration: 450, ease: "Cubic.easeOut", onComplete: () => {
        this.tweens.add({ targets: p, y: ty + 140 + Math.random() * 80, x: tx + (Math.random() - .5) * 60, angle: p.angle + 720, scaleX: { from: 1, to: -1 }, yoyo: false,
          alpha: 0, duration: 1600 + Math.random() * 900, ease: "Sine.easeIn", onComplete: () => p.destroy() });
      } });
    }
  }
  /** lightning from the sky: a jagged bolt that flickers, a white flash, sparks and a scorch mark */
  private smiteFx(x: number, y: number, dist: number) {
    const cam = this.cameras.main, top = cam.worldView.y - 40;
    const g = this.add.graphics().setDepth(1e6).setBlendMode(Phaser.BlendModes.ADD);
    const bolt = () => {
      const pts: [number, number][] = [[x + (Math.random() - .5) * 80, top]];
      const steps = 12;
      for (let i = 1; i < steps; i++) { const k = i / steps; pts.push([x + (Math.random() - .5) * 46 * (1 - k * .7), top + (y - 30 - top) * k]); }
      pts.push([x, y - 20]);
      return pts;
    };
    const draw = (pts: [number, number][], a: number) => {
      g.clear();
      for (const [w, col, al] of [[14, 0x3f7dff, .25], [7, 0x9fd0ff, .6], [3, 0xffffff, 1]] as const) {
        g.lineStyle(w, col, al * a).beginPath().moveTo(pts[0][0], pts[0][1]);
        for (const p of pts) g.lineTo(p[0], p[1]);
        g.strokePath();
      }
      // a side branch
      const k = 4 + Math.floor(Math.random() * 5), [bx, by] = pts[k];
      g.lineStyle(2, 0xcfe8ff, .8 * a).beginPath().moveTo(bx, by).lineTo(bx + (Math.random() - .5) * 70, by + 40).lineTo(bx + (Math.random() - .5) * 90, by + 75).strokePath();
    };
    let n = 0;
    const flick = this.time.addEvent({ delay: 70, repeat: 4, callback: () => { n++; draw(bolt(), n % 2 ? 1 : .55); } });
    draw(bolt(), 1);
    this.time.delayedCall(420, () => { flick.remove(); this.tweens.add({ targets: g, alpha: 0, duration: 200, onComplete: () => g.destroy() }); });
    this.audio.power("smite", dist);
    if (dist < 700) { cam.flash(120, 220, 235, 255, true); cam.shake(260, 0.012); }
    const scorch = this.add.ellipse(x, y, 70, 26, 0x000000, 0.55).setDepth(-40);
    this.tweens.add({ targets: scorch, alpha: 0, delay: 3500, duration: 2500, onComplete: () => scorch.destroy() });
    const ring = this.add.ellipse(x, y, 20, 8).setStrokeStyle(3, 0xbfe4ff, 1).setDepth(1e6).setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({ targets: ring, scaleX: 7, scaleY: 7, alpha: 0, duration: 500, ease: "Cubic.easeOut", onComplete: () => ring.destroy() });
    for (let i = 0; i < 26; i++) {
      const a = -Math.PI * Math.random(), v = 30 + Math.random() * 90;
      const s = this.add.rectangle(x, y - 8, 3, 3, i % 3 ? 0xbfe4ff : 0xffffff).setDepth(1e6).setBlendMode(Phaser.BlendModes.ADD);
      this.tweens.add({ targets: s, x: x + Math.cos(a) * v, y: y - 8 + Math.sin(a) * v * .6, alpha: 0, duration: 450 + Math.random() * 300, ease: "Cubic.easeOut", onComplete: () => s.destroy() });
    }
  }
  /** teleport: a ring of light that collapses, a soft smoke puff and rising sparkles */
  private tpFx(x: number, y: number, dist: number) {
    this.audio.power("tp", dist);
    const cy = y - 24;
    const ring = this.add.ellipse(x, y - 2, 64, 22).setStrokeStyle(3, 0xc79bff, 1).setDepth(y + 1).setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({ targets: ring, scaleX: .1, scaleY: .1, alpha: .2, duration: 380, ease: "Back.easeIn", onComplete: () => ring.destroy() });
    const col = this.add.rectangle(x, cy, 30, 70, 0xb48cff, .35).setDepth(y + 2).setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({ targets: col, scaleX: 0, alpha: 0, duration: 420, ease: "Quad.easeIn", onComplete: () => col.destroy() });
    for (let i = 0; i < 9; i++) {
      const p = this.add.circle(x + (Math.random() - .5) * 30, y - 6, 10 + Math.random() * 8, 0xd9d4e8, .55).setDepth(y + 3);
      this.tweens.add({ targets: p, x: p.x + (Math.random() - .5) * 60, y: p.y - 10 - Math.random() * 20, scale: 1.8, alpha: 0, duration: 600 + Math.random() * 300, ease: "Cubic.easeOut", onComplete: () => p.destroy() });
    }
    for (let i = 0; i < 12; i++) {
      const s = this.add.star(x + (Math.random() - .5) * 40, cy + 20, 4, 1.5, 4, 0xffffff).setDepth(y + 4).setBlendMode(Phaser.BlendModes.ADD);
      this.tweens.add({ targets: s, y: cy - 40 - Math.random() * 30, angle: 180, alpha: 0, delay: Math.random() * 150, duration: 700, onComplete: () => s.destroy() });
    }
  }
  /** healing: a green glow at the feet and little crosses floating up */
  private healFx(x: number, y: number, dist: number) {
    this.audio.power("heal", dist);
    const glow = this.add.ellipse(x, y - 2, 70, 24, 0x5dff9a, .45).setDepth(y - 1).setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({ targets: glow, alpha: 0, scaleX: 1.4, scaleY: 1.4, duration: 900, onComplete: () => glow.destroy() });
    for (let i = 0; i < 10; i++) {
      const c = this.add.text(x + (Math.random() - .5) * 46, y - 10 - Math.random() * 20, "+", { fontFamily: "Inter, sans-serif", fontSize: `${14 + Math.random() * 8}px`, fontStyle: "900", color: "#7dffae", stroke: "#0b5a2c", strokeThickness: 3 })
        .setOrigin(.5).setDepth(y + 5);
      this.tweens.add({ targets: c, y: c.y - 50 - Math.random() * 30, alpha: 0, delay: i * 60, duration: 900, ease: "Sine.easeOut", onComplete: () => c.destroy() });
    }
  }
}
