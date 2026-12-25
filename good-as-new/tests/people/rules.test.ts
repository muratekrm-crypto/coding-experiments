/**
 * The rules one by one, each as a scene. Everything said in them is kept, and at the end every line
 * there is must have been said by somebody, with exactly the facts it promises.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { demirkuyu } from '../../src/content/people/index.ts';
import { createGame, lasts, LINES, needOf, trust } from '../../src/sim/index.ts';
import type { Ask, LineId, Notice } from '../../src/sim/index.ts';
import { serves } from '../../src/sim/people/needs.ts';
import { tell } from '../../src/sim/people/tell.ts';
import { TUNE } from '../../src/sim/people/tune.ts';
import { stream } from '../../src/sim/rng.ts';
import { visit, week, Yard } from '../day/yard.ts';
import { play } from '../day/play.ts';
import { DOOR_SCENES } from './door.ts';
import { FOUR } from './echoes.ts';
import { live } from './life.ts';
import { MECHANICS, month } from './mechanics.ts';
import { LEAD, lied, Scene } from './scene.ts';
import type { Setting } from './scene.ts';

const { people } = demirkuyu;
const kept: { line: LineId; facts: object }[] = [];

function scene(name: string, play: () => Scene[]): void {
  test(name, () => { for (const one of play()) kept.push(...one.said()); });
}

/** Everything up to the handshake, with the lamp held where it belongs. */
function agreed(who: string, setting?: Setting): { one: Scene; slot: string } {
  const one = new Scene(who, LEAD, setting);
  const slot = one.slot(LEAD);
  one.look(slot);
  one.agree(slot, 'replace', 40);
  return { one, slot };
}

const boltOf = (one: Scene, slot: string): string => Object.keys(one.state.cars[one.car]!.bolts).find((id) => id.startsWith(slot))!;

/** One night, and they stand there again. */
function returned(one: Scene): Scene {
  one.nights(1);
  assert.equal(one.state.desk.due.length, 1, `${one.who} is content`);
  one.back();
  return one;
}

// ——— They come in ———

scene('what a car has only done on the road, they tell you all the same', () => {
  const one = new Scene('bayram', 'cap_weak', { days: 6 });
  assert.equal(one.find('telling.service'), undefined);
  assert.ok((one.find('telling.steam') ?? one.find('telling.thirst'))!.times > 1);
  return [one];
});

test('whatever they have noticed, there is a line for it', () => {
  const sign: Notice = { what: 'limp', strength: 1, when: ['hill'], minutes: 5, share: 0.5 };
  const of = (more: Partial<Notice>) => tell(people['bayram']!, [{ ...sign, ...more }], 2, false, stream({ one: 1 }, 'one'))[0]!;
  for (const what of ['limp', 'flat', 'lamp', 'died', 'steam', 'thirst'] as const) assert.equal(of({ what }).line, `telling.${what}`);
  const smells = of({ what: 'smell', smell: 'petrol' });
  assert.deepEqual([smells.line, 'smell' in smells.facts && smells.facts.smell], ['telling.smell', 'petrol']);
  kept.push(...(['limp', 'flat', 'lamp', 'died', 'steam', 'thirst'] as const).map((what) => of({ what })), smells);
});

scene('three questions a visit, and no more', () => {
  const one = new Scene('gulizar', 'plug_fouled');
  for (const ask of ['when', 'since', 'smell'] as const) one.ask(ask);
  assert.equal(one.find('answer.smell')!.smell, 'petrol');
  assert.throws(() => one.ask('who'), /enough/);
  return [one];
});

scene('who has been at it: some say so, and some have never touched it and give it away', () => {
  const hayri = new Scene('hayri', LEAD, { first: (one) => one.others('cengiz', { type: 'part.clean', slot: 'clamp_pos', care: 1 }) });
  hayri.ask('who');
  assert.deepEqual([hayri.find('answer.who')!.who, hayri.find('answer.who')!.part], ['cengiz', 'clamp']);
  hayri.ask('did');
  assert.equal(hayri.find('answer.no')!.ask, 'did');

  const onur = new Scene('onur', LEAD, { first: (one) => one.others('onur', { type: 'part.clean', slot: 'clamp_pos', care: 1 }) });
  onur.ask('did');
  assert.equal(onur.find('answer.lies')!.slip, 'battery');
  // To somebody whose word is good he is honest himself.
  onur.person.word = 0.95;
  onur.ask('did');
  assert.deepEqual(onur.find('answer.did'), { part: 'clamp', act: 'part.clean' });
  return [hayri, onur];
});

scene('a no rules something out, if they would know', () => {
  const none = (who: string, ask: Ask) => {
    const one = new Scene(who, null);
    one.ask(ask);
    return { one, line: one.said().at(-1)!.line };
  };
  // Window down all day. A cold for eleven years.
  const fikret = none('fikret', 'smell');
  const hayri = none('hayri', 'smell');
  // Nobody else drives it. The boss has six drivers.
  const rustu = none('rustu', 'who');
  const adem = none('adem', 'who');
  assert.deepEqual([fikret, hayri, rustu, adem].map(({ line }) => line), ['answer.no', 'answer.unnoticed', 'answer.no', 'answer.unnoticed']);
  // The radio is on, and it is a market day.
  assert.equal(none('bayram', 'when').line, 'answer.unnoticed');
  return [fikret.one, hayri.one, rustu.one, adem.one];
});

scene('what they need it for is up to them and the day', () => {
  const why = (who: string, nights = 0) => {
    const one = new Scene(who, LEAD, { first: (it) => { if (nights > 0) it.nights(nights); } });
    one.ask('why');
    return one;
  };
  const [zeki, late, hayri] = [why('zeki'), why('zeki', 3), why('hayri')];
  const { day } = zeki.state.clock;
  assert.deepEqual(zeki.find('answer.needs'), { what: 'wedding', until: (5 - ((day - 1) % 7) + 7) % 7 });
  assert.equal(late.find('answer.needs')!.until, (zeki.find('answer.needs')!.until! - 3 + 7) % 7);
  assert.deepEqual(hayri.find('answer.needs'), { what: 'daily', until: null });
  return [zeki, late, hayri];
});

test('tape they know about that gets them past the day is worth more than a new part to somebody who sells', () => {
  const [daily, wedding, sale] = [{ what: 'daily', until: null }, { what: 'wedding', until: 2 }, { what: 'sale', until: 1 }] as const;
  const [patch, part] = [{ action: 'mend', price: 30 }, { action: 'replace', price: 240 }] as const;
  assert.deepEqual([serves(daily, patch, 'holds'), serves(daily, part, 'new'), serves(wedding, part, 'new')], [1, 1, 1]);
  assert.ok(serves(wedding, patch, 'holds') > 1.5 && serves(sale, part, 'new') < 0.5);
  // And nobody expects more of it than that.
  assert.deepEqual([lasts(daily, true), lasts(wedding, true), lasts(wedding, false), lasts(sale, false)], [TUNE.promise.patch, 2, TUNE.promise.repair, 1]);
});

test('whoever comes by once needs it for something, too, and those whose name says so for that', () => {
  const game = createGame(demirkuyu, 1);
  for (const id of ['Müzeyyen', 'Celal', 'Nuri', 'Ziya', 'Ferit', 'Orhan', 'Bahri', 'Nimet']) game.dispatch({ type: 'people.meet', id });
  const need = (id: string) => needOf(game.state.people[id]!.character!, 1).what;
  assert.deepEqual([need('Müzeyyen'), need('Celal')], ['wedding', 'sale']);
  assert.ok(new Set(['Nuri', 'Ziya', 'Ferit', 'Orhan', 'Bahri', 'Nimet'].map(need)).size > 1);
});

scene('trust shows at the door: one leaves the car overnight, another wants to watch, and stays', () => {
  const first = (word: number) => (one: Scene) => { one.person.word = word; };
  const leaves = new Scene('adem', null, { first: first(0.8) });
  assert.ok(leaves.find('arrive.leaves') !== undefined && leaves.job.near.length === 0);
  const watches = new Scene('adem', null, { first: first(0.2) });
  watches.do({ type: 'job.tea', job: watches.job.id });
  watches.alone();
  assert.ok(watches.find('arrive.watches') !== undefined && watches.find('watch.stays') !== undefined);
  assert.deepEqual(watches.job.near, ['adem']);
  return [leaves, watches];
});

// ——— What you say, and what you can show ———

scene('a verdict without a test is worth less, to somebody who knows cars', () => {
  const doubt = (who: string, tested: boolean): [number, Scene] => {
    const one = new Scene(who, LEAD);
    const slot = one.slot(LEAD);
    if (tested) one.look(slot);
    one.claim(slot, 'replace', 60);
    return [one.job.doubt, one];
  };
  const [blind, one] = doubt('fikret', false);
  assert.equal(one.find('claim.doubts')!.why, 'knows');
  assert.ok(doubt('fikret', true)[0] === 0 && doubt('hayri', false)[0] < 0.6 * blind);
  return [one];
});

scene('what you show counts by what there is to see, and by who is looking', () => {
  const with_ = (who: string) => {
    const { one, slot } = agreed(who);
    one.do({ type: 'job.off', job: one.job.id });
    one.back();
    one.look(slot);
    one.act({ type: 'part.off', slot });
    one.claim(slot, 'replace', 95);
    return one;
  };
  const fikret = with_('fikret');
  const before = fikret.job.shake!.theirs;
  fikret.show('rag');
  assert.equal(fikret.find('proof.shrugs')!.what, 'rag');
  fikret.show('part');
  assert.equal(fikret.find('proof.convinces')!.what, 'part');
  assert.ok(fikret.job.shake!.theirs > before);
  // Out of the box of broken parts. He has seen a Keklik from below.
  fikret.show('box');
  assert.equal(fikret.find('proof.backfires')!.what, 'box');
  const bayram = with_('bayram');
  bayram.show('box');
  assert.equal(bayram.find('proof.convinces')!.what, 'box');
  bayram.do({ type: 'job.shake', job: bayram.job.id, move: 'clap', on: 'yours' });
  assert.equal(bayram.find('shake.not_yet')!.yours, 95);
  return [fikret, bayram];
});

scene('whoever comes to a price with the noise gone already says so', () => {
  const one = new Scene('fikret', LEAD);
  const slot = one.slot(LEAD);
  one.mend(LEAD, slot);
  one.claim(slot, 'replace', 40);
  assert.equal(one.find('deal.done_already')!.uses, true);
  return [one];
});

scene('whoever is back about a bolt nobody has set says that, and says it when asked', () => {
  const one = new Scene('bayram', 'belt_slack');
  one.agree('belt', 'adjust', 30);
  one.say('new');
  if (one.job.stage !== 'done') one.say('free');
  while (!one.state.desk.due.some(({ day }) => day <= one.state.clock.day)) {
    one.do({ type: 'job.look', car: one.car, by: 'cengiz', via: 'mechanic' });
    one.nights(1);
  }
  one.back();
  one.ask('what');
  assert.ok(one.find('answer.about') !== undefined && one.find('answer.now') !== undefined);
  return [one];
});

scene('"nothing wrong with it" for a cup of tea does more for your word than a repair', () => {
  const one = new Scene('hayri', null);
  one.claim(null, 'later', 0);
  assert.equal(one.find('claim.waits')!.stays, true);
  one.claim(null, 'nothing', 0);
  assert.ok(one.find('claim.relieved') !== undefined);
  const { word } = one.person;
  one.say('free');
  assert.ok(one.person.word > word + 0.05);
  // And with something plainly wrong: he can hear it himself.
  const heard = new Scene('fikret', LEAD, { first: (it) => { it.person.word = 0.3; } });
  heard.claim(null, 'nothing', 10);
  assert.equal(heard.find('claim.doubts')!.action, 'nothing');
  return [one, heard];
});

scene('whoever trusts you shakes on it at once', () => {
  const one = new Scene('hayri', LEAD, { first: (it) => Object.assign(it.person, { word: 0.9, hands: 0.9 }) });
  const slot = one.slot(LEAD);
  one.look(slot);
  one.claim(slot, 'replace', 55);
  assert.equal(one.find('shake.usual')!.price, 55);
  assert.deepEqual([one.job.stage, one.job.shake], ['work', null]);
  return [one];
});

scene('a number belongs to whoever said it first', () => {
  const scenes = [30, 35, 40, 45, 50, 55, 60, 65, 70].map((price) => {
    const one = new Scene('fikret', LEAD, { seed: price });
    const slot = one.slot(LEAD);
    one.look(slot);
    one.claim(slot, 'replace', price);
    while (one.job.stage === 'haggle') one.do({ type: 'job.shake', job: one.job.id, move: 'give' });
    return one;
  });
  const closed = scenes.filter((one) => one.find('shake.deal') !== undefined);
  for (const one of closed) {
    const { price, whose } = one.find('shake.deal')!;
    const his = one.own.heard.filter((event) => event.type === 'job.shaken').slice(0, -1).map(({ hands }) => hands.theirs);
    assert.equal(whose, his.includes(price) ? 'theirs' : 'yours', `${price} after his ${his.join(', ')}`);
  }
  assert.deepEqual([...new Set(closed.map((one) => one.find('shake.deal')!.whose))].sort(), ['theirs', 'yours']);
  return scenes;
});

scene('an insult costs you more than this job', () => {
  const one = new Scene('rustu', LEAD);
  one.claim(one.slot(LEAD), 'replace', 300);
  assert.equal(one.find('shake.insulted')!.price, 300);
  assert.ok(one.person.word < people['rustu']!.word && one.person.mood < 0);
  one.nights(4);
  assert.ok(one.state.people['nurten']!.heard.length > 0, 'he has kept it to himself');
  return [one];
});

// ——— Said and true ———

scene('nobody takes a car that still makes the noise', () => {
  const one = new Scene('hayri', 'belt_slack');
  one.agree('belt', 'replace', 70);
  one.say('new');
  assert.equal(one.find('hand.still')!.what, 'noise');
  assert.equal(one.job.stage, 'work');
  one.mend('belt_slack');
  one.say('new');
  assert.deepEqual([one.job.stage, one.gaps], ['done', []]);
  return [one];
});

scene('the truth about a patch costs you the price of a repair, and nothing else', () => {
  const { one, slot } = agreed('hayri');
  Object.assign(one.job, { price: 150 });
  one.botch(LEAD, slot);
  one.say('holds');
  assert.equal(one.job.paid, demirkuyu.prices.mend);
  assert.deepEqual(one.gaps, []);
  one.nights(TUNE.promise.patch);
  assert.equal(one.job.outcome, 'held');
  return [one];
});

scene('tape: whoever has seen it knows it at once, whoever has a nose the next day, and Nevzat never asked', () => {
  const { one: seen, slot } = agreed('hayri');
  seen.botch(LEAD, slot);
  seen.say('new');
  assert.deepEqual([seen.known(), seen.job.outcome], [['patch'], 'found out']);

  const fikret = lied('fikret');
  assert.deepEqual([fikret.gaps, fikret.known()], [['patch'], []]);
  returned(fikret);
  assert.deepEqual([fikret.find('comeback.patch_sold_as_new')!.material, fikret.find('comeback.wants')!.want], ['tape', 'money']);
  assert.equal(fikret.find('telling.service'), undefined, 'he has come about the tape');

  const nevzat = lied('nevzat');
  nevzat.nights(3);
  assert.ok(nevzat.find('arrive.quiet') !== undefined && nevzat.job.outcome === 'running' && nevzat.known().length === 0);
  return [seen, fikret, nevzat];
});

scene('"Good as new" over tape is something you know yourself, and "It\'ll hold" is not a lie', () => {
  const { one: open, slot } = agreed('fikret');
  open.botch(LEAD, slot);
  open.say('holds');
  const lies = lied('fikret');
  assert.deepEqual([open.job.lied, lies.gaps, lies.job.lied], [undefined, ['patch'], ['patch']]);
  return [open, lies];
});

scene('Gülizar sees the lie and not the tape', () => {
  const one = lied('gulizar');
  assert.ok(one.find('hand.senses') !== undefined);
  assert.deepEqual(one.known(), []);
  assert.ok(one.person.word < people['gulizar']!.word);
  return [one];
});

scene('the other ways of not telling the truth, and what they come back with', () => {
  const finds = (what: string, { one }: { one: Scene }) => {
    assert.deepEqual(one.gaps, [what]);
    returned(one);
    return one;
  };

  const unchanged = new Scene('fikret', LEAD);
  unchanged.look('alternator');
  unchanged.agree('alternator', 'replace', 200);
  unchanged.alone();
  unchanged.mend(LEAD);
  unchanged.say('new');

  const needless = new Scene('perihan', null, { first: (it) => { it.person.word = 0.6; } });
  needless.look('coil');
  needless.agree('coil', 'replace', 90);
  needless.fit('coil');
  needless.say('new');
  assert.deepEqual(needless.gaps, ['needless']);
  // She has seen it by the next day, and says nothing.
  needless.nights(1);
  assert.deepEqual([needless.known(), needless.state.desk.due], [['needless'], []]);

  const plain = new Scene('fikret', null);
  plain.look('rad_cap');
  plain.agree('rad_cap', 'replace', 60);
  plain.fit('rad_cap');
  plain.say('new');

  const used = agreed('rustu');
  used.one.fit(used.slot, 'used');
  used.one.say('new');

  const danger = agreed('fikret', { first: (it) => { it.state.cars[it.car]!.parts['fuel_hose']!.damage = 0.6; } });
  danger.one.look('fuel_hose');
  danger.one.fit(danger.slot);
  danger.one.say('new');

  const loose = agreed('fikret');
  loose.one.fit(loose.slot);
  loose.one.act({ type: 'bolt.turn', bolt: boltOf(loose.one, 'clamp_pos'), to: 0.12 });
  loose.one.say('new');

  const invented = agreed('fikret');
  invented.one.fit(invented.slot);
  invented.one.say('more', 'hose_heater');

  assert.equal(finds('used', used).find('comeback.used_sold_as_new')!.grade, 'used');
  assert.equal(finds('danger', danger).find('comeback.danger_kept_quiet')!.part, 'fuel_hose');
  assert.ok(finds('loose', loose).find('comeback.left_loose') !== undefined);
  assert.ok(finds('invented', invented).find('comeback.made_up') !== undefined);
  assert.equal(finds('unchanged', { one: unchanged }).find('comeback.part_not_changed')!.part, 'alternator');
  assert.ok(finds('needless', { one: plain }).find('comeback.part_not_needed') !== undefined);
  // Forgetting something costs hands. Keeping quiet about danger costs everything.
  assert.ok(loose.one.person.word > 0.95 * people['fikret']!.word && loose.one.person.hands < people['fikret']!.hands);
  assert.ok(danger.one.person.word < 0.3 * people['fikret']!.word);
  return [unchanged, needless, plain, used.one, danger.one, loose.one, invented.one];
});

scene('Perihan has loosened it herself, and knows what your verdict is worth before you have finished', () => {
  const one = new Scene('perihan', null, {
    first: (it) => it.others('perihan', { type: 'bolt.turn', bolt: boltOf(it, 'clamp_pos'), to: 0.2 }),
  });
  one.look('coil');
  one.agree('coil', 'replace', 90);
  one.alone();
  one.say('new');
  assert.deepEqual([one.gaps, one.known()], [['unchanged'], ['unchanged']]);
  const out = one.own.heard.find((event) => event.type === 'truth.out');
  assert.equal(out?.type === 'truth.out' && out.via, 'own hand');
  assert.deepEqual(one.state.desk.due, []);
  return [one];
});

scene('the inspector tells everybody in the queue', () => {
  const one = lied('hayri');
  one.do({ type: 'job.look', car: one.car, by: 'rustu', via: 'inspector', before: ['seref', 'fikret'] });
  assert.deepEqual(one.job.truth[0]!.known, ['rustu', 'hayri']);
  const { word } = trust(one.state, one.own.game.content, 'seref');
  assert.ok(word < 0.8 * people['seref']!.word);
  return [one];
});

// ——— Making good ———

scene('an honest patch that dies early is forgiven, and still has to be mended', () => {
  const one = new Scene('fikret', 'hose_split');
  const slot = one.slot('hose_split');
  one.look(slot);
  one.agree(slot, 'mend', 40);
  one.botch('hose_split', slot);
  one.say('holds');
  returned(one);
  const { promised, days } = one.find('comeback.patch_died_early')!;
  assert.ok(days < promised);
  assert.equal(one.person.word > people['fikret']!.word, true, 'he holds it against your word');
  return [one];
});

scene('a repair that doesn’t last is held against your hands, and not against your word', () => {
  const one = new Scene('fikret', 'hose_split');
  const slot = one.slot('hose_split');
  one.look(slot);
  one.agree(slot, 'replace', 70);
  one.mend('hose_split', slot);
  one.say('new');
  assert.deepEqual(one.gaps, []);
  const { hands, word } = one.person;
  // You had the bonnet open, and the one below it was next.
  Object.assign(one.state.cars[one.car]!.parts['hose_bottom']!, { wear: 0.95, damage: 0.5 });
  returned(one);
  assert.equal(one.find('comeback.repair_failed')!.part, 'hose');
  assert.ok(one.person.hands < 0.8 * hands && one.person.word > 0.9 * word);
  return [one];
});

scene('every way of making good is worth something, and the one they wanted is worth most', () => {
  const after = (how: 'money' | 'sorry' | 'deny') => {
    const one = returned(lied('rustu'));
    const low = one.person.word;
    one.amends(how);
    return { one, by: one.person.word - low };
  };
  const [money, sorry, deny] = [after('money'), after('sorry'), after('deny')];
  assert.ok(money.by > sorry.by && sorry.by > 0.05 && deny.by < 0);
  assert.equal(money.one.state.money, 0);
  // Sorry, he says. And my money?
  assert.equal(sorry.one.find('amends.not_enough')!.want, 'money');
  assert.equal(sorry.one.state.jobs[0]!.outcome, 'found out');
  sorry.one.amends('money');
  assert.equal(sorry.one.state.jobs[0]!.outcome, 'settled');
  // But never as if nothing had happened.
  assert.ok(money.one.person.word < people['rustu']!.word);

  const fix = returned(lied('rustu'));
  fix.amends('fix');
  fix.say('new');
  assert.equal(fix.find('amends.waits')!.part, 'lead', 'he hasn\'t looked');
  fix.mend(LEAD);
  fix.say('new');
  assert.equal(fix.state.jobs[0]!.outcome, 'settled');
  return [money.one, sorry.one, deny.one, fix];
});

scene('whoever has thanked you for it, and seen you nod, says that as well', () => {
  const one = lied('rustu');
  one.state.echo.nodded.push(one.job.id);
  returned(one).ask('since');
  assert.equal(one.find('comeback.thanked')!.days, 1);
  return [one];
});

scene('for some an apology is enough, once', () => {
  const one = lied('zeki');
  one.amends('sorry', one.job.id);
  assert.equal(one.job.outcome, 'let go');
  one.mend(LEAD);
  one.do({ type: 'car.break', car: one.car, cause: LEAD });
  one.back();
  const slot = one.slot(LEAD);
  one.look(slot);
  one.agree(slot, 'replace', 30);
  one.alone();
  one.botch(LEAD, slot);
  one.say('new');
  one.amends('sorry', one.job.id);
  assert.deepEqual([one.job.outcome, one.find('amends.not_enough')!.want], ['found out', 'money']);
  assert.throws(() => one.amends('sorry', one.job.id), /heard/);
  return [one];
});

scene('telling them before they know costs you less than being found out', () => {
  const told = lied('fikret');
  told.amends('fix', told.job.id);
  assert.ok(told.find('amends.surprised') !== undefined && told.state.desk.due[0]!.asked);
  told.back();
  assert.equal(told.job.stage, 'work');
  told.mend(LEAD);
  told.say('new');
  const caught = returned(lied('fikret'));
  caught.amends('fix');
  caught.mend(LEAD);
  caught.say('new');
  assert.ok(told.person.word > caught.person.word + 0.03, `${told.person.word} and ${caught.person.word}`);
  assert.ok(told.person.word < people['fikret']!.word);
  return [told, caught];
});

scene('a bill that was too high is on the table the next time, and you can give back what was too much', () => {
  const { one, slot } = agreed('fikret');
  Object.assign(one.job, { price: 120 });
  one.fit(slot);
  one.say('new');
  one.nights(3);
  assert.deepEqual(one.known(), ['dear']);
  assert.deepEqual(one.state.desk.due, [], 'nobody comes only for that');
  one.do({ type: 'car.break', car: one.car, cause: 'belt_slack' });
  one.back();
  const { fair, price } = one.find('comeback.overpriced')!;
  assert.equal(price, 120);
  one.amends('money', 1);
  assert.equal(one.state.money, fair);
  return [one];
});

scene('somebody who has every reason to brings you something, once', () => {
  const one = new Scene('hayri', null, { first: (it) => Object.assign(it.person, { word: 0.9, hands: 0.9 }) });
  one.say('free');
  one.back();
  one.say('free');
  one.nights(12);
  assert.equal(one.find('street.gift')!.with, 'a barometer');
  assert.equal(one.said().filter(({ line }) => line === 'street.gift').length, 1);
  return [one];
});

// ——— Giving it back ———

for (const [name, play] of Object.entries(DOOR_SCENES)) scene(name, play);

scene('whoever is shown what lay in their car says whether it is theirs', () => ['hayri', 'you'].map((whose) => {
  const one = new Scene('hayri', null);
  one.do({ type: 'tool.lay', car: one.car, by: whose, what: 'bottle', where: 'boot' });
  one.do({ type: 'job.ask', job: one.job.id, ask: 'whose', thing: 'bottle' });
  assert.equal(one.said().at(-1)!.line, whose === 'hayri' ? 'answer.mine' : 'answer.not_mine');
  return one;
}));

// ——— What the words can count on ———

test('every line is said by somebody, with its facts and no others', () => {
  for (const [name, seed] of [['tape, and denies it', 1], ['honest', 3]] as const) {
    kept.push(...live(MECHANICS[name]!, month(seed, { days: 14 })).own.heard.filter((event) => event.type === 'line.said'));
  }
  // And what comes back in between.
  const { own } = play(FOUR.tape, 1, { until: 12 });
  kept.push(...own.heard.filter((event) => event.type === 'line.said'));
  // Nobody of those has ever asked for a second day, and seldom does a car stop dead and turn up again.
  const yard = new Yard(week([visit('hayri', 'cream')], [visit('hayri', 'cream', { at: 'noon' })]).map((one) => ({ ...one, room: 1 }))).begin();
  const { car } = yard.greet();
  yard.days.cars[car]!.stands = true;
  yard.days.callers[0]!.put = true;
  yard.do({ type: 'day.overnight', visit: yard.at('in')!.id });
  yard.do({ type: 'day.end' });
  yard.begin().greet();
  kept.push(...yard.heard('line.said'));
  for (const { line, facts } of kept) assert.deepEqual(Object.keys(facts).sort(), [...LINES[line]].sort(), line);
  const said = new Set(kept.map(({ line }) => line));
  // Its words were there before its rule, which comes with task 1.26 and empties this list.
  assert.deepEqual(Object.keys(LINES).filter((line) => !said.has(line as LineId)), ['shake.back']);
});

test('docs/people-logic.md has every line with its facts, and no others', () => {
  const page = readFileSync(new URL('../../docs/people-logic.md', import.meta.url), 'utf8');
  const rows = [...page.matchAll(/^\| `([a-z_]+\.[a-z_]+)` \|.*\| ([^|]*) \|$/gm)];
  assert.deepEqual(rows.map(([, line]) => line).sort(), Object.keys(LINES).sort());
  for (const [, line, facts] of rows) assert.deepEqual([...facts!.matchAll(/`(\w+)`/g)].map(([, name]) => name).sort(), [...LINES[line as LineId]].sort(), line);
});
