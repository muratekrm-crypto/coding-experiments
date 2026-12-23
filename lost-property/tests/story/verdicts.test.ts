import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Case } from '../../src/story/types.ts';
import { ARM, BILL, COAT, Player, answer, changed, claimant, coat, line, said, untilNunn, why } from './help.ts';

const MARKS = line('t01.tripp.ask.marks.0'), NUNN = line('t01.nunn.ask.marks.0');

test('headings give their lines in order; the last one is said again, but not written down twice', () => {
  const p = coat();
  assert.deepEqual(p.ask('tripp', 'name', 4), ['t01.tripp.ask.name', 't01.tripp.ask.name.1', 't01.tripp.ask.name.1', 't01.tripp.ask.name.1']);
  assert.equal(p.save.said.filter(s => s.key.startsWith('t01.tripp.ask.name')).length, 2);
  assert.equal(p.q.asked('tripp', 'name'), 4);
});

test('solved: every slip filed, the coat handed over, the outcome good', () => {
  const p = untilNunn();
  assert.equal(p.q.outcome('t01', 'tripp'), 'good');
  p.ask('nunn', 'marks');
  assert.equal(p.stamp('t01.nunn', 'released', NUNN, p.note(ARM, true)), 'filed');
  assert.deepEqual(said(p.hand(COAT, 'nunn')), ['t01.nunn.waits'], 'not while the other one looks on');
  assert.deepEqual(said(p.do({ do: 'call', who: 'tripp' })), ['t01.widow.settled']);
  const end = p.hand(COAT, 'nunn');
  assert.deepEqual(said(end), ['t01.nunn.after']);
  assert.ok(end.some(e => e.ev === 'done' && e.item === 'case:t01'));
  assert.equal(p.q.outcome('t01'), 'good');
  assert.equal(p.q.with(COAT), 'nunn');
});

test('the order of the two grounds does not matter, and any fact of a side will do', () => {
  for (const flip of [false, true]) for (const sleeve of [ARM, 't01.coat#right']) {
    const p = coat(); p.ask('tripp', 'marks');
    const n = p.note(sleeve, true);
    assert.equal(p.stamp('t01.tripp', 'refused', flip ? n : MARKS, flip ? MARKS : n), 'filed');
  }
});

test('the first query is flat and says which ground fails', () => {
  const p = (): Player => { const x = coat(); x.ask('tripp', 'marks'); x.ask('tripp', 'name'); return x; };
  let x = p(); assert.equal(x.stamp('t01.tripp', 'refused', x.note('room#floor'), x.note('room#clock')), 'query none');
  x = p(); assert.equal(x.stamp('t01.tripp', 'refused', x.note('room#floor'), MARKS), 'query ground1');
  x = p(); assert.equal(x.stamp('t01.tripp', 'refused', MARKS, x.note('room#floor')), 'query ground2');
  x = p(); assert.equal(x.stamp('t01.tripp', 'refused', MARKS, line('t01.tripp.ask.name.0')), 'query apart');
  x = p(); assert.equal(x.stamp('t01.tripp', 'released', MARKS, x.note(ARM, true)), 'query opposite');
  x = p(); assert.equal(x.stamp('t01.tripp', 'refused', MARKS, x.note(ARM)), 'query light', 'the right spot in the wrong light');
  assert.equal(x.q.outcome('t01'), 'open');
});

test('a trap answers from the second query on, unless it says first', () => {
  const p = coat();
  p.do({ do: 'open', thing: COAT, part: 'cuffs', to: true });
  p.do({ do: 'try', who: 'tripp', thing: COAT });
  const up = p.note('try:t01.coat@tripp+turned'), floor = p.note('room#floor');
  assert.equal(p.stamp('t01.tripp', 'released', up, floor), 'query none');
  assert.equal(p.stamp('t01.tripp', 'released', up, floor), 'query trap');
  const book = changed('t01', c => ({ traps: c.traps!.map(t => ({ ...t, first: true as const })) })), q = coat(book);
  q.do({ do: 'open', thing: COAT, part: 'cuffs', to: true }); q.do({ do: 'try', who: 'tripp', thing: COAT });
  assert.equal(q.stamp('t01.tripp', 'released', q.note('try:t01.coat@tripp+turned'), q.note('room#floor')), 'query trap');
});

test('weak: the third stamp stands on the clerk’s authority', () => {
  const p = coat();
  assert.deepEqual(p.force('t01.tripp', 'refused'), ['query none', 'query none', 'stands']);
  assert.equal(p.q.outcome('t01', 'tripp'), 'weak');
  assert.ok(p.q.said('t01.tripp.weak') && !p.q.said('t01.tripp.good'));
});

test('wrong: he takes it, the owner hears so, and the case is over', () => {
  const p = coat();
  p.ask('nunn', 'where');
  assert.equal(p.force('t01.tripp', 'released')[2], 'stands');
  assert.equal(p.q.outcome('t01'), 'wrong');
  assert.equal(p.q.with(COAT), 'tripp');
  assert.ok(p.q.said('t01.nunn.settled') && p.q.done('t01'));
});

test('a slip that never stands without grounds comes back for ever', () => {
  const p = coat(changed('t01', c => ({ claimants: claimant(c, 'tripp', { stands: false }) })));
  for (let i = 0; i < 4; i++) assert.deepEqual(p.force('t01.tripp', 'refused'), ['query none', 'query none', 'query none']);
  assert.equal(p.save.slips['t01.tripp']!.state, 'open');
  p.ask('tripp', 'marks');
  assert.equal(p.stamp('t01.tripp', 'refused', MARKS, p.note(ARM, true)), 'filed');
});

test('spoiled: what they say after you have shown them does not count for them', () => {
  const p = untilNunn(), arm = p.note(ARM, true);
  p.show('nunn', arm);
  p.ask('nunn', 'marks');
  assert.ok(p.save.said.find(s => s.key === 't01.nunn.ask.marks.0')!.spoiled);
  assert.equal(p.stamp('t01.nunn', 'released', NUNN, arm), 'query spoiled');
  p.ask('nunn', 'name', 2); p.do({ do: 'open', thing: COAT, part: 'pocket', to: true });
  assert.equal(p.stamp('t01.nunn', 'released', p.note(BILL), line('t01.nunn.ask.name.1')), 'filed', 'other grounds still do');
  assert.equal(p.q.grounds('t01', 'nunn'), 'tables');
});

test('spoiled for the whole bench, but not by looking or noting, and never for what was said before', () => {
  let p = untilNunn(); p.show('mother', p.note(ARM, true)); p.ask('nunn', 'marks');
  assert.equal(p.stamp('t01.nunn', 'released', NUNN, p.note(ARM, true)), 'query spoiled');
  p = untilNunn(); p.ask('nunn', 'marks'); p.show('nunn', p.note(ARM, true));
  assert.equal(p.stamp('t01.nunn', 'released', NUNN, p.note(ARM, true)), 'filed');
});

test('spoiled lines still count against the one who said them', () => {
  const told = (c: Case): Partial<Case> => ({ facts: { ...c.facts, 'tripp.right-arm': { src: 'line:t01.tripp.ask.marks', spoiledBy: ['coat.left-worn'] } } });
  const p = coat(changed('t01', told)), arm = p.note(ARM, true);
  p.show('tripp', arm); p.ask('tripp', 'marks');
  assert.ok(p.save.said.find(s => s.key === 't01.tripp.ask.marks.0')!.spoiled);
  assert.equal(p.stamp('t01.tripp', 'refused', MARKS, arm), 'filed');
  // The owner's spoiled words do not send a rival home.
  const r = coat(), left = r.note(ARM, true);
  r.show('nunn', left); r.ask('nunn', 'marks');
  assert.equal(r.stamp('t01.tripp', 'refused', NUNN, left), 'query spoiled');
});

test('what proves the owner also sends every rival home', () => {
  const p = coat();
  p.ask('nunn', 'marks');
  assert.equal(p.stamp('t01.tripp', 'refused', NUNN, p.note(ARM, true)), 'filed');
  assert.deepEqual(p.q.used('t01', 'tripp').sort(), ['coat.left-worn', 'nunn.left-arm']);
});

test('what they say to the verdict depends on the grounds that were given', () => {
  const by = (a: (p: Player) => [string, number | string]): string[] => {
    const p = untilNunn(); p.do({ do: 'open', thing: COAT, part: 'pocket', to: true }); p.ask('nunn', 'name', 2); p.ask('nunn', 'marks');
    const [src, other] = a(p); p.frame('t01.nunn', p.note(src, src === ARM), other); return said(p.do({ do: 'stamp', slip: 't01.nunn', verdict: 'released' }));
  };
  assert.deepEqual(by(() => [ARM, NUNN]), ['t01.nunn.good']);
  assert.deepEqual(by(() => [BILL, line('t01.nunn.ask.name.1')]), ['t01.nunn.good.tables']);
  assert.deepEqual(by(p => [BILL, p.note('slip:t01.nunn#where')]), ['t01.nunn.good.bill.hand']);
  const p = coat(); p.ask('tripp', 'name'); p.show('mother', line('t01.tripp.ask.name.0'));
  p.frame('t01.tripp', line('t01.tripp.ask.name.0'), line('t01.mother.show.tripp.conductor.0'));
  assert.deepEqual(said(p.do({ do: 'stamp', slip: 't01.tripp', verdict: 'refused' })).slice(0, 2), ['t01.tripp.told', 't01.tripp.told.1']);
});

test('refuse all: the coat stays, the owner’s slip can be filed any time later', () => {
  const p = untilNunn(); p.do({ do: 'call', who: 'nunn' });
  assert.equal(p.force('t01.nunn', 'refused')[2], 'stands');
  assert.equal(p.q.outcome('t01'), 'wrong');
  assert.ok(p.q.has(COAT) && p.q.done('t01'));
  assert.ok(p.story.canStamp('t01.nunn'));
  p.do({ do: 'open', thing: COAT, part: 'pocket', to: true });
  assert.equal(p.stamp('t01.nunn', 'released', p.note(BILL), p.note('slip:t01.nunn#name')), 'filed');
  assert.equal(p.q.outcome('t01'), 'mended');
  assert.equal(p.q.with(COAT), 'nunn');
  const late = p.next();
  assert.deepEqual(said(late), ['t01.nunn.late'], 'the truth is told as soon as the present business is over');
  assert.ok(late.some(e => e.ev === 'beat' && 'arrive' in e.beat && e.beat.arrive === 'nunn'), 'he comes himself');
});

test('a weak slip filed late is good, and is answered by letter', () => {
  const p = coat(); p.ask('tripp', 'marks'); p.force('t01.tripp', 'refused'); p.force('t01.widow', 'refused'); p.do({ do: 'drawer', slip: 't01.widow', letter: 'T' }); p.do({ do: 'call', who: 'nunn' }); p.force('t01.nunn', 'released');
  assert.equal(p.q.outcome('t01'), 'weak');
  assert.equal(p.stamp('t01.tripp', 'refused', MARKS, p.note(ARM, true)), 'filed');
  assert.equal(p.q.outcome('t01', 'tripp'), 'good');
  const e = p.next().find(x => x.ev === 'line');
  assert.ok(e?.ev === 'line' && e.key === 't01.tripp.late.0' && e.by === 'letter');
});

test('nobody goes home with an open slip or without what is theirs', () => {
  const book = changed('t02', c => ({ rules: [...c.rules!, { on: 'ask:tansley.name', do: [{ leave: 'tansley' }] }] })), p = new Player(book); p.next(); p.next(true); p.next();
  p.do({ do: 'open', thing: 'room.drawer', part: 't', to: true });
  p.stamp('t02.lastyear', 'released', p.note('t02.trowel#handle'), p.note('slip:t02.lastyear#marks'));
  p.force('t02.tansley', 'refused');
  assert.equal(p.q.here('tansley'), 'hatch', 'his trowel is still here');
  p.ask('tansley', 'name'); assert.equal(p.q.here('tansley'), 'away');
  p.next(); assert.equal(p.q.here('tansley'), 'hatch', 'so he comes back for it');
  p.hand('t02.trowel', 'tansley'); assert.equal(p.q.here('tansley'), 'away');
});

test('trying things on, being called, leaving and coming back', () => {
  const p = coat();
  const seen = p.do({ do: 'try', who: 'tripp', thing: COAT });
  assert.ok(seen.some(e => e.ev === 'tried' && e.src === 'try:t01.coat@tripp'));
  assert.deepEqual(said(seen), ['t01.tripp.try.t01.coat', 't01.nunn.walks']);
  assert.equal(p.q.here('nunn'), 'away');
  assert.deepEqual(said(p.do({ do: 'ring', number: '31' })), ['t01.grand']);
  assert.equal(p.q.here('nunn'), 'bench');
  assert.deepEqual(said(p.do({ do: 'call', who: 'nunn' })), ['t01.nunn.hello'], 'he hands in his slip only now');
  assert.ok(p.save.slips['t01.nunn']);
});

test('somebody who has left comes back when there is nobody else', () => {
  const p = coat(); p.ask('nunn', 'where'); p.do({ do: 'call', who: 'tripp' });
  p.do({ do: 'try', who: 'tripp', thing: COAT });
  p.force('t01.tripp', 'refused'); p.force('t01.widow', 'refused'); p.do({ do: 'drawer', slip: 't01.widow', letter: 'T' });
  assert.equal(p.q.here('nunn'), 'away');
  assert.deepEqual(said(p.next()), ['t01.nunn.back']);
});

test('reactions: the most specific one, then three shrugs in turn', () => {
  const p = coat();
  assert.deepEqual(p.show('tripp', p.note(ARM, true)), ['t01.tripp.show.coat.left-worn']);
  assert.deepEqual(p.show('tripp', p.note('t01.coat#tails')), ['t01.tripp.show.t01.coat']);
  const floor = p.note('room#floor');
  assert.deepEqual([1, 2, 3, 4].flatMap(() => p.show('nunn', floor)), ['people.nunn.shrug', 'people.nunn.shrug.1', 'people.nunn.shrug.2', 'people.nunn.shrug']);
});

test('what somebody said, shown to them or to others, is not just any paper', () => {
  const p = coat(); p.ask('tripp', 'when');
  const words = line('t01.tripp.ask.when.0');
  assert.deepEqual([1, 2, 3].flatMap(() => p.show('tripp', words)), ['people.tripp.own', 'people.tripp.own.1', 'people.tripp.own']);
  assert.deepEqual(p.show('tripp', p.note('slip:t01.tripp#when')), ['people.tripp.own.1'], 'their own slip, too');
  assert.deepEqual([1, 2, 3].flatMap(() => p.show('mother', words)), ['people.mother.said', 'people.mother.said.1', 'people.mother.said']);
  assert.deepEqual(p.show('mother', p.note('slip:t01.tripp#when')), ['people.mother.shrug'], 'but a slip is a paper to everybody else');
});

test('the bell, while somebody waits for an answer', () => {
  const p = untilNunn(); p.ask('nunn', 'name');
  assert.deepEqual([1, 2, 3].flatMap(() => said(p.next())), ['people.nunn.idle', 'people.nunn.idle.1', 'people.nunn.idle']);
  const q = coat(); assert.equal(why(q.next()), 'busy', 'whoever has nothing to say about it says nothing');
});

test('a refused slip goes into the drawer under its letter, by hand', () => {
  const p = coat(); p.force('t01.tripp', 'refused'); p.force('t01.widow', 'refused');
  const no = p.do({ do: 'drawer', slip: 't01.widow', letter: 'L' });
  assert.ok(no.some(e => e.ev === 'nothing' && e.say === 't01.registry.letter'));
  assert.equal(why(p.do({ do: 'lampoff' })), 'busy', 'the case waits for it');
  p.do({ do: 'drawer', slip: 't01.widow', letter: 't' });
  assert.equal(p.save.slips['t01.widow']!.drawer, 'T');
});

test('frames: a known note only, never the same spot twice, empty ones cannot be stamped', () => {
  const p = coat(), a = p.note(ARM, true);
  assert.equal(why(p.do({ do: 'frame', slip: 't01.tripp', slot: 0, note: 99 })), 'note');
  assert.equal(why(p.do({ do: 'frame', slip: 't01.tripp', slot: 0, note: MARKS })), 'note', 'he has not said it yet');
  p.frame('t01.tripp', a, a);
  assert.deepEqual(p.save.slips['t01.tripp']!.frames, [null, a]);
  assert.equal(why(p.do({ do: 'stamp', slip: 't01.tripp', verdict: 'refused' })), 'frames');
  assert.equal(p.note(ARM, true), a, 'the same spot in the same light is the same note');
  p.do({ do: 'word', note: a, text: '  cloth or tray ' });
  assert.equal(p.save.notes.find(n => n.id === a)!.word, 'cloth');
  assert.equal(answer(p.do({ do: 'stamp', slip: 't01.tripp', verdict: 'refused' })), '');
});
