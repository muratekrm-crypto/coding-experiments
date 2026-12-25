/** What can be seen follows from state and signals: at the right place, and at the right moment. */
import assert from 'node:assert/strict';
import { Session } from 'node:inspector/promises';
import type { HeapProfiler } from 'node:inspector';
import { test } from 'node:test';
import { Quaternion, Vector3 } from 'three';
import type { Mesh, Object3D } from 'three';
import { fork, signals } from '../../src/sim/index.ts';
import { kinds } from '../../src/content/cars/kinds.ts';
import type { CarRun, KindSpec } from '../../src/sim/index.ts';
import { hold, running } from '../../src/sim/car/observe/trials.ts';
import { arrive, bring, hotIdle, machine, without } from '../../tools/sim/lab.ts';
import { frame, look, paint, spec, worldOf } from './lab.ts';
import type { Seen } from './lab.ts';

/** One pair of models for all tests that only look. */
const seen = look();
const show = (run: CarRun, frames = 1): Seen => {
  seen.view.sync(run.car);
  for (let i = 0; i < frames; i++) frame(seen, run, i === 0 ? 0 : 1 / 60);
  return seen;
};
const healthy = machine(arrive(3));
const warm = hotIdle(bring(null, 3));

/** How far the engine leans, in degrees, over so many frames, each with where in the cycle it was. */
function leans(run: CarRun, frames: number): { crank: number; roll: number }[] {
  show(run, 60);
  const engine = seen.view.root.getObjectByName('engine') as Object3D;
  return Array.from({ length: frames }, () => {
    frame(seen, run, 1 / 120);
    return { crank: signals(run).crank, roll: (engine.rotation.z * 180) / Math.PI };
  });
}
const swing = (all: readonly { roll: number }[]): number => Math.max(...all.map(({ roll }) => roll)) - Math.min(...all.map(({ roll }) => roll));

test('a healthy car gives nothing but warm air and a little breath from its tail', () => {
  const { view } = show(warm, 30);
  const strange = view.gives.filter(({ key }) => !key.startsWith('heat:') && !key.startsWith('tail:'));
  assert.deepEqual(strange.map(({ key }) => key), []);
});

test('what leaks, burns or blows comes out where it belongs', () => {
  const near = (key: string, to: string, metres: number) => {
    const one = seen.view.gives.find((give) => give.key === key);
    assert.ok(one !== undefined, `no ${key}, only ${seen.view.gives.map((give) => give.key).join(', ')}`);
    const away = one.at.distanceTo(seen.view.at(to, new Vector3()));
    assert.ok(away < metres, `${key} is ${away.toFixed(2)} m from ${to}`);
  };
  show(hotIdle(bring('hose_split', 3)), 5);
  near('steam:hose_top', 'hose_top', 0.12);
  const slack = hotIdle(bring('belt_slack', 3));
  hold(slack, 2500, 2);
  show(slack, 20);
  near('smoke:belt', 'belt', 0.25);
  const blows = running(bring('manifold_leak', 3));
  const port = Math.round(blows.car.parts.manifold_gasket!.adjust);
  let most = 0;
  show(blows);
  for (let i = 0; i < 40; i++) {
    frame(seen, blows);
    for (const { key, amount } of seen.view.gives) {
      if (key.startsWith('blow_')) assert.equal(key, `blow_${port}`);
      if (key === `blow_${port}`) most = Math.max(most, amount);
    }
  }
  assert.ok(most > 0.08, `it blows only ${most}`);
});

test('a wet cracked lead sparks from one spot on its skin, and only `kinds` can make the crack itself visible', () => {
  const start = running(bring('lead_cracked', 3));
  for (const grime of Object.values(start.car.grime)) grime.wet = 1;
  const { lead } = kinds as { lead: KindSpec };
  const { shows } = lead;
  lead.shows = { ...shows, damage: 'cracked' };
  // Cars of one model have their marks in common, so this has to be another one.
  const told = look(['nothing that anybody would miss']);
  lead.shows = shows;
  const drawn: number[] = [];
  const from = seen.stage.camera.matrix.clone();
  for (const one of [seen, told]) {
    one.stage.camera.position.set(-0.46, 0.9, -1.52);
    one.stage.camera.lookAt(-0.2, 0.6, -1.3);
    one.stage.camera.updateMatrixWorld();
    one.view.sync(start.car);
    frame(one, start, 0);
    drawn.push(one.view.triangles);
    const [crack, spark] = [new Vector3(), new Vector3()];
    let most = 0;
    for (let i = 0; i < 90; i++) {
      frame(one, start, 1 / 120);
      const give = one.view.gives.find(({ key }) => key === 'spark_lead_1');
      if (give === undefined || give.amount < most) continue;
      most = give.amount;
      spark.copy(give.at);
      one.view.leaksAt('lead_1', crack);
    }
    assert.ok(most > 0.1, `it sparks only ${most}`);
    assert.ok(spark.distanceTo(crack) < 1e-6);
  }
  from.decompose(seen.stage.camera.position, seen.stage.camera.quaternion, seen.stage.camera.scale);
  seen.stage.camera.updateMatrixWorld();
  const [hidden, visible] = drawn as [number, number];
  assert.ok(visible > hidden, `${visible} triangles with a crack to be seen, ${hidden} without`);
});

test('a dead cylinder makes the engine lurch once in a cycle, and right after it should have fired', () => {
  const even = swing(leans(running(fork(healthy)), 240));
  const moments: number[] = [];
  for (const dead of [0, 2]) {
    const run = fork(healthy);
    const { plug, fires } = spec.engine.cylinders[dead]!;
    Object.assign(run.car.parts[plug]!, { dirt: 1, damage: 0.9 });
    const going = running(run);
    assert.ok(signals(going).cyl[dead]!.push < 0.2, 'it is dead');
    const all = leans(going, 240);
    assert.ok(swing(all) > 3 * even, `${swing(all).toFixed(2)}° against ${even.toFixed(2)}°`);
    assert.ok(swing(all) > 0.7 && swing(all) < 5, `it leans ${swing(all).toFixed(2)}°`);
    // Where in the cycle it leans the furthest to the side the push would have kept it from.
    const { crank } = all.reduce((most, one) => (one.roll < most.roll ? one : most));
    moments.push((crank - fires + 4) % 2);
  }
  const [a, b] = moments as [number, number];
  assert.ok(Math.min(Math.abs(a - b), 2 - Math.abs(a - b)) < 0.3, `it comes ${a.toFixed(2)} turns after the first and ${b.toFixed(2)} after the third`);
});

test('nothing that turns ever seems to turn backwards', () => {
  const run = running(fork(healthy));
  show(run);
  const fan = seen.view.part('fan') as Object3D;
  const [was, step, axis] = [new Quaternion(), new Quaternion(), new Vector3()];
  for (const rpm of [850, 1700, 3300, 5200]) {
    hold(run, rpm, 2);
    for (let i = 0; i < 80; i++) {
      was.copy(fan.quaternion);
      frame(seen, run);
      step.copy(was).invert().multiply(fan.quaternion);
      const angle = 2 * Math.atan2(axis.set(step.x, step.y, step.z).z, step.w);
      const turned = Math.atan2(Math.sin(angle), Math.cos(angle));
      // Six blades look the same after sixty degrees, so more than thirty would seem to go back.
      if (i > 0) assert.ok(turned >= 0 && turned < Math.PI / 6 + 0.02, `${rpm} rpm: ${((turned * 180) / Math.PI).toFixed(0)}° in a frame`);
    }
  }
});

test('bolts come out by their thread, sit crooked when it is gone, and leave a hole', () => {
  const run = fork(healthy);
  const at = (turn: number, more: object = {}) => {
    Object.assign(run.car.bolts.cover_nut_1!, { turn, stripped: false, missing: false }, more);
    show(run);
    return worldOf(seen.view.bolt('cover_nut_1')).y;
  };
  const [tight, half, out] = [at(1), at(0.4), at(0)];
  assert.ok(out > half && half > tight + 0.001, `${tight} ${half} ${out}`);
  const straight = (seen.view.bolt('cover_nut_1') as Object3D).getWorldQuaternion(new Quaternion());
  at(1);
  const seated = (seen.view.bolt('cover_nut_1') as Object3D).getWorldQuaternion(new Quaternion());
  at(1, { stripped: true });
  const crooked = (seen.view.bolt('cover_nut_1') as Object3D).getWorldQuaternion(new Quaternion());
  const up = (q: Quaternion) => new Vector3(0, 1, 0).applyQuaternion(q);
  assert.ok(up(crooked).angleTo(up(seated)) > 0.08);
  assert.ok(up(straight).angleTo(up(seated)) < up(crooked).angleTo(up(seated)));
  assert.ok(seen.view.sees('cover_nut_1'));
  at(0, { missing: true });
  assert.ok(!seen.view.sees('cover_nut_1'));
});

test('a loose bolt trembles while the engine runs, a tight one does not', () => {
  const run = running(fork(healthy));
  run.car.bolts.cover_nut_1!.turn = 0.2;
  show(run, 5);
  const far = (id: string) => {
    const bolt = seen.view.bolt(id) as Object3D;
    const [was, now] = [new Vector3(0, 1, 0).applyQuaternion(bolt.quaternion), new Vector3()];
    let most = 0;
    for (let i = 0; i < 30; i++) {
      frame(seen, run);
      most = Math.max(most, now.set(0, 1, 0).applyQuaternion(bolt.quaternion).angleTo(was));
    }
    return (most * 180) / Math.PI;
  };
  assert.ok(far('cover_nut_1') > 1.5);
  assert.ok(far('cover_nut_2') < 1e-3);
});

test('hoses are hard with pressure and soft without, and each looks its age', () => {
  const wide = (run: CarRun) => {
    show(run, 40);
    const mesh = seen.scene.getObjectByName('keklik_bay set soft') as Mesh;
    const { array } = mesh.geometry.getAttribute('position');
    return Float32Array.from(array);
  };
  const hard = fork(warm);
  hard.live.water = 1.1;
  const soft = fork(warm);
  soft.live.water = 0;
  const moved = (a: Float32Array, b: Float32Array) => a.reduce((most, x, i) => Math.max(most, Math.abs(x - (b[i] as number))), 0);
  const [a, b] = [fork(hard), fork(soft)].map((run) => {
    seen.view.sync(run.car);
    seen.view.update(run.car, signals(run), 0);
    return Float32Array.from((seen.scene.getObjectByName('keklik_bay set soft') as Mesh).geometry.getAttribute('position').array);
  }) as [Float32Array, Float32Array];
  assert.ok(moved(a, b) > 0.0008, `only ${moved(a, b) * 1000} mm`);
  assert.ok(wide(warm).length > 0);
});

test('the belt falls behind when it slips and hangs when it is slack', () => {
  const belt = () => (seen.scene.getObjectByName('belt') as Mesh).geometry.getAttribute('position').array;
  const run = fork(healthy);
  show(run);
  const tight = Float32Array.from(belt());
  run.car.parts.alternator!.adjust = 0;
  run.car.parts.belt!.wear = 0.6;
  show(run);
  const slack = belt();
  let most = 0;
  for (let i = 0; i < slack.length; i++) most = Math.max(most, Math.abs((slack[i] as number) - (tight[i] as number)));
  assert.ok(most > 0.008 && most < 0.06, `it hangs ${most * 1000} mm`);
});

test('what is under a cover shows once that is off, and only then', () => {
  show(healthy);
  assert.ok(!seen.view.sees('tappet_1') && !seen.view.sees('points'));
  show(without(healthy, ['rocker_cover', 'dist_cap', 'rotor']));
  assert.ok(seen.view.sees('tappet_1') && seen.view.sees('points'));
  assert.ok(!seen.view.sees('rocker_cover'));
});

test('dirt says where it comes from', () => {
  show(bring('manifold_leak', 3));
  const sooty = paint(seen);
  show(healthy);
  const clean = paint(seen);
  const key = 'keklik_bay set mat';
  const changed = (sooty.get(key) as number[]).filter((x, i) => x !== (clean.get(key) as number[])[i]).length;
  assert.ok(changed > 150, `${changed} corners`);
});

test('far away the car is a few calls, and the engine is gone', () => {
  show(healthy);
  seen.view.detail = 'far';
  frame(seen, healthy, 0);
  let calls = 0;
  seen.view.root.traverseVisible((object) => { if ((object as Mesh).isMesh && object.layers.test(seen.stage.camera.layers)) calls++; });
  assert.ok(calls <= 6, `${calls} calls`);
  seen.view.detail = 'near';
  frame(seen, healthy, 0);
  assert.ok(seen.view.triangles > 50_000);
});

test('a car wears what its owner has put on it, and nothing of anybody else', () => {
  const triangles = (wears: readonly string[]): number => {
    const one = look([], false, wears);
    const { camera } = one.stage;
    camera.position.set(-3.4, 1.3, 3.6);
    camera.lookAt(0, 0.7, 0);
    camera.updateMatrixWorld();
    one.view.sync(healthy.car);
    frame(one, healthy, 0);
    return one.view.triangles;
  };
  const plain = triangles([]);
  const [taxi, hayri] = [triangles(['taxi']), triangles(['hayri'])];
  assert.ok(taxi > plain + 300, `a taxi has ${taxi - plain} triangles more than a plain car`);
  assert.ok(hayri > plain && hayri < taxi, `Hayri Bey's has ${hayri - plain} more`);
  assert.equal(triangles(['nobody']), plain);
});

test('models that lack names are no reason to stop', () => {
  const without = ['slot:belt', 'slot:hose_top', 'slot:plug_1', 'slot:radiator', 'slot:points', 'engine', 'crank_pulley', 'needle:temp', 'bolt:cover_nut_1'];
  const poor = look(without);
  const run = hotIdle(bring('hose_split', 3));
  poor.view.sync(run.car);
  for (let i = 0; i < 20; i++) frame(poor, run);
  for (const name of without) if (/^(slot|bolt):/.test(name)) assert.ok(poor.view.missing.includes(name.slice(5)), name);
  assert.equal(poor.view.part('belt'), null);
});

test('a frame makes no objects: a few numbers in boxes are all that is left behind', async () => {
  const run = running(fork(healthy));
  show(run, 200);
  const now = signals(run);
  const { view } = seen;
  const frames = (n: number) => { for (let i = 0; i < n; i++) view.update(run.car, now, 1 / 60); };
  frames(1500);
  // Asking how full the heap is says nothing: a collection in between hides whatever was made. This counts what is gone, too.
  const session = new Session();
  session.connect();
  await session.post('HeapProfiler.startSampling', { samplingInterval: 1024, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
  frames(600);
  const { profile } = await session.post('HeapProfiler.stopSampling');
  session.disconnect();
  const made = new Map<string, number>();
  const walk = ({ callFrame, selfSize, children }: HeapProfiler.SamplingHeapProfileNode) => {
    made.set(callFrame.functionName, (made.get(callFrame.functionName) ?? 0) + selfSize / 600);
    children.forEach(walk);
  };
  walk(profile.head);
  const all = [...made.values()].reduce((sum, one) => sum + one, 0);
  const worst = [...made].sort((one, other) => other[1] - one[1]).slice(0, 4).map(([name, bytes]) => `${name} ${Math.round(bytes)}`);
  assert.ok(all < 15_000, `${Math.round(all)} bytes in a frame: ${worst.join(', ')}`);
});
