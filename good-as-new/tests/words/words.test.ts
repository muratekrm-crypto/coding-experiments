import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { demirkuyu } from '../../src/content/people/index.ts';
import { common } from '../../src/content/words/common.ts';
import { ways } from '../../src/content/words/pick.ts';
import { choices, linesOf, SCENES, scene, VOICES, words, you } from '../../src/content/words/index.ts';
import type { SceneId, Told } from '../../src/content/words/index.ts';
import type { LineId, PersonId } from '../../src/sim/index.ts';
import { ABOUT, ABOUTS, before, BORROWED, can, factsOf, IDS, people, said } from './cases.ts';

const count = (bubble: string): number => bubble.split(/\s+/).filter((word) => word !== '').length;

/** Whatever is said in the slice, by whoever says it, and in the common stock by anybody. */
const SPEAKERS: readonly PersonId[] = ['hayri', 'fikret', 'sabri', 'seref'];

/** Everything in the stocks, before anything is filled in. */
const WRITTEN = [...Object.entries(VOICES), ['anybody', common] as const].flatMap(([who, stock]) =>
  IDS.flatMap((line) => ways(linesOf(stock, line)).map(({ say }) => ({ who, line, say }))));

describe('enough to say', () => {
  for (const who of SPEAKERS) {
    test(`${who} has three ways for everything that can come up, all in their own voice`, () => {
      const few: string[] = [];
      for (const line of IDS) for (const facts of factsOf(line)) {
        if (!can(who, line, facts)) continue;
        for (const about of ABOUTS) {
          for (const one of before(line, facts)) {
            const { from, all } = choices(said(who, line, facts), about, one);
            if ((from !== who && !BORROWED.includes(line)) || all.length < 3) few.push(`${line} ${JSON.stringify(facts)}: ${from} ${all.length}`);
          }
        }
      }
      assert.deepEqual(few.slice(0, 20), []);
    });
  }

  test('anybody else in the street has at least two', () => {
    const few: string[] = [];
    for (const line of IDS) for (const facts of factsOf(line)) for (const about of ABOUTS) {
      const { all } = choices(said('nurten', line, facts), about);
      if (all.length < 2) few.push(`${line} ${JSON.stringify(facts)}: ${all.length}`);
    }
    assert.deepEqual(few.slice(0, 20), []);
  });

  test('nothing is written that nobody could ever say', () => {
    const never: string[] = [];
    for (const [who, stock] of [...Object.entries(VOICES), ['nurten', common] as const]) {
      for (const line of IDS) {
        const used = new Set(factsOf(line).flatMap((facts) => ABOUTS.flatMap((about) => before(line, facts).flatMap((one) => choices(said(who, line, facts), about, one).all.map(({ id }) => id)))));
        for (const { id, say } of ways(linesOf(stock, line))) if (!used.has(id)) never.push(`${who} ${line}: ${say}`);
      }
    }
    assert.deepEqual(never, []);
  });
});

describe('what a bubble looks like', () => {
  test('at most two of them, fourteen words each, and every slot is filled', () => {
    const bad = new Set<string>();
    for (const who of [...SPEAKERS, 'nurten']) for (const line of IDS) for (const facts of factsOf(line)) for (const about of ABOUTS) {
      for (const { say, bubbles } of before(line, facts).flatMap((one) => choices(said(who, line, facts), about, one).all)) {
        if (bubbles.length > 2) bad.add(`${line}: ${say}`);
        for (const bubble of bubbles) if (count(bubble) > 14 || count(bubble) === 0 || /[{}|]|undefined|null|NaN|\s\s/.test(bubble)) bad.add(`${line}: ${say}`);
      }
    }
    assert.deepEqual([...bad], []);
  });

  test('every part and every material can be talked about', () => {
    const { kits } = { kits: demirkuyu.kinds };
    for (const part of Object.keys(kits)) for (const line of IDS) {
      const [facts] = factsOf(line).filter((one) => 'part' in one && one['part'] !== null);
      if (facts === undefined) continue;
      for (const who of SPEAKERS) assert.doesNotThrow(() => words(said(who, line, { ...facts, part }), ABOUT, {}));
    }
    for (const material of Object.keys(demirkuyu.materials)) {
      const facts = { ...factsOf('comeback.patch_sold_as_new')[0]!, material };
      assert.ok(choices(said('fikret', 'comeback.patch_sold_as_new', facts), ABOUT).all.length >= 3);
    }
  });

  test('sentences begin with a capital', () => {
    for (const who of SPEAKERS) for (const line of IDS) for (const facts of factsOf(line).slice(0, 40)) {
      if ('impression' in facts) continue;
      for (const { bubbles } of choices(said(who, line, facts), ABOUT).all) for (const bubble of bubbles) {
        assert.match(bubble, /^[^\p{L}]*\p{Lu}/u, `${line}: ${bubble}`);
      }
    }
  });

  test('scenes keep to it too, and those without words say what is done', () => {
    const long: string[] = [];
    for (const [id, { say, how, note }] of Object.entries(SCENES)) {
      const { bubbles } = scene(id as SceneId, ABOUT, {});
      assert.equal(bubbles.length === 0, how === 'does', id);
      assert.ok(note.length > 0, id);
      if (bubbles.length > 2 || bubbles.some((bubble) => count(bubble) > 14)) long.push(`${id}: ${say}`);
    }
    assert.deepEqual(long, []);
  });

  test('what you say yourself is short', () => {
    const all = [you.ASK, you.CLAIM, you.SAY, you.SHOW, you.AMENDS].flatMap((one) => Object.values(one));
    for (const one of [...all, you.TEA, you.AWAY]) assert.ok(count(one) <= 9, one);
  });
});

describe('nobody says too much', () => {
  /** Names of parts, and what people call them for short. */
  const PARTS = new RegExp(`\\b(${[
    ...Object.values(demirkuyu.kinds).map(({ name }) => name).filter((name) => !['cover', 'cap', 'door', 'seat', 'wheel', 'spring', 'jack', 'panel', 'fan', 'head', 'lamp'].includes(name)),
    'belt', 'leads?', 'plugs?', 'hoses?', 'pump', 'bearing', 'clamp', 'nuts?', 'tappets?', 'valves?', 'points', 'cap', 'ignition', 'spark', 'coolant',
  ].join('|')})\\b`, 'i');

  test('no part is named before you have named one', () => {
    const early = WRITTEN.filter(({ line, say }) => /^(arrive|telling|answer|tea|watch)\./.test(line) && PARTS.test(say)).map(({ say }) => say);
    const inScenes = Object.values(SCENES).filter(({ say }) => PARTS.test(say)).map(({ say }) => say);
    assert.deepEqual([...early, ...inScenes], []);
    // Those who are meant to name one name the one they are told to, which is never looked up in the car.
    for (const line of ['telling.cousin', 'telling.expert'] as const) for (const { say } of ways(linesOf(common, line))) assert.match(say, /\{part/);
  });

  test('later, nobody names a part except the one it is about', () => {
    const named = WRITTEN.filter(({ say }) => PARTS.test(say)).map(({ say }) => say);
    assert.deepEqual(named, []);
  });

  test('whoever knows when it does that says so with the noise', () => {
    const silent = [...Object.entries(VOICES), ['anybody', common] as const].flatMap(([who, stock]) => ways(linesOf(stock, 'telling.noise'))
      .filter(({ say, if: only }) => !/\{when\}/.test(say) && only['when'] === undefined).map(({ say }) => `${who}: ${say}`));
    assert.deepEqual(silent, []);
  });

  test('only words the street uses are Turkish, and only once you have earned it are you usta', () => {
    const NAMES = ['Şeref', 'ŞEREF', 'Rıza', 'RIZA'];
    for (const { say, line, who } of WRITTEN) {
      const foreign = say.match(/\S*[çğıöşüÇĞİÖŞÜ]\S*/g) ?? [];
      assert.deepEqual(foreign.filter((word) => !NAMES.includes(word.replace(/'s\b/, '').replace(/[^\p{L}]/gu, ''))), [], say);
      if (/, usta\b/.test(say)) assert.equal(line, 'shake.usual', `${who}: ${say}`);
    }
  });
});

describe('told', () => {
  /** How offers are made, and kept quiet about, is in voices.test.ts. */
  const cases = (who: PersonId): [LineId, Record<string, unknown>][] =>
    IDS.filter((line) => line !== 'shake.offers').flatMap((line) => factsOf(line).filter((facts) => can(who, line, facts)).slice(0, 60).map((facts): [LineId, Record<string, unknown>] => [line, facts]));

  test('the same thing three days running, three times other words, and never twice in a row after that', () => {
    for (const who of ['hayri', 'fikret']) for (const [line, facts] of cases(who)) {
      const told: Told = {};
      const heard = Array.from({ length: 9 }, (_, n) => {
        const { seen = '', bubbles } = words(said(who, line, facts), { ...ABOUT, day: ABOUT.day + n, visit: n }, told);
        return [...(bubbles.length > 0 ? [] : [seen]), ...bubbles].join(' | ');
      });
      assert.equal(new Set(heard.slice(0, 3)).size, 3, `${who} ${line} ${JSON.stringify(facts)}`);
      heard.forEach((one, i) => assert.ok(one === '' || one !== heard[i + 1], line));
    }
  });

  test('the same input gives the same words, also after a save', () => {
    const told: Told = {};
    for (const [line, facts] of cases('fikret')) {
      const copy = JSON.parse(JSON.stringify(told)) as Told;
      const one = words(said('fikret', line, facts), ABOUT, copy);
      assert.deepEqual(one, words(said('fikret', line, facts), ABOUT, told));
      assert.deepEqual(copy, told);
    }
  });

  test('it never grows beyond what there is to say', () => {
    const told: Told = {};
    const facts = factsOf('hand.pays')[8]!;
    for (let day = 1; day < 200; day++) words(said('fikret', 'hand.pays', facts), { ...ABOUT, day }, told);
    assert.ok(told['fikret/hand.pays']!.length <= ways(linesOf(VOICES['fikret'], 'hand.pays')).length);
  });

  test('a line that knows more comes before one that fits always', () => {
    const facts = { part: 'lead', price: 60, days: 3, how: 'towed', material: 'tape' };
    const { bubbles } = words(said('fikret', 'comeback.patch_sold_as_new', facts), { ...ABOUT, weather: 'rain' }, {});
    assert.match(bubbles.join(' '), /She had to walk|in the rain/);
  });

  test('everybody in the street can open their mouth', () => {
    for (const who of Object.keys(people)) for (const line of IDS) {
      const { bubbles, seen } = words(said(who, line, factsOf(line)[0]!), ABOUT, {});
      assert.ok(bubbles.length > 0 || seen !== undefined, `${who} ${line}`);
    }
  });
});
