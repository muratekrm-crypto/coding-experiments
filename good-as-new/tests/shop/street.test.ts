/** What comes back from the street, by typing alone: whoever is thanked can nod, or own up, and everything the rules send can be read. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { GameEvent } from '../../src/sim/index.ts';
import { Shop } from '../../tools/shop/shop.ts';
import { PLAYS } from './causes.ts';
import { play } from './mechanic.ts';

interface Day { shop: Shop; heard: GameEvent[]; do(line: string): string }

/** One car has gone home in good order, and the next one stands here with the work agreed on. */
function working(seed: number, who = 'hayri'): Day {
  const { shop } = play(new Shop({ seed, cause: 'tappet_loose', who }), PLAYS['tappet_loose']!.well);
  const heard: GameEvent[] = [];
  const { game } = shop.bench;
  const { drain } = game;
  game.drain = () => { const all = drain(); heard.push(...all); return all; };
  shop.do('days 1');
  if (shop.bench.job === null) shop.do('next');
  shop.do('tell them the belt needs a new one, 40');
  for (let i = 0; i < 8 && shop.bench.job?.stage === 'haggle'; i++) shop.do('clap on theirs');
  return { shop, heard, do: (line) => shop.do(line) };
}

/** Of a few such days the first on which somebody has come over the street. */
function thanked(): Day & { told: string; who: string } {
  for (let seed = 1; seed < 30; seed++) {
    const day = working(seed);
    for (let hour = 0; hour < 9 && day.shop.bench.job !== null; hour++) {
      const told = day.do('wait 60 minutes');
      const { here } = day.shop.bench.game.state.echo;
      if (here !== null) return { ...day, told, who: day.shop.bench.person(here.who) };
    }
  }
  throw new Error('Nobody has come in thirty days');
}

test('somebody comes over to thank you, and you nod, or say what you did', () => {
  const nods = thanked();
  assert.match(nods.told, new RegExp(`${nods.who}.*\\(nod, or: that was me\\)\\n${nods.who}[^\\n]*: "`));
  const { job } = nods.shop.bench.game.state.echo.here!;
  assert.match(nods.do('nod'), /You nod/);
  assert.deepEqual([nods.shop.bench.game.state.echo.nodded, nods.shop.bench.game.state.echo.here], [[job], null]);

  const owns = thanked();
  assert.match(owns.do('that was me'), new RegExp(`You: "That was me."\\n${owns.who}[^\\n]*: "`));
  assert.ok(owns.heard.some((event) => event.type === 'line.said' && event.line === 'own.hears' && event.job === job), 'and there was nothing to own up to');
  assert.doesNotMatch(owns.do('nod'), /and go on working/, 'they have gone');
});

test('to somebody who stands here with their car you can say it as well, if you say what', () => {
  const { shop } = working(1);
  assert.match(shop.do('that was me'), /Point at a part/);
  // Some answer with a word, and Onur looks at his own hands.
  assert.match(shop.do('that was me, the belt'), /You point at the fan belt\.\nYou: "That was me\."\n(?!That takes|\[)[^\n]+\n/);
});

test('of whatever the street has for you nothing gets lost while the days go by', () => {
  let things = 0;
  for (const who of ['hayri', 'salih', 'fikret', 'onur', 'bayram', 'perihan']) {
    const day = working(3, who);
    for (let n = 0; n < 5; n++) {
      if (day.shop.bench.job !== null) day.do('send them home');
      day.heard.splice(0);
      const told = day.do('days 1');
      for (const event of day.heard) {
        if (event.type !== 'echo.thanks' && !(event.type === 'echo.heard' && event.at === 'tea')) continue;
        things++;
        assert.ok(told.includes(day.shop.bench.person(event.by)), `${JSON.stringify(event)} isn't in:\n${told}`);
      }
    }
  }
  assert.ok(things >= 6, `only ${things}`);
});

test('whoever writes everything down shows you the page', () => {
  const shop = new Shop({ seed: 2, cause: 'pump_bearing', who: 'hayri' });
  const page = shop.do('notes').split('keeps:\n')[1]!.split('\n').slice(0, -1);
  assert.ok(page.length >= 7 && page.every((line) => /^ {2}(Mon|Tue|Wed|Thu|Fri|Sat|Sun) \d+\.\d+\. /.test(line)), page.join('\n'));
  assert.doesNotMatch(new Shop({ seed: 2, cause: 'pump_bearing', who: 'fikret' }).do('notes'), /keeps:/);
});
