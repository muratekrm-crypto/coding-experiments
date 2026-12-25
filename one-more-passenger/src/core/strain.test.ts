import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BASE, FEEL } from './data/feel.ts';
import type { Game } from './game.ts';
import { play } from './play/player.ts';
import { SteadyHand } from './play/steady.ts';
import { REASONS, type Cause, type Reason, type StrainParts } from './state.ts';
import { doughScene, DT, FULL, GOOD, only, record, scene, shove, stepUntil } from './testing.ts';

const line = Array.from({ length: 6 }, () => 'regular');
const sum = (s: StrainParts): number =>
  s.crowd + s.breath + s.lean + Object.values(s.shock).reduce((a, b) => a + b, 0) + Object.values(s.acts).reduce((a, b) => a + b, 0);
/** A bus that screams, and why. */
const screaming = (game: Game): Cause => {
  stepUntil(game, () => game.bus.scream !== null);
  return game.bus.trip.cause as Cause;
};

test('strain rises with the crowd and with the breath, and shocks fade within a few seconds', () => {
  const strain = [0, 5, 10, 15].map((n) => scene({ aboard: { regular: n } }).strain());
  assert.ok(strain[0]! < 0.01 && strain[1]! > strain[0]! && strain[2]! > strain[1]! && strain[3]! > strain[2]!);
  assert.ok(strain[3]! < 1, 'as many as the bus is made for do not burst it');

  const game = scene({ aboard: { regular: 12 }, line });
  const { shock } = shove(game, FULL);
  const after = game.strainParts().shock['shove']!;
  assert.ok(Math.abs(after - shock) < 0.01);
  for (let i = 0; i < 2.5 / DT; i++) game.step(DT);
  assert.ok((game.strainParts().shock['shove'] ?? 0) < shock * 0.12);
});

test('leaning on the door strains the bus a little, while it lasts', () => {
  const game = scene({ aboard: { regular: 12 }, line });
  const calm = game.strainParts();
  game.do({ type: 'beginShove' });
  stepUntil(game, () => game.charge > 0.9);
  assert.ok(game.strainParts().lean > 0.03 && calm.lean === 0);
  game.do({ type: 'aim', opening: null });
  assert.equal(game.strainParts().lean, 0);
});

const SCREAM = BASE.scream;

test('at full strain it screams for a moment; pulling away saves it, but the last ones in fall out', () => {
  const game = scene({ aboard: { regular: 16 }, line });
  const events = record(game);
  screaming(game);
  const { people } = game.live();
  const last = game.bus.riders.slice(-3).map((p) => p.id);
  assert.equal(game.strain(), 1);
  assert.equal(only(events, 'scream')[0]!.seconds, SCREAM);
  const { worth } = game;
  assert.equal(game.do({ type: 'pullAway' }), null);
  const [spilled] = only(events, 'spilled');
  const [paid] = only(events, 'paid');
  const fell = spilled!.parties.length;
  assert.ok(fell >= people * 0.15 && fell <= people * 0.35);
  assert.ok(last.every((id) => spilled!.parties.some((p) => p.id === id)), 'the last ones in');
  assert.equal(paid!.receipt.saved, true);
  assert.equal(paid!.receipt.people, people - fell);
  assert.deepEqual(paid!.receipt, worth);
  assert.equal(game.bus.scream, null);
  assert.equal(game.state.stats.saves, 1);
  assert.equal(only(events, 'burst').length, 0);
});
test('otherwise it bursts: everybody is out, a share of the plain fares is left, and a patch that gives more room', () => {
  const game = scene({ aboard: { regular: 16 }, line });
  const events = record(game);
  const { room } = game.live().sheet;
  game.do({ type: 'beginShove' });
  screaming(game);
  const full = game.live();
  const t = game.state.time;
  stepUntil(game, () => game.bus.phase === 'burst');
  assert.ok(Math.abs(game.state.time - t - SCREAM) < 2 * DT);
  const [burst] = only(events, 'burst');
  assert.equal(burst!.people, full.people);
  assert.equal(burst!.coins, Math.floor(5 * full.people * BASE.salvage), 'nobody pays for the squeeze');
  assert.equal(game.state.money, burst!.coins);
  assert.equal(game.bus.riders.length, 0);
  assert.equal(game.bus.hand, null);
  assert.equal(game.do({ type: 'pullAway' }), 'not-now');
  stepUntil(game, () => game.bus.phase === 'board');
  assert.ok(Math.abs(game.live().sheet.room - room * (1 + FEEL.patch.room)) < 1e-9);
  assert.equal(game.state.stats.bursts, 1);
  assert.equal(game.state.stats.trips, 0);
});

test('a burst always leaves a coin, and there are new people to meet at the same stop', () => {
  const game = scene({ aboard: { regular: 17 }, line });
  game.tamper((s) => s.bus.riders.forEach((p) => (p.fare = 0)));
  stepUntil(game, () => game.bus.phase === 'burst');
  assert.equal(game.state.money, 1);
  stepUntil(game, () => game.bus.phase === 'recover');
  assert.equal(game.bus.trip.debut, 'student');
  assert.ok(game.state.met.includes('student'));
});

test('whoever bursts again and again is helped by the neighbours, and it still brings far less than a trip', () => {
  const game = scene({ line });
  const coins: number[] = [];
  game.events.on('burst', (e) => coins.push(e.coins));
  /** So full, whatever the patches add. */
  const fill = (share: number): number => {
    stepUntil(game, () => game.bus.phase === 'board');
    game.tamper((s, w) => {
      s.bus.riders = Array.from({ length: Math.round(share * w.live(s.bus).sheet.room) }, () => ({ id: s.nextId++, kind: 'regular', people: 1, load: 1, fare: 1, season: false }));
      w.touch();
    });
    return game.worth.total;
  };
  for (let i = 0; i < 8; i++) {
    fill(1.13);
    stepUntil(game, () => game.bus.phase === 'burst');
  }
  assert.ok(coins.every((c, i) => c >= (coins[i - 1] ?? 0)) && coins[4]! > 2 * coins[0]!);
  const good = fill(0.97);
  assert.ok(good > 1.6 * coins.at(-1)!, `${coins.join()} against ${good}`);
  shove(game);
  assert.equal(game.do({ type: 'pullAway' }), null);
  fill(1.13);
  stepUntil(game, () => game.bus.phase === 'burst');
  assert.ok(coins.at(-1)! < 1.3 * coins[0]!, 'after a good trip they go home');
});

test('at most five patches fit on one body', () => {
  const game = scene({ line });
  const patched: boolean[] = [];
  game.events.on('burst', (e) => patched.push(e.patched));
  play(game, new SteadyHand(1, { nerve: 9, startled: 9 }), { until: () => patched.length === 7, most: 600 });
  assert.deepEqual(patched, [true, true, true, true, true, false, false]);
  assert.equal(game.bus.patches, FEEL.patch.most);
});

test('every burst has a reason, and it is the right one', () => {
  const reason: Record<Reason, () => Cause> = {
    full: () => screaming(scene({ aboard: { regular: 17 }, line })),
    inhale: () => {
      const game = scene({ aboard: { regular: 13 }, line });
      shove(game, FULL);
      return screaming(game);
    },
    // The one before was good too, but it had not faded yet.
    hurry: () => {
      const game = scene({ aboard: { regular: 14 }, line });
      stepUntil(game, () => game.breath.phase > GOOD - 0.05 && game.breath.phase < GOOD);
      game.tamper((s) => (s.bus.shock['shove'] = 0.2));
      game.do({ type: 'beginShove' });
      game.do({ type: 'endShove' });
      return screaming(game);
    },
    lean: () => {
      const game = scene({ aboard: { regular: 15 }, line });
      // It holds, but not for ever: only a long hold is told as one.
      game.tamper((s) => (s.bus.riders[0]!.load = 1.5));
      game.do({ type: 'beginShove' });
      game.tamper((s) => (s.bus.hand!.held = 3));
      return screaming(game);
    },
    jolt: () => {
      const game = scene({ aboard: { regular: 14, hiccupper: 1 }, line });
      game.tamper((s) => (s.bus.riders[0]!.load = 1.2));
      return screaming(game);
    },
    // Act II: fifteen would fit, but not with all that air.
    air: () => screaming(doughScene({ aboard: { regular: 14 }, line, pockets: [{ x: 0.3, y: 0.5, share: 0.08 }, { x: 0.7, y: 0.5, share: 0.08 }] })),
  };
  for (const r of REASONS) assert.equal(reason[r]().reason, r);
  assert.equal(reason.jolt().tip, 'hiccupper');
  assert.equal(reason.air().tip, 'dough');
  // An ordinary hold is not what the driver complains of: it was too full.
  const quick = scene({ aboard: { regular: 15 }, line });
  quick.tamper((s) => (s.bus.riders[0]!.load = 1.5));
  quick.do({ type: 'beginShove' });
  assert.equal(screaming(quick).reason, 'full');
});

test('the last straw gets the blame, even if it is not the largest', () => {
  const game = scene({ aboard: { regular: 13, hiccupper: 1 } });
  let blame: Cause | undefined;
  game.events.on('scream', (e) => (blame = e.cause));
  for (let i = 0; i < 12 / DT && !blame; i++) {
    // Something keeps shaking the bus, but never quite enough.
    game.tamper((s) => (s.bus.shock['shove'] = 0.15));
    game.step(DT);
  }
  assert.ok(blame && blame.strain.shock['shove']! > blame.strain.shock['hiccupper']!);
  assert.deepEqual([blame.tip, blame.reason], ['hiccupper', 'jolt']);
});

test('no hidden dice: whenever it screams, the parts of the strain add up to at least 1', () => {
  let screams = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const game = scene({ parts: { weld: seed, 'second-hand': 1, 'wide-door': 1, sill: 1 }, met: ['regular', 'student', 'auntie', 'wrestler', 'hiccupper', 'balloons'], line });
    game.events.on('scream', ({ cause }) => {
      screams++;
      assert.ok(sum(cause.strain) >= 1 && sum(cause.strain) < 2.5, `${sum(cause.strain)}`);
      assert.ok(cause.tip === 'breath' || cause.tip === 'lean' || cause.strain.shock[cause.tip]! > 0);
      if (cause.reason === 'inhale') assert.equal(cause.shove!.grade, 'dull');
      if (cause.reason === 'hurry') assert.ok(cause.shove!.before > cause.shove!.shock);
    });
    play(game, new SteadyHand(seed, { nerve: 9, uneven: 0.4, easy: 9, startled: seed % 2 ? 9 : 0.3 }), { most: 400 });
  }
  assert.ok(screams > 60);
});
