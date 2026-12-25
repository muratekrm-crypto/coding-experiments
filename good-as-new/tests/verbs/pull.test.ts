/** Parts under a hand: what is free comes, what isn't says why, and nothing that has come off is ever lost. */
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { Ray, Vector3 } from 'three';
import type { SlotId } from '../../src/sim/index.ts';
import { lab } from './lab.ts';
import type { Lab } from './lab.ts';

/** What has been noted since the last time somebody asked. */
function listener(l: Lab): () => string[] {
  let from = l.work.notes.length;
  return () => {
    const fresh = l.work.notes.slice(from).map(({ what, on }) => `${what} ${on}`);
    from = l.work.notes.length;
    return fresh;
  };
}
const middleOf = (l: Lab, slot: SlotId): Vector3 => {
  l.scene.updateMatrixWorld(true);
  return l.view.at(slot, new Vector3());
};
const rests = (l: Lab, most = 4) => l.until(() => !l.work.busy, most);

/** Presses on a part and pulls it to and fro, as one does with something that sits. */
function pull(l: Lab, slot: SlotId, lets = true): void {
  l.go(slot);
  l.step(0.15);
  const { x, y } = l.browser;
  l.browser.down();
  l.frame();
  for (let i = 0; i < 9 && l.fitted(slot); i++) l.moveTo(x + (i % 2 === 0 ? 80 : -80), y - 50, 0.22);
  if (!lets) return;
  l.browser.up();
  rests(l);
}
function click(l: Lab, name: string): void {
  l.go(name);
  l.step(0.1);
  l.browser.down();
  l.frame();
  l.browser.up();
  rests(l);
}

describe('a part under a hand', () => {
  test('what is free comes, lies on the cloth, and a click brings it back to where it was', async () => {
    const l = await lab();
    const heard = listener(l);
    const home = middleOf(l, 'lead_1');
    pull(l, 'lead_1');
    assert.equal(l.fitted('lead_1'), false);
    assert.deepEqual(heard().filter((note) => /^(takes|pop|laid)/.test(note)), ['takes lead_1', 'pop lead_1', 'laid lead_1']);
    const lies = l.verbs.point('lead_1')!;
    const { x, z } = l.bench.cloth.worldToLocal(lies.clone());
    assert.ok(Math.abs(x) < 0.16 && Math.abs(z) < 0.1, `it lies on the cloth (${x.toFixed(2)}, ${z.toFixed(2)})`);
    click(l, 'lead_1');
    assert.equal(l.fitted('lead_1'), true);
    l.step(1);
    assert.ok(middleOf(l, 'lead_1').distanceTo(home) < 1e-3, 'it is where it was');
  });

  test('what is screwed on stays, the rules never hear of it, and a finger shows what holds it', async () => {
    const l = await lab();
    const heard = listener(l);
    const before = l.events.length;
    pull(l, 'hose_top');
    l.step(1);
    assert.equal(l.fitted('hose_top'), true);
    assert.equal(l.events.slice(before).filter(({ type }) => type.startsWith('part')).length, 0);
    const notes = heard();
    assert.ok(notes.includes('refused hose_top'), notes.join());
    assert.ok(notes.some((note) => note.startsWith('found hose_top_clip')), notes.join());
  });

  test('what has something in front of it knocks against that, and both are heard', async () => {
    const l = await lab();
    const heard = listener(l);
    pull(l, 'battery');
    assert.equal(l.fitted('battery'), true);
    assert.ok(heard().includes('bumps battery'));
  });

  test('a click only asks whether it is loose', async () => {
    const l = await lab();
    const heard = listener(l);
    click(l, 'lead_1');
    assert.equal(l.fitted('lead_1'), true);
    assert.ok(heard().includes('loose lead_1'));
  });

  test('somebody who pulls before the hand is there has pulled all the same', async () => {
    const l = await lab();
    l.go('lead_2');
    const { x, y } = l.browser;
    l.browser.down();
    l.frame();
    for (const side of [1, -1, 1]) l.moveTo(x + side * 90, y - 40, 0.12);
    l.step(0.3);
    l.browser.up();
    rests(l);
    assert.equal(l.fitted('lead_2'), false);
  });

  test('and so has whoever has a computer that thinks slowly about how a hand goes there', async (t) => {
    const l = await lab();
    // Whoever asks the time has none left.
    let now = performance.now();
    t.mock.method(performance, 'now', () => (now += 40));
    l.go('lead_2');
    const { x, y } = l.browser;
    l.browser.down();
    l.frame();
    for (const side of [1, -1, 1]) l.moveTo(x + side * 90, y - 40, 0.12);
    // And the mouse is back where it was before the hand is there.
    l.moveTo(x, y, 0.05);
    l.browser.up();
    rests(l);
    assert.equal(l.fitted('lead_2'), false);
  });
});

describe('the belt', () => {
  test('stays as long as it is tight, and whoever has loosened the alternator has it in the hand', async () => {
    const l = await lab();
    const heard = listener(l);
    pull(l, 'belt');
    l.step(1);
    assert.equal(l.fitted('belt'), true);
    assert.ok(heard().some((note) => note.startsWith('found alt_')), 'a finger is on what holds the alternator');
    for (const id of ['alt_arm', 'alt_pivot']) l.rules.turn(id, 0.4);
    pull(l, 'belt');
    assert.equal(l.fitted('belt'), false);
    assert.equal(l.rules.part('alternator').adjust, 0, 'and that has swung in');
  });
});

describe('back on', () => {
  test('a press on an empty place brings what belongs there', async () => {
    const l = await lab();
    pull(l, 'lead_1');
    click(l, 'home:lead_1');
    assert.equal(l.fitted('lead_1'), true);
  });

  test('of two that are missing in one place the one that sits deeper is meant, until it is in', async () => {
    const l = await lab();
    for (const id of l.rules.boltsOf('dist_cap')) l.rules.turn(id, 0);
    for (const slot of ['dist_cap', 'rotor']) assert.equal(l.rules.off(slot), null);
    l.step(0.5);
    click(l, 'home:rotor');
    assert.deepEqual([l.fitted('rotor'), l.fitted('dist_cap')], [true, false]);
    click(l, 'home:dist_cap');
    assert.equal(l.fitted('dist_cap'), true);
  });

  test('a place behind something isn\'t meant by who presses on what is in front of it', async () => {
    const l = await lab({ at: 'bay_left' });
    for (const slot of ['heat_shield', 'downpipe', 'manifold']) {
      for (const id of l.rules.boltsOf(slot)) l.rules.turn(id, 0);
      l.rules.off(slot);
    }
    l.verbs.recall();
    l.step(0.5);
    // From the left the hot side is behind the air filter.
    const { eye } = l.player.rig;
    const under = l.verbs.under(new Ray(eye.clone(), l.verbs.point('home:manifold')!.sub(eye).normalize()));
    assert.deepEqual([under.slot, under.gap], ['air_lid', null]);
  });

  test('a small thing beside a wire on the cloth is what a press on it takes', async () => {
    const l = await lab();
    for (const id of l.rules.boltsOf('dist_cap')) l.rules.turn(id, 0);
    for (const slot of ['lead_1', 'lead_2', 'dist_cap', 'rotor']) l.rules.off(slot);
    l.step(0.5);
    for (const { what, on } of l.parts.layout.all) if (on === 'cloth') {
      const { eye } = l.player.rig;
      assert.equal(l.verbs.under(new Ray(eye.clone(), l.verbs.point(what)!.sub(eye).normalize())).slot, what);
    }
  });

  test('one of the same kind goes into the other place, and the rules know that it is another one', async () => {
    const l = await lab();
    l.rules.car.parts.lead_1!.damage = 0.5;
    pull(l, 'lead_1');
    pull(l, 'lead_2');
    l.go('lead_1');
    l.step(0.1);
    l.browser.down();
    l.step(0.3);
    l.go('home:lead_2', 0.4);
    l.step(1);
    l.browser.up();
    rests(l);
    assert.equal(l.fitted('lead_2'), true);
    assert.equal(l.fitted('lead_1'), false);
    assert.equal(l.rules.part('lead_2').damage, 0.5);
    assert.notEqual(l.verbs.point('lead_1'), null, 'and the other one still lies there');
  });

  test('what belongs somewhere else doesn\'t seat, and lies on the cloth again', async () => {
    const l = await lab();
    const heard = listener(l);
    l.rules.off('dipstick');
    pull(l, 'lead_1');
    l.go('dipstick');
    l.step(0.1);
    l.browser.down();
    l.step(0.3);
    l.go('home:lead_1', 0.4);
    l.step(0.8);
    l.browser.up();
    rests(l);
    assert.ok(heard().includes('bumps dipstick'));
    assert.equal(l.fitted('lead_1') || l.fitted('dipstick'), false);
    assert.ok(l.verbs.point('dipstick') !== null && l.verbs.point('lead_1') !== null);
  });

  test('holding on brings back everything that lies there, the last one first', async () => {
    const l = await lab({ done: 5 });
    for (const slot of ['lead_1', 'lead_2']) pull(l, slot);
    const heard = listener(l);
    l.go('lead_2');
    l.step(0.1);
    l.browser.down();
    l.until(() => l.fitted('lead_1'), 8);
    l.browser.up();
    rests(l);
    assert.deepEqual(heard().filter((note) => note.startsWith('seat')), ['seat lead_2', 'seat lead_1']);
  });
});

describe('a new one out of a box', () => {
  const lies = (l: Lab, key: string) => l.verbs.point(key) !== null;

  test('lies beside the old one, a finger says that there are two, and the old one stays when it goes in', async () => {
    const l = await lab();
    const heard = listener(l);
    l.rules.car.parts.lead_1!.damage = 0.6;
    pull(l, 'lead_1');
    l.parts.bring('lead_1', 'original');
    l.step(0.1);
    assert.ok(lies(l, 'lead_1') && lies(l, 'new:lead_1'));
    heard();
    click(l, 'home:lead_1');
    assert.equal(l.fitted('lead_1'), false, 'which one it is to be is not for a hand to say');
    assert.equal(heard().filter((note) => note.startsWith('touched')).length, 2);
    click(l, 'new:lead_1');
    assert.equal(l.fitted('lead_1'), true);
    assert.equal(l.rules.part('lead_1').damage, 0);
    assert.ok(lies(l, 'old:lead_1') && !lies(l, 'new:lead_1'));
    // It has had its day: it knocks against the new one, and lies there again.
    heard();
    click(l, 'old:lead_1');
    assert.ok(heard().includes('bumps lead_1') && lies(l, 'old:lead_1'));
    assert.equal(l.rules.part('lead_1').damage, 0);
    assert.equal(l.parts.gone('lead_1'), true);
    assert.equal(lies(l, 'old:lead_1'), false);
  });

  test('stays on the cloth when the old one goes back', async () => {
    const l = await lab();
    l.rules.car.parts.lead_1!.damage = 0.6;
    pull(l, 'lead_1');
    l.parts.bring('lead_1', 'copy');
    l.step(0.1);
    click(l, 'lead_1');
    assert.equal(l.fitted('lead_1'), true);
    assert.equal(l.rules.part('lead_1').damage, 0.6);
    assert.ok(lies(l, 'new:lead_1'));
  });
});

describe('a press that is felt first', () => {
  test('goes to whoever pulls the part off once somebody pulls in earnest, and not before', async () => {
    const l = await lab({ own: true });
    const log: string[] = [];
    l.verbs.add({
      id: 'feels', feels: true,
      grab: () => ({ pull: { spec: {}, move: () => { log.push('felt'); }, cancel: () => { log.push('let go'); } }, stays: ({ press }) => press.at.y < 0 }),
    });
    l.go('lead_1');
    l.step(0.1);
    const { x, y } = l.browser;
    l.browser.down();
    l.frame();
    assert.equal(l.work.busy, false, 'nobody pulls yet');
    l.moveTo(x + 14, y - 10, 0.1);
    assert.equal(l.work.busy, false);
    for (let i = 0; i < 9 && l.fitted('lead_1'); i++) l.moveTo(x + (i % 2 === 0 ? 90 : -90), y - 50, 0.22);
    l.browser.up();
    rests(l);
    assert.equal(l.fitted('lead_1'), false);
    assert.equal(log.at(-1), 'let go');
  });
});

describe('nothing is lost', () => {
  test('Q in the middle of it: it lies where it was going to be put', async () => {
    const l = await lab();
    pull(l, 'lead_1', false);
    assert.equal(l.fitted('lead_1'), false);
    l.browser.key('keydown', 'KeyQ');
    l.frame();
    l.browser.key('keyup', 'KeyQ');
    l.browser.up();
    rests(l);
    assert.notEqual(l.verbs.point('lead_1'), null);
    click(l, 'lead_1');
    assert.equal(l.fitted('lead_1'), true);
  });

  test('a save at any moment has it on the car or on the cloth, and the hands go on from there', async () => {
    const l = await lab();
    l.go('lead_1');
    const { x, y } = l.browser;
    for (let i = 0; i < 14; i++) {
      l.browser.down();
      l.frame();
      for (let k = 0; k < i; k++) l.moveTo(x + (k % 2 === 0 ? 70 : -70), y - 40, 0.1);
      l.reload();
      assert.equal(l.work.busy, false);
      assert.equal(l.verbs.point('lead_1') !== null, true, `after ${i}`);
      l.browser.up();
      l.step(0.1);
      if (l.fitted('lead_1')) l.moveTo(x, y, 0.1);
      else {
        click(l, 'lead_1');
        assert.equal(l.fitted('lead_1'), true, `after ${i}`);
        l.moveTo(x, y, 0.1);
      }
    }
  });

  test('what somebody else has taken off lies there, too, and what they put on is on', async () => {
    const l = await lab();
    l.rules.off('lead_4');
    l.frame();
    assert.notEqual(l.verbs.point('lead_4'), null);
    l.rules.on('lead_4');
    l.frame();
    assert.equal(l.view.part('lead_4')!.parent !== l.scene, true);
    assert.equal(l.verbs.lying(l.player.pointer.ray(), 2), null);
  });
});
