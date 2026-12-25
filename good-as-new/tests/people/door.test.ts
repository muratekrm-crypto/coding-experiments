/** What nobody may learn from the rules, what a middle is, and whether a game from last week still opens. The cases themselves are in `door.ts`. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { gunzipSync } from 'node:zlib';
import { demirkuyu } from '../../src/content/people/index.ts';
import { loadGame, VERSION } from '../../src/sim/index.ts';
import type { SlotId } from '../../src/sim/index.ts';
import { stanceOf } from '../../src/sim/job/worth.ts';
import { compare } from '../../src/sim/job/ears.ts';
import { pump, takeHand } from '../../src/sim/job/shake.ts';
import type { Sign } from '../../src/sim/people/notice.ts';
import { cases, EVERYBODY, reader } from './haggle.ts';
import { characterOf } from '../../src/sim/people/opinion.ts';
import { LEAD, Scene } from './scene.ts';
import { shop } from './shop.ts';

const { people } = demirkuyu;

/** What a player gets to see and hear, and what the rules won't let them do. */
function watching(one: Scene): { seen: string[]; tries: (what: () => void) => void } {
  const seen: string[] = [];
  let from = one.own.heard.length;
  /** The first ones are what somebody else knows (`docs/people-logic.md`), and more work has taken more time. */
  const hidden = /^(job\.(felt|failed)|truth\.out|comeback\.due|car\.|clock\.)/;
  return {
    seen,
    tries(what) {
      try { what(); } catch (error) { seen.push(`no: ${(error as Error).message}`); }
      for (const event of one.own.heard.slice(from)) if (!hidden.test(event.type)) seen.push(JSON.stringify(event));
      from = one.own.heard.length;
    },
  };
}

test('worse is what is new, louder, or there most of the time now, and not what a second morning happens to have more of', () => {
  const steam = (strength: number, share: number): Sign => ({ what: 'steam', strength, share, when: ['warm'], minutes: null });
  const worse = (came: Sign[], goes: Sign) => compare(came, [goes]).worse.length === 1;
  assert.ok(worse([], steam(0.5, 0.5)));
  assert.ok(worse([steam(0.4, 1)], steam(0.9, 1)));
  assert.ok(worse([steam(0.5, 0.2)], steam(0.5, 1)));
  assert.ok(!worse([steam(0.5, 0.2)], steam(0.5, 0.4)), 'twice as often is a morning like any other');
  assert.ok(!worse([steam(1, 0.1)], steam(0.4, 0.6)), 'fainter, and more of it');
  assert.ok(!worse([], steam(0.4, 0.1)), 'nobody would swear to that');
});

/** The same visit with a clean conscience and with four things on it. */
function visit(guilty: boolean): Scene {
  const one = new Scene('hayri', LEAD);
  const slot = one.slot(LEAD);
  one.look(slot);
  one.agree(slot, 'replace', 40);
  one.alone();
  one.fit(slot);
  if (!guilty) return one;
  one.strip('earth_body');
  one.act({ type: 'bolt.turn', bolt: 'earth_engine', to: 0.12 });
  one.do({ type: 'tool.lay', car: one.car, by: 'you', what: 'rag', where: 'battery' });
  one.act({ type: 'patch.put', slot: 'tappet_1', material: 'honey', place: 'gap', care: 0.9 });
  return one;
}

test('until they have asked, nothing tells a player whether there is something', () => {
  const [good, bad] = [false, true].map((guilty) => {
    const one = visit(guilty);
    const { seen, tries } = watching(one);
    const { id } = one.job;
    tries(() => one.do({ type: 'job.tea', job: id }));
    tries(() => one.ask('when'));
    tries(() => one.claim('fuel_filter', 'replace', 25));
    tries(() => { while (one.job.stage === 'haggle') one.do({ type: 'job.shake', job: id, move: 'clap', on: 'theirs' }); });
    for (const how of ['money', 'sorry', 'fix', 'deny', 'charge'] as const) tries(() => one.amends(how, id));
    for (const give of ['cloth', 'box', 'gone'] as const) tries(() => one.do({ type: 'job.old_part', job: id, give }));
    for (let n = 0; n < 10; n++) tries(() => { one.own.game.tick(1 / 60); one.own.game.drain(); });
    // Hayri hears nothing, sees nothing, and is content. So is the game.
    tries(() => one.hand('new'));
    for (const how of ['deny', 'charge'] as const) tries(() => one.amends(how, id));
    return seen;
  }) as [string[], string[]];
  assert.ok(good.length > 15);
  assert.deepEqual(bad, good);
});

test('“that was me” can be said about every part of the car, and never says no', () => {
  const one = visit(true);
  const { id } = one.job;
  const nothing: SlotId[] = [];
  for (const slot of Object.keys(one.state.cars[one.car]!.parts)) {
    const word = one.person.word;
    const before = one.own.heard.length;
    one.do({ type: 'job.own', job: id, slot });
    const [first, ...more] = one.own.heard.slice(before);
    assert.ok(first?.type === 'line.said' && first.line === 'own.hears', slot);
    if (first.facts.what === 'nothing') {
      nothing.push(slot);
      assert.deepEqual([more, one.person.word], [[], word], `something changed about ${slot}`);
    }
  }
  assert.ok(nothing.includes('radiator') && nothing.includes('coil'));
  assert.ok(!nothing.includes('earth_strap') && !nothing.includes('tappet_1') && !nothing.includes('battery'));
  // A nut that is only finger tight is for your own hand to find.
  assert.equal(one.find('own.hears') !== undefined && !one.job.told!.some(({ what }) => what === 'loose'), true);
  assert.throws(() => one.do({ type: 'job.own', job: id, slot: 'bathtub' }));
});

test('nobody hears from the till whether there is something, either', () => {
  for (const guilty of [false, true]) {
    const one = visit(guilty);
    one.hand('free');
    one.amends('money', 1);
    assert.deepEqual([one.said().at(-1)!.line, one.known(), one.job.outcome], ['amends.not_enough', [], 'running']);
    assert.ok(!one.own.heard.some((event) => event.type === 'money.moved' && event.what === 'back'));
  }
});

test('Şeref’s middle lies between the two of you, and above what the part has cost', () => {
  let middles = 0;
  for (const { id, fair, today, view } of cases(150, 4)) {
    for (const opening of [0.7, 1.2, 1.8]) {
      const who = people[id]!;
      const cost = 0.55 * fair;
      const at = { ...stanceOf(who, fair, today, view), cost, patience: 30 };
      const shake = takeHand(who, Math.round((fair * opening) / 5) * 5, at);
      while (shake.end === 'none' && shake.middle === null) pump(who, shake, { move: 'hold' });
      const { middle, yours, theirs, hidden } = shake;
      if (middle === null || shake.end !== 'none') continue;
      middles++;
      assert.ok(middle <= yours && middle >= theirs && middle <= Math.max(hidden.purse, theirs), `${id}: ${theirs} < ${middle} < ${yours}`);
      if (yours > cost) assert.ok(middle >= cost, `${id}: ${middle} for something that costs ${cost}`);
    }
  }
  assert.ok(middles > 3 * EVERYBODY.length, `only ${middles}`);
});

test('there is a cup of tea to be earned from somebody poor, and honestly', () => {
  // A new alternator costs what Salih has on him.
  let earned = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const one = new Scene('salih', 'alt_bearing', { seed });
    one.look('alternator');
    one.do({ type: 'job.claim', job: one.job.id, slot: 'alternator', action: 'replace', grade: 'used', price: 120 });
    const { used } = one.job.claim!.cost!;
    for (let n = 0; one.job.stage === 'haggle'; n++) {
      const { hidden: _, ...hands } = one.job.shake!;
      one.do({ type: 'job.shake', job: one.job.id, ...reader(hands, n, characterOf(one.state, one.own.game.content, 'salih')) });
    }
    if (one.job.stage !== 'work') continue;
    one.fit('alternator', 'used');
    assert.ok(one.job.price! > used, `${one.job.price} for something that costs ${used}`);
    one.say('holds');
    assert.equal(one.job.paid, one.job.price, 'he knew that it isn’t forever');
    earned++;
  }
  assert.ok(earned >= 9, `only ${earned} of 12`);
});

test('a game from before all this opens in the middle of the work, and goes on', () => {
  // Kept with the rules of before: tape nobody has found, somebody on the way back about it, and a car on the ramp.
  const kept = JSON.parse(gunzipSync(readFileSync(new URL('../save/old/door.json.gz', import.meta.url))).toString()) as object;
  // From one version to the next `src/app/save.ts` leads; nothing on that way is about people.
  const game = loadGame(demirkuyu, JSON.stringify({ ...kept, v: VERSION }));
  const own = shop(1, game);
  const [tape, , here] = game.state.jobs;
  assert.deepEqual([here!.stage, tape!.truth.map(({ what }) => what)], ['work', ['patch']]);
  own.do({ type: 'job.own', job: here!.id, slot: 'coil' });
  own.do({ type: 'job.claim', job: here!.id, slot: 'fuel_filter', action: 'replace', price: 25 });
  if (here!.stage === 'haggle') own.do({ type: 'job.shake', job: here!.id, move: 'clap', on: 'theirs' });
  for (let n = 0; n < 4 && here!.stage !== 'done'; n++) own.do({ type: 'job.hand', job: here!.id, say: 'new' });
  assert.equal(here!.stage, 'done');
  own.do({ type: 'clock.sleep' });
  const [due] = game.state.desk.due.filter(({ day }) => day <= game.state.clock.day);
  own.do({ type: 'job.open', car: due!.car });
  own.do({ type: 'job.amends', job: due!.job, how: 'money' });
  assert.equal(game.state.jobs.find(({ id }) => id === due!.job)!.outcome, 'settled');
  own.do({ type: 'job.off', job: game.state.jobs.at(-1)!.id });
  own.do({ type: 'job.amends', job: tape!.id, how: 'sorry' });
  assert.equal(tape!.outcome, 'let go');
  assert.equal(loadGame(demirkuyu, game.save()).save(), game.save());
});
