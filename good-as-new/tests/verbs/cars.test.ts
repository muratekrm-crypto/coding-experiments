/** One pair of hands, and every few minutes another car: it answers at once, and nothing of the last one is left in it. */
import assert from 'node:assert/strict';
import { after, describe, test } from 'node:test';
import { Vector3 } from 'three';
import type { Object3D } from 'three';
import { cars } from '../../src/content/cars/index.ts';
import { STANDS, eyeAt } from '../../src/hands/verbs/places.ts';
import { STAND, sums } from '../../src/hands/stand.ts';
import { Gestures } from '../../src/input/gestures/gestures.ts';
import { loadGame } from '../../src/sim/index.ts';
import type { Game } from '../../src/sim/index.ts';
import { CarView } from '../../src/world/car/view.ts';
import { spec } from '../car-view/lab.ts';
import { arrived, kind, lab } from './lab.ts';
import type { Lab } from './lab.ts';

/** How many listen to a gesture just now. */
let listeners = 0;
const { on: listen } = Gestures.prototype;
Gestures.prototype.on = function (this: Gestures, ...args: Parameters<typeof listen>) {
  const off = listen.apply(this, args);
  listeners++;
  return () => {
    listeners--;
    off();
  };
} as typeof listen;
after(() => { Gestures.prototype.on = listen; });

function count(root: Object3D): number {
  let n = 0;
  root.traverse(() => n++);
  return n;
}

/** Another body in the same shop, further back and turned. */
function beside(l: Lab, models = l.models): CarView {
  const view = new CarView(l.stage, spec, models);
  view.open('bonnet', 1, true);
  view.root.position.set(3.4, 0, 1.2);
  view.root.rotation.y = 0.6;
  view.root.updateMatrixWorld(true);
  return view;
}

function arrives(game: Game, id: string): void {
  game.dispatch({ type: 'car.arrive', car: { id, model: 'keklik', owner: 'somebody', odo: 41_000, colour: 'cream' } });
  game.drain();
}

/** Everything the car has is in the car, and nothing else. */
const whole = (view: CarView): number => {
  view.root.traverse(({ name }) => assert.ok(!name.endsWith(' hole'), `${name} has stayed behind`));
  return count(view.root);
};

/** Leans in at the car that is there. */
function leansIn(l: Lab, at = 'bay_front'): void {
  if (l.player.rig.dock !== null) {
    l.player.leave();
    l.step(0.8);
  }
  l.player.goTo(at);
  l.step(0.7);
}

/** Presses, and lives through one frame. */
function presses(l: Lab, name: string): void {
  l.go(name);
  l.step(0.3);
  l.browser.down();
  l.frame();
}

/** Pulls at what is pressed until that is so, and not a frame longer. */
function pulls(l: Lab, to: Vector3, is: () => boolean): boolean {
  const { x, y } = l.seen(to);
  const [byX, byY] = [(x - l.browser.x) / 24, (y - l.browser.y) / 24];
  for (let i = 0; i < 24 && !is(); i++) {
    l.browser.move(byX, byY);
    l.frame();
  }
  return l.until(is, 1.5);
}

/** At every place one that nobody sees from there before they have felt for it. */
const HIDDEN = { bay_front: 'pump_bolt_4', bay_left: 'oil_filter_thread', bay_right: 'pump_bolt_4' } as const;
const SEEN = { bay_front: 'alt_arm', bay_left: 'intake_nut_4', bay_right: 'radiator_bolt_4' } as const;

describe('twenty cars', () => {
  test('the hands stay the same, and none of the cars knows anything of the one before', async () => {
    const l = await lab({ own: true, done: 5, shows: 3 });
    const { verbs, work, rules, parts } = l;
    const views = [l.view, beside(l)] as const;
    const on = () => work.task?.bolt ?? null;
    const plain = views.map((view, i) => (i === 0 ? null : whole(view)));
    const seen: { listeners: number; sums: number; objects: number }[] = [];
    let last = { id: 'car', view: l.view, had: '' };
    for (let i = 1; i <= 20; i++) {
      const id = `car_${i}`;
      const view = views[i % 3 === 1 ? 1 : 0]!;
      arrives(rules.game, id);
      l.change(view, id);

      // Nothing of the last one is left.
      if (last.view !== view) plain[views.indexOf(last.view)] = whole(last.view);
      assert.equal(rules.car, rules.game.state.cars[id]);
      assert.equal(on(), null);
      assert.equal(work.busy, false);
      assert.equal(work.over, null, 'no spanner lies ready');
      assert.equal(work.dish.things.size, 0, 'nor any bolt in the dish');
      assert.equal(parts.layout.all.length, 0, 'nor anything on the cloth');
      assert.equal(verbs.craning.found, null);
      assert.deepEqual(l.player.rig.crane.by.toArray(), [0, 0, 0], 'the head is back');
      assert.ok(work.bolts.length > 80 && work.bolts.every(({ where }) => where === 'hole'));
      for (const slot of Object.keys(spec.slots)) assert.equal(parts.thing(slot)?.place ?? 'on', 'on', slot);
      seen.push({ listeners, sums: sums(), objects: count(l.scene) });

      // Whoever leans in there already goes on leaning, and the hands come anew.
      const stays = last.view === view && l.player.rig.dock !== null;
      const stand = stays ? STANDS.find(({ id: name }) => name === l.player.rig.dock!.id)! : STANDS[i % 3]!;
      const at = stand.id as keyof typeof SEEN;
      if (l.browser.buttons !== 0) {
        l.moveTo(l.browser.x + 40, l.browser.y, 0.1);
        assert.equal(work.busy, false, 'the button that is still down does nothing to this one');
        l.browser.up();
      }
      if (stays) l.step(0.5);
      else leansIn(l, at);
      const eye = eyeAt(stand.eye, view.root.matrixWorld).at;
      assert.ok(new Vector3(...STAND.at).distanceTo(new Vector3(...eye)) < 1e-6, 'one leans in where this car is');
      assert.ok(l.player.rig.eye.distanceTo(new Vector3(...eye)) < 0.02);
      const hidden = l.bolt(HIDDEN[at]);
      assert.equal(verbs.hides(hidden), true, 'nobody knows where that one is');

      // The first press is answered in the first frame, by a hand that is there.
      const bolt = SEEN[at];
      presses(l, bolt);
      assert.equal(on(), bolt);
      assert.ok(work.limb.carried.at.distanceTo(l.bolt(bolt).at) < 0.4);

      // And then somebody is in the middle of something when it goes: each time of something else.
      last = { id, view, had: bolt };
      if (i % 4 === 0) {
        l.go(`${bolt}+0.15`, 0.45);
        l.until(() => l.turn(bolt) === 0 && l.bolt(bolt).where === 'loose', 2);
        l.step(0.4);
        assert.equal(rules.bolt(bolt).turn, 0);
      } else if (i % 4 === 1) {
        l.browser.up();
        l.until(() => !work.busy, 2);
        verbs.finds(hidden);
        l.step(0.3);
        assert.equal(verbs.hides(hidden), false);
      } else if (i % 4 === 2) l.go(`${bolt}+0.05`, 0.2);
      else {
        l.browser.up();
        l.until(() => !work.busy, 2);
        l.go(bolt);
        l.step(0.4);
      }
    }
    assert.deepEqual(seen[19], seen[1], 'the twentieth has cost nothing more than the second');
    assert.deepEqual(seen[18], seen[0]);
    assert.ok(seen[0]!.listeners > 0 && seen[0]!.sums > 0);
  });

  test('without a car nothing answers, and with the next one everything does', async () => {
    const l = await lab({ own: true });
    const { verbs, work, rules, player, browser, scene } = l;
    leansIn(l);
    const { x, y } = l.seen(verbs.point('alt_arm')!);
    const before = count(l.view.root);
    l.change(null);
    l.view.root.visible = false;
    l.game.dispatch({ type: 'car.leave', car: 'car' });
    l.game.drain();
    assert.ok(whole(l.view) < before, 'the holes are gone with the hands');
    const save = l.game.save();
    browser.moveTo(x, y);
    for (let i = 0; i < 60; i++) l.empty();
    browser.down();
    l.empty();
    assert.equal(player.gestures.busy, false, 'nobody wants that press');
    for (let i = 0; i < 20; i++) {
      browser.move(6, 0);
      l.empty();
    }
    browser.up();
    browser.key('keydown', 'KeyQ');
    l.empty();
    browser.key('keyup', 'KeyQ');
    l.empty();
    assert.equal(verbs.point('alt_arm'), null);
    assert.deepEqual(verbs.docks, []);
    assert.equal(work.hint, null);
    assert.equal(work.limbs.left.drawn, null);
    assert.equal(work.limbs.right.drawn, null);
    for (const name of ['dish', 'cloth']) assert.equal(scene.getObjectByName(name)!.visible, false, `the ${name} doesn't hang in the air`);
    assert.equal(l.game.save(), save, 'and the rules have heard nothing');

    arrives(rules.game, 'next');
    l.view.root.visible = true;
    l.change(l.view, 'next');
    leansIn(l);
    presses(l, 'alt_arm');
    assert.equal(work.task?.bolt, 'alt_arm');
    assert.ok(work.limbs.right.drawn !== null);
    assert.equal(scene.getObjectByName('dish')!.visible, true);
  });
});

describe('in the middle of something', () => {
  const middles: readonly { readonly what: string; readonly at?: string; readonly before?: (l: Lab) => void; readonly go: (l: Lab) => void; readonly is: (l: Lab, game: Game) => void }[] = [
    {
      what: 'a bolt that is on its way out by itself comes out',
      go: (l) => {
        presses(l, 'housing_bolt_1');
        assert.ok(pulls(l, l.verbs.point('housing_bolt_1+0.15')!, () => l.bolt('housing_bolt_1').where === 'rising'));
      },
      is: (_, { state }) => assert.equal(state.cars.car!.bolts.housing_bolt_1!.turn, 0),
    },
    {
      what: 'a part in the hand has come off',
      before: ({ rules }) => { for (const i of [1, 2, 3, 4]) rules.turn(`fan_bolt_${i}`, 0); },
      go: (l) => {
        presses(l, 'fan');
        l.go('cloth', 0.6);
        assert.ok(l.until(() => l.parts.thing('fan')!.place === 'hand', 3));
      },
      is: (_, { state }) => assert.equal(state.cars.car!.parts.fan!.fitted, false),
    },
    {
      what: 'an alternator that a bar holds, and nothing else, falls back',
      before: ({ rules }) => { for (const id of ['alt_arm', 'alt_pivot']) rules.turn(id, 0.1); },
      go: (l) => {
        l.step(1.5);
        presses(l, 'alternator');
        l.until(() => l.work.notes.some(({ what }) => what === 'takes'), 2);
        l.moveTo(l.browser.x + 60, l.browser.y, 0.4);
        l.step(0.3);
        const { live, parts } = l.rules.car;
        assert.ok(live.hand === 'alternator' && parts.alternator!.adjust > 0.5);
      },
      is: (_, { state }) => {
        const { live, parts } = state.cars.car!;
        assert.notEqual(live.hand, 'alternator', 'nobody holds it');
        assert.ok(parts.alternator!.adjust < 0.05, `it still hangs at ${parts.alternator!.adjust}`);
      },
    },
    {
      what: 'a cloth that somebody wipes on lies flat again',
      go: (l) => {
        presses(l, 'cloth');
        l.browser.up();
        l.until(() => l.work.notes.some(({ what }) => what.startsWith('wipe')), 1);
        l.step(0.2);
      },
      is: () => {},
    },
  ];
  for (const { what, before, go, is } of middles) test(what, async () => {
    const l = await lab({ own: true, done: 5 });
    const cloth = () => Array.from((l.bench.cloth.geometry.getAttribute('position').array as Float32Array).slice(0, 3000));
    const flat = cloth();
    const other = beside(l);
    const plain = whole(other);
    leansIn(l);
    before?.(l);
    l.step(0.2);
    go(l);
    const { view, game } = l;
    arrives(game, 'next');
    l.change(other, 'next');
    is(l, game);
    assert.equal(whole(view), plain, 'the last car has everything back that it had');
    l.change(view, 'car');
    assert.deepEqual(cloth(), flat);
  });

  test('a save is opened, with another car in the bay: nothing of what was in the hand gets into it', async () => {
    const l = await lab({ own: true, done: 5 });
    leansIn(l);
    for (const i of [1, 2, 3, 4]) l.rules.turn(`fan_bolt_${i}`, 0);
    presses(l, 'fan');
    l.go('cloth', 0.6);
    assert.ok(l.until(() => l.parts.thing('fan')!.place === 'hand', 3));
    const game = arrived();
    arrives(game, 'other');
    const saved = game.save();
    l.rules.game = loadGame(cars, saved);
    l.events.length = 0;
    l.change(l.view, 'other');
    assert.equal(l.game.save(), saved);
    assert.equal(l.events.length, 0);
    assert.equal(l.player.gestures.busy, false, 'the button that is still down pulls at nothing');
    assert.equal(l.parts.thing('fan')!.place, 'on');
    l.step(0.5);
    assert.equal(l.game.save(), saved);
  });

  test('a car of another kind has bolts and parts of its own, and the same hands know them', async () => {
    const l = await lab({ own: true });
    const [first, models] = [l.view, kind()];
    const other = beside(l, models);
    arrives(l.game, 'next');
    l.change(other, 'next', models);
    assert.equal(l.verbs.models, models);
    leansIn(l);
    presses(l, 'housing_bolt_1');
    assert.equal(l.work.task?.bolt, 'housing_bolt_1');
    l.go('housing_bolt_1+0.15', 0.45);
    assert.ok(l.until(() => l.turn('housing_bolt_1') === 0, 2));
    l.browser.up();
    l.until(() => !l.work.busy, 2);
    l.change(first, 'car');
    assert.equal(l.turn('housing_bolt_1') > 0.5, true, 'and what was undone there is not undone here');
  });
});
