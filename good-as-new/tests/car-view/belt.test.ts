/** The belt follows its pulleys at every moment of a turn, and lies there like rubber when nothing holds it. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Matrix4, Vector3 } from 'three';
import type { BufferAttribute, Mesh, Object3D } from 'three';
import type { Pulley } from '../../src/world/car/belt.ts';
import { signals } from '../../src/sim/index.ts';
import type { CarRun } from '../../src/sim/index.ts';
import { bring, hotIdle } from '../../tools/sim/lab.ts';
import { frame, look } from './lab.ts';

const seen = look();
const { root } = seen.view;
const belt = root.getObjectByName('belt') as Mesh;
const slot = root.getObjectByName('slot:belt') as Object3D;
const { pulleys } = slot.userData as { pulleys: Pulley[] };
const nodes = pulleys.map(({ slot: name }) => root.getObjectByName(({ water_pump: 'pump_pulley', alternator: 'alternator_pulley' } as Record<string, string>)[name] ?? name) as Object3D);
/** The cut of the Keklik's belt: how far outward its edges lie, and how deep. */
const [OUT, DEEP] = [[-0.0053, 0.0032, 0.0052], [0.004, 0.0071, 0.0068]] as const;
const HALF = 0.0005;

/** Every line along the belt from ring to ring: where it begins, and its middle, where it cuts the most. */
function* points(): Generator<Vector3> {
  const position = belt.geometry.getAttribute('position') as BufferAttribute;
  const index = belt.geometry.index as BufferAttribute;
  const [mat, uv] = [belt.geometry.getAttribute('mat'), belt.geometry.getAttribute('uv')];
  const rubber = mat.getX(0);
  for (let c = 0; c < index.count; c++) {
    const [i, j] = [index.getX(c), index.getX(c - (c % 3) + ((c + 1) % 3))];
    if (mat.getX(i) !== rubber || uv.getX(i) !== uv.getX(j)) continue;
    const [a, b] = [new Vector3().fromBufferAttribute(position, i), new Vector3().fromBufferAttribute(position, j)];
    yield a;
    yield b.add(a).divideScalar(2);
  }
}

/** How far the pulleys reach in a direction, and which of them does. */
function reach(angle: number, middles: readonly Vector3[]): { far: number; on: number } {
  let [far, on] = [-Infinity, 0];
  for (let i = 0; i < pulleys.length; i++) {
    const one = (middles[i] as Vector3).x * Math.cos(angle) + (middles[i] as Vector3).y * Math.sin(angle) + (pulleys[i] as Pulley).r;
    if (one > far) [far, on] = [one, i];
  }
  return { far, on };
}

/** Outward from a string pulled tight round all pulleys, and in which direction. */
function outward(at: Vector3, middles: readonly Vector3[]): { away: number; angle: number } {
  let best = { away: -Infinity, angle: 0 };
  // Such a string is their hull, so what is outside of it is so in one direction, and what is inside is nearest to it in one.
  const look = (from: number, to: number, step: number) => {
    for (let angle = from; angle < to; angle += step) {
      const away = at.x * Math.cos(angle) + at.y * Math.sin(angle) - reach(angle, middles).far;
      if (away > best.away) best = { away, angle };
    }
  };
  look(0, 2 * Math.PI, 0.2);
  look(best.angle - 0.2, best.angle + 0.2, 0.02);
  look(best.angle - 0.02, best.angle + 0.02, 0.002);
  return best;
}

const nearest = (all: readonly number[], x: number) => Math.min(...all.map((one) => Math.abs(one - x)));

/** The worst place of the belt over so many moments. `grooves` looks only at what lies on a pulley, as that pulley sees it. */
function worst(run: CarRun, moments: number, grooves: boolean): number {
  let most = 0;
  const [at, into] = [new Vector3(), new Matrix4()];
  seen.view.sync(run.car);
  frame(seen, run, 0);
  for (let k = 0; k < moments; k++) {
    // No whole part of a turn, so in the end every ring has been everywhere.
    frame(seen, run, 1 / 60);
    into.copy(slot.matrixWorld).invert();
    const middles = nodes.map((node) => new Vector3().setFromMatrixPosition(node.matrixWorld).applyMatrix4(into));
    const back = nodes.map((node) => new Matrix4().copy(node.matrixWorld).invert().multiply(slot.matrixWorld));
    for (const point of points()) {
      const { away, angle } = outward(point, middles);
      if (!grooves) {
        most = Math.max(most, nearest(OUT, away), nearest(DEEP, Math.abs(point.z)));
        continue;
      }
      const { on } = reach(angle, middles);
      // Clear of the ends, where it begins to leave the pulley.
      if ([-0.25, 0.25].some((more) => reach(angle + more, middles).on !== on)) continue;
      at.copy(point).applyMatrix4(back[on] as Matrix4);
      most = Math.max(most, nearest(OUT, Math.hypot(at.x, at.y) - (pulleys[on] as Pulley).r), nearest(DEEP, Math.abs(at.z)));
    }
  }
  return most;
}

test('no corner of a sound belt is half a millimetre off its way round the pulleys, at any moment', () => {
  const most = worst(hotIdle(bring(null, 3)), 24, false);
  assert.ok(most < HALF, `${(most * 1000).toFixed(2)} mm`);
});

test('a belt sits in the groove of a pulley that wobbles, and of one that it slips on', () => {
  for (const cause of ['alt_bearing', 'pump_bearing', 'belt_slack']) {
    const run = hotIdle(bring(cause, 3));
    const most = worst(run, 8, true);
    assert.ok(most < HALF, `${cause}: ${(most * 1000).toFixed(2)} mm`);
    assert.ok(signals(run).rpm > 300, `${cause} doesn't run`);
  }
});

test('off the car it is as round as rubber', () => {
  seen.view.take('belt');
  const position = belt.geometry.getAttribute('position') as BufferAttribute;
  const normal = belt.geometry.getAttribute('normal') as BufferAttribute;
  const index = belt.geometry.index as BufferAttribute;
  const mat = belt.geometry.getAttribute('mat');
  let [longest, bend] = [0, 0];
  for (let c = 0; c < index.count; c += 3) {
    if (mat.getX(index.getX(c)) !== mat.getX(0)) continue;
    const [a, b, d] = [0, 1, 2].map((k) => new Vector3().fromBufferAttribute(position, index.getX(c + k))) as [Vector3, Vector3, Vector3];
    const flat = b.clone().sub(a).cross(d.clone().sub(a));
    if (flat.length() < 1e-9) continue;
    longest = Math.max(longest, a.distanceTo(b), b.distanceTo(d));
    for (let k = 0; k < 3; k++) bend = Math.max(bend, flat.angleTo(new Vector3().fromBufferAttribute(normal, index.getX(c + k))));
  }
  assert.ok(longest < 0.017, `a side of ${(longest * 1000).toFixed(1)} mm`);
  assert.ok(bend < 0.45, `a corner of ${((bend * 180) / Math.PI).toFixed(0)} degrees`);
  seen.view.put('belt', seen.view.part('belt') as Object3D);
});
