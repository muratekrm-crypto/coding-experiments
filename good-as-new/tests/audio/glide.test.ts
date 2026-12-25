/** Levels go where they are told to, without a step, and then the browser has nothing more to do. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Glides } from '../../src/audio/glide.ts';
import type { Param } from '../../src/audio/glide.ts';

/** As the specification of Web Audio describes it, as far as it is used. */
class Timeline implements Param {
  value = 1;
  readonly events: { kind: 'set' | 'line'; at: number; to: number }[] = [];

  #add(kind: 'set' | 'line', to: number, at: number): AudioParam {
    let i = this.events.length;
    while (i > 0 && this.events[i - 1]!.at > at) i--;
    this.events.splice(i, 0, { kind, at, to });
    return this as unknown as AudioParam;
  }

  setValueAtTime(to: number, at: number): AudioParam { return this.#add('set', to, at); }
  linearRampToValueAtTime(to: number, at: number): AudioParam { return this.#add('line', to, at); }

  cancelScheduledValues(from: number): AudioParam {
    this.events.splice(this.events.findIndex(({ at }) => at >= from) >>> 0);
    return this as unknown as AudioParam;
  }

  at(time: number): number {
    let [value, since] = [this.value, -Infinity];
    for (const { kind, at, to } of this.events) {
      if (at > time) return kind === 'line' ? value + (to - value) * ((time - since) / (at - since)) : value;
      [value, since] = [to, at];
    }
    return value;
  }
}

test('however often a level is told where to go, it gets there without a step', () => {
  let seed = 3;
  const random = (): number => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (let round = 0; round < 25; round++) {
    const [glides, param] = [new Glides(), new Timeline()];
    let now = 1;
    let before = param.at(now);
    let to = 1;
    let end = 0;
    let last = 0;
    for (let k = 0; k < 60; k++) {
      to = random() < 0.1 ? 0 : random();
      const seconds = random() < 0.2 ? 0.12 : 0.03;
      glides.to(param, to, now, seconds);
      end = Math.max(end + 0.004, now + seconds);
      last = Math.max(last, end - now);
      for (const until = now + (random() < 0.1 ? 3 : 0.005 + 0.03 * random()); now < until; now += 0.001) {
        const value = param.at(now);
        assert.ok(Math.abs(value - before) < 0.26, `round ${round}: from ${before} to ${value} within a millisecond`);
        before = value;
      }
      if (now > end) assert.ok(Math.abs(param.at(now) - to) <= 0.002 * to + 1e-12, `${param.at(now)} instead of ${to}`);
    }
    assert.ok(last < 0.14, `it falls behind by ${last.toFixed(3)} s`);
  }
});

test('at once means at once, and what nobody hears is not even said', () => {
  const [glides, param] = [new Glides(), new Timeline()];
  glides.to(param, 0.2, 5, 0.12);
  glides.to(param, 0.7, 5.01, 0);
  assert.equal(param.at(5.01), 0.7);
  assert.equal(param.at(6), 0.7);
  const { length } = param.events;
  glides.to(param, 0.7001, 6, 0.03);
  glides.to(param, 0.7, 7, 0.03);
  assert.equal(param.events.length, length);
  glides.to(param, 0, 8, 0.03);
  assert.equal(param.at(9), 0);
});
