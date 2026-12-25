/** The budget for wit, and the habits that come with it. What a visit has too much of can be counted. */
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { arrange, choices, linesOf, nextScene, scene, SCENES, VOICES, words } from '../../src/content/words/index.ts';
import type { About, Told } from '../../src/content/words/index.ts';
import { ways } from '../../src/content/words/pick.ts';
import { MOTIFS, TURNS } from '../../src/content/words/types.ts';
import type { Tag } from '../../src/content/words/types.ts';
import { BACK, BEATS, chained, FORMS, MOST, OTHERS } from '../../src/content/words/wit.ts';
import type { LineId, PersonId } from '../../src/sim/index.ts';
import { ABOUT, ABOUTS, before, can, factsOf, IDS, said } from './cases.ts';
import { borrowed, twice, visitsIn, weeks, winks } from './chance.ts';
import type { Heard } from './play.ts';

const TWO = ['hayri', 'fikret'] as const;
const stranger = (who: PersonId): boolean => MOST[who] === undefined;

/** Sixteen visits a seed, by dice, and every seed is one game. */
const SCRIPTS = Array.from({ length: 24 }, (_, seed) => weeks(seed + 1, 8));
const WEEKS = SCRIPTS.map(visitsIn);
const VISITS = WEEKS.flat();
const of = (who: PersonId): Heard[][] => VISITS.map((visit) => visit.filter((one) => one.who === who)).filter((visit) => visit.length > 0);
const show = (visit: readonly Heard[]): string => visit.map(({ who, line, tags, bubbles }) => `${who} ${line} [${tags.join(' ')}] ${bubbles.join(' | ')}`).join('\n');
const having = (visit: readonly Heard[], tag: Tag): number => visit.filter(({ tags }) => tags.includes(tag)).length;

/** Everything somebody has, scenes included. */
const stock = (who: PersonId): { line: string; say: string; tags: readonly Tag[] }[] => [
  ...IDS.flatMap((line) => ways(linesOf(VOICES[who], line)).map((way) => ({ line, ...way }))),
  ...Object.entries(SCENES).filter(([, one]) => one.who === who && one.say !== '').map(([line, one]) => ({ line, ...one })),
];

/** What he says or does when he doesn't move. */
const STAYS = new Set(ways(linesOf(VOICES['fikret'], 'shake.offers')).filter((way) => way.if['moved'] === false).map(({ say, seen }) => say || seen!));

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

  test('Hayri Bey names two numbers, and after two that go unanswered something happens', () => {
    for (const who of TWO) for (const visit of of(who)) {
      const offers = visit.filter(({ line }) => line === 'shake.offers');
      const numbers = offers.filter(({ bubbles }) => /twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred/i.test(bubbles.join(' '))).length;
      if (who === 'hayri') assert.ok(numbers <= 2, show(visit));
      assert.doesNotMatch(offers.map(({ bubbles, seen }) => (bubbles.length === 0 && seen === null ? '-' : '+')).join(''), /---/, show(visit));
    }
  });

  test('he tells it another way every time', () => {
    const reports = of('hayri').filter((visit) => !visit.some(({ back }) => back)).map((visit) => visit.filter(({ line }) => line!.startsWith('telling.')).map(({ line }) => line).join(' '));
    assert.ok(new Set(reports).size >= 6);
    const bare = reports.filter((one) => !one.includes('notes')).length;
    assert.ok(bare > reports.length / 5, `${bare} of ${reports.length}`);
  });
});

describe('nobody hears the same thing twice', () => {
  test('nobody says a sentence again within six of their own visits', () => {
    const all = new Set(SCRIPTS.flatMap((script) => [...twice(script).keys()]));
    assert.deepEqual([...all], []);
  });

  test('except for what they are supposed to say every time, and there is little of that', () => {
    // What one only sees may come again: nobody quotes a gesture.
    for (const who of Object.keys(VOICES)) assert.ok(stock(who).filter(({ say, tags }) => say !== '' && tags.includes('runner')).length <= 6, who);
  });

  test('nobody without a voice of their own says what another stranger has said in the last three days, if there is anything else', () => {
    assert.deepEqual([1, 2, 3, 4, 5, 6].flatMap(borrowed), []);
  });

  test('two people who start on the same day are told it in other words', () => {
    for (const who of TWO) {
      assert.ok(ways(linesOf(VOICES[who], 'arrive.first')).length >= 8, who);
      const begins = SCRIPTS.map((script) => script.filter((one) => one.who === who && one.bubbles.length > 0).slice(0, 3).map(({ way }) => way).join('\n'));
      assert.ok(new Set(begins).size >= begins.length - 1, `${who}: ${new Set(begins).size} of ${begins.length}`);
      const doors = new Set(Array.from({ length: 60 }, (_, seed) => words(said(who, 'arrive.first', {}), { ...ABOUT, seed }, {}).bubbles.join(' ')));
      assert.ok(doors.size >= 8, `${who}: ${doors.size}`);
    }
  });
});

describe('the red lamp', () => {
  const lamps = (who: PersonId, about: About) => {
    const told: Told = {};
    const noise = { when: 'cold', place: null, impression: { kind: 'squeal', rhythm: 'even', rate: 4, loud: 0.5, sure: 0.9 } };
    const lines = arrange([said(who, 'telling.noise', noise), said(who, 'telling.also', { what: 'lamp' }), said(who, 'telling.notes', { since: 2, rain: false })], about);
    return { lines, spoken: lines.map((one) => words(one, about, told)), at: lines.findIndex(({ line }) => line === 'telling.also') };
  };

  test('comes first, later, at the car door, or not at all', () => {
    for (const who of TWO) {
      const all = Array.from({ length: 300 }, (_, visit) => lamps(who, { ...ABOUT, seed: visit, visit }));
      const count = (is: (one: (typeof all)[number]) => boolean): number => all.filter(is).length / all.length;
      const never = count(({ spoken, at }) => spoken[at]!.bubbles.length === 0);
      assert.ok(never > 0.25 && never < 0.42, `${who}: ${never}`);
      assert.ok(count(({ at }) => at === 0) > 0.1);
      const door = all.filter(({ spoken, at }) => spoken[at]!.seen !== undefined);
      assert.ok(door.length > 0.1 * all.length && door.every(({ lines, at }) => at === lines.length - 1));
      assert.ok(new Set(all.map(({ spoken, at }) => spoken[at]!.bubbles.join(' '))).size >= 12, who);
    }
  });

  test('is never kept back by somebody who came because of it, or has come back', () => {
    for (const who of TWO) for (let visit = 0; visit < 40; visit++) {
      const back = { ...ABOUT, visit, back: true };
      assert.ok(words(said(who, 'telling.lamp', { when: 'warm', place: null }), { ...ABOUT, visit }, {}).bubbles.length > 0);
      assert.ok(words(said(who, 'telling.also', { what: 'lamp' }), back, {}).bubbles.length > 0);
    }
  });
});

describe('Sabri Usta', () => {
  test('whatever has a pause in it and then lands is noted as that', () => {
    const secret = stock('sabri').filter(({ say, tags }) => say.includes(' | ') !== tags.includes('beats'));
    assert.deepEqual(secret.map(({ say }) => say), []);
  });

  test('does that one time in four at most, and never twice in a day', () => {
    let some = 0;
    for (const script of SCRIPTS) {
      const seen = script.filter((one) => one.who === 'sabri');
      const beats = seen.filter(({ tags }) => tags.includes('beats')).length;
      assert.ok(beats <= Math.ceil(seen.length / BEATS['sabri']!), `${beats} of ${seen.length}\n${show(seen)}`);
      some += beats;
    }
    assert.ok(some > SCRIPTS.length / 2, `${some}`);
    const told: Told = {};
    // An evening on which all three of them fit.
    const evening = { ...ABOUT, around: { ...ABOUT.around, car: false, said: ['new', 'holds'], untrue: ['patch'], amends: true } } as const;
    const row = ['sabri.evening.1', 'sabri.evening.2', 'sabri.after.1'] as const;
    assert.equal(nextScene(row, evening, told), 'sabri.evening.1');
    scene('sabri.evening.1', ABOUT, told);
    assert.equal(nextScene(row, { ...evening, visit: 4 }, told), null);
    for (const id of ['sabri.quiet.1', 'sabri.plain.1', 'sabri.shouts.1'] as const) scene(id, ABOUT, told);
    assert.equal(nextScene(row, evening, told), null);
    assert.equal(nextScene(row, { ...evening, day: ABOUT.day + 1 }, told), 'sabri.evening.2');
  });

  test('half of what he has is a gesture, a shout, or about supper', () => {
    const all = Object.entries(SCENES).filter(([, one]) => one.who === 'sabri');
    assert.ok(all.filter(([, { tags }]) => !tags.includes('beats') && !tags.includes('joke')).length > all.length / 2);
  });
});

describe('what the others leave to him', () => {
  /** Where it hurts, where they part, and where they are telling something. */
  const TENDER = /^(comeback|amends|gossip|hand)\.|^shake\.deal$|\.(talks|asides|leaves)\./;
  /** Two that everybody quotes, and that are no turn: one is counting, the other has read a map all his life. */
  const KEPT = ["Guess what they wanted at Sabri's. | Higher. Higher. Keep going.", 'My wife drove. I had the map. | We never got lost, and we never agreed.'];

  test('two plain sentences with a pause between them, the second a short one, are noted as that', () => {
    for (const who of TWO) {
      const secret = stock(who).filter(({ line, say, tags }) => {
        const [first, second] = say.split(' | ');
        return TENDER.test(line) && second !== undefined && /\.$/.test(first!) && /^[^…].*\.$/.test(second) && second.split(' ').length <= 8 && !tags.includes('beats') && !KEPT.includes(say);
      });
      assert.deepEqual(secret.map(({ say }) => say), who === 'fikret' ? ["You've got something on your face. | Other side."] : []);
    }
    assert.ok(stock('fikret').filter(({ tags }) => tags.includes('beats')).length <= 7);
  });

  test('Hayri Bey does it once in a while, and Fikret hardly ever', () => {
    let some = 0;
    for (const script of SCRIPTS) for (const who of TWO) {
      const seen = script.filter((one) => one.who === who);
      const beats = having(seen, 'beats');
      assert.ok(beats <= Math.ceil(seen.length / BEATS[who]!), `${who}: ${beats} of ${seen.length}`);
      some += beats;
    }
    assert.ok(some > SCRIPTS.length, `${some}`);
  });
});

describe('answers that could be a form', () => {
  const share = (all: readonly Heard[], { line: where, says }: (typeof FORMS)[keyof typeof FORMS]): [forms: number, answers: number] => {
    const answers = all.filter(({ line }) => where.test(line ?? ''));
    return [answers.filter(({ way }) => says.test(way)).length, answers.length];
  };

  test('one in five begins with the part, and one handshake in four with the price said back', () => {
    for (const [form, most] of [[FORMS.part, 5], [FORMS.price, 4]] as const) for (const who of TWO) {
      let forms = 0;
      for (const script of SCRIPTS) {
        const [some, all] = share(script.filter((one) => one.who === who), form);
        assert.ok(some <= Math.ceil(all / most), `${who}: ${some} of ${all}`);
        forms += some;
      }
      assert.ok(forms > 0, `${who} never does`);
    }
  });

  test('and there is enough else to say', () => {
    for (const who of TWO) for (const { line, says } of Object.values(FORMS)) {
      const all = stock(who).filter((one) => line.test(one.line));
      assert.ok(all.filter(({ say }) => says.test(say)).length <= all.length / 4, who);
    }
  });
});

describe('the first money of the day', () => {
  const pays = (who: PersonId, day: number, told: Told, seed = ABOUT.seed) =>
    words(said(who, 'hand.pays', { price: 60, agreed: 60, with: null }), { ...ABOUT, seed, siftah: true, day, visit: day }, told);
  const WHY = /luck\b.+|.+\bluck|first/i;

  test('is explained once in a game, and after that it falls', () => {
    for (const who of TWO) for (let seed = 1; seed <= 20; seed++) {
      const told: Told = {};
      const all = Array.from({ length: 30 }, (_, day) => pays(who, day + 1, told, seed));
      assert.match(all[0]!.bubbles.join(' '), WHY, who);
      for (const { bubbles, seen } of all.slice(1)) {
        assert.match(seen ?? '', /floor|down/, who);
        assert.ok(bubbles.length === 0 || bubbles.join(' ') === 'For luck.', bubbles.join(' '));
      }
      const quiet = all.slice(1).filter(({ bubbles }) => bubbles.length === 0).length;
      assert.ok(quiet > 15, `${who}: ${quiet}`);
    }
    for (const script of SCRIPTS) for (const who of TWO) {
      assert.ok(having(script.filter((one) => one.who === who), 'custom') <= 1);
    }
  });

  test('whoever saw the opening has heard it already', () => {
    const told: Told = {};
    scene('hayri.opening.6', ABOUT, told);
    assert.ok(['', 'For luck.'].includes(pays('hayri', ABOUT.day, told).bubbles.join(' ')));
    assert.match(pays('fikret', ABOUT.day, told).bubbles.join(' '), WHY);
  });
});

describe('Fikret goes short', () => {
  const spoken = of('fikret').map((visit) => visit.filter(({ bubbles, line }) => bubbles.length > 0 && line !== 'gossip.tells'));

  test('at most every other time has he two commas in one breath', () => {
    for (const visit of spoken) {
      const long = visit.filter(({ bubbles }) => chained(bubbles)).length;
      assert.ok(long <= Math.ceil(visit.length / 2), `${long} of ${visit.length}\n${show(visit)}`);
    }
    const all = spoken.flat();
    const long = all.filter(({ bubbles }) => chained(bubbles)).length;
    assert.ok(long > all.length / 6 && long < all.length * 0.45, `${long} of ${all.length}`);
  });

  test('a number, a comma and a remark once in a handshake', () => {
    const offers = ways(linesOf(VOICES['fikret'], 'shake.offers'));
    const secret = offers.filter(({ say, tags }) => /^\{theirs\}, (?!then\.)/.test(say) !== tags.includes('remark'));
    assert.deepEqual(secret.map(({ say }) => say), []);
    for (const visit of of('fikret')) assert.ok(having(visit, 'remark') <= 1, show(visit));
  });

  test('from the third number on something happens, or he keeps it to himself', () => {
    const events = new Set(ways(linesOf(VOICES['fikret'], 'shake.offers')).filter((way) => way.if['event'] === true || way.if['gap'] === true).map(({ say }) => say));
    let third = 0;
    for (const visit of of('fikret')) {
      const numbers = visit.filter(({ line, way, seen, bubbles }) => line === 'shake.offers' && (bubbles.length > 0 || seen !== null) && !STAYS.has(way || seen!));
      for (const { way } of numbers.slice(2)) assert.ok(events.has(way), way);
      third += numbers.slice(2).length;
    }
    assert.ok(third > 10, `${third}`);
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
      // And what is told once in a game only comes up while it hasn't been.
      const rationed: readonly Tag[] = [...MOTIFS, ...TURNS].filter((tag) => tag !== 'custom');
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
    const early = WEEKS.map((week) => week.flat().filter(({ who }) => who === 'fikret').slice(0, 60).map(({ bubbles, seen }) => [seen, ...bubbles].join(' ')).join('\n'));
    for (const secret of [/rank/, /count|added up|in this pocket/i]) {
      const heard = early.filter((one) => secret.test(one)).length;
      assert.ok(heard >= early.length / 2, `${secret}: ${heard} of ${early.length}`);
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
    assert.ok(plain.every(({ tags }) => tags.every((tag) => tag === 'runner')));
  });

  test('once everybody has heard it, there is no gossip about it', () => {
    const told: Told = {};
    const heard = Array.from({ length: 6 }, (_, day) => ['seref', 'riza', 'zeki'].map((to) =>
      words(said('fikret', 'gossip.tells', { to, story: 'held', whom: 'fikret', part: 'belt', price: 175 }), { ...ABOUT, day, visit: null }, told).bubbles.join(' '))).flat().filter((say) => say !== '');
    assert.ok(heard.length >= 6 && new Set(heard).size === heard.length, heard.join('\n'));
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
