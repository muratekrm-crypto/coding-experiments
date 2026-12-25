import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Rng } from '../engine/rng.ts';
import { REFUSALS, type Command } from './commands.ts';
import type { GameEvent } from './events.ts';
import { Game, WHOLE } from './game.ts';
import { TRICK } from './data/act3.ts';
import { faults } from './save/faults.ts';
import { cityScene, crowded, headcount, record } from './testing.ts';
import { DISTRICTS } from './data/act4.ts';
import { peopleIn } from './acts/cityrules.ts';

TRICK.on = true;

/** Any command at any time, sensible or not. */
function anything(r: Rng, game: Game): Command {
  const { bus, wall } = game;
  const openings = [...game.live().openings, 'chimney', '__proto__'];
  const place = (): number => r.pick([r.next(), r.next(), 0, 1, -0.1, 1.5, NaN]);
  const people = [undefined, ...bus.queue.map((p) => p.id), -1, 0.5, NaN];
  const forms: [number, () => object][] = [
    [12, () => ({ type: 'beginShove' })],
    [3, () => ({ type: 'beginShove', person: r.pick(people), opening: r.pick([undefined, ...openings]) })],
    [12, () => ({ type: 'endShove' })],
    [1, () => ({ type: 'aim', opening: r.pick([null, ...openings]) })],
    [0.5, () => ({ type: 'pullAway' })],
    [1, () => ({ type: 'buy', part: r.pick([...wall.offers.map((o) => o.part.id), ...WHOLE.parts.keys(), 'constructor']) })],
    [0.5, () => ({ type: 'use', part: r.pick(['megaphone', 'tea', 'hasOwnProperty', 'tube', bus.trip.mood ?? '']) })],
    [0.3, () => ({ type: 'rush' })],
    [0.1, () => ({ type: 'assist', window: r.pick([1, 1.5, 2, 0, NaN, 9]) })],
    [0.2, () => ({ type: r.pick(['toString', '']) })],
    [10, () => ({ type: 'knead', x: place(), y: place(), force: r.pick([undefined, 1, 1, 0.5, 0, 3]) })],
    [3, () => ({ type: 'lift' })],
    [game.inside ? 0.6 : 0.05, () => ({ type: 'dive', to: r.pick([0, 1, 1, 2, 2, -1, 0.5, NaN, 3]) })],
    [game.inside?.roof ? 0.6 : 0.05, () => ({ type: 'hoist', parcel: r.pick([...(game.inside?.roof?.pile ?? []), ...game.state.bus.riders.slice(0, 3).map((p) => p.id), -1, NaN]) })],
    [game.city ? 0 : 0.3, () => ({ type: 'here' })],
    [game.city ? 0 : 0.1, () => ({ type: 'away', seconds: r.pick([0, 299, 300, 4000, 1e9, -1, NaN, Infinity]) })],
    [0.3, () => ({ type: 'place', vent: r.pick([0, 1, 3, -1, 0.5]), x: place() })],
    [game.city ? 6 : 0.05, () => ({ type: 'stamp', u: place(), v: place() })],
    [game.city ? 6 : 0.05, () => ({ type: 'fold' })],
    [game.city ? 0.3 : 0.05, () => ({ type: 'go', district: r.pick([...DISTRICTS.map((d) => d.id), 'atlantis', '__proto__']) })],
  ];
  return r.weighted(forms, ([n]) => n)[1]() as Command;
}

const written = (game: Game): string => JSON.stringify({ ...game.state, album: null });

test('160,000 steps of random commands through four acts: never an impossible state, and what was reached stays reached', () => {
  let steps = 0;
  const seen = new Set<string>();
  for (let round = 0; round < 40; round++) {
    const r = new Rng(round);
    // Ten in the city: each in another district, most of which is in already.
    const home = DISTRICTS[round - 30];
    const game = home
      ? cityScene({ at: home.id, aboard: peopleIn(home) - 3000 - 1500 * (39 - round), seed: round, money: 1e7 * round, parts: round % 2 ? { crane: 1, 'wrecking-ball': 1, 'air-bag': 1, 'tow-rope': 1 } : { windmill: 1, 'soap-bucket': 1, confetti: 1 } })
      : Game.start(round, WHOLE);
    // Random hands get little in. So in every third one the apprentices are nearly tired, or nobody would ever see them jam.
    if (home && round % 3 === 0) game.tamper((s) => void ((s.layers.city as { clean: number }).clean = 4));
    const events = record(game);
    // Ten games in Act I, the last of them near its end; ten that begin Act II with the next trip and see more and more of it; ten in Act III; and ten in the city.
    const late = (round % 20) - 10;
    const deep = round >= 20;
    if (!home) game.tamper((s) => {
      [s.money, s.best] = late < 0 ? [round * 5000, 9 + round * 9] : [late * 400_000, 100 + late * 180];
      if (deep) [s.money, s.best] = [(late + 10) * 9e6, 2000 + (late + 10) * 2600];
      else if (late >= 0) s.parts = { weld: 10 + late * 2, vent: 1 + (late % 3), pin: 1, crew: 1 + (late % 4), cord: 1, foghorn: 1, ballroom: 1, siphon: 1, cork: 1, ...(late % 2 && { piston: 1, 'safety-pin': 1 }) };
    });
    let { best } = game.state;
    let met = 0;
    let news = 0;
    let earned = 0;
    let overdue = 0;
    let goal = 0;
    let { act } = game.state;
    let phase = game.state.breath.bar + game.state.breath.phase;
    for (let i = 0; i < 4000; i++, steps++) {
      // Once in each game in the belly nobody does anything for half a minute.
      const quiet = !home && !deep && late >= 0 && i >= 1000 && i < 1600;
      if (!quiet && r.chance(0.3)) {
        const c = anything(r, game);
        const { money } = game.state;
        // The album remembers what one was refused. Writing all of it down is most of the work: every third time will do.
        const before = i % 3 === 0 ? written(game) : null;
        const no = game.do(c);
        assert.ok(no === null || (REFUSALS.includes(no) && (before === null || written(game) === before)), `${JSON.stringify(c)}: ${no}`);
        // In the city a shove can be the last one of a giant, and that is paid at once.
        if (c.type === 'endShove' && game.city) assert.ok(game.state.money >= money);
        else if (c.type !== 'buy' && c.type !== 'pullAway' && c.type !== 'away') assert.equal(game.state.money, money);
      }
      game.step(quiet ? 0.05 : r.pick([1 / 60, 1 / 30, 1 / 144, 0.05]));
      const { state } = game;
      game.tamper((_s, w) => {
        const wrong = faults(w);
        assert.deepEqual(wrong, [], `round ${round}, step ${i}: ${wrong.join()}`);
      });
      assert.equal(headcount(game), crowded(game), `round ${round}, step ${i}`);
      assert.ok(state.best >= best && state.met.length >= met && state.news.length >= news && state.stats.earned >= earned);
      const now = state.breath.bar + state.breath.phase;
      assert.ok(now > phase && now - phase < 0.3);
      // With a new act there are new goals.
      if (state.act !== act) [act, goal] = [state.act, 0];
      const next = game.goal?.milestone.at ?? Infinity;
      assert.ok(next >= goal);
      overdue = game.strain() >= 1 && game.bus.scream === null && game.bus.phase === 'board' ? overdue + 1 : 0;
      assert.ok(overdue < 2, 'full strain screams at once');
      [best, met, news, earned, goal, phase] = [state.best, state.met.length, state.news.length, state.stats.earned, next, now];
    }
    for (const e of events) seen.add(e.type);
  }
  assert.equal(steps, 160_000);
  const everything: GameEvent['type'][] = [
    'took', 'aimed', 'putBack', 'shoved', 'joined', 'walkedOn', 'cue', 'scream', 'spilled', 'rescued', 'burst', 'phase', 'paid', 'stop', 'hung', 'bought', 'record',
    'milestone', 'news', 'save', 'mood', 'antic', 'moodOver',
    'act', 'gifts', 'air', 'merged', 'pfft', 'aired', 'crew', 'piston', 'pinned', 'plugged', 'scrum', 'placed', 'flick', 'mustered', 'waltz', 'relief', 'sack',
    'calls', 'dived', 'folding', 'folded', 'shaken', 'guide',
    'district', 'emptied', 'planned', 'swallowed', 'packed', 'jam', 'unjammed', 'gesture', 'stamped', 'spatOut', 'walkedBack', 'ending', 'stamp',
  ];
  assert.deepEqual(everything.filter((type) => !seen.has(type)), [], 'all of it has happened');
});
