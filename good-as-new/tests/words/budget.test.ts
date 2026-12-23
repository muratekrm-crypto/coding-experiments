/** The budget for wit, and the habits that come with it. What a visit has too much of can be counted. */
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { choices, linesOf, SCENES, VOICES, words } from '../../src/content/words/index.ts';
import type { About, Told } from '../../src/content/words/index.ts';
import { ways } from '../../src/content/words/pick.ts';
import { MOTIFS, TURNS } from '../../src/content/words/types.ts';
import type { Tag } from '../../src/content/words/types.ts';
import { BACK, MOST, OTHERS } from '../../src/content/words/wit.ts';
import type { LineId, PersonId } from '../../src/sim/index.ts';
import { ABOUT, ABOUTS, before, can, factsOf, IDS, said } from './cases.ts';
import { visitsIn, weeks, winks } from './chance.ts';
import type { Heard } from './play.ts';

const TWO = ['hayri', 'fikret'] as const;
const stranger = (who: PersonId): boolean => MOST[who] === undefined;

/** Eight visits a seed, by dice. */
const WEEKS = Array.from({ length: 24 }, (_, seed) => visitsIn(weeks(seed + 1)));
const VISITS = WEEKS.flat();
const of = (who: PersonId): Heard[][] => VISITS.map((visit) => visit.filter((one) => one.who === who)).filter((visit) => visit.length > 0);
const show = (visit: readonly Heard[]): string => visit.map(({ who, line, tags, bubbles }) => `${who} ${line} [${tags.join(' ')}] ${bubbles.join(' | ')}`).join('\n');
const having = (visit: readonly Heard[], tag: Tag): number => visit.filter(({ tags }) => tags.includes(tag)).length;

/** Everything somebody has, scenes included. */
const stock = (who: PersonId): { line: string; say: string; tags: readonly Tag[] }[] => [
  ...IDS.flatMap((line) => ways(linesOf(VOICES[who], line)).map((way) => ({ line, ...way }))),
  ...Object.entries(SCENES).filter(([, one]) => one.who === who && one.say !== '').map(([line, one]) => ({ line, ...one })),
];

describe('over many visits', () => {
  test('three for Hayri Bey, four for Fikret, two for all the others, and one for whoever had to come back', () => {
    assert.ok(VISITS.length > 180 && VISITS.some((visit) => visit.some(({ back }) => back)));
    for (const visit of VISITS) {
      for (const who of TWO) {
        const most = visit.some((one) => one.who === who && one.back) ? BACK : MOST[who]!;
        assert.ok(winks(visit, (one) => one === who) <= most, `${who}\n${show(visit)}`);
      }
      assert.ok(winks(visit, stranger) <= OTHERS, show(visit));
    }
  });

  test('never two in a row, whoever they are', () => {
    for (const visit of VISITS) {
      const spoken = visit.filter(({ bubbles }) => bubbles.length > 0);
      spoken.forEach((one, i) => assert.ok(!(one.tags.includes('joke') && spoken[i + 1]?.tags.includes('joke')), show(spoken.slice(i, i + 2))));
    }
  });

  test('it is spent, and on more than the price', () => {
    for (const who of TWO) {
      const first = of(who).filter((visit) => !visit.some(({ back }) => back));
      assert.ok(first.filter((visit) => having(visit, 'joke') > 0).length > 0.7 * first.length, who);
      const all = first.flat().filter(({ tags }) => tags.includes('joke'));
      assert.ok(all.filter(({ line }) => /^(claim|proof|shake)\./.test(line!)).length < all.length / 3, who);
    }
  });

  test('a turn of phrase and a subject once in a visit', () => {
    for (const who of TWO) for (const visit of of(who)) for (const tag of [...TURNS, 'wife', 'baker', 'notebook', 'rank'] as const) {
      assert.ok(having(visit.filter(({ line }) => line !== 'gossip.tells'), tag) <= 1, `${tag}\n${show(visit)}`);
    }
  });

  test('the notebook stays in the pocket more often than not', () => {
    const all = of('hayri');
    const out = all.filter((visit) => visit.some(({ bubbles }) => /notebook|written down|wrote|the page/.test(bubbles.join(' ')))).length;
    assert.ok(out > 0 && out < all.length / 2, `${out} of ${all.length}`);
  });

  test('Hayri Bey names two numbers, and nobody is quiet four times running', () => {
    for (const who of TWO) for (const visit of of(who)) {
      const offers = visit.filter(({ line }) => line === 'shake.offers');
      const numbers = offers.filter(({ bubbles }) => /twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred/i.test(bubbles.join(' '))).length;
      if (who === 'hayri') assert.ok(numbers <= 2, show(visit));
      assert.doesNotMatch(offers.map(({ bubbles }) => (bubbles.length === 0 ? '-' : '+')).join(''), /----/, show(visit));
    }
  });

  test('he tells it another way every time', () => {
    const reports = of('hayri').filter((visit) => !visit.some(({ back }) => back)).map((visit) => visit.filter(({ line }) => line!.startsWith('telling.')).map(({ line }) => line).join(' '));
    assert.ok(new Set(reports).size >= 6);
    const bare = reports.filter((one) => !one.includes('notes')).length;
    assert.ok(bare > reports.length / 5, `${bare} of ${reports.length}`);
  });
});

describe('what there is to choose from', () => {
  /** Whatever comes up, with everything else it may depend on. */
  const all = (who: PersonId, line: LineId) => factsOf(line).filter((facts) => can(who, line, facts))
    .flatMap((facts) => ABOUTS.flatMap((about: About) => before(line, facts).map((one) => ({ facts, ways: choices(said(who, line, facts), about, one).all }))));

  test('there is always a way without a wink, and without anything that is good once a visit', () => {
    const none = new Set<string>();
    for (const who of Object.keys(VOICES)) for (const line of IDS) for (const { facts, ways: some } of all(who, line)) {
      const plain = some.filter(({ tags }) => !tags.includes('joke'));
      if (plain.length === 0) none.add(`${who} ${line} ${JSON.stringify(facts)}: only winks`);
      // His present is seeds. There is no other way to say it.
      const rationed: readonly Tag[] = [...MOTIFS, ...TURNS];
      if (line !== 'street.gift' && !plain.some(({ tags }) => !tags.some((tag) => rationed.includes(tag)))) none.add(`${who} ${line} ${JSON.stringify(facts)}: used up`);
    }
    assert.deepEqual([...none].slice(0, 20), []);
  });

  test('agreeing, paying, waiting and leaving are mostly done, not commented on', () => {
    for (const who of TWO) for (const what of [/^shake\.deal/, /^hand\.pays/, /waits/, /leaves/]) {
      const some = stock(who).filter(({ line }) => what.test(line));
      const plain = some.filter(({ tags }) => !tags.includes('joke')).length;
      assert.ok(plain >= some.length / 2, `${who} ${what}: ${plain} of ${some.length}`);
    }
  });

  test('"Statement. Tiny undercut." belongs to Sabri', () => {
    const count = (text: string): number => text.split(/\s+/).filter((word) => /[\p{L}\d]/u.test(word)).length;
    const lines = stock('hayri');
    const cut = lines.filter(({ tags }) => tags.includes('undercut')).length;
    assert.ok(cut <= lines.length / 15, `${cut} of ${lines.length}`);
    const secret = lines.filter(({ say, tags }) => {
      const [last = '', first = ''] = say.replace('{noise}', '').replaceAll(' | ', ' ').split(/(?<=[.!?…])\s+/).filter((one) => one !== '').reverse();
      return tags.includes('joke') && !tags.includes('undercut') && last.endsWith('.') && first.endsWith('.') && count(last) <= 4 && count(first) >= 3;
    });
    assert.deepEqual(secret.map(({ say }) => say), []);
  });

  test('Fikret stops where the thought stops', () => {
    const lines = stock('fikret');
    const tails = lines.filter(({ tags }) => tags.includes('tail')).length;
    assert.ok(tails <= lines.length / 10, `${tails} of ${lines.length}`);
    const secret = lines.filter(({ say, tags }) => {
      const last = say.replace(/ \| \{noise\}$/, '').split(/, /);
      return tags.includes('joke') && !tags.includes('tail') && last.length > 1 && last.at(-1)!.split(' ').length <= 3;
    });
    assert.deepEqual(secret.map(({ say }) => say), []);
    for (const { say } of lines) assert.doesNotMatch(say, /, (mostly|nearly|naturally|just so you know|so that's that|now you know)[.…]?$/, say);
  });

  test('what he keeps to himself can be heard in his first two visits', () => {
    const early = WEEKS.map((week) => week.flat().filter(({ who }) => who === 'fikret').slice(0, 60).map(({ bubbles }) => bubbles.join(' ')).join('\n'));
    for (const secret of [/rank/, /count|added up|in this pocket/i]) {
      assert.ok(early.filter((one) => secret.test(one)).length > early.length / 2, `${secret}`);
    }
  });

  test('a good phrase exists once', () => {
    const told = stock('hayri').filter(({ say }) => /I'm told one/.test(say));
    assert.equal(told.length, 1);
    for (const who of Object.keys(VOICES)) {
      const lines = stock(who).filter(({ line }) => !line.startsWith('shake.offers')).map(({ say }) => say.replace(/ \| \{noise\}|\{noise\} \| /, ''));
      assert.deepEqual(lines.filter((say, i) => say.split(' ').length > 6 && lines.indexOf(say) !== i), [], who);
    }
  });

  test('every evening Sabri has something ordinary to say', () => {
    const plain = Object.entries(SCENES).filter(([id]) => id.startsWith('sabri.plain.')).map(([, one]) => one);
    assert.ok(plain.length >= 6);
    assert.ok(plain.every(({ tags }) => tags.length === 0));
  });

  test('gossip depends on who is listening', () => {
    for (const story of ['lie', 'danger', 'insult', 'dear', 'failed', 'held', 'free', 'amends']) {
      const heard = ['seref', 'riza', 'zeki'].map((to) => {
        const told: Told = {};
        return words(said('fikret', 'gossip.tells', { to, story, whom: 'fikret', part: 'belt', price: 175 }), ABOUT, told).bubbles.join(' ');
      });
      assert.equal(new Set(heard).size, 3, story);
      assert.ok(heard.filter((say) => /at Sabri's,/.test(say)).length <= 1, heard.join('\n'));
    }
  });

  test('anybody else in the street can do without a joke as well', () => {
    const none = IDS.flatMap((line) => factsOf(line).filter((facts) => choices(said('nurten', line, facts), ABOUT).all.every(({ tags }) => tags.includes('joke'))).map(() => line));
    assert.deepEqual([...new Set(none)], []);
  });
});
