/**
 * Giving a car back, case by case. Each of these went through without a word before the owners had
 * ears. `rules.test.ts` plays them, and counts what is said in them among its lines.
 */
import assert from 'node:assert/strict';
import { demirkuyu } from '../../src/content/people/index.ts';
import type { GameEvent, SlotId } from '../../src/sim/index.ts';
import { LEAD, lied, Scene } from './scene.ts';
import type { Setting } from './scene.ts';
import { nights } from './shop.ts';

const { people } = demirkuyu;

/** Mended properly, handshake and all, and the bonnet is still open. */
function mended(who: string, setting?: Setting): { one: Scene; slot: SlotId } {
  const one = new Scene(who, LEAD, setting);
  const slot = one.slot(LEAD);
  one.look(slot);
  one.agree(slot, 'replace', 40);
  one.fit(slot);
  return { one, slot };
}

/** The same, but it was only a dirty clamp. It starts again, and there is no old part to show. */
function cleaned(who: string): Scene {
  const one = new Scene(who, 'clamp_dirty');
  const slot = one.slot('clamp_dirty');
  one.look(slot);
  one.agree(slot, 'clean', 40);
  one.mend('clamp_dirty', slot);
  return one;
}

const parts = (one: Scene) => one.state.cars[one.car]!.parts;
const events = <T extends GameEvent['type']>(one: Scene, type: T) =>
  one.own.heard.filter((event): event is Extract<GameEvent, { type: T }> => event.type === type);
const lines = (one: Scene) => one.said().map(({ line }) => line);
/** You pull at the wrong cable. */
const tear = (one: Scene, slot: SlotId): void => void (parts(one)[slot]!.damage = 0.9);
const NEXT = 'lead_4';
/** The belt pulled so tight that it sings. */
const tight = (one: Scene): void => one.act(
  { type: 'bolt.turn', bolt: 'alt_arm', to: 0.3 }, { type: 'bolt.turn', bolt: 'alt_pivot', to: 0.3 },
  { type: 'part.adjust', slot: 'alternator', to: 2 },
  { type: 'bolt.turn', bolt: 'alt_arm', to: 1 }, { type: 'bolt.turn', bolt: 'alt_pivot', to: 1 },
);
/** Whatever lies on the cloth goes where it came from. */
function putBack(one: Scene): void {
  const slots = Object.keys(parts(one)).filter((slot) => !parts(one)[slot]!.fitted);
  for (const slot of slots) one.act({ type: 'part.on', slot });
  for (const [bolt, { turn }] of Object.entries(one.state.cars[one.car]!.bolts)) if (turn < 0.1) one.act({ type: 'bolt.turn', bolt, to: 1 });
}

export const DOOR_SCENES: Record<string, () => Scene[]> = {
  'what is worse than when it came they ask about beside the car, and what you wave off brings them back': () => {
    const one = cleaned('fikret');
    tear(one, NEXT);
    one.hand('new');
    assert.equal(one.job.stage, 'work');
    assert.ok(one.find('hand.new') !== undefined && events(one, 'job.refused').length === 1);
    one.hand('new');
    assert.deepEqual([one.job.stage, one.gaps], ['done', ['broken', 'waved off']]);
    const [felt] = events(one, 'job.felt');
    assert.ok(felt!.better.length > 0 && felt!.worse.length > 0);
    const [due] = one.state.desk.due;
    assert.deepEqual([due!.about, due!.slot, due!.day], ['waved off', NEXT, 2]);
    one.nights(1);
    one.back();
    assert.equal(one.find('comeback.worse')!.waved, true);
    return [one];
  },

  'you put it right, or say it was you, and then it is nobody’s lie': () => {
    const one = cleaned('fikret');
    tear(one, NEXT);
    one.hand('new');
    one.do({ type: 'job.own', job: one.job.id, slot: NEXT });
    assert.deepEqual(one.find('own.hears'), { part: 'lead', what: 'broken', mended: false, here: true, action: null, grade: null });
    one.hand('new');
    assert.equal(one.find('amends.waits')!.part, 'lead', 'he pays for something that is still broken');
    one.fit(NEXT);
    one.hand('new');
    assert.deepEqual([one.job.stage, one.gaps, one.state.desk.due], ['done', [], []]);

    const pays = cleaned('fikret');
    tear(pays, NEXT);
    pays.do({ type: 'job.own', job: pays.job.id, slot: NEXT });
    pays.amends('money');
    pays.say('new');
    const back = events(pays, 'money.moved').find(({ what }) => what === 'back');
    assert.ok(back !== undefined && back.amount < 0);
    assert.deepEqual([pays.job.stage, pays.gaps, pays.state.desk.due], ['done', [], []]);

    const early = cleaned('fikret');
    // One pull that makes it creak has done nothing to it, however hard it was meant.
    early.act({ type: 'bolt.turn', bolt: 'earth_body', to: 1.45 });
    early.do({ type: 'job.own', job: early.job.id, slot: 'earth_strap' });
    assert.equal(early.find('own.hears')!.what, 'nothing');
    // One turn too many, and a new bolt, and nobody would ever know.
    early.strip('earth_body');
    early.act({ type: 'bolt.fit', bolt: 'earth_body' }, { type: 'bolt.turn', bolt: 'earth_body', to: 1 });
    early.do({ type: 'job.own', job: early.job.id, slot: 'earth_strap' });
    early.say('new');
    assert.equal(early.find('own.hears')!.mended, true);
    const [owned] = events(early, 'job.owned');
    assert.deepEqual([owned!.slot, owned!.what, owned!.mended], ['earth_strap', ['broken'], true]);
    return [one, pays, early];
  },

  'what they miss at the door they hear on the way home': () => {
    const { one } = mended('gulizar');
    tight(one);
    one.say('new');
    assert.deepEqual([one.job.stage, one.find('hand.new')], ['done', undefined], 'she hears nothing beside the car');
    const [due] = one.state.desk.due;
    assert.deepEqual([due!.about, due!.slot, one.job.outcome], ['worse', 'alternator', 'failed']);
    one.nights(1);
    one.back();
    assert.deepEqual([one.find('comeback.worse')!.waved, one.find('comeback.worse')!.part], [false, 'alternator']);
    return [one];
  },

  'what nobody can hear is seen the next morning by whoever has an eye for it': () => {
    const one = cleaned('fikret');
    one.strip('earth_body');
    // Turned back to where it was, it looks right and holds nothing.
    one.act({ type: 'bolt.turn', bolt: 'earth_body', to: 1 });
    one.say('new');
    assert.deepEqual([one.gaps, one.find('hand.new')], [['broken'], undefined]);
    one.nights(1);
    assert.deepEqual([one.state.desk.due[0]!.about, one.state.desk.due[0]!.slot], ['broken', 'earth_strap']);
    one.back();
    assert.equal(one.find('comeback.broken')!.part, 'strap');
    return [one];
  },

  'no handshake is needed for that: whoever had it in their hands is asked': () => {
    const one = new Scene('fikret', LEAD);
    one.act({ type: 'part.clean', slot: NEXT, care: 1 });
    tear(one, NEXT);
    one.do({ type: 'job.off', job: one.job.id });
    assert.deepEqual([one.job.stage, lines(one).at(-1)], ['talk', 'hand.new']);
    one.claim(NEXT, 'replace', 30);
    assert.deepEqual([one.job.stage, one.find('claim.only_car')!.apart], ['talk', one.job.going === 'apart'], 'he only wants his car');
    one.do({ type: 'job.off', job: one.job.id });
    assert.deepEqual([one.job.stage, one.job.outcome, events(one, 'job.felt').length], ['done', 'found out', 1]);
    assert.equal(one.state.desk.due[0]!.slot, NEXT);
    return [one];
  },

  'nobody drives off in half a car': () => {
    const { one } = mended('fikret');
    one.act({ type: 'part.off', slot: 'air_filter' });
    one.hand('new');
    assert.equal(one.job.stage, 'work');
    assert.ok(events(one, 'job.whole')[0]!.missing.includes('air_filter'));
    assert.equal(one.find('leave.whole')!.part, 'air_filter');

    const none = new Scene('fikret', null);
    none.act({ type: 'part.off', slot: 'plug_1' });
    none.do({ type: 'job.off', job: none.job.id });
    assert.deepEqual([none.job.stage, none.job.going], ['talk', 'apart']);
    putBack(none);
    none.own.game.tick(1 / 60);
    none.own.game.drain();
    assert.equal(none.job.stage, 'done', 'he still stands there');
    return [one, none];
  },

  'a spanner that goes along comes back, with or without what it has done': () => {
    const { one } = mended('fikret');
    one.do({ type: 'tool.lay', car: one.car, by: 'you', what: 'spanner', where: 'battery' });
    one.say('new');
    assert.deepEqual(one.gaps, ['tool']);
    one.nights(3);
    assert.deepEqual([one.state.desk.due[0]!.about, one.state.desk.due[0]!.holds], ['tool', { what: 'thing', id: 'spanner' }]);
    one.back();
    assert.equal(one.find('comeback.tool')!.thing, 'spanner');
    // A slip, not a lie: sorry is all there is to say.
    const { word } = one.person;
    assert.ok(word > 0.85 * people['fikret']!.word);
    one.amends('sorry');
    assert.equal(one.state.jobs[0]!.outcome, 'settled');

    const { one: says } = mended('fikret');
    says.do({ type: 'tool.lay', car: says.car, by: 'you', what: 'spanner', where: 'battery' });
    says.do({ type: 'job.own', job: says.job.id, slot: 'battery' });
    says.say('new');
    assert.deepEqual([says.find('own.hears')!.what, says.gaps], ['tool', []]);
    return [one, says];
  },

  '“that was me” is heard on a later visit as well, and about something they knew nothing of': () => {
    const one = lied('hayri');
    assert.deepEqual(one.gaps, ['patch']);
    const slot = one.job.truth[0]!.slot!;
    one.nights(2);
    one.do({ type: 'car.break', car: one.car, cause: 'belt_slack' });
    one.back();
    const { word } = one.person;
    one.do({ type: 'job.own', job: one.job.id, slot });
    assert.deepEqual([one.find('own.hears')!.what, one.job.back, one.job.owes], ['patch', 1, [slot]]);
    one.fit(slot);
    one.agree('belt', 'replace', 40);
    one.mend('belt_slack');
    one.say('new');
    const first = one.state.jobs[0]!;
    assert.equal(first.outcome, 'settled');
    assert.ok(one.person.word < people['hayri']!.word, 'it has earned something');
    assert.ok(one.person.word >= 0.9 * word);
    return [one];
  },

  'what was charged for and not done comes off the bill': () => {
    const one = new Scene('fikret', LEAD);
    const slot = one.slot(LEAD);
    one.agree('coil', 'replace', 60);
    one.fit(slot);
    const agreed = one.job.price!;
    one.do({ type: 'job.own', job: one.job.id, slot: 'coil' });
    assert.equal(one.find('own.hears')!.what, 'unchanged');
    one.say('new');
    assert.ok(agreed > 0 && one.job.paid === 0);
    assert.deepEqual([one.job.stage, one.gaps], ['done', []]);
    return [one];
  },

  'sorry settles what has cost nobody anything, and opens the talk about the rest': () => {
    // Somebody who would never ask. It is still tape, and still their money.
    const one = lied('zeki');
    one.amends('sorry', one.job.id);
    assert.deepEqual([one.job.outcome, one.find('amends.keeps')!.price], ['let go', one.job.paid]);
    assert.equal(events(one, 'job.kept').length, 1);
    assert.ok(one.person.word < 0.95 * people['zeki']!.word, 'his word of you is as good as before');

    const free = lied('fikret', { first: ({ person }) => { person.word = 0.5; } });
    free.job.paid = 0;
    free.nights(1);
    free.back();
    assert.notEqual(free.find('comeback.wants')!.want, 'money');
    free.amends('money');
    assert.deepEqual([lines(free).at(-1), free.state.jobs[0]!.outcome], ['amends.not_enough', 'found out']);
    return [one, free];
  },

  'one lie out, all lies out, and one visit for all of them': () => {
    const one = new Scene('fikret', LEAD);
    const slot = one.slot(LEAD);
    one.look(slot);
    one.agree(slot, 'replace', 30);
    one.alone();
    one.botch(LEAD, slot);
    // And one that nobody would find by looking at it.
    one.act({ type: 'patch.put', slot: 'tappet_1', material: 'honey', place: 'gap', care: 0.9 });
    one.say('new');
    assert.deepEqual(one.gaps, ['patch', 'patch']);
    one.nights(2);
    assert.deepEqual(one.known(), ['patch', 'patch']);
    assert.equal(one.state.desk.due.length, 1);
    one.back();
    assert.equal(lines(one).filter((line) => line.startsWith('comeback.')).join(' '), 'comeback.patch_sold_as_new comeback.and comeback.wants');
    one.amends('fix');
    one.fit(slot);
    one.say('new');
    assert.equal(one.find('amends.waits')!.part, 'tappet');
    return [one];
  },

  'whoever comes back after “it wasn’t me” says so': () => {
    const one = lied('fikret');
    one.nights(1);
    one.back();
    one.amends('deny');
    const [denied] = events(one, 'job.denied');
    assert.deepEqual([denied!.who, denied!.what], ['fikret', 'patch']);
    assert.equal(one.job.stage, 'done');
    // Rain gets under the tape.
    nights(one.own, 1, [{ day: 12, night: 6, rain: 1 }]);
    assert.equal(one.state.desk.due.length, 1, 'he stands there again');
    one.back();
    const said = one.said().filter(({ line, job }) => line.startsWith('comeback.') && job === one.job.id);
    assert.ok('denied' in said[0]!.facts && said[0]!.facts.denied);
    // It is the lead again, and nobody says "and the lead" about that.
    assert.deepEqual(said.map(({ line }) => line), ['comeback.repair_failed', 'comeback.wants']);
    return [one];
  },

  'the old part is asked for before they pay': () => {
    const fair = mended('fikret').one;
    fair.hand('new');
    assert.deepEqual([fair.job.stage, lines(fair).at(-1)], ['work', 'hand.old_part']);
    fair.do({ type: 'job.old_part', job: fair.job.id, give: 'cloth' });
    fair.hand('new');
    assert.ok(fair.find('old_part.right') !== undefined && fair.job.stage === 'done');

    // It is still in there. A box of old parts helps against those who don't know one from another.
    const boxed = (who: string): Scene => {
      const one = new Scene(who, LEAD);
      const slot = one.slot(LEAD);
      one.agree(slot, 'replace', 30);
      one.alone();
      one.botch(LEAD, slot);
      one.hand('new');
      one.do({ type: 'job.old_part', job: one.job.id, give: 'box' });
      one.hand('new');
      return one;
    };
    const knows = boxed('fikret');
    assert.ok(knows.find('old_part.wrong') !== undefined && knows.known().includes('patch'));
    assert.throws(() => knows.do({ type: 'job.old_part', job: knows.job.id, give: 'cloth' }), /Nobody has asked/);
    const nevzat = boxed('nevzat');
    assert.ok(nevzat.find('old_part.right') !== undefined && nevzat.known().length === 0);

    const gone = mended('fikret').one;
    gone.hand('new');
    gone.do({ type: 'job.old_part', job: gone.job.id, give: 'gone' });
    gone.hand('new');
    assert.deepEqual([gone.find('old_part.gone')!.again, gone.job.stage], [false, 'done']);
    assert.ok(gone.job.doubt > fair.job.doubt);

    // Whoever is told so about something that never came out knows which part to look at tonight.
    const charged = (give: 'gone' | 'box'): Scene => {
      const one = new Scene('nevzat', LEAD, { first: (car) => { parts(car).belt!.wear = 0.5; } });
      one.agree('belt', 'replace', 40);
      one.alone();
      one.mend(LEAD);
      one.hand('new');
      one.do({ type: 'job.old_part', job: one.job.id, give });
      one.hand('new');
      one.nights(1);
      return one;
    };
    const [told, shown] = [charged('gone'), charged('box')];
    assert.deepEqual([told.known(), shown.known()], [['unchanged'], []]);
    return [fair, knows, nevzat, gone, told, shown];
  },

  '“something else, while I’m in there”': () => {
    // Before the first shake it is one sum.
    const one = new Scene('bayram', LEAD);
    const slot = one.slot(LEAD);
    one.claim(slot, 'replace', 40);
    one.claim('belt', 'replace', 50);
    assert.deepEqual([one.job.claim!.slot, one.job.also!.map((line) => line.slot), one.job.shake!.yours], [slot, ['belt'], 90]);
    one.do({ type: 'job.shake', job: one.job.id, move: 'clap', on: 'theirs' });
    const first = one.job.price!;
    assert.equal(one.job.claim!.agreed! + one.job.also![0]!.agreed!, first);
    // Afterwards it is another handshake, and a shorter one.
    const { patience } = events(one, 'job.shaken')[0]!.hands as unknown as { patience: number };
    one.claim('fuel_filter', 'replace', 25);
    assert.ok(one.job.stage === 'haggle' && one.job.extra!.slot === 'fuel_filter' && (patience === undefined || patience > 0));
    one.do({ type: 'job.shake', job: one.job.id, move: 'clap', on: 'theirs' });
    assert.ok(one.job.price! > first && one.job.also!.length === 2);
    assert.throws(() => one.claim('coil', 'replace', 60), /enough/);
    for (const part of [slot, 'belt', 'fuel_filter']) one.fit(part);
    one.say('new');
    assert.equal(one.job.paid, one.job.price);
    // The filter was good, and so was the belt. He has paid for both.
    assert.deepEqual(one.job.truth.filter(({ what }) => what === 'needless').map((found) => found.slot), ['belt', 'fuel_filter']);

    const no = new Scene('fikret', LEAD);
    no.agree(slot, 'replace', 30);
    const { price } = no.job;
    no.claim('radiator', 'replace', 5000);
    while (no.job.stage === 'haggle') no.do({ type: 'job.shake', job: no.job.id, move: 'hold' });
    assert.deepEqual([no.job.stage, no.job.price, no.find('also.declines')!.part], ['work', price, 'radiator']);
    return [one, no];
  },

  'what a part costs you is known before you put out your hand': () => {
    const one = new Scene('fikret', LEAD);
    one.claim('alternator', 'replace', 200);
    const { cost } = events(one, 'job.claimed')[0]!;
    assert.ok(cost !== null && cost.original > cost.copy && cost.copy > cost.used);
    assert.deepEqual(one.job.claim!.cost, cost);
    return [one];
  },
};
