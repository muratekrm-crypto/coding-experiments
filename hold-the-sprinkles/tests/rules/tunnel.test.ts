// The ride down a tube: where the rider is in the pipe at every moment (src/render/tunnel.ts pipePose). The picture
// itself is looked at in the browser (tests/e2e/ride.spec.ts, comfort.spec.ts); here is what it rests on.

import { describe, expect, it } from 'vitest';
import { TRAVEL } from '../../src/content/travel.ts';
import { PIPE, PIPE_LENGTH, newPipePose, pipePose } from '../../src/render/tunnel.ts';

const SECS = TRAVEL.tubeTicks / 60;
const N = 2000;
const poses = (side = 1) => Array.from({ length: N + 1 }, (_, i) => ({ t: i / N, ...pipePose(i / N, side, newPipePose()) }));

describe('the ride down a tube', () => {
  it('goes one way only, without a jump: up to the mouth, through the pipe and out', () => {
    const all = poses();
    for (let i = 1; i <= N; i++) {
      const way = all[i].at - all[i - 1].at;
      expect(way, `at ${all[i].t}`).toBeGreaterThan(0);
      // what the pose says of its speed is what it does (the two agree to a hundredth but where the speed itself turns)
      const said = 0.5 * (all[i].speed + all[i - 1].speed) * (SECS / N);
      expect(Math.abs(way - said), `at ${all[i].t}`).toBeLessThan(0.02 * said + 1e-3);
    }
    expect(all[0].at).toBeLessThan(-30);
    expect(all[N].at).toBeGreaterThan(PIPE_LENGTH);
  });

  it('is in the pipe well before half way and out of it at the end, with time left to look round', () => {
    const inAt = poses().find((p) => p.at >= 0)!.t;
    const outAt = poses().find((p) => p.at >= PIPE_LENGTH)!.t;
    expect(inAt).toBeGreaterThan(0.1);
    expect(inAt).toBeLessThan(0.3);
    expect(outAt).toBeGreaterThan(0.85);
    expect(outAt).toBeLessThan(1);
  });

  it('cannot see the far mouth at half way, when the place behind it changes: the bend is in the way', () => {
    for (const side of [1, -1]) {
      const p = pipePose(0.5, side, newPipePose());
      const far = PIPE_LENGTH - p.at;
      // Drawn with the bend it has where the rider is, the pipe's middle is k z^2 / 2 aside at z metres ahead. A sight
      // line from its middle that just clears the inner wall goes farthest: it touches the wall at a slope of
      // sqrt(2 k r), and meets the outer wall at z = (1 + sqrt(2)) sqrt(2 r / k).
      const k = Math.hypot(p.right, p.up);
      expect((1 + Math.SQRT2) * Math.sqrt((2 * PIPE.bore) / k)).toBeLessThan(far);
      expect(Math.sign(p.right)).toBe(side);
    }
  });

  it('is all but straight at both mouths, and bends down first, then to its side, then up', () => {
    const all = poses();
    // (a tenth of its tightest bend: a hand's width aside, eight metres in)
    const tightest = Math.max(...all.map((p) => Math.hypot(p.right, p.up)));
    for (const p of all) if (p.at < 0 || p.at > PIPE_LENGTH - 1) expect(Math.hypot(p.right, p.up)).toBeLessThan(0.1 * tightest);
    const down = all.find((p) => p.up < -0.01)!.t;
    const aside = all.find((p) => p.right > 0.03)!.t;
    const up = all.find((p) => p.up > 0.01)!.t;
    expect(down).toBeLessThan(aside);
    expect(aside).toBeLessThan(up);
  });
});
