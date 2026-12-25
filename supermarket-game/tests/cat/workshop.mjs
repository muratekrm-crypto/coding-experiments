/** The cat without a picture: its pack, its joints and its skin, as the game bends them. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRng } from '../../src/shared/rng.ts';
import { createBody } from '../../src/render/cat/body.ts';
import { createSkin } from '../../src/render/cat/skin.ts';
import { createSkeleton } from '../../src/render/cat/stand.ts';
import { readPack } from '../../src/render/pack.ts';

export const pack = await readPack(new Blob([readFileSync(join(import.meta.dirname, '../../public/packs/cat.wasm'))]).stream());

export function createCatOnTable(seed = 7) {
  const skeleton = createSkeleton(pack.meta);
  const body = createBody(pack, skeleton, createRng(seed, 'cat'));
  const { layout } = skeleton;
  const skins = {};
  for (const name of ['near', 'far']) {
    const { points } = pack.meta[name];
    const position = new Float32Array(points * 3);
    skins[name] = { position, skin: createSkin(pack, name, skeleton, 0, position, new Int16Array(points * 4)) };
  }
  return {
    body, skeleton,
    /** All points of one mesh as three numbers each, where the cat sits at `place`. */
    points(name = 'near', place = { x: 0, y: 0, z: 0, heading: 0 }, limits = null, press = null) {
      const { position, skin } = skins[name];
      const shape = pack.meta.shapes.map((_, k) => body.row[layout.at.shape + k]);
      skin.bend(place, shape, body.breath, limits, press);
      return position;
    },
    joint: (name) => skeleton.places[skeleton.index(name)],
  };
}
