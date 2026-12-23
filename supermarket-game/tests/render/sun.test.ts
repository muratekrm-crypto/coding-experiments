/** The maps in which the shader finds the ray of sun that a point lies on. */
import { Scene, Vector3, type Camera, type Matrix4, type Vector4, type WebGLRenderer } from 'three';
import { describe, expect, it } from 'vitest';
import { floors, finishes, fronts, rooms } from '../../src/data/index';
import type { RoomId } from '../../src/data/types';
import { waysIn } from '../../src/render/building/building';
import type { House } from '../../src/render/building/house';
import { createHours, emptyHour } from '../../src/render/look/hours';
import { hours } from '../../src/render/look/base/hours';
import { createSun } from '../../src/render/sun';
import { materialsFor } from './workshop';

const at = createHours(hours);
const sunAt = (hour: number) => at(hour, emptyHour()).sunward.clone();
const houseOf = (ours: RoomId[]): House => ({
  rooms: ours.map((id) => ({ spec: rooms.get(id), floor: floors.get('old_boards'), wall: finishes.get('paint_oat') })),
  owned: (id) => ours.includes(id), front: fronts.get('as_found'), doors: new Set(),
});
const small = waysIn(houseOf(['shop', 'back']));
const large = waysIn(houseOf(rooms.all.filter(({ use }) => use !== 'outside').map(({ id }) => id)));

/** A sun whose pictures are only counted, and what the shader would know of it. */
function createSky(ways: typeof small) {
  const { uniforms } = materialsFor();
  const sun = createSun(uniforms, 1024);
  sun.cover(ways);
  const passes: string[] = [];
  let pass = '';
  const nothing = () => {};
  const renderer = {
    getClearColor: nothing, getClearAlpha: () => 0, setClearColor: nothing, setRenderTarget: nothing, clear: nothing,
    render: (_scene: Scene, camera: Camera) => {
      expect(camera.projectionMatrix.elements.every(Number.isFinite)).toBe(true);
      passes.push(pass);
    },
  } as unknown as WebGLRenderer;
  const draw = (hour: number) => {
    passes.length = 0;
    sun.aim(sunAt(hour));
    sun.draw(renderer, new Scene(), (name) => (pass = name));
    return [...passes];
  };
  return { sun, uniforms, draw };
}

const MAPS = ['street', 'front', 'above', 'beside', 'across'];
/** The fronts across the street are lit from our side: at the same height, as far to the left or right. */
const mirrored = (sunward: Vector3) => sunward.multiply(new Vector3(1, 1, -1));

describe('the maps of the sun', () => {
  it('know the ways in: only the front at first, later the roof of the yard and the side street', () => {
    expect([small.front.length, small.above.length, small.beside.length]).toEqual([2, 0, 0]);
    expect([large.front.length, large.above.length, large.beside.length]).toEqual([4, 1, 2]);
  });

  it('hold a whole ray in one place, with the higher end nearer to the sun', () => {
    const { uniforms, draw } = createSky(large);
    for (const hour of [8, 10, 13, 16.5, 18.5]) {
      draw(hour);
      uniforms.uSunMaps.value.forEach((map: Matrix4, i: number) => {
        const isAcross = MAPS[i] === 'across';
        const from = isAcross ? new Vector3(3, 2, 12) : i === 0 ? new Vector3(9, 0, 4) : new Vector3(3, 0.4, -4);
        const sunward = isAcross ? mirrored(sunAt(hour)) : sunAt(hour);
        const [low, high] = [from.clone().applyMatrix4(map), from.clone().addScaledVector(sunward, 1.5).applyMatrix4(map)];
        expect(high.x, `${MAPS[i]} at ${hour}`).toBeCloseTo(low.x, 6);
        expect(high.y, `${MAPS[i]} at ${hour}`).toBeCloseTo(low.y, 6);
        expect(high.z).toBeLessThan(low.z);
      });
    }
  });

  it('show uprights as columns and edges along the street as rows, so that shadows have no combs', () => {
    const { uniforms, draw } = createSky(large);
    for (const hour of [9, 11, 14, 16]) {
      draw(hour);
      for (const map of uniforms.uSunMaps.value as Matrix4[]) {
        const [foot, head, side] = [new Vector3(4, 0, -2), new Vector3(4, 2, -2), new Vector3(7, 0, -2)].map((point) => point.applyMatrix4(map)) as [Vector3, Vector3, Vector3];
        expect(head.x).toBeCloseTo(foot.x, 6);
        expect(side.y).toBeCloseTo(foot.y, 6);
      }
    }
  });

  it('have room for every ray that finds a way in', () => {
    const { uniforms, draw } = createSky(large);
    const texel = uniforms.uSunTexel.value;
    for (let hour = 7; hour <= 19; hour += 1) {
      draw(hour);
      (['front', 'above', 'beside'] as const).forEach((name, i) => {
        const tile = uniforms.uSunTiles.value[i + 1] as Vector4;
        for (const { x, y, z } of large[name]) {
          for (const corner of [0, 1, 2, 3, 4, 5, 6, 7]) {
            const point = new Vector3(x[corner & 1]!, y[(corner >> 1) & 1]!, z[corner >> 2]!).applyMatrix4(uniforms.uSunMaps.value[i + 1] as Matrix4);
            const edge = Math.min((point.x - tile.x) / texel.x, (tile.z - point.x) / texel.x, (point.y - tile.y) / texel.y, (tile.w - point.y) / texel.y);
            expect(edge, `${name} at ${hour}`).toBeGreaterThan(2);
          }
        }
      });
    }
  });

  it('are drawn again only where something has changed', () => {
    const { sun, draw } = createSky(small);
    expect(draw(9)).toEqual(['front', 'outside', 'inside', 'across']);
    expect(draw(9)).toEqual([]);
    sun.touch(-3, 0.5);
    expect(draw(9)).toEqual(['inside']);
    sun.touch(4, 0.5);
    expect(draw(9)).toEqual(['front', 'outside']);
    // People at the foot of the fronts across the street are not worth another picture of them.
    sun.touch(11.6, 0.5);
    expect(draw(9)).toEqual(['front', 'outside']);
    sun.touch();
    expect(draw(9)).toEqual(['front', 'outside', 'inside', 'across']);
    // The sun creeps on. A game minute lasts about a second.
    expect(draw(9 + 1 / 3600)).toEqual([]);
    expect(draw(9.2)).toHaveLength(4);
    sun.cover(large);
    expect(draw(9.2)).toEqual(['front', 'outside', 'inside', 'inside', 'inside', 'across']);
    expect(draw(21)).toEqual([]);
  });
});
