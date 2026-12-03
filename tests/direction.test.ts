import { describe, expect, it } from 'vitest';
import { attackDirection } from '../client/src/input/direction';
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
