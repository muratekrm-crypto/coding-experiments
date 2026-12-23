import { describe, expect, it } from 'vitest';
import { areaOf, contains } from '../../src/label/area';
import { contrast, rgbOf } from '../../src/label/colour';
import { proof, type Character, type Sheet } from '../../src/label/proof';
import { packages, palette } from '../../src/data';
import type { Ink } from '../../src/data/types';

describe('the area of a label', () => {
  it('is as large as the package says, in millimetres', () => {
    expect(areaOf('tin')).toMatchObject({ map: 'wrap', w: 283, h: 119 });
    expect(areaOf('bar')).toMatchObject({ map: 'face', w: 150, h: 75, sides: [], quiet: [] });
  });

  it('splits a box where its corner is', () => {
    const { w, d } = packages.get('small_box');
    const { front, sides: [side] } = areaOf('small_box');
    expect(front.w).toBeCloseTo(w * 1000);
    expect(side).toMatchObject({ x: front.w, w: expect.closeTo(d * 1000) });
  });

  it.each(packages.all.map(({ id }) => id))('keeps small print on the sides of a %s and off its front', (id) => {
    const { front, sides, quiet } = areaOf(id);
    for (const box of quiet) {
      expect(sides.some((side) => contains(side, box))).toBe(true);
      expect(box.x >= front.x + front.w || box.x + box.w <= front.x).toBe(true);
      expect(box.w).toBeGreaterThan(20);
    }
  });
});

describe('contrast', () => {
  it('is that of the web', () => {
    expect(contrast([0, 0, 0], [255, 255, 255])).toBeCloseTo(21);
    expect(contrast([119, 119, 119], [255, 255, 255])).toBeCloseTo(4.48, 2);
  });
});

/** A separation where one plate covers the left half, twice as fine as the print. */
function halfCovered(width: number, height: number, plate: number): Sheet {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) if (i % width < width / 2) data[i * 4 + plate] = 255;
  return { data, width, height };
}

const inks: Ink[] = ['tomato', 'bottle', 'lamp'];
const even: Character = { w: 40, h: 20, slip: 0, grain: 0, fibres: 0, folds: [], seed: 'a' };
const print = (plate: number, look: Partial<Character> = {}) => proof(halfCovered(80, 40, plate), inks.map(rgbOf), rgbOf('paper'), 40, 20, { ...even, ...look });
const pixel = ({ data, width }: Sheet, x: number, y: number) => Array.from(data.subarray((y * width + x) * 4, (y * width + x) * 4 + 3));

describe('the press', () => {
  it.each([0, 1, 2])('prints plate %i in its ink and leaves the rest bare', (plate) => {
    const sheet = print(plate);
    expect(pixel(sheet, 5, 10)).toEqual([...rgbOf(inks[plate] as Ink)]);
    expect(pixel(sheet, 35, 10)).toEqual([...rgbOf('paper')]);
  });

  it('gives the same print for the same name and another one for another', () => {
    const look = { slip: 0.6, grain: 1, fibres: 1, folds: [20] };
    expect(print(1, look).data).toEqual(print(1, look).data);
    expect(print(1, look).data).not.toEqual(print(1, { ...look, seed: 'b' }).data);
  });

  it('stays near its inks, however cheap it is', () => {
    const sheet = print(0, { grain: 2.4, fibres: 1 });
    const [wanted, got] = [rgbOf('tomato'), pixel(sheet, 5, 10)];
    for (const k of [0, 1, 2] as const) expect(Math.abs(wanted[k] - (got[k] as number))).toBeLessThan(16);
  });

  it('refuses a separation that does not fit', () => {
    expect(() => proof(halfCovered(50, 40, 0), inks.map(rgbOf), rgbOf('paper'), 40, 20, even)).toThrow('whole number');
  });
});

it('knows every ink of the palette', () => {
  for (const ink of Object.keys(palette) as Ink[]) for (const part of rgbOf(ink)) expect(part).toBeGreaterThanOrEqual(0);
});
