import assert from 'node:assert/strict';
import { test } from 'node:test';
import { jump, playTidy } from '../../src/story/tidy.ts';
import type { Event } from '../../src/story/types.ts';
import { Story } from '../../src/story/engine.ts';
import { sample } from '../../src/story/sample/index.ts';
import { ARM, COAT, Player, answer, beater, claimant, changed, coat, line, said, untilNunn, why } from './help.ts';

const MARROW = 't02.marrow';
/** The second case, just begun. */
const marrow = (): Player => { const p = new Player(sample, jump(sample, 't02')); p.click(); return p; };
const enter = (p: Player, field: 'owner' | 'lostby' | 'loston' | 'lostat' | 'damagedby', value: string, a: string | number, b: string | number, low = false): string =>
  answer(p.do({ do: 'register', thing: 'find.beater', field, value, pair: [typeof a === 'number' || a.startsWith('line:') ? a : p.note(a, low), typeof b === 'number' || b.startsWith('line:') ? b : p.note(b)] }));
const wants = (p: Player): string[] => p.story.topics().map(t => t.id);

test('the frames can be filled already; the player pulls the pictures out', () => {
  const p = marrow(), slip = p.save.slips['t02.tansley']!;
  assert.ok(slip.frames.every(f => f !== null));
  assert.equal(answer(p.do({ do: 'stamp', slip: 't02.tansley', verdict: 'released' })), 'query trap', 'this trap may answer at once');
  p.do({ do: 'frame', slip: 't02.tansley', slot: 1, note: null });
  p.do({ do: 'open', thing: MARROW, part: 'plug', to: true });
  assert.equal(p.stamp('t02.tansley', 'refused', slip.frames[0]!, p.note('t02.shot#lead')), 'filed');
});

test('a slip can ask for something: released means granted, and nothing leaves the office', () => {
  const p = marrow();
  assert.equal(p.force('t02.tansley', 'released')[2], 'stands');
  assert.equal(p.q.outcome('t02', 'tansley'), 'wrong');
  assert.ok(p.q.has(MARROW));
});

test('handed over without a slip: the engine only knows whether all is correct', () => {
  const p = marrow();
  const one = p.hand('t02.onions', 'arkwright');
  assert.ok(one.some(e => e.ev === 'handed' && !e.right)); assert.equal(answer(one), '');
  p.hand('t02.jar', 'orde');
  assert.equal(answer(p.hand('t02.basket', 'hask')), 'query hand');
  p.hand('t02.onions', null); p.hand('t02.jar', null);
  assert.ok(p.q.has('t02.jar'));
  p.hand('t02.onions', 'orde');
  assert.equal(answer(p.hand('t02.jar', 'arkwright')), 'filed');
  assert.deepEqual([p.q.outcome('t02', 'orde'), p.q.queries('t02')], ['good', 1]);
  assert.equal(why(p.hand('t02.jar', 'orde')), 'grounds', 'and that is that');
});

test('handed over wrongly three times: it stands', () => {
  const m = marrow(); m.hand(MARROW, 'hask'); m.hand('t02.basket', 'hask'); m.hand('t02.onions', 'orde');
  assert.equal(answer(m.hand('t02.jar', 'arkwright')), 'query hand', 'the marrow belongs to nobody here');
  assert.equal(answer(m.hand(MARROW, null)), 'filed');
  const p = marrow(); p.hand('t02.onions', 'hask'); p.hand('t02.jar', 'orde');
  assert.equal(answer(p.hand('t02.basket', 'arkwright')), 'query hand');
  for (const kind of ['query hand', 'stands']) { p.hand('t02.jar', null); assert.equal(answer(p.hand('t02.jar', 'orde')), kind); }
  assert.equal(p.q.outcome('t02', 'orde'), 'wrong');
});

test('people overhear, and rules react once', () => {
  const p = marrow(), ring = p.note('t02.marrow#end', true);
  assert.deepEqual(p.show('tansley', ring), ['t02.hask.warm', 't02.tansley.show.marrow.ring'].sort((a, b) => (a < b ? -1 : 1)));
  assert.ok(p.q.shown('hask', 'marrow.ring'));
  assert.deepEqual(p.show('orde', ring), ['people.orde.shrug']);
});

test('Form 9: the right reason persuades, everything else gets a friendly no', () => {
  const p = marrow();
  const ask = (because: number | null): Event[] => p.do({ do: 'form9', who: 'hask', thing: MARROW, because });
  assert.deepEqual(said(ask(null)), ['people.hask.keep']);
  assert.deepEqual(said(ask(p.note('t02.marrow#tag'))), ['people.hask.keep']);
  assert.deepEqual(said(p.do({ do: 'form9', who: 'orde', thing: MARROW, because: p.note('t02.marrow#end', true) })), ['t02.hask.warm', 'people.orde.keep']);
  assert.ok(ask(p.note('t02.marrow#end', true)).some(e => e.ev === 'signed'));
  assert.ok(p.q.signed(MARROW));
});

test('an old slip out of the drawer can be stamped, also when its person is not here, and years late', () => {
  const p = marrow();
  p.do({ do: 'open', thing: 'room.drawer', part: 't', to: true });
  assert.ok(p.save.slips['t02.lastyear'] && p.q.has('t02.trowel'));
  assert.equal(p.stamp('t02.lastyear', 'released', p.note('t02.trowel#handle'), p.note('slip:t02.lastyear#marks')), 'filed');
  assert.deepEqual(said(p.hand('t02.trowel', 'tansley')), ['t02.lastyear.after']);
  const q = marrow();
  q.do({ do: 'open', thing: 'room.drawer', part: 't', to: true });
  q.hand('t02.basket', 'hask'); q.hand('t02.onions', 'orde'); q.hand('t02.jar', 'arkwright'); q.next(true);
  assert.equal(q.q.outcome('t02', 'lastyear'), 'wrong', 'left lying');
  q.off();
  assert.equal(q.stamp('t02.lastyear', 'released', q.note('t02.trowel#handle'), q.note('slip:t02.lastyear#marks')), 'filed');
  assert.deepEqual([q.q.outcome('t02', 'lastyear'), q.q.with('t02.trowel')], ['mended', 'tansley']);
  assert.deepEqual(said(q.next()), ['t02.lastyear.late']);
});

test('gifts: from the ninety-day shelf only, a polite no from everybody else', () => {
  const p = coat();
  assert.deepEqual(said(p.do({ do: 'give', who: 'nunn', thing: 'shelf.bell' })), ['people.nunn.no']);
  assert.deepEqual(said(p.do({ do: 'give', who: 'tripp', thing: 'shelf.jacket' })), ['people.tripp.no'], 'not yet');
  assert.equal(why(p.do({ do: 'give', who: 'tripp', thing: COAT })), 'thing');
  untilNunn(p);
  assert.deepEqual(said(p.do({ do: 'give', who: 'tripp', thing: 'shelf.jacket' })), ['t01.tripp.give.shelf.jacket', 't01.tripp.give.shelf.jacket.1']);
  assert.equal(p.q.given('shelf.jacket'), 'tripp');
  assert.equal(why(p.do({ do: 'give', who: 'nunn', thing: 'shelf.jacket' })), 'thing', 'it is gone');
});

test('hints: open matters, three steps each, always the same, and they cost nothing', () => {
  const p = coat();
  const list = p.do({ do: 'ring', number: '214' }).find(e => e.ev === 'topics');
  assert.deepEqual(list?.ev === 'topics' && list.topics.map(t => t.id), ['t01.arm', 'find.beater.owner', 'find.beater.lostby', 'find.beater.loston', 'find.beater.damagedby']);
  const step = (): string[] => said(p.do({ do: 'ring', number: '214', topic: 't01.arm' }));
  assert.deepEqual([1, 2, 3, 4].flatMap(step), ['t01.hint.arm', 't01.hint.arm.1', 't01.hint.arm.2', 't01.hint.arm.2']);
  assert.equal(p.q.queries('t01.tripp'), 0);
  assert.ok(!wants(p).includes('t01.owner')); p.force('t01.tripp', 'refused'); assert.ok(wants(p).includes('t01.owner'));
  beater(p); assert.ok(!wants(p).includes('find.beater.owner'));
  assert.ok(p.do({ do: 'ring', number: '999' }).some(e => e.ev === 'nothing' && e.say === 'phone.nobody'));
});

test('the register: filed, wrong value, trap, ditto, damaged by', () => {
  const p = coat();
  assert.equal(enter(p, 'owner', 'mother', 'find.beater#cork', 'tripp#hands'), 'query opposite');
  assert.equal(enter(p, 'owner', 'mother', 'find.beater#wool', 'mother#lap'), 'query trap');
  assert.equal(beater(p), 'filed');
  assert.equal(why(p.do({ do: 'register', thing: 'find.beater', field: 'owner', value: 'mother', pair: [1, 2] })), 'filed');
  assert.equal(answer(p.do({ do: 'register', thing: 'find.beater', field: 'lostby', value: 'ditto', pair: null })), 'noted');
  assert.equal(p.q.register('find.beater', 'lostby'), undefined, 'ditto never counts');
  assert.ok(wants(p).includes('find.beater.lostby'));
  assert.equal(enter(p, 'damagedby', 'mother', 'find.beater#rod', 'mother#lap'), 'query light');
  assert.equal(enter(p, 'damagedby', 'mother', 'find.beater#rod', 'mother#lap', true), 'filed');
  p.do({ do: 'call', who: 'mother' }); p.ask('mother', 'when');
  assert.equal(enter(p, 'loston', '10-02', 'find.beater#tag', 'line:t01.mother.ask.when.0'), 'filed');
});

test('nothing in the register stands on the clerk’s authority', () => {
  const p = coat();
  for (let i = 0; i < 6; i++) assert.match(enter(p, 'owner', 'nunn', 'room#floor', 'room#ceiling'), /^query/);
  assert.equal(p.save.register['find.beater.owner'], undefined);
});

test('held over: accepted too early, filed on the day it comes true', () => {
  const p = new Player(sample, jump(sample, 't01')); p.click();
  assert.equal(enter(p, 'lostby', 'mother', 'find.beater#wool', 'mother#lap'), 'pending');
  assert.equal(p.q.register('find.beater', 'lostby', 'filed'), undefined);
  assert.equal(p.q.register('find.beater', 'lostby'), 'mother');
  playTidy(p.story, { stop: s => s.save.day === 2 });
  let e: Event[] = [];
  while (!p.q.flag('mother.asked')) { p.click(); e = p.next(); }
  assert.ok(e.some(x => x.ev === 'answer' && x.kind === 'filed' && x.slip === 'find.beater.lostby' && x.late));
  assert.equal(p.q.register('find.beater', 'lostby', 'filed'), 'mother');
});

test('the lamp stays on while somebody waits, a case has to be settled or the register wants a line', () => {
  const p = new Player();
  assert.equal(why(p.off()), 'waiting');
  p.next(); p.ask('nunn', 'where'); p.do({ do: 'call', who: 'tripp' }); p.next(true);
  assert.ok(p.q.done('t01'), 'slips may be left unstamped');
  assert.equal(p.q.outcome('t01'), 'wrong'); assert.ok(p.q.has(COAT));
  p.next(); assert.equal(why(p.off()), 'busy', 'three things are still to be handed over');
  p.hand('t02.basket', 'hask'); p.hand('t02.onions', 'orde'); p.hand('t02.jar', 'arkwright'); p.next(true);
  const no = p.off(); assert.ok(no.some(e => e.ev === 'nothing' && e.why === 'must:find.beater.owner' && e.say === 'td1.notyet'));
  p.do({ do: 'register', thing: 'find.beater', field: 'owner', value: 'tripp', pair: [p.note('find.beater#cork'), p.note('tripp#hands')] });
  while (p.next().every(e => e.ev !== 'nothing'));
  assert.ok(p.off().some(e => e.ev === 'day' && e.day === 'td2'));
});

test('a thing nobody was given goes to its owner on the named day; the outcome stays wrong until the slip is filed', () => {
  const how = (id: string): 'wrong' | 'right' => (id === 't01' ? 'wrong' : 'right');
  let p = new Player(sample, jump(sample, 'td2', how)); assert.equal(p.q.with(COAT), 'tripp');
  p = new Player(sample, jump(sample, 'td3', how)); p.click();
  assert.equal(p.q.with(COAT), 'nunn'); assert.ok(p.q.said('t01.sent'));
  assert.equal(p.q.outcome('t01'), 'wrong');
  const arm = p.note(ARM, true);
  assert.equal(p.stamp('t01.nunn', 'released', line('t01.nunn.ask.marks.0'), arm), 'filed');
  assert.equal(p.q.outcome('t01'), 'mended'); assert.equal(p.q.with(COAT), 'nunn');
  assert.deepEqual(said(p.next()), ['t01.nunn.late']);
});

test('news comes on later days, by paper, letter or visit, as the outcome was', () => {
  const tale = (how: 'right' | 'weak' | 'wrong'): string[] => { const p = new Player(), all: string[] = []; playTidy(p.story, { how: () => how, log: (_, e) => all.push(...e.flatMap(x => (x.ev === 'line' ? [`${p.save.day} ${x.by ?? 'here'} ${x.key}`] : []))) }); return all.filter(x => x.includes('.news.')); };
  assert.deepEqual(tale('right'), ['2 paper t01.news.seen.0', '3 letter t02.news.soup.0']);
  assert.deepEqual(tale('weak'), []);
  assert.deepEqual(tale('wrong'), ['2 paper t01.news.sleeves.0', '2 here t01.news.cardigan.0', '2 here t01.news.goes.0', '2 paper t02.news.record.0']);
});

test('the tidy player can start at any day or case, and gives the outcome that was asked for', () => {
  for (const how of ['right', 'weak', 'wrong'] as const) {
    const s = jump(sample, 't02', () => how); assert.equal(s.q.outcome('t01'), { right: 'good', weak: 'weak', wrong: 'wrong' }[how]);
    assert.equal(s.save.now, 'case:t02');
    playTidy(s); assert.ok(s.save.over); assert.equal(s.q.outcome('t02'), 'good');
  }
  assert.equal(jump(sample, 'td3').save.day, 3);
  assert.throws(() => jump(sample, 'nowhere'));
});

test('the tidy player files a slip that never stands without grounds', () => {
  const p = new Player(changed('t01', c => ({ claimants: claimant(c, 'tripp', { stands: false }) })));
  playTidy(p.story, { how: () => 'weak' });
  assert.equal(p.q.outcome('t01', 'tripp'), 'good'); assert.equal(p.q.outcome('t01', 'nunn'), 'weak');
});

test('an error in the data undoes the action, and the game goes on; the tests hear of it', () => {
  const book = { ...sample, rules: [{ on: 'note:*', do: [{ if: (): boolean => { throw new Error('broken'); }, then: [] }] }] };
  assert.throws(() => new Player(book).note('room#floor'), /broken/);
  const s = new Story(book, null, { strict: false }), before = JSON.stringify(s.save);
  assert.equal(why(s.do({ do: 'note', src: 'room#floor', low: false, view: null })), 'error');
  assert.equal(JSON.stringify(s.save), before); assert.equal(s.errors.length, 1);
});
