/** What is in a bottle, without a hand: there is as much of it whichever way it is held, and it stands level. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import { Level } from '../../../src/hands/verbs/feel/level.ts';

const INSIDE = [[0, 0], [0.03, 0], [0.03, 0.2], [0, 0.2]] as const;

/** Litres in what is drawn: the sum over all its triangles, seen from one point. */
function litres(level: Level): number {
  const { geometry } = level.mesh;
  const at = geometry.getAttribute('position');
  const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
  let sum = 0;
  for (let i = 0; i < geometry.drawRange.count; i += 3) {
    [a, b, c].forEach((one, k) => one.fromBufferAttribute(at, i + k));
    sum += a.dot(b.cross(c)) / 6;
  }
  return Math.abs(sum) * 1000;
}
const up = (degrees: number): Vector3 => new Vector3(Math.sin((degrees * Math.PI) / 180), Math.cos((degrees * Math.PI) / 180), 0);

test('a tipped bottle holds as much as an upright one', () => {
  const level = new Level(INSIDE, null as never, { full: 1, share: 0.5 });
  level.show(0, new Vector3(), up(0));
  const upright = litres(level);
  assert.ok(Math.abs(upright - 0.5 * Math.PI * 0.03 ** 2 * 0.2 * 1000) < 0.02 * 0.56, `half a bottle is ${upright.toFixed(3)} l`);
  for (const degrees of [25, 60, 90, 120]) {
    level.show(0, new Vector3(), up(degrees));
    assert.ok(Math.abs(litres(level) / upright - 1) < 0.08, `at ${degrees}° it is ${litres(level).toFixed(3)} l instead of ${upright.toFixed(3)}`);
  }
});

test('the further it is tipped, the sooner it comes to the lip, and an emptier one later', () => {
  const lip = new Vector3(0, 0.2, 0);
  const comes = (share: number): number => {
    const level = new Level(INSIDE, null as never, { full: 1, share });
    for (let degrees = 0; degrees < 180; degrees++) if (level.high(up(degrees)) > lip.dot(up(degrees))) return degrees;
    return 180;
  };
  const [full, half, last] = [comes(0.9), comes(0.5), comes(0.1)];
  assert.ok(full < half && half < last, `${full}°, ${half}°, ${last}°`);
});
