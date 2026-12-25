import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CollisionWorld, INTRO, INTRO_DONE, INTRO_PAY, NICO, introIndex, introStart, introTarget, wornTitle, MEDALS, PETS, type ClientMsg, type IntroId, type MapData, type ServerMsg, type WorldMeta } from '../shared/src';
import { Game, Player } from '../server/src/game';
import { FileStore } from '../server/src/store';

const meta = JSON.parse(readFileSync('client/public/assets/world/world.json', 'utf8')) as WorldMeta;
const map = JSON.parse(readFileSync('shared/maps/city.json', 'utf8')) as MapData;
const conn = () => { const got: ServerMsg[] = []; return { got, send: (m: ServerMsg) => got.push(m), close: () => {} }; };
const newGame = () => new Game(map, meta, new FileStore(`/tmp/urban-intro-${Date.now()}-${Math.random()}.json`));
const mk = (g: Game, id: string, user: string | null) => { const c = conn(), p = new Player(id, id, { head: 'default', body: 'default' }, c, map.spawns[0].x, map.spawns[0].y, user); p.money = 250; g.join(p); return { p, c }; };
const send = (g: Game, p: Player, m: ClientMsg) => g.handle(p, m);
const at = (p: Player, q: { x: number; y: number }) => { p.x = q.x; p.y = q.y; };

describe('first mission (Nico)', () => {
  it('goes through every step with real game actions and pays an account once', () => {
    const g = newGame(), { p, c } = mk(g, 'nora', 'u1'); g.mobs.spawnAll();
    expect(p.inv.intro).toBe(1);
    at(p, { x: NICO.x + 400, y: NICO.y }); send(g, p, { t: 'intro', op: 'talk' }); expect(p.inv.intro).toBe(1);              // too far away
    at(p, { x: NICO.x + 40, y: NICO.y }); send(g, p, { t: 'intro', op: 'talk' }); expect(p.inv.intro).toBe(introIndex('job'));
    // pizza: a real job from a real counter, handed over at its door
    const food = map.shops!.find((s) => s.kind === 'food')!; at(p, food); send(g, p, { t: 'job', shop: food.id });
    const d = p.delivery!; expect(d).toBeTruthy(); d.minMs = 0; at(p, d); send(g, p, { t: 'deliver' }); expect(p.inv.intro).toBe(introIndex('weapon'));
    const guns = map.shops!.find((s) => s.kind === 'weapons')!; at(p, guns); send(g, p, { t: 'weapon', op: 'buy', id: 'bat' });
    expect(p.weapons).toContain('bat'); expect(p.inv.intro).toBe(introIndex('fight'));
    const mob = [...g.mobs.mobs.values()].find((m) => m.kind === 'thug')!, cit = [...g.mobs.mobs.values()].find((m) => m.kind === 'civilian')!;
    g.mobs.damage(p, cit, 999); expect(p.inv.intro).toBe(introIndex('fight'));                                             // a citizen does not count
    g.mobs.damage(p, mob, 999); expect(p.inv.intro).toBe(introIndex('base'));
    const gate = map.baseGates![0], money = p.money;
    for (let i = 0; i < 20 && p.inv.intro === introIndex('base'); i++) g.siege.hit(gate, p, 'bat', new Set());
    expect(p.inv.intro).toBe(introIndex('gang')); expect(p.money).toBe(money + INTRO_PAY.base);
    p.gangId = 'g1'; g.intro.tick(); expect(p.inv.intro).toBe(introIndex('end'));
    at(p, NICO); const before = p.money; send(g, p, { t: 'intro', op: 'talk' });
    expect(p.inv.intro).toBe(INTRO_DONE); expect(p.money).toBe(before + INTRO_PAY.end);
    send(g, p, { t: 'intro', op: 'talk' }); expect(p.money).toBe(before + INTRO_PAY.end);
    expect(c.got.filter((m) => m.t === 'medal' && m.id === 'neighbour')).toHaveLength(1);
    expect(c.got.filter((m) => m.t === 'intro' && m.won)).toHaveLength(1);
  });
  it('cannot be cheated: steps do not skip and guests are not paid', () => {
    const g = newGame(), { p } = mk(g, 'gus', null);
    send(g, p, { t: 'intro', op: 'later' }); expect(p.inv.intro).toBe(1);
    g.intro.event(p, 'base'); g.intro.event(p, 'fight'); expect(p.inv.intro).toBe(1);
    p.inv.intro = introIndex('base'); const m = p.money; g.intro.event(p, 'base'); expect(p.money).toBe(m);
    send(g, p, { t: 'intro', op: 'later' }); expect(p.inv.intro).toBe(introIndex('end'));
    at(p, NICO); send(g, p, { t: 'intro', op: 'talk' }); expect(p.money).toBe(m); expect(p.inv.intro).toBe(INTRO_DONE);
  });
  it('is skipped for people who already know the city, and can be left', () => {
    const base = { inv: {}, weapons: ['fists', 'knife'], kills: 0, npcKills: 0, playSeconds: 0 };
    expect(introStart(base)).toBe(1); expect(introStart({ ...base, weapons: ['fists', 'knife', 'bat'] })).toBe(INTRO_DONE);
    expect(introStart({ ...base, playSeconds: 9000 })).toBe(INTRO_DONE); expect(introStart({ ...base, inv: { tutorial_done: 1 } })).toBe(INTRO_DONE);
    expect(introStart({ ...base, npcKills: 5, inv: { intro: 5 } })).toBe(5);                                                 // half way: carries on
    const g = newGame(), { p } = mk(g, 'quim', 'u2'), m = p.money; send(g, p, { t: 'intro', op: 'quit' });
    expect(p.inv.intro).toBe(INTRO_DONE); expect(p.money).toBe(m); expect(p.inv.intro_won).toBeUndefined();
  });
  it('a weapon bought early is not asked for again', () => {
    const g = newGame(), { p } = mk(g, 'wes', 'u3'); p.weapons.push('bat'); p.inv.intro = introIndex('job'); g.intro.event(p, 'job');
    expect(p.inv.intro).toBe(introIndex('fight'));
  });
  it('the arrow leads to every goal from the street, a shop and the Combat Zone', () => {
    const w = new CollisionWorld(map, meta), room = (t: string) => { const r = map.rooms!.find((q) => q.title === t)!; return { x: r.x + r.w / 2, y: r.y + r.h * .7 }; };
    const arena = map.zones.find((z) => z.name === 'Combat Zone')!;
    const near: Record<string, (p: { x: number; y: number }) => boolean> = {
      meet: (p) => Math.hypot(p.x - NICO.x, p.y - NICO.y) < 10, end: (p) => Math.hypot(p.x - NICO.x, p.y - NICO.y) < 10,
      job: (p) => map.shops!.some((s) => s.kind === 'food' && Math.hypot(p.x - s.x, p.y - s.y) < 10), weapon: (p) => map.shops!.some((s) => s.kind === 'weapons' && Math.hypot(p.x - s.x, p.y - s.y) < 10),
      fight: (p) => p.x > arena.x && p.x < arena.x + arena.w && p.y > arena.y && p.y < arena.y + arena.h, base: (p) => map.baseGates!.some((q) => Math.hypot(p.x - q.rect.x - q.rect.w / 2, p.y - q.rect.y - q.rect.h - 30) < 10),
    };
    for (const s of INTRO.filter((q) => q.id !== 'gang')) for (const from of [map.spawns[0], room('City Bank'), room('Gun Shop'), room('Apartments'), { x: arena.x + 200, y: arena.y + 1200 }]) {
      let me: { x: number; y: number } = from, ok = false;
      for (let hop = 0; hop < 6 && !ok; hop++) {
        const t = introTarget(map, s.id as IntroId, me)!; expect(t, `${s.id} hop ${hop}`).toBeTruthy();
        const door = map.doors.find((d) => t.x === d.rect.x + d.rect.w / 2 && t.y === d.rect.y + d.rect.h / 2);
        if (door) me = door.to; else { me = t; ok = near[s.id](t); break; }
      }
      expect(ok, `${s.id} from ${Math.round(from.x)},${Math.round(from.y)}`).toBe(true);
    }
    expect(introTarget(map, 'job', map.spawns[0], { x: 1000, y: 1000 })).toEqual({ x: 1000, y: 1000 });
    expect(introTarget(map, 'gang', map.spawns[0])).toBeNull();
    expect(w.playerBlocked(NICO.x, NICO.y)).toBe(false);
    for (const [dx, dy] of [[40, 0], [-40, 0], [0, 40], [0, -40]]) expect(w.playerBlocked(NICO.x + dx, NICO.y + dy)).toBe(false);
  });
  it('keeps the saved medal titles in place', () => {
    expect(wornTitle({ title_sel: 13, [`pet_${PETS[0].id}`]: 1 })).toBe('Amigo de los animales'); expect(MEDALS.at(-1)!.id).toBe('neighbour');
  });
});
