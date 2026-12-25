/** What every one of these gestures has to keep to, whatever it finds: it answers at once, it gives nothing away, it costs what it should, and it can be saved. */
import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { Vector3 } from 'three';
import { goal } from '../../../src/hands/job.ts';
import { arrived, lab } from './lab.ts';
import type { Lab } from './lab.ts';

/** Every gesture for a bare hand and for each thing in it: what is taken first, and where one presses. */
const ALL: readonly (readonly [tool: string | null, place: string])[] = [
  [null, 'on:vac_pipe'], [null, 'hose_top'], [null, 'on:rocker_cover'], [null, 'on:heat_shield'], [null, 'on:alternator'],
  ['rod', 'rod:alternator'], ['water_bottle', 'on:manifold'], ['coolant', 'run:belt'], ['oil_can', 'on:rocker_cover'], ['petrol', 'on:vac_pipe'], ['soapy_water', 'on:vac_pipe'], ['cleaner', 'on:vac_pipe'],
];

let l: Lab;
before(async () => { l = await lab({ game: arrived(null, { runs: 5 }) }); });

const minutes = (): number => l.rules.game.state.clock.day * 1440 + l.rules.game.state.clock.minute;
const takes = (tool: string | null): void => {
  if (l.verbs.tool === tool) return;
  l.go(tool ?? l.verbs.tool!);
  l.browser.down();
  l.frame();
  l.browser.up();
  l.step(0.8);
  assert.equal(l.verbs.tool, tool);
};
/** Where the hand has been sent, how far it is, and everything that has been heard. */
const picture = (): string => JSON.stringify([Object.values(l.work.limbs).map(({ drawn }) => drawn?.wrist.toArray().map((x) => x.toFixed(5)) ?? null), l.sounds.length, l.work.notes.length]);

test('from press to the first picture it is one frame', () => {
  for (const [tool, place] of ALL) {
    takes(tool);
    l.go(place);
    // Until it hangs still over the place: whatever moves after that has been set off by the press.
    let drifts = Infinity;
    for (let i = 0; i < 150 && drifts > 1e-4; i++) {
      const at = l.work.limb.drawn?.wrist.clone();
      l.frame();
      if (at !== undefined && i > 6) drifts = l.work.limb.drawn!.wrist.distanceTo(at);
    }
    const was = l.work.limb.drawn!.wrist.clone();
    const heard = l.sounds.length;
    l.browser.down();
    l.frame();
    const went = l.work.limb.drawn!.wrist.distanceTo(was);
    l.step(0.6);
    l.browser.up();
    l.step(0.5);
    assert.ok(went > drifts + 2e-5, `${tool ?? 'a hand'} on ${place}: the hand went ${(went * 1000).toFixed(3)} mm in the frame of the press, and ${(drifts * 1000).toFixed(3)} before`);
    assert.ok(l.sounds.length > heard, `${tool ?? 'a hand'} on ${place}: nothing was to be heard`);
  }
  takes(null);
});

test('a press into nowhere is answered, whatever is in the hand', () => {
  for (const tool of new Set(ALL.map(([one]) => one))) {
    takes(tool);
    const [x, y] = [[60, 60], [1220, 60], [60, 660], [1220, 660], [640, 30]].find(([x = 0, y = 0]) => {
      l.moveTo(x, y, 0.2);
      l.step(0.3);
      const { slot, far, ray } = l.verbs.under(l.player.pointer.ray());
      return slot === null && far > 1.3 && l.senses.kit.under(ray) === null;
    })!;
    l.until(() => !l.work.busy, 2);
    const heard = l.sounds.length;
    l.browser.down();
    l.frame();
    assert.ok(l.work.busy, `${tool ?? 'a hand'} at ${x}, ${y}: nothing begins`);
    l.step(0.1);
    l.browser.up();
    assert.ok(l.until(() => l.sounds.length > heard, 1), `${tool ?? 'a hand'} at ${x}, ${y}: nothing is heard`);
    assert.ok(l.until(() => !l.work.busy, 2), 'and then it is over');
  }
  takes(null);
});

test('however far somebody reaches, their shoulder stays out of the picture', () => {
  const bare: string[] = [];
  for (const [tool, place] of [['soapy_water', 'port:4'], ['cleaner', 'on:vac_pipe'], ['rod', 'rod:rocker_cover']] as const) {
    takes(tool);
    l.each.push(() => {
      const { x, y } = l.player.pointer.screen(l.work.limbs.right.drawn?.shoulder ?? l.player.rig.eye) ?? { x: -1, y: -1 };
      if (x > 0 && x < 1280 && y > 0 && y < 720) bare.push(`${tool} on ${place}: ${x.toFixed()}, ${y.toFixed()}`);
    });
    l.go(place);
    l.browser.down();
    l.step(1.2);
    l.browser.up();
    l.step(0.5);
    l.each.length = 0;
  }
  takes(null);
  assert.deepEqual(bare, []);
});

test('a waiting hand says nothing about what is wrong', () => {
  const places = ['hose_top', 'on:heat_shield', 'on:alternator', 'on:vac_pipe'];
  l.swap(arrived(null));
  const pixels = places.map((place) => {
    l.go(place);
    return [l.browser.x, l.browser.y] as const;
  });
  const waits = (cause: string | null) => {
    // Standing still: one that runs shakes, and every trouble in its own way.
    l.swap(arrived(cause));
    return places.map((place, i) => {
      // The same way to it every time, because a hand stays where it first came to rest.
      l.moveTo(640, 700, 0.15);
      l.step(0.5);
      l.moveTo(...pixels[i]!, 0.3);
      l.step(0.4);
      const into = goal();
      l.work.hint?.(into);
      return { place, how: `${into.where} ${into.closed}`, at: into.at.clone() };
    });
  };
  const sound = waits(null);
  assert.ok(sound.every(({ how }) => !how.startsWith(' ')), JSON.stringify(sound));
  for (const cause of ['vacuum_leak', 'alt_bearing', 'hose_split', 'loose_tin']) {
    for (const [i, { place, how, at }] of waits(cause).entries()) {
      assert.equal(how, sound[i]!.how, `${place} with ${cause}`);
      const beside = at.distanceTo(sound[i]!.at) * 1000;
      // A pulley on a worn bearing stands half a millimetre crooked, and the hand is where the pulley is. That is a third of a pixel.
      assert.ok(beside < 0.7, `${place} with ${cause}: ${beside.toFixed(2)} mm beside`);
    }
  }
  l.swap(arrived(null, { runs: 5 }));
});

test('a sheet that hangs loose goes down under a finger and comes up again', () => {
  const gives = (cause: string | null): readonly [number, number] => {
    l.swap(arrived(cause));
    const sheet = () => l.view.part('heat_shield')!.getWorldPosition(new Vector3());
    l.go('on:heat_shield');
    const from = sheet();
    l.browser.down();
    l.step(0.5);
    const down = sheet().distanceTo(from) * 1000;
    l.browser.up();
    l.step(0.8);
    return [down, sheet().distanceTo(from) * 1000];
  };
  const [loose, tight] = [gives('loose_tin'), gives(null)];
  assert.ok(loose[0] > 4 && tight[0] < 0.5, `down by ${loose[0].toFixed(1)} mm, and ${tight[0].toFixed(1)} if it is tight`);
  assert.ok(loose[1] < 0.1 && tight[1] < 0.1, `back but for ${loose[1].toFixed(1)} mm, ${tight[1].toFixed(1)}`);
});

test('a jet costs its minutes once, however long it runs', () => {
  for (const [tool, place, costs] of [['water_bottle', 'on:manifold', 0.3], ['soapy_water', 'on:vac_pipe', 2], ['cleaner', 'on:vac_pipe', 1]] as const) {
    takes(tool);
    const [from, lines] = [minutes(), l.rules.car.log.length];
    l.go(place);
    l.browser.down();
    l.step(1.6);
    l.browser.up();
    l.step(0.8);
    const cost = minutes() - from;
    assert.ok(cost > 0 && cost <= costs + 1e-6, `${tool} took ${cost.toFixed(2)} minutes`);
    assert.ok(l.rules.car.log.length - lines < 12, `${tool} filled ${l.rules.car.log.length - lines} lines of the book`);
    assert.equal(l.rules.game.state.clock.aside, undefined, 'the clock on the wall goes on');
  }
  takes(null);
});

test('it can be saved in the middle, and nobody holds anything afterwards', () => {
  for (const [tool, place] of ALL) {
    takes(tool);
    l.go(place);
    l.browser.down();
    l.step(0.4);
    l.reload();
    l.browser.up();
    l.step(0.4);
    const { live } = l.rules.car;
    assert.equal(live.finger, null, `${tool ?? 'a hand'} on ${place}: a finger is still on it`);
    assert.equal(live.hand, undefined, `${tool ?? 'a hand'} on ${place}: a hand is still on it`);
    assert.equal(l.verbs.tool, null, `${tool ?? 'a hand'} on ${place}: something is still in it`);
    // And the same hands go on as if nothing had been.
    const before = picture();
    l.go('on:rocker_cover');
    l.browser.down();
    l.step(0.4);
    l.browser.up();
    l.step(0.5);
    assert.notEqual(picture(), before);
  }
});
