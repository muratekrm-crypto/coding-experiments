/**
 * The same hands on twenty cars in two bodies. Whatever they have done to one of them stays with that one: the next is
 * as it came, the bottles stand there full, and nobody listens any more to anything that has driven off.
 */
import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { InstancedMesh, Matrix4 } from 'three';
import type { Mesh, Object3D } from 'three';
import { sums } from '../../../src/hands/stand.ts';
import { Gestures } from '../../../src/input/gestures/gestures.ts';
import { loadGame } from '../../../src/sim/index.ts';
import type { CarView } from '../../../src/world/car/view.ts';
import { cars } from '../../../src/content/cars/index.ts';
import { ACTS } from './acts.ts';
import type { Act } from './acts.ts';
import { arrived, lab } from './lab.ts';
import type { Arrives, Lab } from './lab.ts';
import { nears } from './splits.ts';

let l: Lab;
/** Voices that somebody has asked for and not given back, and hands that wait for a gesture. */
let [voices, listeners] = [0, 0];
before(async () => {
  const { on } = Gestures.prototype;
  Gestures.prototype.on = function (this: Gestures, ...args: Parameters<typeof on>) {
    const off = on.apply(this, args);
    listeners++;
    return () => {
      listeners--;
      off();
    };
  } as typeof on;
  l = await lab();
  const { graph } = l;
  const voice = graph.voice.bind(graph);
  graph.voice = ((...args: Parameters<typeof voice>) => {
    const one = voice(...args);
    voices++;
    return { ...one, stop: () => { voices--; one.stop(); } };
  }) as typeof graph.voice;
});

/** Everything that can be seen, but for the arms, the spanners in them and a car they are not on: where it is, and the rubber that a finger bends. */
function picture(): Map<string, readonly number[]> {
  const all = new Map<string, readonly number[]>();
  const arms = new Set<Object3D | null>(Object.values(l.work.limbs).map(({ hand }) => hand.mesh.parent));
  const goes = (one: Object3D, path: string): void => {
    if (!one.visible || arms.has(one) || (one.name === 'car' && one !== l.view.root)) return;
    const say = [...one.matrixWorld.elements];
    if (one instanceof InstancedMesh) for (let i = 0; i < one.count; i++) {
      const at = new Matrix4();
      one.getMatrixAt(i, at);
      if (Math.abs(at.determinant()) > 1e-15) say.push(...at.elements);
    }
    if (one.name === 'belt' && 'geometry' in one) say.push(...(one as Mesh).geometry.getAttribute('position').array);
    all.set(path, say);
    one.children.forEach((child, i) => goes(child, `${path}/${child.name || i}`));
  };
  goes(l.scene, '');
  return all;
}

/** Whether it is where it was, but for less than a millimetre: an engine that has run comes to rest slowly. */
const same = (a: readonly number[], b: readonly number[] = []): boolean => a.length === b.length && a.every((x, i) => Math.abs(x - b[i]!) < 1e-3);

const count = (): number => {
  let n = 0;
  l.scene.traverse(() => n++);
  return n;
};

/** One more car in the same books, with what is wrong with it. */
function comes(id: string, cause: string | null = null, how: Arrives = {}): void {
  l.game.state.cars[id] = { ...structuredClone(arrived(cause, how).state.cars['car']!), id };
}

const act = (name: string): Act => ACTS.find((one) => one.act === name)!;
/** What is done to one car after the other, and left in the middle with the button down. */
const MIDDLES: readonly Act[] = [
  act('soap on the gasket'), act('water over the leads'), act('a thumb on the belt'), act('the rod on the alternator'), act('pinching the thin pipe'),
  { ...act('pinching the thin pipe'), act: 'petrol on the thin pipe', tool: 'petrol' }, { ...act('soap on the thin pipe'), act: 'cleaner on the thin pipe', tool: 'cleaner' },
  act('rocking the fan'), act('squeezing the warm hose'), act('turning the distributor'), act('twisting the clamp'), act('a finger on the shield'),
  { ...act('pinching the thin pipe'), act: 'revving', place: 'on:throttle_cable', pull: [0, 30, 0.3, 0.2] },
];

function begins({ hold, pull }: Act): void {
  l.browser.down();
  l.step(Math.min(1, hold));
  if (pull !== undefined) l.moveTo(l.browser.x + pull[0], l.browser.y + pull[1], pull[2]);
}

/** Nothing on a car that a hand does as long as it is there. */
function untouched(id: string, what: string): void {
  const { live } = l.game.state.cars[id]!;
  assert.equal(live.finger, null, `${what}: a finger is still on it`);
  assert.equal(live.hand ?? null, null, `${what}: a hand still holds it`);
  assert.equal(live.controls.throttle > 0 && live.wheel.wish === 'nothing', false, `${what}: somebody still draws at it`);
}

test('nothing of one car is left on the next, and nothing piles up', () => {
  const views: readonly CarView[] = [l.view, l.beside()];
  const first = views.map((view, i) => {
    comes(`first_${i}`);
    l.change(view, `first_${i}`);
    return picture();
  });
  const counts: number[][] = [];
  for (let i = 0; i < 20; i++) {
    // One that runs and leaks, so that there is something to be left behind. Later only the change itself.
    const middle = MIDDLES[i];
    const what = middle?.act ?? 'nothing';
    if (middle !== undefined) {
      comes(`ill_${i}`, 'manifold_leak', { runs: i % 2 === 0 ? 3 : 0, acts: middle.loose === undefined ? [] : [{ type: 'bolt.turn', bolt: middle.loose, to: 0.2 }] });
      l.change(views[i % 2]!, `ill_${i}`, middle.dock);
      nears(l, middle);
      begins(middle);
    }
    const next = i % 3 === 0 ? 1 : 0;
    comes(`next_${i}`);
    l.verbs.on(null);
    if (middle !== undefined) untouched(`ill_${i}`, what);
    l.change(views[next]!, `next_${i}`);
    l.browser.up();
    assert.equal(l.verbs.tool, null, `${what}: something is still in the hand`);
    untouched(`next_${i}`, what);
    for (const { tool, vessel: { level, tilt } } of l.senses.bottles) assert.deepEqual([level.share, tilt], [1, 0], `${what}: ${tool} isn't as it was`);
    const now = picture();
    const old = first[next]!;
    assert.deepEqual([...now.keys()].filter((path) => !same(now.get(path)!, old.get(path))), [], `${what} is still to be seen`);
    assert.equal(now.size, old.size, `${what}: something has gone`);
    counts.push([count(), voices, listeners, sums()]);
  }
  assert.deepEqual(counts[19], counts[1]);
  assert.ok(counts[1]!.every((n) => n > 0));
});

test('without a car nothing of it is there, and nothing answers', () => {
  comes('last');
  l.change(l.view, 'last');
  l.verbs.on(null);
  delete l.game.state.cars['last'];
  const save = l.game.save();
  const seen = picture();
  for (const { spec: { name } } of l.senses.kit.pieces.values()) assert.ok(![...seen.keys()].some((path) => path.startsWith(`/${name}`)), `${name} hangs in the air`);
  assert.ok(![...seen.keys()].some((path) => path.startsWith('/tea')), 'the tea hangs in the air');
  for (const { x, y } of [{ x: 640, y: 360 }, { x: 420, y: 500 }]) {
    l.browser.moveTo(x, y);
    l.empty();
    l.browser.down();
    for (let i = 0; i < 30; i++) l.empty();
    assert.equal(l.work.busy, false);
    l.browser.up();
    l.empty();
  }
  assert.equal(l.verbs.point('run:belt'), null);
  assert.equal(l.game.save(), save);
  comes('car');
  l.change(l.view, 'car');
  l.go('run:belt');
  l.browser.down();
  l.step(0.6);
  assert.equal(l.game.state.cars['car']!.live.finger === null && !l.work.busy, false, 'and the next one is felt');
  l.browser.up();
  l.step(0.5);
});

test('a save that is opened hears nothing of what was in the hand', () => {
  comes('next');
  const saved = l.game.save();
  for (const middle of MIDDLES) {
    l.change(l.view, 'car', middle.dock);
    if (middle.loose !== undefined) l.rules.turn(middle.loose, 0.2);
    nears(l, middle);
    begins(middle);
    l.rules.game = loadGame(cars, saved);
    l.verbs.on(l.view, 'next');
    assert.equal(l.game.save(), saved, middle.act);
    l.browser.up();
  }
});
