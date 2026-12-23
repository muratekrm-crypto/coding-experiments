/** How sounds reach the ear in the house, on its real plan. Left and right, near and far, through doors and walls. */
import { describe, expect, it } from 'vitest';
import { createHouse, fall, type Ear } from '../../src/audio/space';
import type { RoomId } from '../../src/data/types';

const small = createHouse((room) => room === 'shop' || room === 'back');
const whole = createHouse(() => true);
/** In the middle of the shop with the street behind us. */
const ear: Ear = { x: 4, y: 1.6, z: -3, heading: Math.PI };
const db = (gain: number) => 20 * Math.log10(gain);

describe('in one room', () => {
  it('nothing is lost within arm\'s reach, and it gets softer from there on', () => {
    expect(fall(0.4)).toBe(0);
    expect(fall(1)).toBe(0);
    const falls = [2, 4, 6, 8, 12].map(fall);
    expect(falls).toEqual(falls.toSorted((a, b) => b - a));
    // Across the shop one still hears well what happens.
    expect(fall(6)).toBeGreaterThan(-14);
  });

  it('knows left from right, wherever one looks', () => {
    const right = { x: 7, y: 1.6, z: -3 };
    expect(small.hear(ear, right).pan).toBeGreaterThan(0.6);
    expect(small.hear({ ...ear, heading: 0 }, right).pan).toBeLessThan(-0.6);
    expect(small.hear({ ...ear, heading: Math.PI / 2 }, right).pan).toBeCloseTo(0);
  });

  it('is duller behind the back', () => {
    const ahead = small.hear(ear, { x: 4, y: 1.6, z: -5.5 });
    const behind = small.hear({ ...ear, heading: 0 }, { x: 4, y: 1.6, z: -5.5 });
    expect(behind.cutoff).toBeLessThan(ahead.cutoff);
    expect(behind.gain).toBeLessThan(ahead.gain);
  });

  it('keeps what our hands do in the middle', () => {
    expect(Math.abs(small.hear(ear, { x: 4.15, y: 1.1, z: -3.1 }).pan)).toBeLessThan(0.2);
  });
});

describe('from room to room', () => {
  it('comes through the doorway, from its side', () => {
    // The door to the back room is on the right; the source stands behind the wall on the left.
    const heard = small.hear(ear, { x: 2, y: 1, z: -8 });
    expect(heard.pan).toBeGreaterThan(0.2);
    expect(heard.distance).toBeGreaterThan(6);
  });

  it('is much softer and duller from the street, and less so when the door is open', () => {
    const source = { x: 6.5, y: 1.2, z: 2.5 };
    const shut = small.hear(ear, source);
    const open = small.hear(ear, source, new Set(['shop_door']));
    const straight = db(shut.gain) - fall(Math.hypot(2.5, 0.4, 5.5));
    expect(straight).toBeLessThan(-9);
    expect(shut.cutoff).toBeLessThan(1500);
    expect(db(open.gain) - db(shut.gain)).toBeGreaterThan(8);
    expect(open.cutoff).toBeGreaterThan(6000);
  });

  it('goes through a wall only as a murmur', () => {
    // The tailor's shop is not ours yet: no way leads there but over the street.
    const heard = small.hear(ear, { x: 11, y: 1, z: -3 });
    expect(db(heard.gain)).toBeLessThan(-30);
    expect(heard.cutoff).toBeLessThan(500);
    // Once it is, the wall has a wide passage.
    expect(db(whole.hear(ear, { x: 11, y: 1, z: -3 }).gain)).toBeGreaterThan(-18);
  });

  it('does not jump when one walks through a passage', () => {
    const source = { x: 11, y: 1, z: -3 };
    let last = whole.hear({ ...ear, x: 7 }, source);
    for (let x = 7.05; x < 9.5; x += 0.05) {
      const heard = whole.hear({ ...ear, x }, source);
      expect(Math.abs(db(heard.gain) - db(last.gain))).toBeLessThan(1.6);
      expect(Math.abs(heard.pan - last.pan)).toBeLessThan(0.12);
      last = heard;
    }
  });

  it('finds every room of the plan from every other one', () => {
    const middles: [RoomId, number, number][] = [['shop', 4, -3], ['back', 4, -8], ['yard', 4, -12], ['bay', 4, -17], ['cold', 11, -19], ['shed', 18, -14], ['corner', 18, -3]];
    for (const [room, x, z] of middles) expect(whole.roomAt(x, z)).toBe(room);
    for (const [, x, z] of middles) {
      const heard = whole.hear({ x, y: 1.6, z, heading: 0 }, { x: 11, y: 1, z: -3 });
      expect(heard.gain).toBeGreaterThan(0);
      expect(Math.abs(heard.pan)).toBeLessThanOrEqual(1);
    }
  });
});

it('the echo grows with the shop and is gone outdoors', () => {
  expect(whole.echo(4, -3)).toBeGreaterThan(small.echo(4, -3) + 0.05);
  expect(small.echo(4, -3)).toBeGreaterThan(0.3);
  expect(whole.echo(4, -3)).toBeLessThan(0.9);
  expect(small.echo(4, 2)).toBe(0);
});
