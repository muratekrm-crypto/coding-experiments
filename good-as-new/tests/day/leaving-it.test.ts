/**
 * What you can say when it won't be done today, when you don't know what it is, and when it won't last, and
 * what they tell you when somebody else has had the car: asked of everybody.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { demirkuyu, people } from '../../src/content/people/index.ts';
import { aboutOf, nextScene, words } from '../../src/content/words/index.ts';
import type { Told } from '../../src/content/words/index.ts';
import type { PersonId, Said } from '../../src/sim/index.ts';
import { LEAD, Scene } from '../people/scene.ts';
import { comeIn } from '../people/shop.ts';
import { visit, week, Yard } from './yard.ts';

/** Whoever has a car in the town, and which. */
const OWNERS = Object.entries(demirkuyu.town.cars).map(([car, { owner }]) => [owner, car] as const).filter(([who]) => people[who] !== undefined);
const EVERYBODY = Object.keys(people).filter((who) => !['sabri', 'seref', 'melek', 'zeki'].includes(who));

/** They have come on this day of the week, and think so much of you. */
function yardOf(who: PersonId, car: string, day: number, word: number): Yard {
  const days = week([], [], [], [], []).map((one, i) => ({ ...one, on: i === 4 ? 6 : i + 1, room: i + 1 === day ? 1 : 0, visits: i + 1 === day ? [visit(who, car)] : [] }));
  const yard = new Yard(days);
  for (let n = 1; n < day; n++) {
    yard.begin();
    yard.do({ type: 'day.end' });
  }
  yard.begin();
  Object.assign(yard.state.people[who]!, { word, hands: word });
  return yard;
}

const patted = ({ state }: Yard): boolean =>
  nextScene(['sabri.quiet.8'], aboutOf(state, { who: 'sabri', job: null }, people, 'sun', undefined, { day: state.clock.day, minute: 19 * 60, degrees: 12 }), {}) !== null;

test('“Can it stay here overnight?” can be asked until they have it back, and weighs what it weighs at the gate', () => {
  const seen = { yes: 0, no: 0, need: 0, apart: 0 };
  for (const [n, [who, car]] of OWNERS.entries()) for (const day of n % 2 === 0 ? [1, 4] : [3, 5]) for (const word of [0.15, 0.95]) {
    const gate = yardOf(who, car, day, word);
    if (gate.at('door') === undefined) continue;
    gate.do({ type: 'day.later', visit: gate.at('door')!.id });
    const could = gate.heard('day.gone').at(-1)!.why === 'tomorrow';
    for (const how of ['talk', 'work', 'apart'] as const) {
      const yard = yardOf(who, car, day, word);
      const name = `${who}, day ${day}, ${word}, ${how}`;
      const job = yard.greet();
      if (how !== 'talk') yard.agree(job, 20);
      // Somebody who has got up from the handshake isn't asked anything.
      if (job.stage !== 'talk' && job.stage !== 'work') continue;
      if (how === 'apart') yard.state.cars[car]!.parts['plug_1']!.fitted = false;
      const { id } = yard.callers.find((one) => one.job === job.id)!;
      const { word: before } = yard.state.people[who]!;
      yard.do({ type: 'day.overnight', visit: id });
      const { facts } = yard.heard('line.said').findLast(({ line }) => line === 'claim.overnight')! as Extract<Said, { line: 'claim.overnight' }>;
      const { stays } = yard.heard('day.overnight').at(-1)!;
      assert.deepEqual([name, facts.stays, facts.apart], [name, stays, how === 'apart']);
      assert.equal(stays, day < 5 && (could || how === 'apart'), name);
      if (facts.need !== null) seen.need++;
      if (how === 'apart') seen.apart++;
      seen[stays ? 'yes' : 'no']++;
      assert.throws(() => yard.do({ type: 'day.overnight', visit: id }), /has answered that|isn't in your hands/);
      if (!stays && how === 'talk') {
        assert.equal(job.stage, 'done', name);
        assert.ok(yard.state.people[who]!.word <= before, name);
      }
      yard.do({ type: 'day.end' });
      if (!stays) {
        if (how !== 'apart') assert.ok(!patted(yard) && yard.state.jobs.find((one) => one.id === job.id)!.stage === 'done', name);
        continue;
      }
      assert.deepEqual([name, yard.heard('day.stays').at(-1)?.here, patted(yard)], [name, true, true]);
      yard.begin();
      const again = yard.callers.find((one) => one.job === job.id)!;
      assert.deepEqual([name, again.stage, again.how, again.why], [name, 'in', 'here', 'unfinished']);
      // Nobody is put off twice, unless there is no other way.
      yard.do({ type: 'day.overnight', visit: again.id });
      assert.equal(yard.heard('day.overnight').at(-1)!.stays, how === 'apart' && day !== 4, name);
    }
  }
  assert.ok(Object.values(seen).every((count) => count > 5), JSON.stringify(seen));
});

test('whoever is told that you couldn’t find it takes it back for nothing, answers that, and nobody has lied', () => {
  const seen = { minds: 0, not: 0, told: 0 };
  for (const who of EVERYBODY) for (const cause of [LEAD, 'belt_slack']) for (const nights of [0, 2]) {
    const name = `${who} ${cause} ${nights}`;
    const one = new Scene(who, cause);
    const { job } = one;
    const { money } = one.state;
    one.claim(null, 'later', 0);
    one.nights(nights);
    if (job.stage !== 'talk') continue;
    one.say('free');
    const back = one.state.jobs.find(({ id }) => id === job.id)!;
    const facts = one.find('hand.takes')!;
    // Standing in the cold does something to a car as well, and with a noise it didn't make before anybody turns round.
    if (back.fresh !== undefined) continue;
    assert.deepEqual([name, back.stage, back.unfound, back.outcome, back.truth.length, one.state.money, facts.found], [name, 'done', true, 'left', 0, money, false]);
    seen[facts.minds ? 'minds' : 'not']++;
    const event = one.said().findLast(({ line }) => line === 'hand.takes')!;
    const { bubbles } = words(event, aboutOf(one.state, event, people, 'sun'), {});
    assert.ok(bubbles.length > 0 && !/good as new|wanted to hear|like new|quiet|remember that/i.test(bubbles.join(' ')), `${name}: ${bubbles.join(' ')}`);
    assert.ok(one.state.talk.stories.some(({ kind, job: about }) => kind === 'unfound' && about === job.id), name);
    one.nights(5);
    assert.deepEqual([name, one.state.desk.due], [name, []]);
    // The next one who comes in may have heard of it.
    const [other] = EVERYBODY.filter((id) => id !== who && (one.state.people[id]?.heard ?? []).some(({ from }) => from !== null));
    if (other === undefined) continue;
    comeIn(one.own, other, null);
    one.own.game.tick(1 / 60);
    one.own.game.drain();
    if (one.said().some((it) => (it.line === 'arrive.heard' || it.line === 'street.seref') && it.facts.story === 'unfound')) seen.told++;
  }
  assert.ok(Object.values(seen).every((count) => count > 0), JSON.stringify(seen));
});

test('a car you couldn’t find it in goes to somebody else, and what you have mended isn’t given back as unfound', () => {
  const yard = new Yard(week([visit('fikret', 'taxi', { causes: ['points_worn'] })], [])).begin();
  const job = yard.greet();
  yard.do({ type: 'job.claim', job: job.id, slot: null, action: 'later', price: 0 });
  yard.do({ type: 'job.hand', job: job.id, say: 'free' });
  assert.equal(yard.heard('day.across').at(-1)?.car, 'taxi');
  const one = new Scene('hayri', LEAD);
  one.claim(null, 'later', 0);
  one.fit(one.slot(LEAD));
  one.say('free');
  assert.deepEqual([one.job.unfound, one.find('hand.takes')!.found], [undefined, true]);
});

test('whoever pays less than you had shaken on says why, whoever they are', () => {
  let less = 0;
  for (const who of EVERYBODY) for (const cause of [LEAD, 'hose_split']) for (const price of [60, 90]) for (const say of ['holds', 'new'] as const) {
    const one = new Scene(who, cause);
    const slot = one.slot(cause);
    one.agree(slot, 'replace', price);
    if (one.job.stage !== 'work') continue;
    one.botch(cause, slot);
    one.say(say, slot);
    const event = one.said().findLast((it) => it.line === 'hand.pays') as Extract<Said, { line: 'hand.pays' }> | undefined;
    if (event === undefined || event.facts.price === 0) continue;
    assert.equal(event.facts.less, event.facts.price < event.facts.agreed);
    if (event.facts.price >= event.facts.agreed) continue;
    less++;
    const told: Told = {};
    for (let n = 0; n < 4; n++) {
      const text = words(event, { ...aboutOf(one.state, event, people, 'sun'), day: 1 + n }, told).bubbles.join(' ');
      assert.ok(/last|forever|patch|properly|whole one|for good/i.test(text), `${who}: “${text}” for ${event.facts.price} of ${event.facts.agreed}`);
    }
  }
  assert.ok(less > 2, `${less}`);
});

test('whoever’s car stopped dead and went across the street tells you what it says on the bill, once', () => {
  let nothing = 0;
  for (const [who, car] of OWNERS) for (const cause of ['points_worn', 'clamp_dirty']) for (const dead of [true, false]) {
    const yard = new Yard(week([visit(who, car, { causes: [cause] })], [visit(who, car, { at: 'noon' })], [visit(who, car, { at: 'afternoon' })]).map((one) => ({ ...one, room: 1 }))).begin();
    if (yard.at('door')?.who !== who) continue;
    const name = `${who} ${cause} ${dead}`;
    const job = yard.greet();
    yard.days.cars[car]!.stands = dead;
    yard.days.cars[car]!.ill = null;
    yard.do({ type: 'job.off', job: job.id, towed: true });
    yard.do({ type: 'day.end' });
    const { parts } = yard.heard('day.mended')[0]!;
    const kinds = parts.map((slot) => yard.state.cars[car]!.parts[slot]!.kind);
    const told = () => yard.heard('line.said').filter((event): event is Extract<Said, { line: 'arrive.across' }> => event.line === 'arrive.across');
    for (let day = 2; day <= 3; day++) {
      yard.begin();
      // Whoever doesn't trust you any more doesn't tell you either.
      if (yard.at('door')?.car !== car) break;
      yard.greet();
      assert.equal(told().length, dead ? 1 : 0, `${name}, day ${day}`);
      if (dead) assert.ok(kinds.length === 0 ? told()[0]!.facts.part === null : kinds.includes(told()[0]!.facts.part!), name);
      if (dead && kinds.length === 0) nothing++;
      yard.do({ type: 'job.off', job: yard.state.jobs.at(-1)!.id, towed: true });
      yard.do({ type: 'day.end' });
    }
  }
  assert.ok(nothing > 0);
});
