import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { demirkuyu } from '../../src/content/people/index.ts';
import { common } from '../../src/content/words/common.ts';
import { ways } from '../../src/content/words/pick.ts';
import { choices, linesOf, SCENES, scene, VOICES, words, you } from '../../src/content/words/index.ts';
import type { SceneId, Told } from '../../src/content/words/index.ts';
import type { LineId, PersonId } from '../../src/sim/index.ts';
import { ABOUT, ABOUTS, before, can, factsOf, FEAST, IDS, people, said, SINCE } from './cases.ts';

const count = (bubble: string): number => bubble.split(/\s+/).filter((word) => word !== '').length;

/** Whatever is said in the slice, by whoever says it, and in the common stock by anybody. */
const SPEAKERS: readonly PersonId[] = ['hayri', 'fikret', 'sabri', 'seref'];

/** Those who have words of their own only for the moments that count. */
const SOME = Object.keys(VOICES).filter((who) => !SPEAKERS.includes(who));
const has = (who: PersonId, line: LineId): boolean => linesOf(VOICES[who], line).length > 0;
/** Something they say on any day, and not only in a white dress, or about it. */
const usually = (who: PersonId, line: LineId): boolean => ways(linesOf(VOICES[who], line)).some((way) => way.if['feast'] === undefined && way.if['lastFeast'] === undefined);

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
            if (from !== who || all.length < 3) few.push(`${line} ${JSON.stringify(facts)}: ${from} ${all.length}`);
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

  test('whoever has words of their own for a moment has three, whatever it is about', () => {
    const few: string[] = [];
    for (const who of SOME) for (const line of IDS.filter((one) => usually(who, one))) for (const facts of factsOf(line)) {
      if (!can(who, line, facts)) continue;
      const { from, all } = choices(said(who, line, facts), ABOUT);
      if (from !== who || all.length < 3) few.push(`${who} ${line} ${JSON.stringify(facts)}: ${from} ${all.length}`);
    }
    assert.deepEqual(few.slice(0, 20), []);
  });

  test('she gets married once, and has two ways for whatever can be said to her that day', () => {
    const DAY: { readonly [L in LineId]?: (facts: Record<string, unknown>) => boolean } = {
      'arrive.first': () => true, 'telling.noise': ({ when }) => when === 'rolling', 'answer.now': ({ what }) => what === 'noise', 'answer.when': ({ when }) => when === 'rolling',
      'answer.since': ({ what, days }) => what === 'sudden' && days !== null, 'answer.no': ({ ask }) => ask === 'who' || ask === 'did', 'answer.unnoticed': ({ ask }) => ask === 'smell',
      'answer.needs': ({ what }) => what === 'wedding', 'answer.mine': ({ thing, was }) => thing === 'tins' && was === true,
      'claim.believes': () => true, 'claim.doubts': () => true, 'claim.relieved': () => true, 'claim.old_part': () => true, 'claim.waits': ({ stays }) => stays === false, 'claim.overnight': () => true,
      'deal.done_already': () => true, 'also.declines': () => true, 'proof.convinces': () => true, 'proof.shrugs': () => true,
      'shake.offers': () => true, 'shake.insulted': () => true, 'shake.not_yet': () => true, 'shake.deal': () => true, 'shake.leaves': () => true,
      'leave.whole': () => true, 'hand.still': () => true, 'hand.new': () => true, 'hand.takes': () => true, 'hand.pays': () => true,
      'tea.takes': () => true, 'watch.stays': () => true, 'own.hears': ({ what }) => what !== 'failed',
    };
    const few: string[] = [];
    for (const [line, comes] of Object.entries(DAY) as [LineId, (facts: Record<string, unknown>) => boolean][]) for (const facts of factsOf(line).filter(comes)) for (const one of before(line, facts)) {
      const { from, all } = choices(said('bride', line, facts), FEAST, one);
      if (from !== 'bride' || all.length < 2) few.push(`${line} ${JSON.stringify(facts)}: ${from} ${all.length}`);
      for (const { say, bubbles } of all) if (bubbles.length > 2 || bubbles.some((bubble) => count(bubble) > 14 || count(bubble) === 0)) few.push(`${line}: ${say}`);
    }
    assert.deepEqual([...new Set(few)].slice(0, 20), []);
  });

  test('nothing is written that nobody could ever say', () => {
    const never: string[] = [];
    for (const [who, stock] of [...Object.entries(VOICES), ['nurten', common] as const]) {
      for (const line of IDS) {
        const used = new Set(factsOf(line).flatMap((facts) => [...ABOUTS, ...(who === 'bride' ? [FEAST, SINCE] : [])].flatMap((about) => before(line, facts).flatMap((one) => choices(said(who, line, facts), about, one).all.map(({ id }) => id)))));
        for (const { id, say } of ways(linesOf(stock, line))) if (!used.has(id)) never.push(`${who} ${line}: ${say}`);
      }
    }
    assert.deepEqual(never, []);
  });
});

describe('what a bubble looks like', () => {
  test('at most two of them, fourteen words each, and every slot is filled', () => {
    const bad = new Set<string>();
    for (const who of [...SPEAKERS, 'nurten', ...SOME]) for (const line of IDS.filter((one) => !SOME.includes(who) || has(who, one))) for (const facts of factsOf(line)) for (const about of ABOUTS) {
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
    for (const who of Object.keys(VOICES)) for (const line of IDS) for (const facts of factsOf(line).slice(0, 40)) {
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

describe('when it matters', () => {
  const customers = Object.keys(people).filter((who) => people[who]!.from !== 'street');
  /** What one sees and hears, before anything is filled in. */
  const stock = (who: PersonId, line: LineId) => ways(linesOf(VOICES[who], line));

  test('everybody hears "That was me" in their own way, and somebody says nothing at all', () => {
    const all = customers.flatMap((who) => stock(who, 'own.hears').map(({ say, seen = '' }) => `${seen} ${say}`));
    assert.ok(customers.every((who) => has(who, 'own.hears')));
    assert.deepEqual(all.filter((one, i) => all.indexOf(one) !== i), []);
    const silent = customers.filter((who) => stock(who, 'own.hears').every(({ say }) => say === ''));
    assert.deepEqual(silent, ['salih']);
    // The one who always talks doesn't, unless it is about something you can put into a word.
    const sometimes = customers.filter((who) => stock(who, 'own.hears').some(({ say, seen }) => say === '' && seen !== undefined));
    assert.ok(sometimes.length >= customers.length - 2, `${sometimes.join(' ')}`);
  });

  /** Whoever thanks you knows what you told them, and nothing else. Neither does whoever has written it. */
  test('no thank you says anything about whether it is deserved', () => {
    const KNOWS = /honest|truth|\btrue\b|\blie[sd]?\b|\blying to\b|decent|pretend|deserv|\btrust|admit|confess|conscience|could have (told|said)|told me what|said what|\bproud/i;
    const thanks = WRITTEN.filter(({ line }) => line.startsWith('thanks.'));
    assert.ok(thanks.length > 100);
    assert.deepEqual(thanks.filter(({ say }) => KNOWS.test(say)).map(({ say }) => say), []);
  });

  test('nobody quotes a sentence of yours that you never said', () => {
    // What counts as `holds` may have been mended for now and handed back as good as new.
    for (const { who, line, say } of WRITTEN.filter((one) => one.line.startsWith('thanks.') && /you said (that )?it('ll| would|)? hold/i.test(one.say))) {
      const way = ways(linesOf(who === 'anybody' ? common : VOICES[who], line)).find((one) => one.say === say)!;
      assert.equal(way.if['say'], 'holds', say);
    }
  });

  /** What two strangers heard too often when they read it all in one go. */
  test('nobody has the writer\'s habits', () => {
    const all = Object.entries({ ...VOICES, anybody: common }).flatMap(([who, stock]) => IDS.flatMap((line) => ways(linesOf(stock, line)).map(({ say, seen = '' }) => ({ who, line, say, seen }))));
    const who = (habit: RegExp) => all.filter(({ say }) => habit.test(say)).map((one) => one.who);
    assert.ok(who(/\b(fell|fall|falls|was|were) asleep\b|\bslept\b/i).length <= 2);
    assert.equal(who(/(didn't|doesn't|hasn't) (say|said) a word/i).length, 1);
    const quiet = who(/\bit's so quiet\b/i);
    assert.ok(new Set(quiet).size === quiet.length && !quiet.includes('anybody'), `${quiet.join(' ')}`);
    assert.deepEqual([...new Set(who(/^And that\?/))], ['fikret']);
    const seen = [...all.map((one) => one.seen), ...Object.values(SCENES).map(({ note }) => note)];
    assert.ok(seen.filter((one) => /and puts (it|them) (away|back)|takes (it|them) (down|off) again|closes it again|leaves it in/.test(one)).length <= 2);
    // "Statement. Tiny undercut."
    const under = all.filter((one) => {
      const [last = '', before = ''] = one.say.split(/(?<=[.?!…]) (?:\| )?/).reverse();
      return one.who === 'anybody' && /^(thanks|own|hand\.new|old_part|also|answer\.(no|un|needs)|telling\.wants|arrive\.heard|comeback\.(and|tool|worse|broken))/.test(one.line)
        && /[.!]$/.test(before) && /[.!]$/.test(last) && last.split(' ').length <= 6;
    });
    assert.deepEqual(under.map(({ say }) => say), []);
  });

  test('after three mouths it is another story', () => {
    const last = (who: PersonId, line: LineId, story: string) => {
      const facts = factsOf(line).find((one) => one['story'] === story && one['whom'] === null)!;
      return [1, 2, 3, 4].map((seed) => words(said(who, line, facts), { ...ABOUT, seed }, {}).bubbles.join(' '));
    };
    for (const story of ['lie', 'danger', 'denied', 'dear', 'insult', 'failed', 'held', 'free', 'amends', 'praise']) {
      const [seref, fikret, anybody] = [last('seref', 'street.seref', story), last('fikret', 'arrive.heard', story), last('nurten', 'arrive.heard', story)] as const;
      assert.equal(new Set([...seref, ...fikret, ...anybody]).size, new Set(seref).size + new Set(fikret).size + new Set(anybody).size, story);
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
      const [facts] = factsOf(line);
      // Nobody brings news of themselves.
      const { bubbles, seen } = words(said(who, line, facts!['from'] === who ? { ...facts, from: 'anahit' } : facts!), ABOUT, {});
      assert.ok(bubbles.length > 0 || seen !== undefined, `${who} ${line}`);
    }
  });
});
