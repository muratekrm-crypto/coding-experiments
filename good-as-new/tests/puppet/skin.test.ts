/** Skin: clay without a break in it, and lips that can be told from it. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FIRSTS } from '../../src/world/people/puppet-firsts.ts';
import { MOUTHS } from '../../src/world/people/puppet-mesh.ts';
import { stranger } from '../../src/world/people/puppet-stranger.ts';
import type { PuppetOptions } from '../../src/world/people/puppet.ts';
import type { PackNode } from '../../src/world/render/pack.ts';
import { colourIndex, craftIndex } from '../../src/world/render/vertex.ts';
import { packOf, person } from './people.ts';

const PACKS = ['hayri_first', 'fikret_first', 'zeyno_first', 'people_crowd'];
/** A head and the mouth that is in it: they have to go together. */
const facesOf = (nodes: readonly PackNode[]) => nodes.filter(({ name, mesh }) => mesh !== null && name.endsWith('head')).map((head) =>
  [head, nodes.find(({ name }) => name === head.name.replace(/head$/, 'mouth.closed')) as PackNode] as const);

test('the picture of clay goes over a whole face without a break', async () => {
  const [clay, skin] = [craftIndex('clay'), colourIndex('skin')];
  for (const name of PACKS) {
    const pack = await packOf(name);
    for (const face of facesOf(pack.nodes)) {
      const first = new Map<string, readonly [number, number]>();
      let [places, broken] = [0, 0];
      for (const { mesh } of face) {
        const { points, attributes: { position, uv, mat } } = pack.meshes[mesh as number] as (typeof pack.meshes)[number];
        for (let i = 0; i < points; i++) {
          if (mat[i * 4] !== clay || mat[i * 4 + 1] !== skin) continue;
          const at = [0, 1, 2].map((k) => Math.round((position[i * 3 + k] as number) * 1e4)).join();
          const here = [uv[i * 2] as number, uv[i * 2 + 1] as number] as const;
          const there = first.get(at);
          if (there === undefined) first.set(at, here);
          else {
            places++;
            if (Math.hypot(here[0] - there[0], here[1] - there[1]) > 0.002) broken++;
          }
        }
      }
      assert.ok(places > 20, `${name}: ${face[0].name} and its mouth don't meet`);
      assert.ok(broken <= places * 0.03, `${name}: the clay of ${face[0].name} breaks in ${broken} of ${places} places`);
    }
  }
});

test('everybody has lips in every mouth, also in one that is pressed shut, and a line between them', async () => {
  const people: Record<string, PuppetOptions & { pack: string }> = { ...FIRSTS, ...Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`stranger ${i}`, stranger(i)])) };
  const [clay, skin, line] = [craftIndex('clay'), colourIndex('skin'), colourIndex('bakelite_brown')];
  for (const [name, options] of Object.entries(people)) {
    const puppet = await person(options);
    const { tones } = puppet.skin;
    const { geometry } = puppet.mesh;
    const [mat, index] = [geometry.getAttribute('mat'), geometry.index?.array as Uint16Array];
    for (const mouth of MOUTHS) {
      puppet.mouth(mouth);
      puppet.pass(1 / 12);
      let [lips, between] = [0, 0];
      for (const i of new Set(index)) {
        if (mat.getX(i) !== clay) continue;
        if (mat.getY(i) === tones.lip || (mat.getY(i) === colourIndex('rag_red'))) lips++;
        if (mat.getY(i) === line) between++;
      }
      assert.ok(lips > 24, `${name} has ${lips} points of lips when the mouth is ${mouth}`);
      if (mouth === 'closed' || mouth === 'pressed') assert.ok(between > 12, `${name}: nothing between the lips when the mouth is ${mouth}`);
    }
    assert.notEqual(tones.lip, skin);
  }
});
