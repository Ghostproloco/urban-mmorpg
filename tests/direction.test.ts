import { describe, expect, it } from 'vitest';
import { attackDirection, cardinalFacing } from '../client/src/input/direction';
import type { Dir } from '@urban/shared';
describe('cardinal attack pad', () => {
 it('keeps current facing in the centre', () => {
  expect(attackDirection(0,0)).toBeNull(); expect(attackDirection(.1,-.1)).toBeNull();
 });
 it('snaps drags to the dominant cardinal axis', () => {
  expect(attackDirection(.9,.2)).toBe('east'); expect(attackDirection(-.9,.2)).toBe('west');
  expect(attackDirection(.2,-.9)).toBe('north'); expect(attackDirection(.2,.9)).toBe('south');
  expect(attackDirection(4,-9)).toBe('north');
 });
});
describe('cardinal facing with hysteresis', () => {
 const deg = (a: number) => ({ x: Math.cos(a * Math.PI / 180), y: -Math.sin(a * Math.PI / 180) });
 it('never flips while the thumb wobbles near a diagonal', () => {
  for (const start of ['north', 'east'] as const) {
   let d: Dir = start, flips = 0;
   for (let i = 0; i < 200; i++) { const v = deg(45 + 5 * Math.sin(i)); const n = cardinalFacing(d, v.x, v.y); if (n !== d) flips++; d = n; }
   expect(flips).toBe(0);
  }
 });
 it('still turns on clear moves, pure axes and reversals', () => {
  let v = deg(60); expect(cardinalFacing('east', v.x, v.y)).toBe('north');
  v = deg(30); expect(cardinalFacing('north', v.x, v.y)).toBe('east');
  for (const p of ['north', 'south', 'east', 'west'] as const) {
   expect(cardinalFacing(p, 1, 0)).toBe('east'); expect(cardinalFacing(p, 0, -1)).toBe('north'); expect(cardinalFacing(p, 0, 0)).toBe(p);
  }
  expect(cardinalFacing('east', -1, .3)).toBe('west');
  expect(cardinalFacing('north', .7071, -.7071)).toBe('north');
 });
 it('attack pad keeps its aim near diagonals when it already has one', () => {
  const v = deg(50); expect(attackDirection(v.x, v.y, .22, 'east')).toBe('east'); expect(attackDirection(v.x, v.y)).toBe('north');
 });
});
