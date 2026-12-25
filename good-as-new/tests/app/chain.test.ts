/** The first thing anybody does in this game: they take hold of the chain and pull the shutter up. The real chain, a made-up mouse. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Foley } from '../../src/audio/foley.ts';
import { AudioGraph } from '../../src/audio/graph.ts';
import { parsePack } from '../../src/world/render/pack.ts';
import { Chain } from '../../src/world/shop/chain.ts';
import type { Room } from '../../src/world/shop/room.ts';
import { boxOf, Things } from '../../src/world/shop/things.ts';
import { table } from '../car-view/lab.ts';
import { makePlayer, settle } from '../input/host.ts';
import type { LockManner } from '../input/host.ts';

const building = table().of(await parsePack(readFileSync(new URL('../../public/assets/packs/shop_building.wasm', import.meta.url)))).make();
const FRAME = 1 / 60;

/** Somebody stands there and looks at it. */
function stands(x: number, z: number, yaw: number, manner: LockManner = 'refuse') {
  const { browser, player } = makePlayer({ manner, world: { floor: { solids: [], ground: [] }, docks: [], start: { x, z, yaw } } });
  const things = new Things();
  const chain = new Chain({ building, open: 0 } as unknown as Room, new Foley(new AudioGraph()));
  things.add({ name: 'chain', box: boxOf(building.find('shutter-chain')), use() {} });
  chain.listen(player.gestures, ({ ray }) => things.under(ray)?.name === 'chain');
  const frame = (): void => {
    player.frame(FRAME);
    chain.step(FRAME);
  };
  frame();
  const at = things.middle('chain')!.setY(1.5);
  const pulls = (pixels: number): void => {
    const { x: left, y: top } = player.pointer.screen(at)!;
    browser.moveTo(left, top);
    frame();
    browser.down();
    for (let i = 1; i <= 20; i++) {
      browser.moveTo(left, top + (pixels * i) / 20);
      frame();
    }
    browser.up();
    frame();
  };
  return { chain, pulls, browser, player, frame };
}

for (const [where, x, z, yaw] of [['the beginning', 1.55, 2.7, 2.95], ['close by', 1.6, 3.9, 3.1], ['the side', 0.2, 3.9, -2.1]] as const) {
  test(`the shutter goes as far as the hand does, seen from ${where}`, () => {
    const { chain, pulls } = stands(x, z, yaw);
    pulls(200);
    const once = chain.goal;
    assert.ok(once > 0.08 && once < 0.7, `one long pull is a part of the way: ${once}`);
    pulls(200);
    assert.ok(Math.abs(chain.goal - 2 * once) < 0.02, `and the next one as much again: ${chain.goal}`);
    pulls(-100);
    assert.ok(chain.goal < 2 * once - 0.03, `up with the hand, and it comes down: ${chain.goal}`);
  });
}

test('with the pointer locked it goes with the mouse, and the head keeps still', async () => {
  const { chain, browser, player, frame } = stands(1.69, 3.7, Math.PI, 'grant');
  browser.down();
  browser.up();
  await settle();
  frame();
  assert.ok(player.pointer.locked);
  const before = chain.goal;
  const { yaw, pitch } = player.rig.look;
  browser.down();
  for (let i = 0; i < 20; i++) {
    browser.move(0, 10);
    frame();
  }
  browser.up();
  frame();
  assert.ok(chain.goal > before + 0.08, `${chain.goal}`);
  assert.deepEqual([player.rig.look.yaw, player.rig.look.pitch], [yaw, pitch]);
});
