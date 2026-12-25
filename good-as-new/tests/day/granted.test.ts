/**
 * What a sentence takes for granted has to be so: that they have driven here, that it has gone on for days, that
 * it is cold out there. Everything anybody could say on a visit is held against how that visit has come about,
 * by what the sentence says and not by what is noted about it.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { people, demirkuyu } from '../../src/content/people/index.ts';
import { aboutOf, choices } from '../../src/content/words/index.ts';
import type { Weather } from '../../src/content/words/index.ts';
import type { Comes } from '../../src/sim/day/types.ts';
import type { Ask, Said, Visit } from '../../src/sim/index.ts';
import { visit, week, Yard } from './yard.ts';

interface So { how: Comes; job: Visit; today: boolean; degrees: number; weather: Weather }

const drove = ({ how, today }: So): boolean => how === 'wheels' && today;
const GRANTED: readonly { says: RegExp; so: (so: So) => boolean }[] = [
  { says: /\b(I'm (double-)?parked|parked badly|just passing|passing through|nearly drove past|on my way home|it was on my way|round the block|when I drove in|drove here|came here in|on the way here|by the bridge this)\b/i, so: drove },
  { says: /\b(it|started|did|heard)\b.*\bthis morning\b/i, so: drove },
  { says: /\b(a small thing|no complaints\. a question)\b/i, so: drove },
  { says: /\b(lying awake over|before the last rain|a while\. one gets used)\b/i, so: ({ job }) => job.since >= 3 },
  { says: /\byesterday\b/i, so: ({ job, how }) => job.since === 1 || how === 'wheels' },
  { says: /\b(it's cold\b(?!\.)|even in this weather)/i, so: ({ degrees }) => degrees <= 15 },
  { says: /\b(the sun|sunny)\b/i, so: ({ weather }) => weather === 'sun' },
  // Their car stands over the pit, and nowhere else.
  { says: /\b(parked across|double-parked)\b/i, so: () => false },
];

const ASKS: readonly Ask[] = ['when', 'since', 'who', 'smell', 'did'];
const OWNERS = Object.entries(demirkuyu.town.cars).map(([car, { owner }]) => [owner, car] as const).filter(([who]) => people[who] !== undefined);

function heard(yard: Yard, so: So, wrong: Set<string>): number {
  let count = 0;
  for (const event of yard.heard('line.said') as Said[]) {
    // What it does in the cold is about the car.
    if (event.job !== so.job.id || event.line === 'answer.when' || event.line === 'telling.noise' && /cold|sun/.test(JSON.stringify(event.facts))) continue;
    const about = { ...aboutOf(yard.state, event, people, so.weather, undefined, { degrees: so.degrees }) };
    for (const { bubbles, seen = '' } of [true, false].flatMap((first) => choices(event, about, { first, event: true }).all)) {
      const text = `${seen} ${bubbles.join(' ')}`;
      count++;
      for (const { says, so: is } of GRANTED) if (says.test(text) && !is(so)) wrong.add(`${event.who} (${so.how}, ${so.job.since} days, ${so.degrees}°) ${event.line}: ${text}`);
    }
  }
  return count;
}

test('whoever hangs on the hook hasn’t parked badly, and nobody lies awake over what began today', () => {
  const wrong = new Set<string>();
  let count = 0;
  for (const [who, car] of OWNERS) for (const how of ['wheels', 'pushed', 'towed', 'foot'] as const) for (const since of [1, 6]) for (const cause of ['belt_slack', 'clamp_dirty']) {
    const yard = new Yard(week([{ ...visit(who, car, { causes: [cause], since }), how }])).begin();
    if (yard.at('door')?.who !== who) continue;
    const job = yard.greet();
    yard.state.people[who]!.word = since === 6 ? 0.9 : 0.4;
    for (const ask of cause === 'belt_slack' ? ASKS.slice(0, 2) : ASKS.slice(2, 4)) if (job.near.length > 0) yard.do({ type: 'job.ask', job: job.id, ask });
    if (since === 1) yard.do({ type: 'job.claim', job: job.id, slot: null, action: 'nothing', price: 0 });
    else yard.agree(job, 45, { slot: 'belt', action: 'replace' });
    const [degrees, weather] = since === 6 ? [30, 'sun'] as const : [8, 'rain'] as const;
    count += heard(yard, { how, job, today: true, degrees, weather }, wrong);
  }
  assert.ok(count > 2000, `${count}`);
  assert.deepEqual([...wrong], []);
});

test('whoever comes because it had got too late hasn’t agreed on anything with you', () => {
  for (const [who, car] of OWNERS) for (const word of [0.3, 0.9]) {
    const yard = new Yard(week([visit('nobody', null), visit(who, car)], []).map((one) => ({ ...one, visits: one.visits.filter((it) => it.who === who) }))).begin();
    if (yard.at('door')?.who !== who) continue;
    Object.assign(yard.state.people[who]!, { word, hands: word });
    if (word > 0.5) yard.do({ type: 'day.later', visit: yard.at('door')!.id });
    yard.do({ type: 'day.end' });
    const { why } = yard.heard('day.gone').find((one) => one.who === who)!;
    yard.begin();
    const again = yard.heard('day.arrives').slice(1).find((one) => one.who === who);
    if (again === undefined || again.why !== 'asked') continue;
    assert.equal(again.late === true, why !== 'tomorrow', `${who}: ${why}`);
  }
});
