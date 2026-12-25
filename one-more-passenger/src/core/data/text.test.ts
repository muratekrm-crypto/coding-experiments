import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import type { KindDef, MoodDef, PartDef } from '../content.ts';
import { REASONS } from '../state.ts';
import { ACT1 } from './act1.ts';
import { ACT2 } from './act2.ts';
import { ACT3 } from './act3.ts';
import { ACT4, DISTRICTS, RULE } from './act4.ts';
import { FEEL } from './feel.ts';
import * as stops from './stops.ts';
import * as text from './text.ts';
import * as text2 from './text2.ts';
import * as text3 from './text3.ts';
import * as text4 from './text4.ts';

const kinds: readonly KindDef[] = ACT1.kinds;
const parts: readonly PartDef[] = ACT1.parts;
const moods: readonly MoodDef[] = stops.MOODS;
const kinds2: readonly KindDef[] = ACT2.kinds;
const parts2: readonly PartDef[] = ACT2.parts;
const moods2: readonly MoodDef[] = ACT2.moods;
const kinds3: readonly KindDef[] = ACT3.kinds;
const parts3: readonly PartDef[] = ACT3.parts;
const moods3: readonly MoodDef[] = ACT3.moods;
const kinds4: readonly KindDef[] = ACT4.kinds;
const parts4: readonly PartDef[] = ACT4.parts;

/** The longest line of each export, by where it goes: bubble 28, button 14, note 60, paint on the picture less. */
const LONGEST: Readonly<Record<keyof typeof text | keyof typeof text2 | keyof typeof text3 | keyof typeof text4 | 'SAID' | 'GUEST_BARKS' | 'AROUND' | 'NAMES' | 'ABOUT', number>> = {
  NOPE: 28, TIRED: 28, SAID: 28, GUEST_BARKS: 28, AROUND: 28, NAMES: 16, ABOUT: 48,
  BEAT: 28, SLICK: 28, FILLS: 28, NO_SALE: 28, WHY: 60, WHY_TIP: 60, NO: 28, BARKS: 28, KIND_BARKS: 28, DEBUT: 48, DRIVER: 28, CRAM: 12, STREAK: 12, SHOUT: 12, HAGGLE: 28, SOLD: 28, AFTER: 28, TITLE: 28, BUTTON: 14, SETTING: 14, MENU: 60,
  WIDE: 34, FOUND: 28, ROOMY: 30, HEADS: 12, GOAL: 16, SLIP: 12,
  DOES: 16, EFFECT: 48, SHOP: 30, MONEY: 14, HOW: 60, ERROR: 60, PROMPT: 60, SIGNS: 24, BAND: 24, ROAD: 28,
  DOUGH_WHY_TIP: 60, DOUGH_BARKS: 28, DOUGH_DEBUT: 48, DOUGH_ROAD: 28, DOUGH_SAID: 28, CREW: 28, PFFT: 28, AIR_TALK: 28, GIFTS: 28, DOUGH_PROMPT: 60, DOUGH_SHOUT: 12, DOUGH_AFTER: 40,
  INSIDE_WHY_TIP: 60, INSIDE_BARKS: 28, CALLING: 28, NEPHEW: 28, FOLDED: 28, APPRENTICE: 28, MUFFLED: 28, TUBE_TALK: 28, RESCUED: 28, INSIDE_ROAD: 28, INSIDE_SAID: 28, INSIDE_PROMPT: 60, INSIDE_SHOUT: 12, INSIDE_AFTER: 40, ABOVE: 12, TRICK_PROMPT: 60, TRICK_TALK: 28, TRICK_SHOUT: 12,
  CITY_WHY_TIP: 60, CITY_BARKS: 28, DISTRICT_TALK: 28, GESTURES: 28, RULE_PROMPT: 60, RULE_KEYS: 60, NOBODY: 28, SLIP_OUT: 12, JAMMED: 28, PACKED: 28, SPAT: 28, CITY_ROAD: 28, MAP: 24, CITY_SHOUT: 12, LAST_WORDS: 28, END_TALK: 28, CREDITS: 30, CREDITS_NONE: 30, END_LONGEST: 28, END_SKIP: 24,
};

/** Every string under `x`, with where it is. */
const strings = (x: unknown, at: string): [string, string][] =>
  typeof x === 'string' ? [[at, x]] : Object.entries(x as object).flatMap(([k, v]) => strings(v, `${at}.${k}`));

/** Only the driver's silences may be empty. */
const said = [
  ...strings(text, 'text').filter(([at, s]) => !(at.startsWith('text.NO.') && s === '')), ...strings(text2, 'text2'), ...strings(text3, 'text3'), ...strings(text4, 'text4'), ...strings(stops.SAID, 'text.SAID'), ...strings(stops.GUEST_BARKS, 'text.GUEST_BARKS'), ...strings(stops.AROUND, 'text.AROUND'),
  ...[...moods, ...moods2, ...moods3].flatMap((m): [string, string][] => (m.name ? [[`text.NAMES.${m.id}`, m.name], [`text.ABOUT.${m.id}`, m.about]] : [])),
];

/** What the README of the fonts says they can draw. */
function alphabet(): Set<string> {
  const listed = /\*\*Characters:\*\*[\s\S]*?\n\n/.exec(readFileSync('assets/font/README.md', 'utf8'))![0];
  const marks = /`([^`]+)`/.exec(listed)![1]!.split(' ');
  const turkish = listed.match(/[ÇĞİıÖŞÜ]/g)!;
  const latin = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  return new Set([...latin, ...latin.toLowerCase(), ...'0123456789', ...turkish, ...turkish.map((c) => c.toLocaleLowerCase('tr')), ' ', '\u00a0', '\u20af', ...marks]);
}

test('every line is there, and short enough for where it goes', () => {
  for (const [at, s] of said) {
    const most = LONGEST[at.split('.')[1] as keyof typeof LONGEST];
    assert.ok(s !== '' && s === s.trim() && !s.includes('  '), `${at}: '${s}' is empty or untidy`);
    assert.ok([...s].length <= most, `${at}: '${s}' is ${[...s].length} long, ${most} fit`);
  }
});

test('no emoji, and nothing that our alphabet cannot draw', () => {
  const can = alphabet();
  assert.ok(can.has('ş') && can.has('İ') && can.has('…') && !can.has('é'), 'the list of the README was not understood');
  for (const [at, s] of said) {
    assert.doesNotMatch(s, /\p{Extended_Pictographic}|\p{Regional_Indicator}|\uFE0F|\u20E3/u, at);
    for (const c of s) assert.ok(can.has(c), `${at}: no glyph for '${c}' in '${s}'`);
  }
});

test('nothing is said twice', () => {
  const seen = new Map<string, string>();
  for (const [at, s] of said) {
    // Two parts that do the same say the same: that is what these words are for.
    if (at.startsWith('text.DOES.')) continue;
    const key = s.toLowerCase();
    assert.equal(seen.get(key), undefined, `${at} and ${seen.get(key)} both say '${s}'`);
    seen.set(key, at);
  }
});

test('every cause the core can report has a line that names it', () => {
  for (const reason of REASONS) assert.ok(text.WHY[reason].length >= 2, reason);
  // What `tip` can be in Act I besides 'shove' and 'lean', which the reason tells: the crowd itself, and whoever jolts the bus.
  const jolts = [...kinds, ...parts, ...moods].filter((x) => x.effects?.some((e) => e.type === 'hiccup' || e.type === 'hurry')).map((x) => x.id);
  assert.ok(jolts.length > 0);
  assert.deepEqual(Object.keys(text.WHY_TIP).sort(), ['breath', ...jolts].sort());
  // In Act II also the hand in the dough and the wasp. For air ('dough') there is a reason of its own.
  assert.deepEqual(Object.keys(text2.DOUGH_WHY_TIP).sort(), ['knead', ...moods2.filter((m) => m.effects.some((e) => e.type === 'wasp')).map((m) => m.id)].sort());
  // In Act III a burst inside, a hand that was somewhere else, the bus around, a parcel that has rung, and one that was thrown on the roof at the wrong moment.
  assert.deepEqual(Object.keys(text3.INSIDE_WHY_TIP).sort(), ['away', 'clock', 'inside', 'roof', 'walls']);
  // In Act IV the wave that has gone round too often, and the tower that opens again.
  assert.deepEqual(Object.keys(text4.CITY_WHY_TIP).sort(), ['city', 'springs']);
});

test('every kind has three to five lines of its own, and the cat only stares', () => {
  assert.deepEqual(Object.keys(text.KIND_BARKS).sort(), kinds.map((k) => k.id).sort());
  for (const [id, lines] of Object.entries(text.KIND_BARKS)) assert.ok(lines.length >= 3 && lines.length <= 5, `${id}: ${lines.length}`);
  for (const line of text.KIND_BARKS.cat) assert.match(line, /^[.…?!]+$/);
  assert.deepEqual(Object.keys(text2.DOUGH_BARKS).sort(), kinds2.map((k) => k.id).sort());
  assert.deepEqual(Object.keys(text3.INSIDE_BARKS).sort(), kinds3.map((k) => k.id).sort());
  assert.deepEqual(Object.keys(text4.CITY_BARKS).sort(), kinds4.map((k) => k.id).sort());
  for (const [id, lines] of [...Object.entries(text2.DOUGH_BARKS), ...Object.entries(text3.INSIDE_BARKS), ...Object.entries(text4.CITY_BARKS)]) assert.ok(lines.length >= 3 && lines.length <= 5, `${id}: ${lines.length}`);
});

test('what is heard all the time has a dozen lines or more', () => {
  for (const [when, lines] of [...Object.entries(text.BARKS), ...Object.entries(text.DRIVER), ['conductor', text2.CREW.shoves] as const, ['parcel', text3.FOLDED.parcel] as const]) assert.ok(lines.length >= 12, `${when}: ${lines.length}`);
});

test('stamps, prompts, signs and sayings come in the numbers asked for', () => {
  assert.equal(Object.keys(text.CRAM).length, FEEL.fare.grades.length);
  const cram = Object.values(text.CRAM);
  assert.ok(cram.every((words) => words.length > 0));
  assert.ok(cram.flat().length >= 5 && cram.flat().length <= 6);
  assert.ok(text.STREAK.length > 0);
  const prompts = Object.values(text.PROMPT);
  assert.ok(prompts.length <= 5);
  // Where the air has to go needs a word or two more: "Press the air out" has sent people to press in the middle of it.
  for (const p of Object.values(text2.DOUGH_PROMPT)) assert.ok(p.split(' ').length <= 6, `'${p}' is more than six words`);
  for (const p of [...prompts, ...Object.values(text3.INSIDE_PROMPT), ...Object.values(text4.RULE_PROMPT)]) assert.ok(p.split(' ').length <= 4, `'${p}' is more than four words`);
  assert.equal(text.SIGNS.shop.length + text.SIGNS.stop.length, 24);
  assert.equal(text.BAND.length, 12);
});

test('Acts II to IV: what is written on tags and signs is short enough, and all of it can be drawn', () => {
  const can = alphabet();
  const longest = { name: Math.max(...parts.map((p) => p.name.length)), about: Math.max(...parts.map((p) => p.about.length), ...kinds.map((k) => k.about.length)) };
  for (const x of [...kinds2, ...parts2, ...kinds3, ...parts3, ...kinds4, ...parts4]) {
    assert.ok(x.name.length <= longest.name, `${x.id}: '${x.name}' is ${x.name.length} long`);
    assert.ok(x.about.length <= longest.about, `${x.id}: '${x.about}' is ${x.about.length} long, those of Act I ${longest.about}`);
    for (const c of x.name + x.about) assert.ok(can.has(c), `${x.id}: no glyph for '${c}'`);
  }
  const names = [...kinds, ...parts, ...ACT1.milestones, ...kinds2, ...parts2, ...ACT2.milestones, ...kinds3, ...parts3, ...ACT3.milestones, ...kinds4, ...parts4, ...ACT4.milestones, ...DISTRICTS].map((x) => x.name.toLowerCase());
  assert.equal(new Set(names).size, names.length, 'every name once');
});

test('every part has its two or three plain words', () => {
  assert.deepEqual(Object.keys(text.DOES).sort(), [...parts, ...parts2, ...parts3, ...parts4].map((p) => p.id).sort());
  for (const [id, s] of Object.entries(text.DOES)) assert.ok(s.split(' ').length <= 4, `${id}: '${s}'`);
  assert.ok([text.HOW.title, ...text.HOW.steps].join(' ').split(' ').length <= 40, 'one page, not a book');
});

test('the road sign can promise whatever waits', () => {
  const promised: Readonly<Partial<Record<string, string>>> = text.ROAD.kind;
  assert.deepEqual(Object.keys(promised).sort(), kinds.filter((k) => k.meet).map((k) => k.id).sort());
  for (const [i, { id, at }] of ACT1.milestones.entries()) {
    const something = kinds.some((k) => k.meet?.best === at) || parts.some((p) => p.shown?.best === at) || i === ACT1.milestones.length - 1;
    assert.ok(something, `nothing to promise at '${id}'`);
  }
  assert.deepEqual(Object.keys(text2.DOUGH_ROAD.kind).sort(), kinds2.map((k) => k.id).sort());
  for (const [i, { id, at }] of ACT2.milestones.entries()) {
    const something = [...kinds2, ...moods2].some((k) => k.meet?.best === at) || parts2.some((p) => p.shown?.best === at) || i === ACT2.milestones.length - 1;
    assert.ok(something, `nothing to promise at '${id}'`);
  }
  // The last ones before the city promise nothing but the city.
  for (const [i, { id, at }] of ACT3.milestones.entries()) {
    assert.ok(moods3.some((k) => k.meet?.best === at) || parts3.some((p) => p.shown?.best === at) || i >= ACT3.milestones.length - 3, `nothing to promise at '${id}'`);
  }
});

test('the city: every giant, district and rule has its words, and the map can be drawn', () => {
  const can = alphabet();
  const giants = DISTRICTS.flatMap((d) => d.giants.map((g) => g.name));
  assert.equal(new Set(giants.map((n) => n.toLowerCase())).size, giants.length, 'every giant once');
  for (const name of [...DISTRICTS.map((d): string => d.name), ...giants]) {
    assert.ok(name.length <= 22, `'${name}' is ${name.length} long`);
    for (const c of name) assert.ok(can.has(c), `no glyph for '${c}' in '${name}'`);
  }
  assert.deepEqual(Object.keys(text4.DISTRICT_TALK).sort(), DISTRICTS.map((d) => d.id).sort());
  assert.deepEqual(Object.keys(text4.RULE_PROMPT).sort(), DISTRICTS.map((d) => d.rule).sort());
  assert.deepEqual(Object.keys(RULE).sort(), DISTRICTS.map((d) => d.rule).sort());
  assert.deepEqual(new Set(DISTRICTS.map((d) => d.kind)), new Set(kinds4.map((k) => k.id).filter((id) => id !== 'driver')));
});
