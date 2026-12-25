import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CollisionWorld, PLAZA, PLAZA_BEDS, STREET_AREA, ensurePlazaBeds, surfaceAt, surfaceOf, type MapData, type WorldMeta } from '../shared/src';

const meta = JSON.parse(readFileSync('client/public/assets/world/world.json', 'utf8')) as WorldMeta;
const load = () => JSON.parse(readFileSync('shared/maps/city.json', 'utf8')) as MapData;
/** the city as it was before the beds: pavers where the lawn is now, no mark */
const old = () => {
  const m = load(), pav = m.palette.indexOf('pavers');
  for (const b of PLAZA_BEDS) for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) m.ground[(PLAZA.y + b.y + y) * m.width + PLAZA.x + b.x + x] = pav;
  m.art = m.art!.filter((a) => a !== 'plaza-beds-v1');
  return m;
};

describe('Central Plaza lawn beds', () => {
  it('reach a saved map once, keep admin edits and touch nothing else', () => {
    const m = old(), before = old(), i = (PLAZA.y + 1) * m.width + PLAZA.x + 1, edited = m.palette.indexOf('sand');
    m.ground[i] = before.ground[i] = edited;
    expect(ensurePlazaBeds(m)).toBe(true);
    expect(m.ground[i]).toBe(edited);
    const changed = m.ground.filter((g, k) => g !== before.ground[k]).length;
    expect(changed).toBe(4 * 3 * 5 - 1);
    expect(m.objects).toEqual(before.objects); expect(m.doors).toEqual(before.doors);
    const again = [...m.ground]; expect(ensurePlazaBeds(m)).toBe(false); expect(m.ground).toEqual(again);
  });
  it('do not change where players can walk', () => {
    const a = new CollisionWorld(old(), meta), b = new CollisionWorld(load(), meta), T = 48;
    for (let y = STREET_AREA.y * T + 12; y < (STREET_AREA.y + STREET_AREA.h) * T; y += 24)
      for (let x = STREET_AREA.x * T + 12; x < (STREET_AREA.x + STREET_AREA.w) * T; x += 24) expect(b.playerBlocked(x, y)).toBe(a.playerBlocked(x, y));
  });
});
describe('street surfaces', () => {
  it('treat every paving variant as the same pavement and keep roads apart', () => {
    for (const n of ['sidewalk1', 'sidewalk_moss', 'sidewalk_dark', 'pavers']) { expect(surfaceOf(n)).toBe('walk'); expect(surfaceOf(n, true)).toBe('plaza'); }
    expect(surfaceOf('manhole')).toBe('road'); expect(surfaceOf('crosswalk_v')).toBe('crossing'); expect(surfaceOf('grass2')).toBe('lawn'); expect(surfaceOf('water1')).toBe('other');
    expect(surfaceAt(load(), -1, 0)).toBe('other');
  });
  it('ships every piece the composed ground needs', () => {
    const src = readFileSync('client/src/world/StreetGround.ts', 'utf8').match(/PAVE_PIECES = \[(.*?)\]/)![1].match(/\w+(?=")/g)!;
    expect(src.length).toBe(11);
    for (const p of src) expect(existsSync(`client/public/assets/world/pave/${p}.png`)).toBe(true);
  });
});
