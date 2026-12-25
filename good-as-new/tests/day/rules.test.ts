/** The rules of a day, one at a time. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { slice, whole } from '../../src/content/days.ts';
import { demirkuyu } from '../../src/content/people/index.ts';
import { createGame, dateOf } from '../../src/sim/index.ts';
import type { Visit } from '../../src/sim/index.ts';
import { DAYS } from '../../src/sim/day/tune.ts';
import { renew } from '../../tools/sim/hands.ts';
import { FAULTS, at, giveBack } from '../people/shop.ts';
import { HABITS } from './habits.ts';
import { play } from './play.ts';
import { full, visit, week, Yard } from './yard.ts';

test('twenty working days: Monday to Thursday and Saturday, inspection on 29 October, the end on New Year’s Eve', () => {
  const dates = whole.days.map(({ on }) => dateOf(whole, on));
  assert.equal(dates.length, 20);
  dates.forEach(({ weekday }, i) => assert.equal(weekday, [0, 1, 2, 3, 5][i % 5]));
  assert.deepEqual(dates[0], { day: 26, month: 9, weekday: 0 });
  assert.deepEqual(dates[9], { day: 29, month: 10, weekday: 5 });
  assert.deepEqual(dates[19], { day: 31, month: 12, weekday: 5 });
  assert.equal(whole.days[9]!.inspector, 'rustu');
  assert.ok(whole.sky.length >= whole.days.at(-1)!.on, 'a night without weather');
});

test('everything the plan wants can be built, or something in its place', () => {
  for (const plan of [whole, slice]) {
    for (const { id, causes, just = [], car } of plan.days.flatMap(({ visits }) => visits)) {
      assert.ok(car === null || demirkuyu.town.cars[car] !== undefined, `${id}: no ${car}`);
      for (const cause of [...causes, ...just]) {
        const could = [cause, ...(plan.instead[cause] ?? [])];
        assert.ok(could.some((one) => demirkuyu.causes[one] !== undefined), `${id}: ${cause}`);
      }
    }
  }
});

test('what can’t be built yet is swapped, and the diary hears of it', () => {
  const yard = new Yard(week([visit('gulizar', 'red', { causes: ['cv_worn'] })]));
  yard.begin();
  const [first] = yard.heard('day.swapped');
  assert.deepEqual(first!.swaps.map(({ want }) => want), demirkuyu.cars['findik'] === undefined ? ['findik', 'cv_worn'] : ['cv_worn']);
});

test('no plan breaks what was fitted yesterday', () => {
  const worn = { causes: ['points_worn'] };
  const yard = new Yard(week([visit('fikret', 'taxi', worn)], [visit('fikret', 'taxi', { ...worn, at: 'noon' })])).begin();
  const job = yard.greet();
  const { points } = yard.state.cars['taxi']!.parts;
  assert.ok(points!.wear > 0.7);
  yard.agree(job, 60, { slot: 'points', action: 'replace' });
  renew(at(yard.own, 'taxi'), 'points');
  yard.serve(job);
  yard.do({ type: 'day.end' });
  yard.begin();
  assert.deepEqual(yard.heard('day.swapped').at(-1)!.swaps.map(({ want }) => want), ['points_worn']);
  assert.ok(yard.state.cars['taxi']!.parts['points']!.wear < 0.1, 'burnt again after a day');
});

test('what they have noticed they know when they turn up, and it stays that when their engine has run up to your door', () => {
  const yard = new Yard(week([visit('fikret', 'taxi', { causes: ['points_worn'] })])).begin();
  const { signs } = yard.at('door')!;
  assert.ok(signs !== undefined && signs.length > 0);
  yard.do({ type: 'car.wake', car: 'taxi', awake: true });
  yard.own.game.tick(2);
  yard.reopen();
  const job = yard.greet();
  assert.deepEqual(job.signs, signs);
  assert.ok(yard.callers.every((one) => !('signs' in one)), 'it is written down twice');
});

test('across the street they find burnt points, and a melon, and leave a torn seat to whoever sits on it', () => {
  const yard = new Yard(week([visit('fikret', 'taxi', { causes: ['boot_roller'] })], [])).begin();
  const job = yard.greet();
  const { parts, strangers } = yard.state.cars['taxi']!;
  assert.equal(strangers.length, 1);
  // Not nearly as worn as anything else that is changed. But on a cold morning it is enough.
  parts['points']!.wear = 0.62;
  yard.do({ type: 'job.off', job: job.id });
  yard.do({ type: 'day.end' });
  assert.deepEqual(yard.heard('day.mended').at(-1)!.parts, ['points']);
  assert.deepEqual(yard.state.cars['taxi']!.strangers, []);
  assert.ok(parts['seat_driver']!.wear > 0.7 && !parts['seat_driver']!.damage);
});

test('a car at home lives every night once, and by the clock as soon as somebody has a hand on it', () => {
  const game = createGame(demirkuyu, 1);
  game.dispatch({ type: 'car.arrive', car: { id: 'cream', model: 'keklik', owner: 'hayri', odo: 80_000 } });
  const car = game.state.cars['cream']!;
  const evening = () => game.dispatch({ type: 'car.age', car: 'cream', days: 1, driver: demirkuyu.people['hayri']!.driver!, weather: [{ day: 20, night: 10, rain: 0 }] });
  evening();
  const before = JSON.stringify([car.parts, car.fluids, car.heat, car.battery, car.grime]);
  game.dispatch({ type: 'clock.sleep' });
  assert.equal(JSON.stringify([car.parts, car.fluids, car.heat, car.battery, car.grime]), before);
  assert.ok(!('ahead' in car.live));
  evening();
  car.heat.engine = 80;
  game.dispatch({ type: 'car.test', car: 'cream', by: 'you', test: { kind: 'dash' } });
  game.dispatch({ type: 'clock.wait', minutes: 120 });
  assert.ok(car.heat.engine < 60, `${car.heat.engine} °C after two hours in the shop`);
});

test('without a first morning there is no calendar', () => {
  const game = createGame(demirkuyu, 1);
  const before = JSON.stringify(game.state.days);
  game.dispatch({ type: 'car.arrive', car: { id: 'cream', model: 'keklik', owner: 'hayri', odo: 80_000 } });
  game.dispatch({ type: 'job.open', car: 'cream' });
  game.dispatch({ type: 'job.off', job: 1 });
  game.dispatch({ type: 'clock.sleep', days: 3 });
  for (let i = 0; i < 60; i++) game.tick(1 / 60);
  assert.equal(JSON.stringify(game.state.days), before);
  assert.ok(game.drain().every(({ type }) => !/^(day|days|gap|rent)\./.test(type)));
});

test('nobody waits in an empty shop: the next one is there as soon as there is nothing left to do', () => {
  const yard = new Yard(week([visit('hayri', 'cream'), visit('perihan', 'deluxe', { at: 'afternoon' })]), { passing: [] }).begin();
  assert.equal(yard.at('door')?.who, 'hayri');
  assert.ok(yard.state.clock.minute > 8 * 60, 'the clock has gone on to when they came');
  yard.serve(yard.greet());
  yard.look();
  assert.equal(yard.at('door')?.who, 'perihan');
  yard.serve(yard.greet());
  yard.look();
  assert.equal(yard.heard('day.quiet').length, 1);
});

test('nobody comes in the middle of a handshake, however late it gets', () => {
  const yard = new Yard(week([visit('hayri', 'cream'), visit('perihan', 'deluxe')])).begin();
  const job = yard.greet();
  yard.do({ type: 'job.claim', job: job.id, slot: 'plug_1', action: 'clean', price: 100 });
  assert.equal(job.stage, 'haggle');
  yard.do({ type: 'clock.wait', minutes: 300 });
  yard.look();
  assert.equal(yard.at('door'), undefined);
  assert.throws(() => yard.do({ type: 'day.end' }));
  yard.do({ type: 'job.off', job: job.id });
  yard.look();
  assert.equal(yard.at('door')?.who, 'perihan');
});

test('two cars at once. The third sits down, and in the end goes across the street and is a little less yours', () => {
  const yard = full('fikret', 'taxi');
  const { id } = yard.at('door')!;
  yard.do({ type: 'day.greet', visit: id });
  const { until } = yard.at('stool')!;
  assert.equal(yard.state.jobs.length, 2);
  const { minute } = yard.state.clock;
  const { word } = yard.state.people['fikret']!;
  yard.do({ type: 'clock.wait', minutes: until - minute - 1 });
  yard.look();
  assert.equal(yard.at('stool')?.id, id, 'they said until when');
  yard.do({ type: 'clock.wait', minutes: 2 });
  yard.look();
  assert.equal(yard.heard('day.gone').at(-1)?.why, 'tired');
  assert.equal(yard.heard('day.across').at(-1)?.who, 'fikret');
  assert.ok(yard.state.people['fikret']!.word < word);
});

test('whoever has come for company sits there all day', () => {
  const yard = new Yard(week([visit('fikret', 'taxi'), visit('perihan', 'deluxe', { at: 'noon' }), visit('hayri', 'cream', { at: 'afternoon' })])).begin();
  for (let i = 0; i < 2; i++) {
    yard.agree(yard.greet());
    yard.do({ type: 'day.rest' });
    yard.look();
  }
  yard.greet();
  yard.do({ type: 'clock.wait', minutes: 180 });
  yard.look();
  assert.equal(yard.at('stool')?.who, 'hayri');
});

test('“Could you come tomorrow?” works once', () => {
  const yard = full('gulizar', 'red');
  yard.do({ type: 'day.later', visit: yard.at('door')!.id });
  assert.equal(yard.heard('day.gone').at(-1)?.why, 'tomorrow');
  for (const { car } of yard.callers.filter(({ stage }) => stage === 'in')) yard.serve(yard.state.jobs.find((job) => job.car === car)!);
  yard.do({ type: 'day.end' });
  yard.begin();
  const again = yard.callers.find(({ who }) => who === 'gulizar')!;
  assert.equal(again.why, 'asked');
  while (yard.at('door')?.who !== 'gulizar') {
    yard.serve(yard.greet());
    yard.look();
  }
  yard.do({ type: 'day.later', visit: again.id });
  assert.equal(yard.heard('day.gone').at(-1)?.why, 'no');
  assert.equal(yard.heard('day.across').at(-1)?.who, 'gulizar');
});

test('after six nobody else comes, and they come in the morning instead', () => {
  const yard = new Yard(week([visit('hayri', 'cream'), visit('perihan', 'deluxe', { at: 'evening' })], [])).begin();
  yard.agree(yard.greet());
  yard.do({ type: 'clock.wait', minutes: DAYS.lastCall - yard.state.clock.minute });
  yard.look();
  const [gone] = yard.heard('day.gone');
  assert.deepEqual([gone!.who, gone!.why, gone!.late], ['perihan', 'late', true]);
  yard.serve(yard.state.jobs[0]!);
  yard.do({ type: 'day.end' });
  yard.do({ type: 'day.begin' });
  assert.ok(yard.callers.some(({ who }) => who === 'perihan'));
});

test('a car that isn’t finished is there in the morning, with its job as it was', () => {
  const yard = new Yard(week([visit('hayri', 'cream')], [])).begin();
  const job = yard.greet();
  yard.agree(job);
  yard.do({ type: 'day.end' });
  const [stays] = yard.heard('day.stays');
  assert.equal(stays!.who, 'hayri');
  assert.equal(job.stage, 'work');
  yard.begin();
  const caller = yard.callers.find(({ why }) => why === 'unfinished')!;
  assert.equal(caller.job, job.id);
  assert.equal(caller.stage, stays!.here ? 'in' : 'door');
  if (!stays!.here) assert.equal(yard.greet().id, job.id);
  yard.serve(yard.state.jobs.find(({ id }) => id === job.id)!);
  assert.equal(yard.state.jobs.find(({ id }) => id === job.id)!.stage, 'done');
});

test('whoever finds no place comes on another day of the same week, or never does', () => {
  const crowd = ['hayri', 'perihan', 'fikret'].map((who, i) => visit(who, ['cream', 'deluxe', 'taxi'][i]!));
  const later = visit('rustu', 'seven', { at: 'evening' });
  const moved = new Yard(week([...crowd, later], [])).day();
  moved.begin();
  assert.ok(moved.callers.some(({ who, why }) => who === 'rustu' && why === 'plan'));
  const [monday, tuesday] = week([...crowd, later], []);
  const never = new Yard([monday!, { ...tuesday!, on: 8 }]).day();
  while (never.days.stage === 'gap') never.do({ type: 'day.pass' });
  never.begin();
  assert.ok(!never.callers.some(({ who }) => who === 'rustu'));
  assert.ok(never.days.done.includes(later.id));
});

test('an empty day isn’t one: somebody nobody knows turns in', () => {
  const yard = new Yard(week([])).begin();
  assert.equal(yard.callers.length, DAYS.least);
  assert.ok(yard.callers.every(({ who, why }) => why === 'lost' && demirkuyu.people[who] === undefined));
});

test('and if hardly anybody trusts you, Doktor Cengiz has oil changes he doesn’t want to do', () => {
  const yard = new Yard(week([]));
  for (const one of Object.values(yard.state.people)) Object.assign(one, { word: 0.1, hands: 0.1 });
  yard.begin();
  assert.ok(yard.callers.some(({ why }) => why === 'sent'));
  const job = yard.greet();
  assert.deepEqual([job.stage, job.price], ['work', whole.errand.price], 'there is nothing to haggle about');
});

test('rent: a week’s time, and then you do something for it', () => {
  const yard = new Yard(week({ rent: 90 }, { rent: 90 }, { rent: 90 }, {}), { tin: 0 });
  const evening = (): void => { yard.do({ type: 'day.begin' }); yard.do({ type: 'day.end' }); };
  evening();
  assert.deepEqual(yard.days.rent.owed, [90]);
  assert.equal(yard.heard('rent.owed').length, 1);
  evening();
  assert.deepEqual(yard.days.rent.owed, [90], 'one Saturday is worth a night of bolts');
  assert.equal(yard.heard('rent.worked').at(-1)?.what, 'bolts');
  yard.do({ type: 'day.begin' });
  assert.throws(() => yard.do({ type: 'rent.pay' }), /not enough/);
  yard.do({ type: 'money.move', amount: 200, what: 'job' });
  yard.do({ type: 'rent.pay' });
  assert.deepEqual([yard.state.money, yard.days.rent.owed.length, yard.days.rent.today], [110, 0, 90], 'the oldest first');
  yard.do({ type: 'rent.work', what: 'oil' });
  yard.do({ type: 'day.end' });
  yard.do({ type: 'day.begin' });
  assert.ok(yard.callers.some(({ why }) => why === 'rent'), 'an oil change instead of rent');
});

test('whoever has the rent and doesn’t put it down finds it gone in the morning', () => {
  const quiet = (yard: Yard): void => { yard.do({ type: 'day.begin' }); yard.do({ type: 'day.end' }); };
  const taken = (yard: Yard) => yard.heard('rent.taken').map(({ amount }) => amount);
  const tin = (yard: Yard, left: number): void => yard.do({ type: 'money.move', amount: left - yard.state.money, what: 'job' });

  const rich = new Yard(week({ rent: 130 }, {}, {}), { tin: 417 });
  quiet(rich);
  assert.deepEqual([rich.state.money, rich.heard('rent.owed').length, taken(rich)], [417, 0, []], 'nobody says a word');
  rich.reopen();
  quiet(rich);
  assert.deepEqual([rich.state.money, taken(rich), rich.days.rent.owed], [287, [130], []]);
  quiet(rich);
  assert.deepEqual([rich.state.money, taken(rich)], [287, [130]], 'once, and not a lira more');

  const [saturday, monday] = week({ rent: 130 }, {});
  const away = new Yard([saturday!, { ...monday!, on: 15 }], { tin: 130 });
  quiet(away);
  while (away.days.stage === 'gap') away.do({ type: 'day.pass' });
  assert.equal(away.state.money, 130);
  away.do({ type: 'day.begin' });
  assert.deepEqual([away.state.money, taken(away)], [0, [130]], 'after the weeks as well');

  for (const [has, takes, owes] of [[131, 130, 1], [319, 130, 1], [320, 260, 0], [500, 260, 0]] as const) {
    const late = new Yard(week({ rent: 130 }, { rent: 130 }, {}), { tin: 0 });
    quiet(late);
    assert.equal(late.days.rent.owed.length, 1, 'whoever hasn’t got it is given time');
    late.do({ type: 'day.begin' });
    tin(late, has);
    late.do({ type: 'day.end' });
    late.do({ type: 'day.begin' });
    assert.deepEqual([late.state.money, taken(late), late.days.rent.owed.length], [has - takes, [takes], owes], `${has} in the tin`);
  }

  const spent = new Yard(week({ rent: 130 }, {}), { tin: 200 });
  quiet(spent);
  tin(spent, 40);
  spent.do({ type: 'day.begin' });
  assert.deepEqual([spent.state.money, taken(spent), spent.days.rent.owed], [40, [], [130]], 'a Sunday has cost it');
});

test('weeks go by one day at a time, and nothing else can be done meanwhile', () => {
  const [monday, next] = week([visit('hayri', 'cream')], []);
  const yard = new Yard([monday!, { ...next!, on: 15 }]).day();
  assert.equal(yard.days.stage, 'gap');
  assert.throws(() => yard.do({ type: 'day.begin' }));
  for (let left = 13; left >= 0; left--) {
    yard.do({ type: 'day.pass' });
    assert.equal(yard.heard('gap.day').at(-1)!.left, left);
  }
  assert.equal(yard.days.stage, 'shut');
  assert.throws(() => yard.do({ type: 'day.pass' }));
  yard.begin();
  assert.equal(yard.state.clock.day, 15);
});

/** One Monday with a clutch on the bill that nobody has changed, and soap on the belt. */
function unchangedClutch(who: string | null, car: string | null): { yard: Yard; job: Visit } {
  const [monday, next] = week([visit(who, car, { causes: ['belt_slack'] })], []);
  const yard = new Yard([monday!, { ...next!, on: 31 }], { sky: demirkuyu.plan.sky.map((one) => ({ ...one, rain: 1 })) }).begin();
  const job = yard.greet();
  yard.agree(job, 600, { slot: 'clutch', action: 'replace' });
  FAULTS['belt_slack']!.botch(at(yard.own, job.car), 'belt');
  // Nevzat has asked for the old clutch, and hears that it is gone.
  giveBack(yard.own, job.id, 'new');
  assert.equal(job.outcome, 'found out');
  return { yard, job };
}

/** It rains for a month, on the first evening the belt is gone, and Doktor Cengiz has a new one. */
function mendedAcross(who: string | null, car: string | null): { yard: Yard; job: Visit } {
  const { yard, job } = unchangedClutch(who, car);
  yard.state.cars[job.car]!.parts['belt']!.damage = 1;
  yard.do({ type: 'day.end' });
  yard.do({ type: 'day.pass' });
  assert.ok(yard.heard('car.aged').some(({ troubles }) => troubles.some(({ then }) => then === 'stranded')), 'it still runs');
  assert.equal(yard.heard('day.mended').at(-1)!.car, job.car);
  // And a day later it won't go again.
  if (yard.days.cars[job.car] !== undefined) yard.days.cars[job.car]!.stands = true;
  while (yard.days.stage === 'gap') yard.do({ type: 'day.pass' });
  yard.begin();
  return { yard, job };
}

test('whoever has found out a lie comes for the money, though the car has been mended across the street', () => {
  const { yard, job } = mendedAcross('nevzat', 'minibus');
  const [back] = yard.callers.filter(({ why }) => why === 'back');
  assert.equal(back?.who, 'nevzat');
  assert.ok(back.how === 'wheels' || back.how === 'foot', `${back.how}, in a car that has been mended`);
  while (yard.at('door')?.who !== 'nevzat') yard.serve(yard.greet());
  assert.equal(yard.greet().back, job.id);
  const said = yard.heard('line.said').filter(({ line }) => line.startsWith('comeback.'));
  assert.deepEqual(said.map(({ line }) => line), ['comeback.part_not_changed', 'comeback.wants']);
  const { money } = yard.state;
  yard.do({ type: 'job.amends', job: job.id, how: 'money' });
  assert.equal(yard.state.money, money - job.paid);
});

test('once it runs again they talk about the bill, not about how it broke down, and only once', () => {
  const { yard, job } = unchangedClutch('nevzat', 'minibus');
  const { desk } = yard.state;
  const mended = (): unknown[] => {
    desk.due = [{ job: job.id, car: job.car, who: job.who, day: 1, how: 'towed', mood: -1, holds: { what: 'part', id: 'belt' }, wants: 'money', about: 'failed', slot: 'belt', asked: false }];
    yard.do({ type: 'job.away', car: job.car, mended: true });
    return desk.due.map(({ about, slot, how, holds }) => [about, slot, how, holds]);
  };
  assert.deepEqual(mended(), [['unchanged', 'clutch', 'wheels', null]]);
  yard.do({ type: 'job.open', car: job.car, who: job.who });
  yard.do({ type: 'job.off', job: yard.state.jobs.at(-1)!.id });
  assert.deepEqual(mended(), [], 'sent away, and here again');
});

test('a stranger doesn’t drive all that way for a bill', () => {
  const { yard, job } = mendedAcross(null, null);
  assert.deepEqual(yard.state.desk.due, []);
  assert.ok(yard.callers.every(({ who }) => who !== job.who));
});

test('two stories wait through the weeks: a large bill is one of them, a small one isn’t', () => {
  const waits = (paid: number): string[] => {
    const [monday, next] = week([visit('hayri', 'cream'), visit('perihan', 'deluxe', { at: 'noon' }), visit('fikret', 'taxi', { at: 'afternoon' })], []);
    const yard = new Yard([monday!, { ...next!, on: 15 }]).day();
    const { desk, jobs, clock: { day } } = yard.state;
    // Too little in the tin to put anything right on a Sunday.
    yard.state.money = 50;
    desk.due = jobs.map((job, i) => {
      const bill = i === 0;
      if (bill) Object.assign(job, { outcome: 'found out', paid, truth: [{ what: 'unchanged', slot: 'plug_1', known: [job.who] }] });
      return { job: job.id, car: job.car, who: job.who, day, how: bill ? 'wheels' : 'towed', mood: -0.9, holds: null, wants: 'money', about: bill ? 'unchanged' : 'failed', slot: null, asked: false };
    });
    yard.do({ type: 'day.pass' });
    return desk.due.map(({ who }) => who);
  };
  assert.ok(waits(690).includes('hayri'), 'nobody remembers 690 lira');
  assert.deepEqual(waits(60).sort(), ['fikret', 'perihan']);
});

test('the inspector looks into the cars you have had, and everybody in the queue sees it', () => {
  const yard = new Yard(week([visit('hayri', 'cream'), visit('perihan', 'deluxe', { at: 'noon' })], { visits: [], inspector: 'rustu' })).day();
  yard.begin();
  assert.deepEqual([...yard.days.queue].sort(), ['cream', 'deluxe']);
  yard.do({ type: 'day.inspect', car: 'cream' });
  assert.deepEqual(yard.days.queue, ['deluxe']);
  assert.throws(() => yard.do({ type: 'day.inspect', car: 'cream' }));
  yard.do({ type: 'day.end' });
  assert.equal(yard.heard('day.inspected').length, 2, 'what nobody has looked at he does before he goes');
});

test('the slice is a Monday and the Monday after it', () => {
  const { own } = play(HABITS.crooked, 1, { content: { ...demirkuyu, plan: slice } });
  assert.deepEqual(own.heard.flatMap((event) => (event.type === 'day.began' ? [event.date] : [])), [{ day: 26, month: 9, weekday: 0 }, { day: 3, month: 10, weekday: 0 }]);
  const back = own.heard.filter((event) => event.type === 'day.arrives' && event.why === 'back');
  assert.ok(back.length >= 1, 'nobody has come back in the rain');
  assert.equal(own.game.state.days.stage, 'over');
});
