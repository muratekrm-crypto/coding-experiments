import assert from 'node:assert/strict';
import { test } from 'node:test';
import { air, EIGHTHS, EXHALE, judge } from './breath.ts';
import { FEEL } from './data/feel.ts';
import type { Rule } from './effects.ts';
import { Game } from './game.ts';
import { BEAT, bookWith, record, only, scene, shove, stepUntil } from './testing.ts';

const { bar } = FEEL.breath;

test('lungs: fill up, hold, let go on the long beat', () => {
  assert.equal(air(0), -1);
  assert.equal(air(EXHALE - 0.01), 1);
  assert.equal(air(EXHALE + 0.14), -1);
  for (let p = 0.01; p < EXHALE; p += 0.01) assert.ok(air(p) >= air(p - 0.01));
  for (let p = EXHALE + 0.01; p < 1; p += 0.01) assert.ok(air(p) <= air(p - 0.01));
});

test('the moment: best on the two beats of the exhale, good until they breathe in again, dull before it', () => {
  for (const late of [-0.02, 0, 0.05, 0.12]) assert.deepEqual(judge(EXHALE + late), { quality: 1, best: true });
  assert.deepEqual(judge(EXHALE + 0.155), { quality: 1, best: false });
  for (const late of [-0.03, 0, 0.03]) assert.deepEqual(judge(8 / EIGHTHS + late), { quality: 1, best: true });
  assert.deepEqual(judge(EXHALE + 0.3), { quality: 1, best: false });
  assert.equal(judge(0.04).quality, 1);
  assert.equal(judge(0.11).quality, 0);
  for (let p = 0.11; p < EXHALE - 0.07; p += 0.01) assert.equal(judge(p).quality, 0);
  // More time for whoever wants it, on both sides, also past the bar line.
  assert.equal(judge(0.09).quality < 0.5, true);
  assert.equal(judge(0.09, 1.5).quality, 1);
  assert.equal(judge(EXHALE - 0.07, 1.5).quality, 1);
});

/** A game in which the regulars count along. */
function counting(met: number[]): Game {
  const listen: Rule<{ type: 'listen' }> = { beat: (_e, _own, _w, _bus, beat) => void met.push(beat) };
  const book = bookWith({});
  const kind = { from: 'regular', key: 'x', n: 1, effect: { type: 'listen' } as never, rule: listen as Rule<never> };
  (book.effects as Map<string, unknown>).set('regular', [kind]);
  return Game.start(3, book);
}

test('one clock: the phase runs on without a jump, and each eighth is met once, whatever the steps', () => {
  const met: number[] = [];
  const game = counting(met);
  let place = 0;
  const steps = [1 / 60, 0.0037, 1 / 20, 1 / 144, 0.0499999, 1e-5, 1 / 30, 0.31, 1.7];
  for (let i = 0; i < 6000; i++) {
    const dt = steps[(i * 7 + (i >> 3)) % steps.length]!;
    game.step(dt);
    const now = game.breath.bar + game.breath.phase;
    assert.ok(Math.abs(now - place - dt / bar) < 1e-6, `jumped from ${place} to ${now}`);
    place = now;
  }
  assert.ok(met.length > 1000);
  assert.deepEqual(met, met.map((_, i) => (i + 1) % 9));
});

test('a step that ends right on an eighth has met it', () => {
  let exact = 0;
  for (let beat = 1; beat < 9; beat++) {
    const phase = beat / 9 - 1 / 32;
    if (phase + 1 / 32 === beat / 9) exact++;
    const met: number[] = [];
    const game = counting(met);
    game.tamper((s) => Object.assign(s.breath, { phase, rate: 1 }));
    game.step(1 / 32);
    game.step(1 / 100);
    assert.deepEqual(met, [beat]);
  }
  assert.ok(exact > 3);
});

test('a new tempo waits for the next half of the breath', () => {
  const game = scene({ parts: { 'mint-gum': 1 } });
  stepUntil(game, () => game.breath.phase > 0.1 && game.breath.phase < 0.2);
  assert.equal(game.breath.period, bar);
  game.tamper((s, w) => {
    s.bus.riders.push({ id: s.nextId++, kind: 'sleeper', people: 1, load: 1, fare: 1, season: false });
    w.touch();
  });
  const slow = bar / game.live().sheet.tempo;
  assert.ok(slow > bar * 1.03);
  stepUntil(game, () => game.breath.phase >= EXHALE - 0.02);
  assert.equal(game.breath.period, bar);
  stepUntil(game, () => game.breath.phase >= EXHALE);
  assert.ok(Math.abs(game.breath.period - slow * game.live().sheet.exhale) < 1e-9);
  stepUntil(game, () => game.breath.phase < 0.1);
  assert.ok(Math.abs(game.breath.period - slow) < 1e-9);
});

test('a sigh makes the next exhale long, and only that one', () => {
  const game = scene({ line: ['baker'] });
  shove(game, 0.3);
  const lengths: number[] = [];
  for (let i = 0; i < 2; i++) {
    stepUntil(game, () => game.breath.phase >= EXHALE);
    lengths.push(game.breath.period);
    stepUntil(game, () => game.breath.phase < 0.1);
  }
  assert.ok(lengths[0]! > bar * 1.5);
  assert.equal(lengths[1], bar);
});

test('two sighs at once are no longer than one', () => {
  const game = scene({ parts: { 'second-hand': 1 }, line: ['baker', 'baker', 'regular', 'regular'] });
  assert.equal(shove(game, EXHALE + 0.2).parties.length, 2);
  assert.equal(game.state.breath.sigh, scene().book.kinds.get('baker')!.effects!.map((e) => (e.type === 'sigh' ? e.longer : 0))[0]);
});

test('"everybody breathe out!": they do so at once, without a jump, once a trip', () => {
  const game = scene({ parts: { megaphone: 1 } });
  const events = record(game);
  stepUntil(game, () => game.breath.phase > 0.05 && game.breath.phase < 0.1);
  assert.equal(game.do({ type: 'use', part: 'megaphone' }), null);
  let before = game.breath.phase;
  const t = game.state.time;
  while (game.breath.phase < EXHALE) {
    game.step(1 / 120);
    assert.ok(game.breath.phase - before < 0.1);
    before = game.breath.phase;
  }
  assert.ok(game.state.time - t < FEEL.breath.shout + 1 / 100);
  assert.equal(game.breath.period, bar);
  assert.equal(only(events, 'cue').filter((e) => e.cue === 'shout' && e.from === 'megaphone').length, 1);
  // Too late while they breathe out already; and the second one is one too many.
  assert.equal(game.do({ type: 'use', part: 'megaphone' }), 'used-up');
  const other = scene({ parts: { megaphone: 1 } });
  stepUntil(other, () => other.breath.phase > BEAT);
  assert.equal(other.do({ type: 'use', part: 'megaphone' }), 'not-now');
  assert.equal(other.do({ type: 'use', part: 'tea' }), 'nothing-to-use');
  // Just before the beat it does not hold them up.
  stepUntil(other, () => other.breath.phase > 0.64 && other.breath.phase < 0.65);
  assert.equal(other.do({ type: 'use', part: 'megaphone' }), null);
  assert.equal(other.breath.period, bar);
});
