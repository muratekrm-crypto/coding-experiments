import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import type { Matrix4 } from 'three';
import { Wedding } from '../../src/world/car/wedding.ts';
import { mouldOf } from '../puppet/people.ts';

const [body, sewn] = [await mouldOf('keklik_body'), await mouldOf('keklik_wedding')];
const FRAME = 1 / 60;

/** The car, shut, on the road, and what is tied to it. */
function comes(): { car: ReturnType<typeof body.make>; wedding: Wedding; rolls: (seconds: number, speed: number) => void } {
  const car = body.make();
  for (const { name } of body.pack.nodes) if (name.startsWith('door:')) car.find(name).quaternion.identity();
  const wedding = new Wedding(car, sewn, body);
  wedding.update(0);
  return {
    car, wedding,
    rolls: (seconds, speed) => {
      for (let t = 0; t < seconds; t += FRAME) {
        car.position.z -= speed * FRAME;
        wedding.update(FRAME);
      }
    },
  };
}
const highs = (wedding: Wedding): number[] => wedding.tins.map((_, i) => wedding.at(i).y);
const places = (wedding: Wedding): number[][] => wedding.tins.map((_, i) => wedding.at(i).toArray());

test('everything on the car is one piece, and one call', () => {
  const { wedding } = comes();
  assert.equal(sewn.pack.nodes.filter(({ mesh }) => mesh !== null).length, 1);
  let drawn = 0;
  wedding.model.traverseVisible((one) => { if ('isMesh' in one && (one as { material?: unknown }).material !== undefined && !one.name.includes('thrower')) drawn++; });
  assert.ok(drawn <= 1, `${drawn} meshes`);
});

test('five different tins: when the car stands four of them lie on the road and the short one hangs', () => {
  const { wedding, rolls } = comes();
  assert.deepEqual(wedding.tins.map(({ name }) => name), ['paste', 'tuna', 'beans', 'oil', 'sardines']);
  rolls(1, 0);
  const [paste, tuna, beans, oil, sardines] = highs(wedding) as [number, number, number, number, number];
  for (const lies of [paste, beans, oil, sardines]) assert.ok(lies > 0.01 && lies < 0.07, `${lies} m`);
  assert.ok(tuna > 0.09 && tuna < 0.2, `${tuna} m`);
});

test('what lies there keeps still, and nobody hears it', () => {
  const { wedding, rolls } = comes();
  rolls(2, 0);
  const before = places(wedding);
  let clanks = 0;
  wedding.onClank = () => clanks++;
  rolls(2, 0);
  assert.deepEqual(places(wedding), before);
  assert.equal(clanks, 0);
});

test('behind a car that rolls they are dragged, jump, and make themselves heard', () => {
  const { car, wedding, rolls } = comes();
  const heard = new Set<number>();
  let highest = 0;
  wedding.onClank = (tin, hard, at) => {
    heard.add(tin);
    assert.ok(hard > 0 && Number.isFinite(at.x));
  };
  for (let i = 0; i < 40; i++) {
    rolls(0.1, 3);
    highest = Math.max(highest, ...highs(wedding).filter((_, k) => k !== 1));
    wedding.tins.forEach((_, k) => {
      const [at, tied] = [wedding.at(k), wedding.loop(k)];
      assert.ok(at.y > 0, `tin ${k} is in the road`);
      assert.ok(at.distanceTo(tied) < 0.95, `tin ${k} is ${at.distanceTo(tied).toFixed(2)} m from its string`);
    });
  }
  assert.ok(highest > 0.07, `the highest jump is ${highest.toFixed(3)} m`);
  assert.ok(heard.size >= 4, `heard ${[...heard]}`);
  assert.ok(wedding.at(2).z > car.position.z + 2.1, 'the long one comes behind');
});

test('one that is cut off stays where it falls, and one that is taken is gone', () => {
  const { wedding, rolls } = comes();
  rolls(0.5, 0);
  wedding.cut(3);
  wedding.take(0);
  rolls(0.5, 0);
  const oil = wedding.at(3).clone();
  rolls(3, 3);
  assert.ok(wedding.at(3).distanceTo(oil) < 0.05, `it went ${wedding.at(3).distanceTo(oil).toFixed(2)} m along`);
  assert.ok(wedding.at(2).distanceTo(oil) > 6);
  assert.deepEqual(wedding.save(), ['gone', 'tied', 'tied', 'cut', 'tied']);
  const { wedding: again, rolls: on } = comes();
  again.load(wedding.save());
  on(0.2, 0);
  assert.deepEqual(again.save(), wedding.save());
  assert.ok(again.at(3).y < 0.1);
});

test('a paw is enough to move one, and a hand can hold it by its string', () => {
  const { wedding, rolls } = comes();
  rolls(1.5, 0);
  const lay = wedding.at(1).clone();
  let clanks = 0;
  wedding.onClank = () => clanks++;
  wedding.paw(1, new Vector3(1.4, 0.4, 0));
  rolls(0.15, 0);
  assert.ok(wedding.at(1).distanceTo(lay) > 0.02);
  wedding.cut(4);
  wedding.hold(4, new Vector3(1, 1.3, 2.4));
  rolls(1.5, 0);
  assert.ok(wedding.at(4).y > 0.6 && wedding.at(4).y < 1.3);
  wedding.hold(4, null);
  rolls(1, 0);
  assert.ok(wedding.at(4).y < 0.08);
  assert.ok(clanks > 0);
});

test('the ribbon opens with the bonnet, and a bow goes with its door', () => {
  const { car, wedding } = comes();
  const place = (bone: string): Vector3 => wedding.model.find(`bone:${bone}`).getWorldPosition(new Vector3());
  const [ribbon, bow, other] = [place('bonnet'), place('door_l'), place('door_r')];
  car.find('door:bonnet').rotateX(1);
  car.find('door:fl').rotateY(-1);
  wedding.update(FRAME);
  car.updateMatrixWorld(true);
  assert.ok(place('bonnet').y > ribbon.y + 0.3);
  assert.ok(place('door_l').distanceTo(bow) > 0.4);
  assert.ok(place('door_r').distanceTo(other) < 1e-6);
});

test('wherever the car has stopped, the tomatoes lie with their label up, to be read by whoever bends down behind it', () => {
  const { wedding, rolls } = comes();
  const rest = (sewn.places()[sewn.pack.nodes.findIndex(({ name }) => name === 'bone:tin_0')] as Matrix4).clone().invert();
  let read = 0;
  for (let stop = 0; stop < 8; stop++) {
    const speed = 1 + (stop * 0.37) % 3;
    rolls(1 + (stop * 0.61) % 2, speed);
    for (let slower = speed; slower > 0; slower -= 0.1) rolls(1 / 30, slower);
    rolls(1.5, 0);
    const turned = wedding.model.find('bone:tin_0').matrixWorld.clone().multiply(rest);
    const [label, top] = [new Vector3(0, 0, 1).transformDirection(turned), new Vector3(0, 1, 0).transformDirection(turned)];
    assert.ok(label.y > 0.85, `stop ${stop}: the label looks ${label.toArray().map((x) => x.toFixed(2)).join(' ')}`);
    if (top.z < -0.5) read++;
  }
  assert.ok(read >= 6, `it can be read after ${read} of 8 stops`);
});
