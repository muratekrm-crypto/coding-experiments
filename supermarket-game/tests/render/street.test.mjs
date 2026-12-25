/** Lantern Street as numbers: what it is made of, what it costs in a picture, and what follows from its table. */
import { readFileSync } from 'node:fs';
import { Box3, Frustum, Matrix4, PerspectiveCamera, Sphere, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { town } from '../../src/data/index';
import { readPack } from '../../src/render/pack';
import { createShapes } from '../../src/render/solids/shapes';
import { climbAt, levelAt, LOW, QUAY } from '../../src/render/street/lie';
import { buildHouse } from '../../src/render/street/houses';
import { stampFrom } from '../../src/render/street/stamps';
import { buildStreet, isHidden, isTooFarToMirror, outlineOf } from '../../src/render/street/street';
import { groundAt } from '../../src/render/street/heights';
import { Writer } from '../../src/render/street/writer';

const shapes = createShapes();
shapes.add(await readPack(new Blob([readFileSync('public/packs/street.wasm')]).stream()));
const stampOf = (shape, isFar) => stampFrom(shapes, shape, isFar);
const asleep = buildStreet(new Set(), stampOf);
const meshes = asleep.filter(({ writer }) => writer.triangles > 0).map(({ name, writer }) => ({ name, geometry: writer.build() }));

/** Triangles of the street in one picture: its meshes, and what stands there, near enough in full. */
function drawn(at, towards, fov = 60) {
  const eye = new PerspectiveCamera(fov, 16 / 9, 0.05, 460);
  eye.position.set(...at);
  eye.lookAt(...towards);
  eye.updateMatrixWorld();
  const seen = new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse));
  let sum = 0;
  for (const { name, geometry } of meshes) {
    if (isHidden(name, eye.position)) continue;
    if (seen.intersectsSphere(geometry.boundingSphere)) sum += geometry.index.count / 3;
  }
  for (const { shape = 'street_lamp', x, z } of [...town.things, ...town.lamps]) {
    const { min, max, lods } = shapes.get(shape);
    const middle = new Vector3(x, groundAt(x, z) + max.y / 2, z);
    const radius = new Box3(min, max).getBoundingSphere(new Sphere()).radius;
    if (!seen.intersectsSphere(new Sphere(middle, radius))) continue;
    sum += lods[middle.distanceTo(eye.position) < 8 * radius ? 0 : lods.length - 1].solid.count / 3;
  }
  return sum;
}

describe('what the street costs', () => {
  it('is twelve draw calls at most for the eye', () => {
    expect(meshes.length).toBeLessThanOrEqual(12);
  });

  it('leaves what is far off out of reflections, and has one mesh of bare points for the sun', () => {
    const mirrored = (from) => meshes.filter(({ name }) => !isHidden(name, from) && !isTooFarToMirror(name)).map(({ name }) => name);
    expect(mirrored({ x: 4, z: 4 }).length).toBeLessThanOrEqual(6);
    expect(mirrored({ x: 4, z: -4 })).toEqual(expect.arrayContaining(['ground', 'far']));
    const [one, other] = meshes.map(({ geometry }) => geometry);
    const outline = outlineOf([one, other]);
    expect(outline.index.count).toBe(one.index.count + other.index.count);
    expect(outline.index.array.at(-1)).toBe(one.attributes.position.count + other.index.array.at(-1));
    expect(Object.keys(outline.attributes)).toEqual(['position']);
  });

  it.each([
    ['from the counter', [6, 1.62, -3], [4, 2.6, 12], 58],
    ['from the kerb', [4, 1.62, 3.2], [3, 2.8, 12], 62],
    ['down to the harbour', [0.5, 1.62, 2.2], [-40, 0.6, 9], 58],
    ['along to the cinema', [14, 1.62, 2.4], [44, 3.2, 8], 58],
    ['back to the shop', [3, 1.62, 10.6], [1.5, 2.6, 0], 62],
  ])('stays within its triangles %s', (_name, at, towards, fov) => {
    expect(drawn([...at], [...towards], fov)).toBeLessThanOrEqual(60_000);
  });
});

describe('what follows from the table', () => {
  it('has a shape in the pack for everything it names, and a colour for each slot', () => {
    const named = [
      ...town.things.map(({ shape }) => shape), ...town.houses.flatMap(({ fixed = [], shop }) => [...fixed.map(({ shape }) => shape), ...(shop?.sign ? [shop.sign] : [])]),
      'street_lamp', 'street_lamp_broken', 'cat_board', 'lost_bag', 'gull',
    ];
    for (const shape of new Set(named)) expect(shapes.has(shape), shape).toBe(true);
    for (const shape of Object.keys(town.paints)) expect(shapes.has(shape), shape).toBe(true);
  });

  it('has few windows lit late in the evening, and more at dusk', () => {
    const lit = (hour) => town.houses.flatMap(({ windows, roof }) => [...windows, ...(roof.dormers ?? [])]).filter((window) => window.lit && hour >= window.lit[0] && hour < window.lit[1]).length;
    expect(lit(19.5)).toBeGreaterThan(lit(21));
    expect(lit(21)).toBeGreaterThanOrEqual(3);
    expect(lit(21)).toBeLessThanOrEqual(5);
    expect(lit(12)).toBe(0);
  });

  it('takes the boards down from a house that wakes up', () => {
    const post = town.houses.find(({ place }) => place === 'post_office');
    const count = (isAwake) => {
      const writer = new Writer();
      buildHouse(writer, post, { isAwake, lit: [], stampOf });
      return writer.triangles;
    };
    expect(count(true)).toBeLessThan(count(false));
  });

  it('lets every place wake up without a hole or a number that is none', () => {
    const awake = buildStreet(new Set(town.houses.flatMap(({ place }) => (place ? [place] : []))), stampOf);
    for (const { name, writer } of awake) {
      if (writer.triangles === 0) continue;
      const { position, normal } = writer.build().attributes;
      expect(position.array.every(Number.isFinite), name).toBe(true);
      expect(normal.array.every(Number.isFinite), name).toBe(true);
    }
  });
});

describe('the lie of the land', () => {
  it('is flat wherever people walk, and falls to the quay without a step', () => {
    for (let x = -16; x <= 44; x += 0.5) expect(levelAt(x)).toBe(0);
    let before = 0;
    for (let x = -16; x >= QUAY; x -= 0.25) {
      const here = levelAt(x);
      expect(here).toBeLessThanOrEqual(before + 1e-9);
      expect(before - here).toBeLessThan(0.05);
      before = here;
    }
    expect(before).toBeCloseTo(LOW, 5);
  });

  it('climbs to the school behind the row opposite', () => {
    expect(climbAt(12)).toBe(0);
    expect(climbAt(30)).toBeCloseTo(1.98, 5);
    expect(climbAt(50)).toBe(climbAt(30));
  });
});
