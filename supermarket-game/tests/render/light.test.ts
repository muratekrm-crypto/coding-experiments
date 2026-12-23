/** The light of the hours, and the simple light from everywhere that is there until a better one is set. */
import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { floors, finishes, fronts, rooms } from '../../src/data/index';
import { usedTo } from '../../src/render/daylight';
import type { RoomId } from '../../src/data/types';
import type { House } from '../../src/render/building/house';
import type { Lamp } from '../../src/render/lamps';
import { createHours, emptyHour, type HourNow } from '../../src/render/look/hours';
import { hours } from '../../src/render/look/base/hours';
import { createPlainLight, luminance } from '../../src/render/plainlight';
import { createVolumeSocket } from '../../src/render/volume';
import { materialsFor } from './workshop';

const at = createHours(hours);
const NUMBERS = ['indoors', 'outdoors', 'lamps', 'stars'] as const;
const COLOURS = ['sun', 'zenith', 'horizon', 'street'] as const;
const all = (now: HourNow) => [...NUMBERS.map((key) => now[key]), ...COLOURS.flatMap((key) => now[key].toArray())];

describe('the hours', () => {
  it('hit what was written down, and go smoothly and without overshooting in between', () => {
    const now = emptyHour();
    for (const key of hours.keys) {
      at(key.at, now);
      expect(NUMBERS.map((name) => now[name])).toEqual(NUMBERS.map((name) => expect.closeTo(key[name], 9)));
      expect(now.sun.toArray()).toEqual(key.sun.map((value) => expect.closeTo(value, 9)));
    }
    const { keys } = hours;
    for (let i = 0; i + 1 < keys.length; i++) {
      const [from, to] = [keys[i]!, keys[i + 1]!];
      const [a, b] = [all(at(from.at, emptyHour())), all(at(to.at, emptyHour()))];
      for (let t = 0; t <= 1; t += 0.05) {
        const between = all(at(from.at + t * (to.at - from.at), now));
        between.forEach((value, k) => {
          expect(value).toBeGreaterThanOrEqual(Math.min(a[k]!, b[k]!) - 1e-9);
          expect(value).toBeLessThanOrEqual(Math.max(a[k]!, b[k]!) + 1e-9);
        });
      }
    }
  });

  it('have no jumps: a minute changes little', () => {
    let before = all(at(5, emptyHour()));
    for (let hour = 5; hour <= 23; hour += 1 / 60) {
      const now = all(at(hour, emptyHour()));
      now.forEach((value, k) => expect(Math.abs(value - before[k]!)).toBeLessThan(0.05));
      before = now;
    }
  });

  it('let the sun shine in through the front all day, and stop before the first and after the last key', () => {
    const now = emptyHour();
    for (let hour = 7; hour <= 19; hour += 0.5) expect(at(hour, now).sunward.z).toBeGreaterThan(0.1);
    expect(at(21, now).sunward.y).toBeLessThan(0);
    expect(all(at(2, now))).toEqual(all(at(5, emptyHour())));
    expect(all(at(24, now))).toEqual(all(at(23, emptyHour())));
  });
});

describe('the eye', () => {
  it('gets used to bright and to dim rooms, but brighter ones stay brighter', () => {
    const shown = (white: number) => white * usedTo(white);
    for (let white = 0.02; white < 5; white *= 1.05) expect(shown(white * 1.05)).toBeGreaterThan(shown(white));
    expect(shown(0.8)).toBe(0.8);
    expect(shown(2)).toBeLessThan(1.2);
    expect(shown(0.2)).toBeLessThan(0.35);
  });
});

describe('the simple light', () => {
  const ours: RoomId[] = ['shop', 'back'];
  const house: House = {
    rooms: ours.map((id) => ({ spec: rooms.get(id), floor: floors.get('old_boards'), wall: finishes.get('paint_oat') })),
    owned: (id) => ours.includes(id), front: fronts.get('as_found'), doors: new Set(),
  };
  const lamp: Lamp = { x: 4, y: 2.3, z: -3, colour: [1, 0.74, 0.44], strength: 1, reach: 4 };
  const lightAt = (hour: number, lamps: Lamp[] = []) => {
    const plain = createPlainLight(house);
    plain.solve(at(hour, emptyHour()), lamps);
    const socket = createVolumeSocket(materialsFor().uniforms);
    socket.show(plain.volume);
    return { socket, bright: (x: number, y: number, z: number) => luminance(socket.brightnessAt(x, y, z)) };
  };

  it('is bright behind the window, darker far inside, and never black', () => {
    const { bright } = lightAt(9);
    expect(bright(3, 1.2, -0.7)).toBeGreaterThan(1.5 * bright(3, 1.2, -5.5));
    expect(bright(3, 1.2, -5.5)).toBeGreaterThan(0.1);
    expect(bright(4, 0.2, -9)).toBeGreaterThan(0.03);
  });

  it('is cool from the window and warm from below', () => {
    const { socket } = lightAt(9);
    const { cells, red, blue } = socket.current!;
    const cell = (x: number, y: number, z: number) => {
      const { min, size } = socket.current!;
      const [i, j, k] = [x - min[0], y - min[1], z - min[2]].map((value, n) => Math.floor((value / size[n]!) * cells[n]!)) as [number, number, number];
      return ((k * cells[1] + j) * cells[0] + i) * 4;
    };
    const half = (value: number) => {
      const [sign, exponent, rest] = [value >> 15 ? -1 : 1, (value >> 10) & 31, value & 1023];
      return exponent === 0 ? sign * rest * 2 ** -24 : sign * (1 + rest / 1024) * 2 ** (exponent - 15);
    };
    const towards = (list: Uint16Array, start: number, n: Vector3) => half(list[start]!) * n.x + half(list[start + 1]!) * n.y + half(list[start + 2]!) * n.z + half(list[start + 3]!);
    const start = cell(4, 1.2, -3);
    const warmth = (n: Vector3) => towards(red, start, n) / towards(blue, start, n);
    expect(warmth(new Vector3(0, -1, 0))).toBeGreaterThan(1.1 * warmth(new Vector3(0, 0, 1)));
  });

  it('comes from the lamps at night, and only as far as they reach', () => {
    const [dark, lit] = [lightAt(22), lightAt(22, [lamp])];
    expect(lit.bright(4, 1.2, -3)).toBeGreaterThan(8 * dark.bright(4, 1.2, -3));
    const gain = (x: number, z: number) => lit.bright(x, 1.2, z) - dark.bright(x, 1.2, z);
    expect(gain(4, -3)).toBeGreaterThan(6 * gain(0.7, -5.5));
  });

  it('does not leak: inside the front wall it is as in front of it, at noon and at night', () => {
    for (const hour of [13, 22]) {
      const { socket } = lightAt(hour, [lamp]);
      for (const x of [1.2, 3, 5.6]) expect(socket.brightnessAt(x, 0.6, 0.2)).toEqual(socket.brightnessAt(x, 0.6, -0.2));
    }
  });

  it('can be spread over many pictures and ends the same', () => {
    const [whole, parts] = [createPlainLight(house), createPlainLight(house)];
    const now = at(10, emptyHour());
    whole.solve(now, [lamp]);
    for (let i = 0; i < 40; i++) parts.solve(now, [lamp], 1 / 30);
    expect(parts.volume.green).toEqual(whole.volume.green);
  });
});
