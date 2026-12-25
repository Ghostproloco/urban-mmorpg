import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { COZY, CollisionWorld, ensureCozyCity, surfaceAt, surfaceOf, type MapData, type WorldMeta } from '../shared/src';

const meta = JSON.parse(readFileSync('client/public/assets/world/world.json', 'utf8')) as WorldMeta;
const load = () => JSON.parse(readFileSync('shared/maps/city.json', 'utf8')) as MapData;

/** every half-tile spot of a room a player can walk to from its entrance */
function reach(map: MapData, room: { x: number; y: number; w: number; h: number }) {
  const w = new CollisionWorld(map, meta), S = 12, seen = new Set<string>(), q: [number, number][] = [];
  for (const d of map.doors) if (d.to.x > room.x && d.to.x < room.x + room.w && d.to.y > room.y && d.to.y < room.y + room.h) q.push([Math.round(d.to.x / S), Math.round(d.to.y / S)]);
  for (const [x, y] of q) seen.add(`${x},${y}`);
  while (q.length) {
    const [x, y] = q.pop()!;
    for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = x + i, b = y + j, k = `${a},${b}`, px = a * S, py = b * S;
      if (seen.has(k) || px < room.x || py < room.y || px > room.x + room.w || py > room.y + room.h || w.playerBlocked(px, py)) continue;
      seen.add(k); q.push([a, b]);
    }
  }
  const near = (x: number, y: number, r: number) => { for (const k of seen) { const [a, b] = k.split(',').map(Number); if (Math.hypot(a * S - x, b * S - y) < r) return true; } return false; };
  return { size: seen.size, near };
}

describe('furnished rooms', () => {
  const map = load();
  it('leave every door, stair and shop counter within reach', () => {
    let rooms = 0;
    for (const room of map.rooms!.filter((r) => !/^Home/.test(r.title))) {
      const inside = (x: number, y: number) => x > room.x && x < room.x + room.w && y > room.y && y < room.y + room.h;
      const r = reach(map, room); if (!r.size) continue;
      rooms++;
      for (const d of map.doors) { const x = d.rect.x + d.rect.w / 2, y = d.rect.y + d.rect.h / 2; if (inside(x, y)) expect(r.near(x, y, 50), `${room.title}: door ${d.id}`).toBe(true); }
      for (const s of map.shops!) if (inside(s.x, s.y)) expect(r.near(s.x, s.y, 40), `${room.title}: shop ${s.id}`).toBe(true);
    }
    expect(rooms).toBeGreaterThan(30);
  });
  it('are dressed once and an admin\'s own changes stay', () => {
    const n = map.objects.length; expect(map.art).toContain(COZY);
    expect(ensureCozyCity(map, meta)).toBe(false); expect(map.objects.length).toBe(n);
    const m = load(); m.art = m.art!.filter((a) => a !== COZY); const before = m.objects.map((o) => ({ ...o }));
    expect(ensureCozyCity(m, meta)).toBe(true);
    expect(m.objects.slice(0, before.length)).toEqual(before);
    expect(m.objects.length - before.length).toBeLessThan(12);                    // spots already taken are not filled twice
  });
});
describe('composed ground', () => {
  it('knows every kind of ground', () => {
    expect(surfaceOf('water_shore')).toBe('tide'); expect(surfaceOf('floor_wood')).toBe('planks'); expect(surfaceOf('floor_wood', false, false, false)).toBe('floor');
    expect(surfaceOf('wall_in_edge')).toBe('cap'); expect(surfaceOf('sidewalk_dark', true)).toBe('stone'); expect(surfaceOf('sidewalk_dark')).toBe('walk'); expect(surfaceOf('arm_gravel')).toBe('gravel');
    expect(surfaceAt(load(), 0, 5000)).toBe('void');
  });
  it('has its art on disk', () => {
    const src = readFileSync('client/src/world/StreetGround.ts', 'utf8'), names = src.match(/PAVE_PIECES = \[([\s\S]*?)\];/)![1].match(/"[a-z_0-9]+"/g)!.map((s) => s.slice(1, -1));
    for (const a of src.match(/AWNINGS = \[(.*?)\]/)![1].match(/\w+/g)!) names.push(`awning_${a}`);
    for (const a of src.match(/INDOOR = \[(.*?)\]/)![1].match(/\w+/g)!) names.push(`in_${a}`);
    expect(names.length).toBe(38);
    for (const n of names) expect(existsSync(`client/public/assets/world/pave/${n}.png`), n).toBe(true);
  });
});
