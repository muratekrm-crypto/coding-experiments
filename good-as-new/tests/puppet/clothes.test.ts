/** Clothes that close where clothes close. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import type { BufferAttribute } from 'three';
import { FIRSTS } from '../../src/world/people/puppet-firsts.ts';
import type { Puppet, PuppetOptions } from '../../src/world/people/puppet.ts';
import { stranger } from '../../src/world/people/puppet-stranger.ts';
import { colourIndex } from '../../src/world/render/palette.ts';
import { person } from './people.ts';

const SKIN = new Set((['skin', 'skin_1', 'skin_2', 'skin_3', 'skin_4', 'skin_red'] as const).map(colourIndex));

/** Of everything that is drawn: whether somebody who stands behind him sees skin at this place of his back. */
function bareBehind(puppet: Puppet): (x: number, y: number) => boolean {
  const { geometry } = puppet.mesh;
  const count = geometry.getAttribute('position').count;
  const points = Array.from({ length: count }, (_, i) => puppet.mesh.getVertexPosition(i, new Vector3()));
  const mat = geometry.getAttribute('mat') as BufferAttribute;
  const corners = (geometry.index as BufferAttribute).array;
  return (x, y) => {
    let [nearest, skin] = [-Infinity, false];
    for (let i = 0; i < corners.length; i += 3) {
      const [a, b, c] = [points[corners[i] as number], points[corners[i + 1] as number], points[corners[i + 2] as number]] as [Vector3, Vector3, Vector3];
      const area = (b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y);
      if (Math.abs(area) < 1e-12) continue;
      const v = ((x - a.x) * (c.y - a.y) - (c.x - a.x) * (y - a.y)) / area;
      const w = ((b.x - a.x) * (y - a.y) - (x - a.x) * (b.y - a.y)) / area;
      if (v < 0 || w < 0 || v + w > 1) continue;
      const z = a.z + (b.z - a.z) * v + (c.z - a.z) * w;
      if (z > nearest) [nearest, skin] = [z, SKIN.has(mat.getY(corners[i] as number))];
    }
    return skin;
  };
}

test('a collar closes at the back: no skin below the seventh vertebra', async () => {
  const strangers = Array.from({ length: 48 }, (_, i) => stranger(i, { season: (['summer', 'autumn', 'winter'] as const)[i % 3] as 'summer' }));
  const all: [string, PuppetOptions & { pack: string }][] = [...Object.entries(FIRSTS), ...strangers.map((one) => [`${one.trade} ${one.seed} in ${[...one.parts].slice(0, 2).join(' and ')}`, one] as [string, typeof one])];
  for (const [name, { idle: _, ...options }] of all) {
    const puppet = await person(options);
    puppet.updateMatrixWorld(true);
    const nape = puppet.bone('neck').getWorldPosition(new Vector3());
    const bare = bareBehind(puppet);
    for (let y = 4; y <= 16; y += 2) {
      for (let x = -6; x <= 6; x += 2) assert.ok(!bare(nape.x + x / 100, nape.y - y / 100), `${name}: bare ${y} cm below the nape, ${x} cm beside it`);
    }
  }
});
