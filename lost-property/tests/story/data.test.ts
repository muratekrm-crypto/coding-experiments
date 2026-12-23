import assert from 'node:assert/strict';
import { test } from 'node:test';
import words from '../strings/story.json' with { type: 'json' };
import { makeStrings } from '../../src/core/strings.ts';
import { type LintOptions, lintStory } from '../../src/story/lint.ts';
import { sample } from '../../src/story/sample/index.ts';
import type { Book, Case, FindLine } from '../../src/story/types.ts';
import { changed, claimant } from './help.ts';

const errors = (b: Book, o?: LintOptions): string[] => lintStory(b, { quick: true, ...o }).filter(p => p.level === 'error').map(p => `${p.where}: ${p.what}`);
/** Exactly this is wrong, and it is said where. */
const finds = (b: Book, what: RegExp, o?: LintOptions): void => { const e = errors(b, o); assert.ok(e.some(x => what.test(x)), `${what} not in:\n${e.join('\n')}`); };
const t01 = (change: (c: Case) => Partial<Case>): Book => changed('t01', change);
const find = (change: (f: FindLine) => Partial<FindLine>): Book => ({ ...sample, finds: sample.finds.map(f => ({ ...f, ...change(f) })) });
const text = (more: Record<string, string | string[]>, without: string[] = []): Book => {
  const all = makeStrings(words), left = Object.fromEntries(all.keys().filter(k => !without.includes(k)).map(k => [k, all.list(k)]));
  return { ...sample, strings: makeStrings({ ...left, ...more }) };
};

test('the game and the sample are free of errors and warnings', () => { assert.deepEqual(lintStory(), []); });

test('strings: missing, unused, wrong number, given twice', () => {
  finds(text({}, ['t01.nunn.good']), /no string t01\.nunn\.good/);
  finds(text({}, ['t01.nunn.ask.where']), /no string t01\.nunn\.ask\.where/);
  finds(text({}, ['people.orde.no']), /no string people\.orde\.no/);
  finds(text({}, ['find.beater.hint.owner']), /no string find\.beater\.hint\.owner/);
  finds(text({}, ['t01.trap.turned']), /t01\.trap\.turned/);
  finds(text({ 't01.nunn.show.nothing': 'Eh?' }), /nothing called nothing can be shown/);
  finds(text({ 't01.nunn.goood': 'Eh?' }), /never says this/);
  finds(text({ 't01.elsewhere': 'Eh?' }), /nobody uses/);
  finds(text({ 'people.orde.shrug': ['Hm.'] }), /needs 3 lines or more, has 1/);
  finds({ ...sample, strings: makeStrings(words, { 'room.clock': 'Again.' }) }, /given twice/);
});

test('grounds: two pairs, one that cannot be spoiled, no trap in the way', () => {
  finds({ ...sample, cases: [sample.cases[0]!, { ...sample.cases[1]!, claimants: claimant(sample.cases[1]!, 'tansley', { refused: [['marrow.41', 'marrow.ring']] }) }] }, /t02\.tansley: has 1 accepted pairs/);
  const only = t01(c => ({ claimants: claimant(c, 'nunn', { released: [['nunn.left-arm', 'coat.left-worn'], ['nunn.left-arm', 'nunn.arm-up']] }) }));
  finds(only, /t01\.nunn: every accepted pair can be spoiled/);
  assert.ok(!errors(only).some(e => /^t01\.tripp: every/.test(e)), 'the rival has others');
  finds(t01(c => ({ traps: [...c.traps!, { who: 'nunn', verdict: 'released', pair: ['coat.left-worn', 'nunn.left-arm'], say: 't01.trap.arm' }] })), /are the same/);
  finds(t01(c => ({ claimants: claimant(c, 'nunn', { stands: false, released: [['nunn.left-arm', 'nunn.arm-up'], ['nunn.arm-up', 'coat.left-worn']] }) })), /never stands without grounds, but/);
  finds(find(f => ({ fields: { ...f.fields, owner: { must: true, values: [{ value: 'tripp', pairs: [['beater.cork', 'tripp.fingers']] }] } } })), /must be filed before the day can end, but/);
});

test('names: facts, things, people, triggers, and those inside conditions', () => {
  finds(t01(c => ({ claimants: claimant(c, 'tripp', { refused: [['tripp.rightarm', 'coat.left-worn'], ['tripp.conductor', 'mother.triangle']] }) })), /unknown fact tripp\.rightarm/);
  finds(t01(c => ({ facts: { ...c.facts, 'coat.x': 't01.coat#pockets' } })), /nothing is written about t01\.coat#pockets/);
  finds(t01(c => ({ facts: { ...c.facts, 'bill.hand': { src: 't01.bill#orders', low: true } } })), /what does the low lamp show/);
  finds(t01(c => ({ facts: { ...c.facts, 'marrow.41': 't01.bill#orders' } })), /defined in two places/);
  finds(t01(c => ({ facts: { ...c.facts, 'nunn.hand': { src: 'slip:t01.nunn#*', spoiledBy: ['bill.hand'] } } })), /only spoken lines can be spoiled/);
  finds(t01(c => ({ facts: { ...c.facts, 'nunn.on': 'try:t01.coat@orde' } })), /no string t01\.coat\.on\.orde/);
  for (const on of ['shows:tripp:x', 'show:trip:t01.coat', 'show:tripp:coat.nothing', 'open:t01.coat:lid', 'filed:nun.released', 'register:find.beater.colour:red']) finds(t01(c => ({ rules: [...c.rules!, { on, do: [] }] })), new RegExp(on.split(':')[0]!));
  finds(t01(c => ({ rules: [...c.rules!, { on: 'start', if: q => q.outcome('t01', 'nun') === 'good', do: [] }] })), /nobody called nun/);
  finds(t01(c => ({ rules: [...c.rules!, { on: 'start', if: q => !!q.flag('never'), do: [] }] })), /nothing ever sets never/);
  finds(t01(c => ({ rules: [...c.rules!, { on: 'start', if: q => q.used('t01').includes('coat.nothing'), do: [] }] })), /unknown fact coat\.nothing/);
  finds(t01(c => ({ rules: [...c.rules!, { on: 'start', do: [{ arrive: 'trip' }] }] })), /unknown person trip/);
  finds(t01(() => ({ owner: 'orde' })), /the owner orde has no slip/);
  finds(t01(() => ({ day: 2 })), /says day 2/);
  finds(find(() => ({ hints: [{ id: 'owner' }] })), /no hint for lostby/);
  finds({ ...sample, days: sample.days.map(d => ({ ...d, notyet: 0, run: d.n === 1 ? [] : d.run })) }, /in the list of 0 days/);
});

test('dates fit the calendar of 1926, or of the year a text speaks of', () => {
  finds(text({ 't01.coat.tag': 'Coat. Sat 3 Oct.' }), /"Sat 3 Oct\." does not fit the calendar of 1926/);
  finds(text({ 't02.trowel.tag': 'Trowel. Line 4, Sat 2 Oct 1925.' }), /calendar of 1925/);
  const old = text({ 't02.trowel.tag': 'Trowel. Line 4, Fri 2 Oct.' });
  finds(old, /calendar of 1926/); assert.deepEqual(errors({ ...old, years: { 't02.trowel': 1925 } }), []);
  finds(find(f => ({ fields: { ...f.fields, loston: { values: [{ value: '02-30', pairs: [['beater.swept', 'mother.saturday']] }] } } })), /02-30 is no date/);
  finds({ ...sample, days: sample.days.map(d => (d.n === 2 ? { ...d, date: '1926-10-04' } : d)) }, /not after the day before/);
});

test('words that must not be read before a flag is set', () => {
  assert.deepEqual(errors(sample, { forbidden: [{ word: 'good one', before: 'mother.asked' }] }), []);
  finds(sample, /t01\.mother\.show\.find\.beater|people\.mother\.look\.lap/, { forbidden: [{ word: 'needle', before: 'mother.asked' }] });
  finds(sample, /nothing ever sets the flag x/, { forbidden: [{ word: 'needle', before: 'x' }] });
});

test('a case that cannot be solved is found by playing it', () => {
  const b = t01(c => ({ facts: { ...c.facts, 'nunn.tables': 'line:t01.nunn.back' }, claimants: claimant(c, 'nunn', { released: [{ pair: ['nunn.tables', 'nunn.arm-up'], as: 'tables' }, ['nunn.tables', 'nunn.hand']] }) }));
  assert.ok(lintStory(b).some(p => p.where === 'played right' && /no pair for t01\.nunn/.test(p.what)));
});
