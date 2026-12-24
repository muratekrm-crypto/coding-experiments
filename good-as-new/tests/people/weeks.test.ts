/** The echo over twenty days: how much of it there is, how much gets to you, and that nobody makes anything up. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { GameEvent } from '../../src/sim/index.ts';
import { SPOKEN } from '../../src/sim/people/thanks.ts';
import { TUNE } from '../../src/sim/people/tune.ts';
import { echoed, shareOf } from './echoes.ts';
import type { Kind } from './echoes.ts';

const LIVES = (['honest', 'patches', 'pads', 'tape'] as const satisfies readonly Kind[]).map((kind) => {
  const seen: { day: number; event: GameEvent }[] = [];
  let day = 0;
  /** Which of your jobs somebody is talking about. */
  let about = 0;
  /** What has been told at night, for every evening you closed. What is older than three mornings nobody serves with the tea. */
  const told: string[][] = [[]];
  const life = echoed(kind, 2, undefined, {
    tell(event, game) {
      if (event.type === 'day.began') day = event.number;
      if (event.type === 'line.said' && event.line === 'gossip.tells') told.at(-1)!.push(`${event.job} ${event.facts.story}`);
      if (event.type === 'echo.heard' && event.at === 'tea') assert.ok(told.slice(-TUNE.echo.within).flat().includes(`${event.job} ${event.story}`), 'Şeref has made something up');
      if (event.type === 'day.closed') told.push([]);
      if (event.type === 'echo.heard') about = event.job;
      if (event.type.startsWith('echo.')) seen.push({ day, event });
      if (event.type === 'line.said' && (event.line === 'arrive.heard' || event.line === 'street.seref')) {
        const { what } = event.facts;
        // It is about one of the cars you have had, and says no more about it than somebody knows.
        const { truth } = game.state.jobs.find(({ id }) => id === about)!;
        assert.ok(what === null || truth.some((one) => one.what === what && one.known.length > 0), 'somebody says what nobody has found');
      }
    },
  });
  return { kind, life, seen };
});

test('it is a street and not a mailbox', () => {
  for (const { kind, life, seen } of LIVES) {
    const thanks = seen.flatMap(({ day, event }) => (event.type === 'echo.thanks' ? [{ day, ...event }] : []));
    for (let day = 1; day <= life.things.length; day++) {
      const today = seen.filter((one) => one.day === day && one.event.type !== 'echo.answered');
      const silent = today.filter(({ event }) => event.type === 'echo.thanks' && event.how === 'passes').length;
      assert.ok(today.length <= TUNE.echo.day || (today.length === TUNE.echo.day + 1 && silent > 0), `${kind}: ${today.length} on day ${day}`);
      assert.ok(thanks.filter((one) => one.day === day && SPOKEN.includes(one.how)).length <= 1, `${kind}: day ${day}`);
      assert.ok(today.filter(({ event }) => event.type === 'echo.heard' && event.at === 'tea').length <= 1);
    }
    const teas = seen.flatMap(({ day, event }) => (event.type === 'echo.heard' && event.at === 'tea' ? [day] : []));
    assert.ok(teas.length > 3 && !teas.some((day) => Array.from({ length: TUNE.echo.mornings }, (_, i) => day + 1 + i).every((later) => teas.includes(later))), `${kind}: Şeref on ${teas.join(', ')}`);
    // The same person doesn't hoot twice in a week, and nobody hears twice in the same way of the same repair.
    for (const [i, one] of thanks.entries()) {
      const same = thanks.slice(i + 1).find((two) => two.day - one.day < TUNE.echo.alike && two.how === one.how
        && (SPOKEN.includes(one.how) ? two.part === one.part && two.action === one.action && two.say === one.say : one.how === 'hoots' && two.who === one.who));
      assert.equal(same, undefined, `${kind}: ${JSON.stringify([one, same])}`);
    }
    assert.ok(new Set(thanks.map(({ how }) => how)).size >= 4, `${kind}: always the same`);
  }
});

test('within three days you have heard of nearly every car', () => {
  const { all: share } = shareOf(LIVES.map(({ life }) => life));
  assert.ok(share > 0.85, `${share}`);
});

test('and none of it weighs much in a save', () => {
  for (const { life } of LIVES) assert.ok(JSON.stringify(life.played.own.game.state.echo).length < 4000);
});
