/** What makes them three people. Whether it is any good can't be counted, but some habits can. */
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { ways } from '../../src/content/words/pick.ts';
import { called, choices, linesOf, SCENES, spent, VOICES, words } from '../../src/content/words/index.ts';
import type { Told } from '../../src/content/words/index.ts';
import { TAGS } from '../../src/content/words/types.ts';
import type { Mood, Tag } from '../../src/content/words/types.ts';
import type { LineId, PersonId } from '../../src/sim/index.ts';
import { ABOUT, ABOUTS, can, factsOf, IDS, said } from './cases.ts';

interface One { line: string; say: string; tags: readonly Tag[]; mood: Mood }

/** All that somebody ever says, scenes included. */
const everything = (who: PersonId): One[] => [
  ...IDS.flatMap((line) => ways(linesOf(VOICES[who], line)).map((way) => ({ line, ...way }))),
  ...Object.entries(SCENES).filter(([, one]) => one.who === who && one.say !== '').map(([line, one]) => ({ line, ...one })),
];
const of = (who: PersonId, line: LineId): One[] => everything(who).filter((one) => one.line === line);
const list = (all: readonly One[]): string[] => all.map(({ line, say }) => `${line}: ${say}`);

/** `{noise}` is an imitation, not a word. */
const count = (bubble: string): number => bubble.replace('{noise}', '').split(/\s+/).filter((word) => /[\p{L}\d]/u.test(word)).length;
const longest = ({ say }: One): number => Math.max(...say.split(' | ').map(count));

describe('three voices', () => {
  test('every tag is one we know', () => {
    for (const who of Object.keys(VOICES)) for (const { say, tags } of everything(who)) {
      assert.ok(tags.every((tag) => TAGS.includes(tag)) && !say.includes('#'), say);
    }
  });

  test('taking something back is for Hayri Bey, and not often', () => {
    const BACK = /(?:^|[.?!…,|]\s+)(?:no[,.] |well[,.] |not really|rather,|or rather|I mean|at least|it might|it did say|… yes\b)/i;
    // An answer may begin with "No", and so may what follows a question.
    const back = (who: PersonId) => everything(who).filter(({ line, say }) => BACK.test(say.replace(/^(No|Well)[,.] /, '').replace(/\? (\| )?No[,.] /g, '? ')) && !line.startsWith('answer.'));
    const { length } = back('hayri');
    assert.ok(length > 3 && length <= everything('hayri').length / 8, `${length}`);
    for (const who of ['fikret', 'sabri', 'seref']) assert.deepEqual(list(back(who)), []);
  });

  test('at least a third of everything is plain', () => {
    for (const who of Object.keys(VOICES)) {
      const all = everything(who);
      const plain = all.filter(({ tags }) => !tags.includes('joke')).length;
      assert.ok(plain >= all.length / 3, `${who}: ${plain} of ${all.length}`);
    }
  });

  test('Fikret runs on as often as he goes short, and when he is hurt he only goes short', () => {
    const calm = everything('fikret').filter(({ line, mood }) => !['quiet', 'sad'].includes(mood) && !/^(arrive\.watches|shake|amends|comeback)/.test(line));
    const hurt = everything('fikret').filter(({ line, mood }) => ['quiet', 'sad'].includes(mood) && line.startsWith('comeback'));
    const long = calm.filter((one) => longest(one) >= 9).length;
    assert.ok(long >= calm.length * 0.4 && long <= calm.length * 0.65, `${long} of ${calm.length}`);
    const short = hurt.filter((one) => one.say.split(' | ').every((bubble) => count(bubble) <= 9)).length;
    assert.ok(short >= hurt.length * 0.8, `${short} of ${hurt.length}`);
  });

  test('Sabri has five words, unless he shouts, and six for the key that he has hung up', () => {
    const wordy = everything('sabri').filter((one) => longest(one) > (/^It hangs here/.test(one.say) ? 6 : 5) && one.say !== one.say.toUpperCase());
    assert.deepEqual(list(wordy), []);
  });

  test('only Hayri Bey has a wife to talk about, and a car that is somebody', () => {
    for (const { say, tags } of everything('fikret')) assert.ok(!/\bwife\b/i.test(say) && !tags.includes('car'), say);
    for (const { say, tags } of everything('hayri')) if (/\bwife\b/i.test(say)) assert.ok(tags.includes('wife'), say);
  });

  test('repeating what was just said is no habit', () => {
    for (const who of ['hayri', 'fikret']) {
      const takes = of(who, 'hand.takes');
      const said = takes.filter(({ say }) => /^(good as new|not forever|it'll hold|something else|no charge|nothing)/i.test(say)).length;
      assert.ok(said <= takes.length / 3, `${who}: ${said} of ${takes.length}`);
      const pays = of(who, 'hand.pays');
      const numbers = pays.filter(({ say }) => say.startsWith('{price')).length;
      assert.ok(numbers <= pays.length / 3, `${who}: ${numbers} of ${pays.length}`);
    }
  });
});

describe('what somebody was on about today', () => {
  test('the wife comes up once a day at most, whatever happens', () => {
    for (const about of ABOUTS) for (let day = 1; day <= 5; day++) {
      const told: Told = {};
      let wife = 0;
      for (const line of IDS) for (const facts of factsOf(line).filter((one) => can('hayri', line, one)).slice(0, 12)) {
        if (/\bwife\b/.test(words(said('hayri', line, facts), { ...about, day }, told).bubbles.join(' '))) wife++;
      }
      assert.ok(wife <= 1, `day ${day}: ${wife}`);
    }
  });

  test('there is always something else to say', () => {
    for (const who of ['hayri', 'fikret']) for (const line of IDS) for (const facts of factsOf(line)) for (const about of ABOUTS) {
      const { all } = choices(said(who, line, facts), about);
      if (!can(who, line, facts) || line === 'street.gift') continue;
      for (const tag of ['wife', 'car', 'baker', 'passenger'] as const) assert.ok(all.some(({ tags }) => !tags.includes(tag)), `${who} ${line} ${tag}`);
    }
  });

  test('scenes are asked first', () => {
    const told: Told = { 'hayri#wife': [ABOUT.day] };
    assert.ok(spent('hayri.talks.3', ABOUT, told));
    assert.ok(!spent('hayri.talks.1', ABOUT, told));
    assert.ok(!spent('hayri.talks.3', { ...ABOUT, day: ABOUT.day + 1 }, told));
  });

  test('people are introduced once', () => {
    const told: Told = {};
    assert.equal(called('seref', ABOUT, told), 'Şeref, from the tea house');
    assert.equal(called('seref', ABOUT, told), ABOUT.names['seref']);
  });
});

describe('haggling', () => {
  /** What they would pay, shake by shake: they stay where they are as often as they move. */
  const SHAKES = [[35, 35, 35, 45, 50, 50, 60], [40, 50, 55, 55, 55, 55, 55, 55], [130, 140, 150, 160, 160, 170]] as const;

  /** Three customs of forty days, one haggle a day. */
  const season = (who: PersonId) => SHAKES.map((offers) => {
    const told: Told = {};
    return Array.from({ length: 40 }, (_, day) => offers.map((theirs, n) => {
      const { bubbles, seen = '' } = words(said(who, 'shake.offers', { count: n + 1, yours: 175, theirs }), { ...ABOUT, day, visit: day }, told);
      return { day, theirs, moved: n === 0 || theirs !== offers[n - 1], nth: new Set(offers.slice(0, n + 1)).size, say: bubbles.join(' '), seen };
    }));
  }).flat();

  const NUMBER = /thirty|forty|fifty|sixty|seventy/i;

  test('nobody says the same number twice in a row, and everybody only has two that come without a reason', () => {
    for (const who of ['hayri', 'fikret']) for (const haggle of season(who)) {
      const named: number[] = [];
      for (const { moved, say, seen, theirs, nth } of haggle) {
        const names = NUMBER.test(`${seen} ${say}`);
        if (moved && nth <= 2) assert.ok(names, `${who} ${theirs}`);
        if (names) named.push(theirs);
      }
      assert.equal(new Set(named).size, named.length, `${who} ${named.join(' ')}`);
      if (who === 'hayri') assert.ok(named.length <= 2);
    }
  });

  test('after two shakes without a word or a gesture something happens', () => {
    for (const who of ['hayri', 'fikret']) for (const haggle of season(who)) {
      assert.doesNotMatch(haggle.map(({ say, seen }) => (say + seen === '' ? '-' : '+')).join(''), /---/, who);
    }
  });

  test('where eighty-five could be eight hundred and fifty said short, they say that it is not', () => {
    const PLAIN = /everything|all of it|\bin all\b|\ball in\b|altogether|whole|a nought|that is all|heard right|\bNot (one|two|three|four|five|six|seven|eight|nine)|nowhere near|not even in two halves|underlines|What, for this/i;
    for (const who of ['hayri', 'fikret']) for (let seed = 1; seed <= 40; seed++) {
      const told: Told = {};
      const gap = (count: number, yours: number, theirs: number) => {
        const { bubbles, seen = '' } = words(said(who, 'shake.offers', { count, yours, theirs }), { ...ABOUT, seed, visit: seed }, told);
        return `${seen} ${bubbles.join(' ')}`;
      };
      assert.match(gap(1, 950, 85), PLAIN);
      assert.match(gap(2, 900, 95), PLAIN);
      assert.doesNotMatch(gap(1, 90, 50), PLAIN);
    }
  });

  test('whoever gives in to a price far from their own says so', () => {
    for (const who of ['hayri', 'fikret']) for (const [price, far] of [[80, true], [55, false]] as const) {
      const told: Told = {};
      words(said(who, 'shake.offers', { count: 1, yours: 90, theirs: 50 }), ABOUT, told);
      const deal = said(who, 'shake.deal', { price, opened: 90, whose: 'yours' });
      const { bubbles } = words(deal, ABOUT, told);
      const swallowed = choices(deal, ABOUT, { far: true }).all.map((one) => one.bubbles.join(' '));
      assert.equal(swallowed.includes(bubbles.join(' ')), far, bubbles.join(' '));
    }
  });

  test('whoever stays where they are mostly says nothing', () => {
    for (const who of ['hayri', 'fikret']) {
      const still = season(who).flat().filter(({ moved }) => !moved);
      const quiet = still.filter(({ say }) => say === '').length;
      assert.ok(quiet >= still.length * 0.6 && quiet < still.length, `${who}: ${quiet} of ${still.length}`);
    }
  });

  test('a quip is heard once in three weeks, and when they run out there is the number, or nothing', () => {
    const quips = (who: PersonId) => of(who, 'shake.offers').filter(({ tags }) => tags.includes('once'));
    assert.ok(quips('fikret').length >= 26);
    assert.ok(quips('fikret').filter(({ tags }) => !tags.includes('joke')).length >= quips('fikret').length / 2);
    for (const who of ['hayri', 'fikret']) {
      const told: Told = {};
      const heard = new Map<string, number>();
      let bare = 0;
      for (let day = 1; day <= 60; day++) for (let n = 1; n <= 5; n++) {
        const { bubbles } = words(said(who, 'shake.offers', { count: n, yours: 175, theirs: 100 + 5 * n }), { ...ABOUT, day, visit: day }, told);
        const say = bubbles.join(' ').replace(/a hundred( and [a-z-]+)?/i, '{theirs}');
        // Nothing at all is what Hayri Bey says after his second.
        if (say === '' || /^(All right, |Say |Make it |Let's say )?\{theirs\}(, then|, perhaps)?\.$/.test(say)) bare++;
        else {
          assert.ok(day - (heard.get(say) ?? -99) >= 21, `${who}, day ${day}: ${say}`);
          heard.set(say, day);
        }
      }
      assert.ok(bare > 100, `${bare}`);
    }
  });
});
