/** What people answer is of use, and it is about today: nobody comes with three times "I don't know". */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cars } from '../../src/content/cars/index.ts';
import { demirkuyu } from '../../src/content/people/index.ts';
import type { Ask, Character, Facts, Visit } from '../../src/sim/index.ts';
import { stranger } from '../../src/sim/people/stranger.ts';
import { stream } from '../../src/sim/rng.ts';
import { createGame } from '../../src/sim/index.ts';
import { LEAD, lied, Scene } from '../people/scene.ts';
import { comeIn, FAULTS, jobOn, shop } from '../people/shop.ts';
import type { Shop } from '../people/shop.ts';
import { CUSTOMERS } from '../people/telling.ts';

const CAUSES = Object.keys(demirkuyu.causes).filter((cause) => cause in cars.causes);
const SEEDS = Array.from({ length: 4 }, (_, i) => i + 1);
const PASSERS_BY = Array.from({ length: 400 }, (_, i) => stranger(`somebody ${i}`, demirkuyu.people, stream({ strangers: i }, 'strangers')));

/** Every sort of stranger there can be, by what they can say and what they can't. */
const SORTS = [...new Map(PASSERS_BY.map((who) => [`${who.witness.when < 0.4} ${who.witness.when < 0.5} ${who.shares} ${who.drama > 0.5} ${who.dates}`, who])).values()];

const ask = (own: Shop, job: Visit, what: Ask) => {
  own.do({ type: 'job.ask', job: job.id, ask: what });
  const event = own.heard.findLast((one) => one.type === 'line.said')!;
  assert.ok(event.type === 'line.said');
  return event;
};

/** Whether it is an answer, and whether it says something about this car and not about cars. */
function useful(own: Shop, job: Visit, what: Ask): { knows: boolean; helps: boolean } {
  const { line, facts } = ask(own, job, what);
  if (line === 'answer.when') {
    const { when } = facts as Facts['answer.when'];
    return { knows: when !== null && when !== 'sometimes' && when === job.signs[0]!.when[0], helps: when === job.signs[0]!.when[0] && when !== 'always' };
  }
  if (line === 'answer.since') return { knows: facts.days !== null, helps: facts.days !== null && facts.what !== null };
  return { knows: line !== 'answer.unnoticed', helps: false };
}

for (const cause of CAUSES) {
  test(`${cause}: whoever doesn't know one thing knows the other two, and one of them helps`, () => {
    for (const character of SORTS) for (const seed of SEEDS) {
      const own = shop(seed, createGame(demirkuyu, seed));
      const { name } = character;
      own.do({ type: 'people.meet', id: name });
      own.game.state.people[name]!.character = character;
      const job = jobOn(own.game, comeIn(own, name, cause, { days: 3 }));
      // There are weeks in which a weak cap costs nobody anything.
      if (job.signs.length === 0) continue;
      const all = (['when', 'since', 'who'] as const).map((what) => ({ what, ...useful(own, job, what) }));
      const told = `seed ${seed}, ${name}: ${JSON.stringify(all)}`;
      assert.ok(all.filter(({ knows }) => !knows).length <= 1, told);
      assert.ok(all.some(({ helps }) => helps), told);
    }
  });
}

test('there are strangers who can\'t say when, and some who can\'t say who', () => {
  const lacks = (is: (who: Character) => boolean) => PASSERS_BY.filter(is).length;
  assert.ok(lacks(({ dates }) => dates === true) > 20 && lacks(({ shares }) => shares === true) > 20);
});

test('whoever has come back says what it does now and what they have come about, and it costs none of the three questions', () => {
  for (const who of CUSTOMERS.filter((id) => demirkuyu.people[id]!.winks !== true && demirkuyu.people[id]!.poker !== true)) {
    for (const seed of [1, 2]) {
      const one = lied(who, { seed });
      if (one.job.stage !== 'done') continue;
      one.do({ type: 'job.look', car: one.car, by: 'cengiz', via: 'mechanic' });
      for (let nights = 0; nights < 3 && !one.state.desk.due.some(({ day }) => day <= one.state.clock.day); nights++) one.do({ type: 'clock.sleep' });
      one.back();
      const { came, back, signs } = one.job;
      const before = one.said().length;
      for (const what of ['when', 'since', 'who', 'what'] as const) one.ask(what);
      const { about, say, part } = one.find('answer.about')!;
      assert.deepEqual([about, say, part !== null], [came!.about, 'new', came!.slot !== null], who);
      assert.ok(back !== null && one.said().length > before);
      if (signs.length === 0) assert.equal(one.said().at(-1)!.line, 'answer.no', who);
      else assert.equal(one.find('answer.now')!.what, signs[0]!.what === 'noise' && one.find('answer.now')!.impression === null ? 'limp' : signs[0]!.what, who);
    }
  }
});

test('on a first visit there is only the car to talk about', () => {
  for (const cause of Object.keys(FAULTS)) {
    const one = new Scene('anahit', cause, { days: 3 });
    one.ask('what');
    assert.equal(one.find('answer.about'), undefined);
    assert.equal(one.said().at(-1)!.line, one.job.signs.length === 0 ? 'answer.no' : 'answer.now', cause);
  }
});

test('what they had from you yesterday they have since yesterday', () => {
  const one = new Scene('hayri', LEAD);
  const slot = one.slot(LEAD);
  one.agree(slot, 'replace', 30);
  one.say('holds');
  if (one.job.stage !== 'done') one.say('free');
  one.nights(2);
  one.back();
  one.ask('since');
  assert.ok(one.job.back !== null && one.job.signs.length > 0);
  assert.equal(one.find('answer.since')!.what, 'you');
});
