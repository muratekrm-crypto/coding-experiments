/** What comes out of a car: it steps on twos, falls where it leaks, stays in its room, and stops when the rules say so. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import { Outpour } from '../../src/world/fx/outpour.ts';
import type { Emission } from '../../src/world/car/gives.ts';
import { Rain } from '../../src/world/weather/rain.ts';
import { stand } from './stand.ts';

const STEP = 1 / 60;
const gives = (key: string, kind: Emission['kind'], amount: number, at = [0, 1, 0], way = [0, 1, 0]): Emission =>
  ({ key, kind, at: new Vector3(...at as [number, number, number]), way: new Vector3(...way as [number, number, number]), amount, heat: 0, colour: kind === 'smoke' ? 'white' : 'coolant' } as Emission);

const run = (out: Outpour, list: readonly Emission[], seconds: number, each?: () => void): void => {
  for (let t = 0; t < seconds; t += STEP) {
    out.hear(list, STEP);
    out.step(STEP);
    each?.();
  }
};
const instances = (out: Outpour): string => {
  const { geometry } = out.cotton.cloud.mesh;
  return [...(geometry.getAttribute('at').array as Float32Array).slice(0, geometry.instanceCount * 4)].map((x) => x.toFixed(4)).join();
};

test('cotton moves twelve times a second and never in between, and every pose differs from the last', () => {
  const { stage, wool } = stand();
  const out = new Outpour(stage, wool);
  const list = [gives('steam:clip', 'steam', 0.7)];
  run(out, list, 2);
  let [poses, before] = [0, instances(out)];
  run(out, list, 1, () => {
    const now = instances(out);
    if (now !== before) poses++;
    before = now;
  });
  assert.ok(poses >= 11 && poses <= 13, `${poses} poses in a second`);
});

test('what no longer comes out thins out and is gone, and takes nothing with it', () => {
  const { stage, wool } = stand();
  const out = new Outpour(stage, wool);
  run(out, [gives('tail:white', 'smoke', 0.9), gives('jet:hose_top', 'jet', 0.8)], 3);
  assert.ok(out.cotton.alive > 5 && out.water.alive > 5);
  run(out, [], 9);
  assert.equal(out.cotton.alive, 0);
  assert.equal(out.water.alive, 0);
  assert.equal(out.cotton.cloud.mesh.visible, false);
});

test('a drip falls straight down from where it leaks, one by one, and its puddle grows', () => {
  const { stage, wool } = stand();
  const out = new Outpour(stage, wool);
  const list = [gives('drip:water_pump', 'drip', 0.5, [0.3, 0.5, -1.2], [0, -1, 0])];
  run(out, list, 20);
  // A splash may have jumped a hand's breadth away. The puddle is where most of it is.
  const puddle = () => out.puddles.all.reduce((a, b) => (b.litres > a.litres ? b : a));
  const { x, z, litres } = puddle();
  assert.ok(Math.hypot(x - 0.3, z + 1.2) < 0.08, 'not beneath the leak');
  run(out, list, 20);
  assert.ok(puddle().litres > litres * 1.5);
});

test('a jet reaches less far as the pressure falls', () => {
  const reach = (amount: number): number => {
    const { stage, wool } = stand();
    const out = new Outpour(stage, wool);
    run(out, [gives('jet:hose_top', 'jet', amount, [0, 0.8, 0], [0, 0, 1])], 4);
    return Math.max(...out.puddles.all.map(({ z }) => z));
  };
  const [strong, weak] = [reach(0.9), reach(0.15)];
  assert.ok(strong > weak + 0.2, `${strong} and ${weak} m`);
});

test('puddles are where they were when a game is taken up again', () => {
  const [one, other] = [stand(), stand()];
  const out = new Outpour(one.stage, one.wool), again = new Outpour(other.stage, other.wool);
  out.puddles.pour(1, 0, 2, 0.4, 'coolant');
  again.puddles.stand(JSON.parse(JSON.stringify(out.puddles.keep())) as ReturnType<typeof out.puddles.keep>);
  assert.deepEqual(again.puddles.keep(), out.puddles.keep());
});

test('at its worst, with a geyser in the bay and a cloudburst before the door, it stays within its calls, triangles and screens, and holds no more than it began with', () => {
  const list = [gives('steam:rad_cap', 'steam', 1), gives('jet:hose_top', 'jet', 1), gives('smoke:oil', 'smoke', 1), gives('tail:black', 'smoke', 1), gives('drip:water_pump', 'drip', 1), gives('blow_2', 'smoke', 1), gives('spark_lead_2', 'spark', 1)];
  for (const [few, share] of [[false, 1], [true, 0.5]] as const) {
    const { stage, wool, hung } = stand();
    const out = new Outpour(stage, wool), rain = new Rain(stage, { edges: [{ from: [-20, 3, 7], to: [20, 3, 7], thick: 6 }] });
    out.few = rain.few = few;
    rain.much = 1;
    const arrays = hung.map((mesh) => mesh.geometry.getAttribute('position'));
    // As close as one stands to it.
    stage.camera.position.set(0, 1.6, 2);
    stage.camera.lookAt(0, 1.6, 0);
    stage.camera.updateMatrixWorld();
    let [worst, covers] = [0, 0];
    for (let t = 0; t < 12; t += STEP) {
      out.geyser(STEP, new Vector3(0, 0.8, 0), new Vector3(0, 1, 0), 1);
      out.hear(list, STEP);
      out.step(STEP);
      rain.view(stage.camera, STEP);
      worst = Math.max(worst, hung.reduce((sum, { visible, geometry }) => sum + (visible ? (geometry.index!.count / 3) * ((geometry as { instanceCount?: number }).instanceCount ?? 1) : 0), 0));
      covers = Math.max(covers, out.cotton.cloud.covers);
    }
    assert.ok(hung.length <= 25 * share, `${hung.length} calls`);
    assert.ok(worst < 40_000 * share, `${worst} triangles`);
    assert.ok(covers < 3 * share, `${covers} screens of cotton`);
    assert.deepEqual(hung.map((mesh) => mesh.geometry.getAttribute('position')), arrays);
  }
});
