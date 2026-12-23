/** The packs as they lie in public/packs: what the game may rely on (docs/architecture.md, 7.2). Needs no Python. */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { readPack } from '../../tools/lib/pack.mjs';
import { ROOT } from '../../tools/lib/paths.mjs';

const folder = join(ROOT, 'public/packs');
const files = existsSync(folder) ? readdirSync(folder).filter((file) => file.endsWith('.wasm')) : [];
const packs = files.map((file) => readPack(readFileSync(join(folder, file)))).filter(({ kind }) => kind === 'solids' || kind === 'goods');
const table = (name) => JSON.parse(readFileSync(join(ROOT, 'src/data/specs', `${name}.json`), 'utf8'));
const LABEL = 1;
const GLASS = 4;

/** Every mesh of a pack: near and far, fixed and moving, with the size its indices allow. */
function* meshesOf({ meta }) {
  for (const [name, mesh] of Object.entries(meta.meshes)) {
    for (const [part, { lods }] of [['', mesh], ...Object.entries(mesh.moving ?? {})]) {
      for (const [level, lod] of lods.entries()) yield { name: `${name} ${part} ${level}`, ...lod };
    }
  }
}

it('holds the packages of packages.json in their size', () => {
  const goods = packs.find(({ name }) => name === 'goods');
  expect(goods).toBeDefined();
  const shapes = table('packages');
  for (const id of ['tin', 'small_jar', 'medium_box', 'pillow_bag', 'glass_bottle']) {
    const [low, high] = goods.meta.meshes[id].bounds;
    const { w, h, d } = shapes[id];
    [w, h, d].forEach((size, axis) => expect(Math.abs(high[axis] - low[axis] - size), `${id}, axis ${axis}`).toBeLessThan(0.005));
    expect(Math.abs(low[1]), id).toBeLessThan(0.001);
  }
});

it('has no two pieces of one name, or art/build.py builds nothing any more', () => {
  const names = packs.flatMap(({ name, meta }) => Object.keys(meta.meshes).map((piece) => ({ piece, name })));
  const first = new Map(names.toReversed().map(({ piece, name }) => [piece, name]));
  expect(names.filter(({ piece, name }) => first.get(piece) !== name).map(({ piece, name }) => `${piece}: ${first.get(piece)} and ${name}`)).toEqual([]);
});

describe.each(packs.map((pack) => [pack.name, pack]))('pack %s', (_, pack) => {
  const { position, normal, uv, mat, index } = pack.blocks;

  it('has every range in place, one behind the other', () => {
    let vertices = 0;
    let indices = 0;
    for (const { name, v, i, glass } of meshesOf(pack)) {
      expect([v[0], i[0]], name).toEqual([vertices, indices]);
      vertices += v[1];
      indices += i[1];
      expect(i[1] % 3 === 0 && glass % 3 === 0 && glass <= i[1], name).toBe(true);
      expect(Math.max(...index.subarray(i[0], i[0] + i[1])), name).toBeLessThan(v[1]);
    }
    expect([position.length / 3, normal.length / 4, uv.length / 2, mat.length / 4]).toEqual(Array(4).fill(vertices));
    expect(index.length).toBe(indices);
  });

  it('uses materials of the table, normals of length 1, labels from 0 to 1, and glass only where it says so', () => {
    const numbers = new Set(Object.values(table('materials').materials).map(({ number }) => number));
    const wrong = [];
    for (const { name, v, i, glass } of meshesOf(pack)) {
      for (let k = v[0]; k < v[0] + v[1]; k++) {
        const length = Math.hypot(normal[4 * k], normal[4 * k + 1], normal[4 * k + 2]) / 32767;
        const isLabel = (mat[4 * k + 3] & LABEL) !== 0;
        const isOnLabel = [uv[2 * k], uv[2 * k + 1]].every((c) => c >= -0.001 && c <= 1.001);
        if (Math.abs(length - 1) > 0.01 || normal[4 * k + 3] < 0 || !numbers.has(mat[4 * k]) || mat[4 * k + 1] > 3 || (isLabel && !isOnLabel)) wrong.push(`${name}: point ${k - v[0]}`);
      }
      for (let k = i[0]; k < i[0] + i[1]; k++) {
        const isGlass = (mat[4 * (v[0] + index[k]) + 3] & GLASS) !== 0;
        if (isGlass !== k >= i[0] + i[1] - glass) wrong.push(`${name}: glass at index ${k - i[0]}`);
      }
    }
    expect(wrong).toEqual([]);
  });
});
