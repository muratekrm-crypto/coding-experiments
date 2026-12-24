/** Checks 4 and 5: how a story gets about, how you live one down, and what an insult costs. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { comes, street, trust } from '../../src/sim/index.ts';
import type { GameEvent, PersonId } from '../../src/sim/index.ts';
import { TUNE } from '../../src/sim/people/tune.ts';
import type { StoryKind } from '../../src/sim/people/types.ts';
import { live } from './life.ts';
import type { Mechanic } from './life.ts';
import { MECHANICS, month } from './mechanics.ts';
import { at, comeIn, FAULTS, giveBack, jobOn, nights, shop } from './shop.ts';
import type { Shop } from './shop.ts';

/** Tape on a lead, and "good as new". */
function lie(own: Shop, who: PersonId): void {
  const car = comeIn(own, who, 'lead_cracked');
  const { id } = jobOn(own.game, car);
  const slot = FAULTS['lead_cracked']!.slot(at(own, car));
  own.do({ type: 'job.claim', job: id, slot, action: 'replace', price: 30 });
  if (jobOn(own.game, car).stage === 'haggle') own.do({ type: 'job.shake', job: id, move: 'clap', on: 'theirs' });
  own.do({ type: 'job.near', job: id, who, here: false });
  FAULTS['lead_cracked']!.botch(at(own, car), slot);
  giveBack(own, id, 'new');
}

const know = ({ game: { state } }: Shop): PersonId[] =>
  Object.keys(state.people).filter((id) => state.people[id]!.heard.some(({ story }) => state.talk.stories.some((one) => one.id === story && one.kind === 'lie')));

test('one lie to Fikret is known to nine others in three days, and to Hayri never', () => {
  const own = shop(1);
  lie(own, 'fikret');
  assert.deepEqual(know(own), []);
  // He looks at it the next morning.
  nights(own, 1);
  assert.deepEqual(know(own), ['fikret']);
  nights(own, 3);
  assert.equal(know(own).filter((id) => id !== 'fikret').length, 9, know(own).join(', '));

  const everybody = new Set(know(own));
  for (let day = 0; day < 20; day++) {
    nights(own, 1);
    for (const id of know(own)) everybody.add(id);
  }
  assert.ok(everybody.size > 12 && !everybody.has('hayri'), [...everybody].join(', '));
  assert.deepEqual(know(own), [], 'they still talk about it after three weeks');
});

test('a story loses its details on the way, and weighs less with every mouth', () => {
  const own = shop(1);
  lie(own, 'fikret');
  nights(own, 5);
  const { people } = own.game.state;
  const detail = (id: PersonId) => people[id]!.heard[0]!.detail;
  assert.ok(detail('fikret') === 1 && detail('seref') < 1 && detail('vahit') < detail('seref') && detail('sabri') < detail('vahit'));
  const lost = (id: PersonId) => 1 - trust(own.game.state, own.game.content, id).word / people[id]!.word;
  assert.ok(lost('seref') > lost('sabri') && lost('sabri') > 0);
  assert.equal(lost('hayri'), 0);
});

test('nobody says what is not so: a lie nobody has found is known to nobody', () => {
  const own = shop(3);
  lie(own, 'hayri');
  nights(own, 10);
  assert.ok(jobOn(own.game, 'hayris').truth.some(({ what, known }) => what === 'patch' && known.length === 0));
  assert.deepEqual(know(own), []);
});

test('to deny it is a story of its own: told first, whole, and remembered longer than the lie', () => {
  const own = shop(1);
  lie(own, 'fikret');
  nights(own, 1);
  const { id, paid } = jobOn(own.game, 'fikrets');
  const { state, content } = own.game;
  own.do({ type: 'job.open', car: 'fikrets' });
  const has = (who: PersonId, kind: StoryKind) => state.people[who]!.heard.find(({ story }) => state.talk.stories.some((one) => one.id === story && one.kind === kind));
  const about = (event: GameEvent) => (event.type === 'line.said' && event.line === 'gossip.tells' && event.facts.story === 'denied' ? [event.facts] : []);
  own.do({ type: 'job.amends', job: id, how: 'deny' });
  own.do({ type: 'job.amends', job: id, how: 'deny' });
  assert.equal(state.talk.stories.filter(({ kind }) => kind === 'denied').length, 1, 'said twice, told once');
  nights(own, 3);
  const told = own.heard.flatMap(about);
  assert.ok(told.length > 5 && told.every(({ part, price, whom }) => part === 'lead' && price === paid && whom === 'fikret'), JSON.stringify(told));
  assert.ok(has('seref', 'denied')!.detail > has('seref', 'lie')!.detail);
  // Whoever has heard it wants to see the old part, and stays. The rules of the jobs go by their word of you.
  const wary = Object.keys(state.people).filter((who) => who !== 'fikret' && has(who, 'denied') !== undefined);
  assert.ok(wary.length >= 9 && wary.every((who) => trust(state, content, who).word < TUNE.street.watches), wary.join(', '));
  assert.ok(!comes(state, content, 'fikret'));

  nights(own, 14);
  const know = (kind: StoryKind) => Object.keys(state.people).filter((who) => has(who, kind) !== undefined);
  assert.deepEqual(know('lie'), []);
  assert.ok(know('denied').length > 9);
  assert.ok(!comes(state, content, 'fikret'), 'he comes back of his own free will');
  // Money alone doesn't bring him back at once. It makes him somebody who can come back.
  const { word } = state.people['fikret']!;
  own.do({ type: 'job.amends', job: id, how: 'money' });
  assert.ok(state.people['fikret']!.word > 2 * word);
});

test('to put it right after you have denied it is worth less than it was on the first day', () => {
  const after = (...how: ('deny' | 'money')[]): number => {
    const own = shop(1);
    lie(own, 'fikret');
    nights(own, 1);
    const { id } = jobOn(own.game, 'fikrets');
    own.do({ type: 'job.open', car: 'fikrets' });
    for (const one of how) own.do({ type: 'job.amends', job: id, how: one });
    return own.game.state.people['fikret']!.word;
  };
  assert.ok(after('deny', 'money') < 0.9 * after('money'));
});

test('from the worst name in town there is a way back within ten working days', () => {
  const BAD = 12;
  let today = 0;
  // Tape, "good as new", and "I never touched it". And then somebody has a bad night, and changes.
  const mechanic: Mechanic = {
    way: (who, own) => (today < BAD ? MECHANICS['tape, and denies it']! : MECHANICS['honest']!).way(who, own),
    deal: () => (today < BAD ? 'deny' : 'money'),
    get confesses() { return today >= BAD ? 'money' as const : undefined; },
  };
  const was: { word: number; come: number; stools: number; shoe: boolean }[] = [];
  live(mechanic, month(1, {
    days: BAD + 10,
    each({ game: { state, content } }, day) {
      today = day;
      const all = Object.keys(state.people);
      const { stools, shoe } = street(state, content);
      was.push({
        word: all.reduce((sum, id) => sum + trust(state, content, id).word, 0) / all.length,
        come: all.filter((id) => content.people![id]!.from === 'town' && comes(state, content, id)).length, stools, shoe: shoe !== null,
      });
    },
  }));
  const [worst, now] = [was[BAD - 1]!, was.at(-1)!];
  assert.ok(worst.word < 0.27 && worst.stools === 0 && worst.shoe && worst.come <= 6, JSON.stringify(worst));
  assert.ok(now.word > 0.4 && now.stools >= 1 && !now.shoe && now.come >= 10, JSON.stringify(now));
});

test('insulting prices lose money within the month', () => {
  const four = { customers: ['bayram', 'rustu', 'gulizar', 'salih'] };
  const [fair, rude] = [live(MECHANICS['honest']!, month(1, four)), live(MECHANICS['insulting']!, month(1, four))];
  assert.ok(rude.money < 0.4 * fair.money, `${rude.money} against ${fair.money}`);
  assert.ok(four.customers.every((id) => rude.own.game.state.people[id]!.word < fair.own.game.state.people[id]!.word - 0.1));
});
