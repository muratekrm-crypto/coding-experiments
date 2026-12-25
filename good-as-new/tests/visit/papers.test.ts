/** One paper at a time, and whatever lies there when the page is closed lies there again: the same one, with what you had pointed at. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Ray, Vector3 } from 'three';
import { slice } from '../../src/content/days.ts';
import { demirkuyu } from '../../src/content/people/index.ts';
import { createGame, loadGame } from '../../src/sim/index.ts';
import type { Command, Game, Visit } from '../../src/sim/index.ts';
import { FAULTS, at } from '../people/shop.ts';
import type { Shop } from '../people/shop.ts';
import { headOf } from '../../src/world/scenes/shop/visit/papers.ts';
import { stand } from './stand.ts';
import type { Stand } from './stand.ts';

const content = { ...demirkuyu, plan: slice };

interface Life {
  game: Game;
  here: Stand;
  readonly job: Visit;
  do(command: Command): void;
  /** Time passes, for the rules and for the papers. */
  waits(seconds: number): void;
}

const wrap = (game: Game): Life => {
  const here = stand(() => game);
  const life: Life = {
    game, here,
    get job() { return game.state.jobs.at(-1)!; },
    do: (command) => game.dispatch(command),
    waits(seconds) {
      for (let t = 0; t < seconds; t += 0.1) {
        for (let i = 0; i < 12; i++) game.tick(1 / 120);
        here.waits(0.1, game.drain());
      }
    },
  };
  return life;
};

/** Hayri Bey's car stands in the bay, and he beside it. */
function arrives(): Life {
  const life = wrap(createGame(content, 1));
  life.do({ type: 'day.begin' });
  life.waits(0.2);
  life.do({ type: 'day.greet', visit: life.game.state.days.callers.find(({ who }) => who === 'hayri')!.id });
  life.here.stands('cream');
  life.waits(0.2);
  return life;
}

/** The page is closed and opened again. */
function again({ game, here }: Life): Life {
  const kept: unknown = JSON.parse(JSON.stringify(here.visit.keep()));
  const next = wrap(loadGame(content, game.save()));
  next.here.stands('cream');
  next.here.visit.stand(kept);
  next.waits(0.2);
  return next;
}

const same = (before: Life, name: string): Life => {
  const { top } = before.here.desk;
  assert.equal(top?.name, name, `it lies there: ${before.here.desk.seen.join(', ')}`);
  const after = again(before);
  assert.equal(after.here.desk.top?.name, name, 'and lies there again');
  assert.equal(after.here.desk.lies.length, 1, 'and nothing else does');
  assert.equal(after.here.desk.top!.part, top.part, 'with what one had pointed at');
  assert.deepEqual(JSON.stringify(after.here.desk.top!.options), JSON.stringify(top.options), 'and the same on it');
  const told = ({ game }: Life): unknown => game.state.jobs.map(({ stage, asked, claim, shake, said, old }) => ({ stage, asked, claim, shake, said, old }));
  assert.deepEqual(told(after), told(before), 'nothing has been said meanwhile');
  return after;
};

const AGREED = { slot: 'belt', action: 'adjust', price: 60 } as const;
/** Until they agree, by their number. */
function agrees(life: Life): void {
  for (let i = 0; i < 9 && life.job.stage === 'haggle'; i++) {
    life.waits(2);
    if (life.job.stage === 'haggle') life.here.desk.top!.answers('take');
  }
  assert.equal(life.job.stage, 'work');
  life.waits(0.2);
}

test('an open question', () => {
  const life = arrives();
  assert.ok(life.here.visit.meets('hayri'));
  const after = same(life, 'ask');
  after.here.desk.top!.answers('since');
  assert.deepEqual(after.job.asked, ['since']);
  assert.equal(after.here.desk.top, null, 'the answer comes out of a mouth');
  after.here.visit.meets('hayri');
  const { questions } = after.here.desk.top!.options as { questions: { id: string; asked: boolean }[] };
  assert.deepEqual(questions.filter(({ asked }) => asked).map(({ id }) => id), ['since'], 'and is crossed out on the card');
});

test('the card has the date from the wall, not the number of a day in a game', () => {
  const { game, job } = arrives();
  const on = (day: number): string => headOf(game, { ...job, opened: { day, minute: 540 } }).date.replace('\u00a0', ' ');
  assert.deepEqual([1, 5, 6, 8].map(on), ['26 September', '30 September', '1 October', '3 October']);
});

test('a half filled card', () => {
  const life = arrives();
  life.here.visit.card();
  life.here.visit.pointing.meant('belt');
  life.here.desk.top!.filled = { action: 'adjust', price: 55 };
  const after = same(life, 'verdict');
  assert.deepEqual(after.here.desk.top!.filled, { action: 'adjust', price: 55 });
  assert.equal(after.here.desk.top!.part, 'Fan belt');
  after.here.desk.top!.answers({ action: 'adjust', price: 60 });
  assert.deepEqual([after.job.claim?.slot, after.job.claim?.price], ['belt', 60]);
});

test('an offer in the air', () => {
  const life = arrives();
  life.here.claims(AGREED);
  assert.equal(life.job.stage, 'haggle');
  life.waits(2);
  agrees(same(life, 'ask'));
});

test('nobody answers a number that hasn\'t been said yet', () => {
  const life = arrives();
  life.here.claims(AGREED);
  life.here.turns.push({ who: 'hayri' }, { who: 'hayri' });
  life.waits(5);
  assert.equal(life.here.desk.lies.length, 0, 'he is still at the belt');
  life.here.turns.length = 0;
  life.waits(2);
  assert.equal(life.here.desk.top?.name, 'ask', 'now he has said it');
  life.here.desk.top!.answers('hold');
  // An engine is so loud that he doesn't get round to it.
  life.here.turns.push({ who: 'hayri' });
  life.here.cast.speaker = 'sabri';
  life.waits(20);
  assert.equal(life.here.desk.lies.length, 0, 'as long as somebody speaks it goes on');
  life.here.cast.speaker = null;
  life.waits(16);
  assert.equal(life.here.desk.top?.name, 'ask', 'and nobody waits for ever');
});

test('nobody is spoken to across a roof', () => {
  for (const comes of [true, false]) {
    const life = arrives();
    const { cast, visit, desk } = life.here;
    let roof = true;
    cast.head = new Vector3(-1.2, 1.4, 0.4);
    visit.pointing.hides = () => roof;
    visit.slaps();
    life.waits(9);
    assert.ok(cast.told.some((event) => event.type === 'you.tells' && event.who === 'hayri' && event.across), 'he is asked to come over');
    assert.equal(desk.lies.length, 0, 'and the paper waits for him');
    if (comes) [roof, cast.head] = [false, new Vector3(1, 1.4, -0.6)];
    life.waits(comes ? 2 : 9);
    assert.equal(desk.top?.name, 'say', comes ? 'there he is' : 'he has his reasons');
    assert.deepEqual(cast.told.at(-1), { type: 'you.tells', who: 'hayri', across: false }, 'and he is all ears');
  }
});

test('and nobody to his ear: a paper waits until he has turned to you, and not for ever', () => {
  for (const held of ['hand', 'board'] as const) {
    for (const turns of [true, false]) {
      const life = arrives();
      const { cast, visit, desk } = life.here;
      [cast.head, cast.ahead] = [new Vector3(0, 1.4, -1), new Vector3(1, 0, 0)];
      visit.pointing.hides = () => false;
      if (held === 'hand') life.here.claims(AGREED);
      else visit.slaps();
      const lies = (): boolean => desk.top?.name === (held === 'hand' ? 'ask' : 'say');
      if (held === 'hand') life.waits(2);
      else {
        for (let t = 0; t < 12 && cast.told.length === 0; t += 0.1) life.waits(0.1);
        assert.deepEqual(cast.told, [{ type: 'you.tells', who: 'hayri', across: false }], 'he is all ears before there is anything to hear');
      }
      assert.ok(!lies(), `${held}: he looks at the wall`);
      if (turns) cast.ahead = new Vector3(0.3, 0, 1);
      life.waits(turns ? 0.2 : 2.1);
      assert.ok(lies(), `${held}: ${turns ? 'now he looks at you' : 'some never do'}`);
    }
  }
});

test('or through half the shop', () => {
  const life = arrives();
  const { cast, visit, desk } = life.here;
  cast.head = new Vector3(-1.4, 1.4, -3.2);
  visit.pointing.hides = () => false;
  visit.slaps();
  life.waits(8);
  assert.ok(cast.told.some((event) => event.type === 'you.tells' && event.across), 'he stands at the nose, and is asked to come over');
  assert.equal(desk.lies.length, 0);
  cast.head = new Vector3(0.4, 1.4, -0.9);
  life.waits(2);
  assert.equal(desk.top?.name, 'say');
});

test('whoever has a number in the air comes out from behind his door', () => {
  const life = arrives();
  const { cast, visit, desk } = life.here;
  cast.head = new Vector3(-1.2, 1.4, 0.4);
  // His face is there, and no more of him.
  let door = true;
  visit.pointing.hides = (_, what) => door && what.y < 1.2;
  life.here.claims(AGREED);
  life.waits(5);
  assert.ok(cast.told.some((event) => event.type === 'you.tells' && event.across), 'he is asked to come over');
  assert.equal(desk.lies.length, 0, 'and his number waits');
  door = false;
  life.waits(2);
  assert.equal(desk.top?.name, 'ask');
  visit.pointing.hides = (_, what) => what.y < 1.2;
  desk.top!.answers('take');
  visit.slaps();
  life.waits(8);
  assert.equal(desk.top?.name, 'say', 'for a sentence his face is enough');
});

test('his notebook on the wing', () => {
  const life = arrives();
  const { cast, shop } = life.here;
  const book = shop.things.get('notebook')!;
  life.waits(0.2);
  assert.equal(book.ready!(), false, 'it is in his pocket');
  cast.book = new Vector3(-0.7, 0.95, -1.1);
  life.waits(0.2);
  assert.ok(book.ready!() && book.box.containsPoint(cast.book), 'there it lies');
  book.use(new Ray());
  assert.deepEqual(cast.told.at(-1), { type: 'you.takes', what: 'notebook' }, 'and he sees that you take it');
  const { lines } = life.here.desk.top!.options as { lines: string[] };
  assert.ok(lines.length >= 7, 'a week of mornings');
  const after = same(life, 'theirs');
  assert.deepEqual((after.here.desk.top!.options as { lines: string[] }).lines, lines);
  after.here.desk.top!.answers(null);
  after.waits(0.2);
  assert.equal(after.here.desk.lies.length, 0, 'you have put it back');
});

test('a box with four sentences', () => {
  const life = arrives();
  life.here.claims(AGREED);
  agrees(life);
  life.here.visit.slaps();
  life.waits(8);
  const after = same(life, 'say');
  assert.deepEqual((after.here.desk.top!.options as { sentences: { id: string }[] }).sentences.map(({ id }) => id), ['new', 'holds', 'more', 'free']);
  after.here.desk.top!.answers('free');
  after.waits(0.5);
});

test('while both listen', () => {
  const life = arrives();
  life.here.claims(AGREED);
  agrees(life);
  life.here.visit.slaps();
  life.waits(1);
  assert.equal(life.here.desk.top, null);
  const after = again(life);
  after.waits(8);
  assert.equal(after.here.desk.top?.name, 'say', 'and then there is something to say');
});

test('a hand that wants the old part, and what was said before it stands', () => {
  const life = arrives();
  life.here.claims({ slot: 'belt', action: 'replace', price: 90, grade: 'original' });
  agrees(life);
  assert.deepEqual(life.here.brought, [{ slot: 'belt', grade: 'original' }]);
  // Somebody who has heard about you wants to see the old one, and it squeals no more.
  life.job.old = { slot: 'belt', how: 'asked' };
  const own: Shop = { game: life.game, heard: [], do: life.do };
  FAULTS.belt_slack!.mend(at(own, 'cream'), 'belt');
  life.waits(0.1);
  life.here.visit.slaps();
  life.waits(8);
  life.here.desk.top!.answers('new');
  life.waits(2);
  const after = same(life, 'old');
  after.here.desk.top!.answers('gone');
  after.waits(2);
  assert.equal(after.job.said?.say, 'new', 'nobody has to say it twice');
});

test('a new part in its box', () => {
  const life = arrives();
  life.here.claims({ slot: 'belt', action: 'replace', price: 90, grade: 'original' });
  agrees(life);
  const { money } = life.game.state;
  const after = again(life);
  assert.deepEqual(after.here.brought, [{ slot: 'belt', grade: 'original' }], 'it is still there');
  assert.equal(after.game.state.money, money, 'and nobody has paid for it twice');
});

test('what was agreed, taken off its nail', () => {
  const life = arrives();
  life.here.claims({ slot: null, action: 'nothing', price: 0 });
  life.waits(0.2);
  life.here.visit.card();
  same(life, 'bill');
});

test('one paper at a time, and none is laid where nobody asked for it', () => {
  const life = arrives();
  life.waits(5);
  assert.deepEqual(life.here.desk.seen, [], 'nothing comes by itself');
  life.here.visit.meets('hayri');
  life.here.visit.card();
  assert.equal(life.here.desk.lies.length, 1);
  life.here.visit.meets('hayri');
  assert.equal(life.here.desk.lies.length, 1);
  life.here.desk.top!.answers(null);
  assert.equal(life.job.asked.length, 0, 'whoever puts it away has said nothing');
});

test('the pad is in the hand or on its nail', () => {
  const life = arrives();
  const { pad, visit, desk } = life.here;
  assert.equal(pad.visible, true);
  visit.card();
  life.waits(0.2);
  assert.equal(pad.visible, false);
  assert.equal(life.here.shop.hands.verbs.tool, 'card');
  desk.top!.answers(null);
  life.waits(0.2);
  assert.equal(pad.visible, true);
  assert.equal(life.here.shop.hands.verbs.tool, null);
});

test('whoever has bent over it for a minute and doesn\'t know what to say it with sees the key on the slate, and never again', () => {
  const life = arrives();
  const { desk, visit, shop } = life.here;
  life.waits(80);
  assert.equal(desk.slate, null, 'nobody has bent over anything yet');
  Object.assign(shop.player.rig, { dock: { id: 'bay_front' } });
  life.waits(55);
  assert.equal(desk.slate, null, 'one may look for as long as that');
  life.waits(8);
  assert.equal(desk.slate, 'card');
  visit.card();
  assert.equal(desk.top?.name, 'verdict');
  assert.ok(desk.known.has('card') && desk.slate === null, 'and now one knows');
});

test('whoever has gone for a walk is called back by two slaps, and nothing is said before they stand there', () => {
  const life = arrives();
  const { visit, desk, cast } = life.here;
  life.do({ type: 'job.claim', job: life.job.id, slot: null, action: 'later', price: 0 });
  life.do({ type: 'job.near', job: life.job.id, who: 'hayri', here: false });
  cast.here = false;
  visit.slaps();
  assert.ok(life.job.near.includes('hayri'), 'he has heard it');
  life.waits(7);
  const { length } = desk.lies;
  assert.equal(length, 0, 'there is nobody to say it to');
  cast.here = true;
  life.waits(1);
  assert.equal(desk.top?.name, 'say');
});
