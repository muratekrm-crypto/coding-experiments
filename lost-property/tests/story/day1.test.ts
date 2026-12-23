/** Monday 1 November, tested like an enemy: every ground that should hold, every one that should not, and all the ways a day can go wrong. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { Index } from '../../src/story/book.ts';
import { game } from '../../src/story/content.ts';
import { Story } from '../../src/story/engine.ts';
import { spotsOf } from '../../src/story/look.ts';
import { type How, jump, playTidy } from '../../src/story/tidy.ts';
import type { Book, Day, Event, Ref, Save, Verdict } from '../../src/story/types.ts';
import { Player, answer, line, said, why } from './help.ts';

// ── helpers
const DATES = ['02', '03', '04', '05', '06', '08', '09', '10', '11', '12', '13'];
/** The game with empty days after the first, for what the city says later. */
const long: Book = game.days.length > 1 ? game : { ...game, days: [...game.days, ...DATES.map((d, i): Day => ({ id: `e${d}`, n: i + 2, date: `1926-11-${d}`, weather: 'dry', open: [], run: [], close: [] }))] };
const index = new Index(long), saves = new Map<string, Save>();
/** At the beginning of a case; what came before was played with good grounds. */
function at(target: string): Player {
  if (!saves.has(target)) saves.set(target, jump(index, target).save);
  return new Player(long, new Story(index, structuredClone(saves.get(target)!)));
}
const text = (key: string): string => game.strings.get(key) ?? `[${key}]`;
/** What the Registry said last. */
const strip = (events: Event[]): string => { const e = events.find(x => x.ev === 'answer'); return e ? text(e.say) : ''; };
/** A ground: 'c01.teeth#gold', 'c03.ring#four low', 'try:c02.coat@tom', 'line:c02.tom.ask.marks.1', or 'silas#pocket > line:c01.sidney.show.silas.pipe'. */
function get(p: Player, what: string): Ref {
  const [via, said] = what.includes(' > ') ? what.split(' > ') as [string, string] : [undefined, what], ask = /^line:.*?(\w+)\.ask\.(\w+?)(?:\.(\d))?$/.exec(said);
  if (via) { const who = p.story.ix.speaker(said.slice(5))!; p.show(who, get(p, via)); return said.endsWith('.0') || /\.\d$/.test(said) ? said : `${said}.0`; }
  if (ask) { p.ask(ask[1]!, ask[2] as 'name', Number(ask[3] ?? 0) + 1); return ask[3] ? said : `${said}.0`; }
  if (said.startsWith('line:')) return said;
  if (said.startsWith('try:')) { const [thing, who] = said.slice(4).split('@') as [string, string]; p.do({ do: 'try', who, thing }); return p.note(said); }
  return p.note(said.replace(' low', ''), said.endsWith(' low'));
}
function stamp(p: Player, slip: string, verdict: Verdict, a: string, b: string): Event[] {
  if (!p.save.slips[slip]) p.do({ do: 'call', who: slip.split('.')[1]! });
  const x = get(p, a), y = get(p, b);
  p.frame(slip, x, y);
  return p.do({ do: 'stamp', slip, verdict });
}
const register = (p: Player, thing: string, field: 'owner' | 'lostby' | 'loston' | 'damagedby', value: string, a: string, b: string): Event[] => p.do({ do: 'register', thing, field, value, pair: [get(p, a), get(p, b)] });

const TEETH = ['c01.teeth#gold', 'sidney#mouth'] as const;
const refuseSidney = (p = at('c01')): Player => { stamp(p, 'c01.sidney', 'refused', ...TEETH); return p; };
const silas = (): Player => refuseSidney();
function night(p: Player): string[] { const day = p.save.day; playTidy(p.story, { stop: s => s.save.day > day }); assert.equal(p.save.day, day + 1); p.click(); return []; }
/** Everything that is said until nobody is waiting any more. */
function news(p: Player): string[] { const out: string[] = []; for (let i = 0; i < 20 && (p.save.now || p.story.nextItem()); i++) out.push(...said(p.next())); return out; }
const until = (p: Player, day: number): string[] => { const out: string[] = []; while (p.save.day < day) { night(p); if (p.save.day < day) news(p); } out.push(...news(p)); return out; };

// ── the grounds of the four cases
const FILED: [string, Verdict, string, string][] = [
  // his own teeth and the teeth, or anything that says they are his
  ['c01.sidney', 'refused', 'sidney#mouth', 'c01.teeth#gold'],
  ['c01.sidney', 'refused', 'sidney#mouth', 'c01.teeth#front'],
  ['c01.sidney', 'refused', 'c01.teeth#tag', 'sidney#mouth'],
  ['c01.sidney', 'refused', 'sidney#mouth', 'slip:c01.sidney#article'],
  ['c01.sidney', 'refused', 'sidney#mouth', 'line:c01.sidney.ask.where'],
  ['c01.sidney', 'refused', 'line:c01.sidney.hello.0', 'sidney#mouth'],
  ['c01.sidney', 'refused', 'try:c01.teeth@sidney', 'c01.teeth#molars'],
  ['c01.sidney', 'refused', 'sidney#mouth > line:c01.sidney.show.sidney.teeth', 'slip:c01.sidney#marks'],
  ['c01.sidney', 'refused', 'c01.teeth#maker', 'c01.teeth#maker > line:c01.sidney.show.teeth.year'],
  ['c01.sidney', 'refused', 'c01.teeth#gap', 'silas#pocket'],
  ['c01.sidney', 'refused', 'c01.teeth#gap', 'silas#pocket > line:c01.sidney.show.silas.pipe'],
  // two hands, and where the letter stops
  ['c02.tom', 'refused', 'c02.letter#end', 'slip:c02.tom#name'],
  ['c02.tom', 'refused', 'c02.letter#empty', 'line:c02.tom.ask.marks.1'],
  ['c02.tom', 'refused', 'c02.letter#empty', 'c02.letter#dear > line:c02.tom.show.c02.letter'],
  ['c02.tom', 'refused', 'c02.letter#blot', 'line:c02.tom.ask.name'],
  ['c02.tom', 'refused', 'c02.coat#cuff', 'tom#right-hand'],
  ['c02.tom', 'refused', 'c02.coat#cuff', 'tom#cuffs'],
  ['c02.tom', 'refused', 'c02.letter#day', 'slip:c02.pruett#when'],
  ['c02.tom', 'refused', 'c02.coat#cuff', 'pruett#right-hand'],
  ['c02.pruett', 'released', 'c02.letter#day', 'slip:c02.pruett#when'],
  ['c02.pruett', 'released', 'c02.letter#p1', 'slip:c02.pruett#marks'],
  ['c02.pruett', 'released', 'c02.coat#cuff', 'pruett#right-hand'],
  ['c02.pruett', 'released', 'c02.coat#cuff low', 'line:c02.pruett.ask.name'],
  ['c02.pruett', 'released', 'pruett#cap', 'c02.coat#cuff'],
  // each of them says one thing that is not in the ring
  ['c03.violet', 'refused', 'line:c03.violet.ask.marks', 'c03.ring#j'],
  ['c03.violet', 'refused', 'slip:c03.violet#marks', 'c03.ring#j'],
  ['c03.violet', 'refused', 'slip:c03.violet#marks', 'courier.1030#ring'],
  ['c03.violet', 'refused', 'courier.1030#initials', 'line:c03.violet.ask.marks'],
  ['c03.violet', 'refused', 'c03.ring#four low', 'slip:c03.nora#marks'],
  ['c03.nora', 'released', 'c03.ring#four low', 'slip:c03.nora#marks'],
  ['c03.nora', 'released', 'c03.ring#day low', 'line:c03.nora.ask.marks.1'],
  ['c03.nora', 'released', 'c03.ring#j', 'line:c03.nora.ask.marks.0'],
  ['c03.nora', 'released', 'slip:c03.nora#marks', 'courier.1030#initials'],
  ['c03.nora', 'released', 'c03.ring#ribbon', 'nora#ribbon'],
  ['c03.nora', 'released', 'c03.ring#nick', 'line:c03.nora.ask.where'],
];
const reach = (slip: string): Player => {
  const p = at(slip.split('.')[0]!);
  for (const who of ['tom', 'pruett', 'violet', 'nora']) if (p.q.here(who) === 'bench') p.do({ do: 'call', who }); // both slips lie there
  return p;
};
test('every ground of the bible is filed, and the third ones a sceptic would accept', () => {
  for (const [slip, verdict, a, b] of FILED) assert.equal(answer(stamp(reach(slip), slip, verdict, a, b)), 'filed', `${slip} ${verdict}: ${a} + ${b}`);
  for (const b of ['silas#pocket', 'line:c01.sidney.show.silas.pipe.0']) {
    const p = at('c01');
    if (b.startsWith('line')) p.show('sidney', p.note('silas#pocket'));
    refuseSidney(p);
    assert.equal(answer(stamp(p, 'c01.silas', 'released', 'c01.teeth#gap', b)), 'filed');
  }
});

/** slip, verdict, grounds, the dry remark. `first`: what the first query says, always flat. */
const TRAPS: [string, Verdict, string, string, string][] = [
  ['c01.sidney', 'released', 'c01.teeth#gold', 'slip:c01.sidney#marks', 'HAS HE NONE OF HIS OWN?'],
  ['c01.sidney', 'refused', 'silas#mouth', 'c01.teeth#front', 'HALF THE CITY HAS NO TEETH.'],
  ['c01.silas', 'released', 'silas#mouth', 'c01.teeth#front', 'HALF THE CITY HAS NO TEETH.'],
  ['c01.silas', 'released', 'line:c01.sidney.good.0', 'c01.teeth#gold', 'SAID, NOT SHOWN.'],
  ['c02.tom', 'refused', 'try:c02.coat@tom', 'slip:c02.tom#article', 'COATS HAVE FITTED THE WRONG MAN BEFORE.'],
  ['c02.pruett', 'released', 'try:c02.coat@pruett', 'slip:c02.pruett#article', 'COATS HAVE FITTED THE WRONG MAN BEFORE.'],
  ['c02.tom', 'released', 'c02.letter#dear', 'line:c02.tom.ask.marks.1', 'FROM WHOM?'],
  ['c02.tom', 'refused', 'c02.letter#dear', 'slip:c02.tom#name', 'HE SAYS IT WAS WRITTEN TO HIM.'],
  ['c02.tom', 'released', 'c02.coat#odd1', 'slip:c02.tom#marks', 'TRUE OF THE COAT. NOT OF HIM.'],
  ['c02.pruett', 'released', 'c02.mints#print', 'slip:c02.pruett#marks', 'BOTH OF THEM SAY PEPPERMINTS.'],
  ['c03.nora', 'refused', 'c03.ring#four', 'slip:c03.nora#marks', 'IS THAT A FOUR?'],
  ['c03.nora', 'refused', 'try:c03.ring@nora', 'line:c03.nora.ask.article', 'FINGERS GROW. RINGS DO NOT.'],
  ['c03.nora', 'released', 'c03.ring#flat', 'line:c03.nora.ask.article', 'RINGS WEAR.'],
  ['c03.violet', 'released', 'c03.ring#day', 'slip:c03.violet#marks', 'IT WAS IN THE PAPER.'],
  ['c03.violet', 'released', 'c03.ring#n', 'slip:c03.violet#marks', 'NOBODY DISPUTES THE N.'],
];
test('the dry remarks come at the second query; the first is flat', () => {
  const dry = new Set(TRAPS.map(t => t[4]));
  for (const [slip, verdict, a, b, remark] of TRAPS) {
    const p = slip === 'c01.silas' ? silas() : reach(slip), first = stamp(p, slip, verdict, a, b), second = p.do({ do: 'stamp', slip, verdict });
    assert.match(answer(first), /^query (apart|ground1|ground2|none|spoiled|light)$/, `${slip}: ${a} + ${b}`);
    assert.ok(!dry.has(strip(first)));
    assert.equal(strip(second), remark, `${slip}: ${a} + ${b}`);
    assert.equal(answer(p.do({ do: 'stamp', slip, verdict })).split(' ')[0], 'stands');
  }
});

test('pairs that look clever and prove nothing are not filed', () => {
  const NOT: [string, Verdict, string, string][] = [
    ['c01.sidney', 'refused', 'c01.teeth#gold', 'slip:c01.sidney#marks'], ['c01.sidney', 'refused', 'sidney#hat', 'c01.teeth#gold'],
    ['c02.pruett', 'released', 'c02.coat#mend', 'pruett#right-hand'], ['c02.pruett', 'released', 'c02.letter#day', 'line:c02.pruett.ask.when'],
    ['c02.tom', 'refused', 'c02.letter#end', 'line:c02.tom.ask.marks.0'], ['c02.tom', 'refused', 'c02.letter#dear', 'tom#right-hand'],
    ['c03.nora', 'released', 'c03.ring#n', 'slip:c03.nora#marks'], ['c03.nora', 'released', 'c03.ring#four', 'slip:c03.nora#marks'],
    ['c03.violet', 'refused', 'violet#left-hand', 'try:c03.ring@violet'],
  ];
  for (const [slip, verdict, a, b] of NOT) assert.match(answer(stamp(reach(slip), slip, verdict, a, b)), /^query/, `${slip} ${verdict}: ${a} + ${b}`);
});

test('what somebody says after having seen it is worth nothing; what stands on the slip still is', () => {
  const p = reach('c02.pruett');
  let e = stamp(p, 'c02.pruett', 'released', 'c02.letter#end', 'c02.letter#end > line:c02.pruett.show.c02.letter');
  assert.equal(answer(e), 'query spoiled'); assert.equal(strip(e), 'YOU SHOWED HIM THAT.');
  assert.equal(answer(stamp(p, 'c02.pruett', 'released', 'c02.coat#cuff', 'c02.coat#cuff > line:c02.pruett.show.coat.cuff')), 'query spoiled');
  assert.equal(answer(stamp(p, 'c02.pruett', 'released', 'c02.letter#end', 'slip:c02.pruett#name')), 'filed');

  const r = reach('c03.nora');
  r.show('violet', r.note('c03.ring#four', true)); r.show('violet', r.note('c03.ring#j')); r.show('violet', r.note('c03.ring#ribbon')); // Nora sits on the bench and has eyes
  for (const [a, b] of [['c03.ring#four low', 'line:c03.nora.ask.marks.1'], ['c03.ring#j', 'line:c03.nora.ask.marks.0']] as const) {
    e = stamp(r, 'c03.nora', 'released', a, b); assert.equal(answer(e), 'query spoiled'); assert.equal(strip(e), 'YOU SHOWED HER THAT.');
  }
  assert.equal(answer(stamp(r, 'c03.nora', 'released', 'c03.ring#four low', 'slip:c03.nora#marks')), 'filed');
});

test('under a high lamp the four is a four', () => {
  const p = reach('c03.nora');
  const e = stamp(p, 'c03.nora', 'released', 'c03.ring#four', 'slip:c03.nora#marks');
  assert.equal(answer(e), 'query light');
  assert.equal(answer(stamp(p, 'c03.nora', 'released', 'c03.ring#four low', 'slip:c03.nora#marks')), 'filed');
});

// ── somebody who shows everybody everything first
test('showing everybody everything first never makes a case impossible, and nobody runs out of words', () => {
  for (const [c, slips] of [['c01', ['sidney', 'silas']], ['c02', ['tom', 'pruett']], ['c03', ['violet', 'nora']], ['c04', []]] as const) {
    const p = at(c), lines = new Set<string>();
    const everything = (): void => {
      for (const [t, th] of p.story.ix.things) for (const part of Object.keys(th.parts ?? {})) if (p.save.things[t] && p.save.things[t]!.at !== 'out') p.do({ do: 'open', thing: t, part, to: true });
      const roots = ['room', ...Object.keys(p.save.things).filter(t => p.q.has(t)), ...p.story.present(), ...Object.keys(p.save.slips).filter(s => s.startsWith(c)).map(s => `slip:${s}`)];
      for (const r of roots) for (const s of spotsOf(p.story, r)) for (const low of s.low ? [false, true] : [false]) { const n = p.note(s.src, low); for (const who of p.story.present()) lines.add(p.show(who, n)[0]!); }
      for (const who of p.story.present()) for (const t of Object.keys(p.save.things)) if (p.q.has(t)) lines.add(said(p.do({ do: 'try', who, thing: t }))[0]!);
    };
    everything();
    assert.ok(!lines.has(undefined!), `${c}: somebody says nothing at all`);
    if (slips[0] === 'sidney') { refuseSidney(p); everything(); }
    playTidy(p.story, { stop: s => s.save.now !== `case:${c}` });
    assert.equal(p.q.outcome(c), 'good', c);
  }
});

// ── what follows
test('teeth: right, weak, wrong, and nobody', () => {
  let p = silas(), e = stamp(p, 'c01.silas', 'released', 'c01.teeth#gap', 'silas#pocket');
  assert.deepEqual(said(e), ['c01.silas.good']);
  assert.deepEqual(said(p.hand('c01.teeth', 'silas')), ['c01.silas.first', 'c01.silas.first.1', 'c01.silas.sixty', 'c01.sidney.home', 'c01.silas.street']);
  assert.ok(p.q.done('c01'));
  assert.ok(!until(p, 2).some(k => k.startsWith('c01')));

  p = at('c01'); assert.deepEqual(p.force('c01.sidney', 'refused').at(-1), 'stands');
  assert.equal(p.q.here('silas'), 'hatch'); p.force('c01.silas', 'released');
  assert.equal(p.q.outcome('c01'), 'weak'); assert.ok(!p.q.said('c01.silas.sixty'));

  p = at('c01'); p.force('c01.sidney', 'released'); // he carries them to the bench
  assert.ok(p.q.said('c01.silas.sixty')); assert.ok(!p.q.said('c01.sidney.good')); assert.equal(p.q.outcome('c01'), 'wrong'); assert.ok(p.q.done('c01'));
  assert.deepEqual(until(p, 2), ['c01.news.noted']);
  // put right out of the book: he brings them back, to be given them
  stamp(p, 'c01.sidney', 'refused', ...TEETH);
  assert.deepEqual(said(p.next()), ['c01.sidney.again']);
  assert.deepEqual(said(p.next()), ['c01.silas.hello']);
  assert.equal(answer(stamp(p, 'c01.silas', 'released', 'c01.teeth#gap', 'silas#pocket')), 'filed');
  assert.ok(!said(p.hand('c01.teeth', 'silas')).includes('c01.sidney.home')); assert.equal(p.q.outcome('c01'), 'mended');

  p = silas(); p.force('c01.silas', 'refused'); assert.equal(p.q.outcome('c01'), 'wrong');
  assert.deepEqual(until(p, 2), ['c01.news.note']); assert.equal(p.q.with('c01.teeth'), 'silas');
});

test('coat: both stay to the end; Tuesday and Wednesday if it went to the wrong man', () => {
  let p = reach('c02.tom');
  assert.deepEqual(said(stamp(p, 'c02.tom', 'refused', 'c02.letter#end', 'slip:c02.tom#name')), ['c02.tom.good.letter.end', 'c02.tom.good']);
  assert.notEqual(p.q.here('tom'), 'away');
  assert.deepEqual(said(stamp(p, 'c02.pruett', 'released', 'c02.letter#end', 'slip:c02.pruett#name')), ['c02.pruett.good.letter.hand']);
  assert.deepEqual(said(p.hand('c02.coat', 'pruett')), ['c02.pruett.home', 'c02.tom.two', 'c02.tom.two.1', 'c02.pruett.bag']);
  assert.equal(p.q.with('c02.letter'), 'pruett'); assert.equal(p.q.with('c02.mints'), 'tom');

  p = reach('c02.pruett'); stamp(p, 'c02.pruett', 'released', 'c02.coat#cuff', 'pruett#right-hand'); // without a word about the young man
  assert.deepEqual(said(p.hand('c02.coat', 'pruett')), ['c02.pruett.home', 'c02.tom.two', 'c02.tom.two.1', 'c02.pruett.bag']); assert.equal(p.q.outcome('c02'), 'good');

  p = reach('c02.tom'); p.force('c02.tom', 'released'); assert.equal(p.q.outcome('c02'), 'wrong'); assert.ok(p.q.said('c02.pruett.settled'));
  assert.deepEqual(until(p, 2), ['c02.news.cold', 'c02.news.all']);
  assert.deepEqual(until(p, 3), ['c02.news.button', 'c02.news.going']); assert.ok(p.q.has('c02.coat') && p.q.has('c02.letter'));
  assert.deepEqual(until(structured(p), 4), ['c02.news.note']);
  // or the clerk puts it right on Wednesday, out of the book
  stamp(p, 'c02.pruett', 'released', 'c02.letter#end', 'slip:c02.pruett#name');
  assert.deepEqual(said(p.next()), ['c02.pruett.late']); assert.equal(p.q.outcome('c02'), 'mended'); assert.ok(!until(p, 4).includes('c02.news.note'));

  p = reach('c02.tom'); p.force('c02.tom', 'refused'); p.force('c02.pruett', 'refused');
  assert.deepEqual(until(p, 2), []); assert.deepEqual(until(p, 3), ['c02.news.note']); assert.equal(p.q.with('c02.coat'), 'pruett');
  p = reach('c02.tom'); p.force('c02.tom', 'refused'); p.force('c02.pruett', 'released'); assert.equal(p.q.outcome('c02'), 'weak'); assert.ok(!p.q.said('c02.pruett.home'));
});
const structured = (p: Player): Player => new Player(long, new Story(index, structuredClone(p.save)));

test('ring: the glove comes off only after good grounds; Friday and Saturday if it went to the wrong lady', () => {
  let p = reach('c03.violet');
  assert.deepEqual(said(stamp(p, 'c03.violet', 'refused', 'slip:c03.violet#marks', 'courier.1030#initials')), ['c03.violet.good.notice.i', 'c03.violet.stays']);
  assert.deepEqual(said(stamp(p, 'c03.nora', 'released', 'c03.ring#ribbon', 'nora#ribbon')), ['c03.nora.good.ring.ribbon']);
  assert.deepEqual(said(p.hand('c03.ring', 'nora')), ['c03.nora.cut', 'c03.nora.cut.1', 'c03.violet.glove', 'c03.violet.post', 'c03.nora.hat']);

  p = reach('c03.violet'); p.force('c03.violet', 'refused'); p.force('c03.nora', 'released');
  assert.equal(p.q.outcome('c03'), 'weak'); assert.ok(!p.q.said('c03.violet.glove')); assert.ok(!p.story.nextItem()?.includes('glove'));

  p = reach('c03.violet'); p.force('c03.violet', 'released'); assert.ok(p.q.said('c03.nora.settled'));
  assert.deepEqual(until(p, 4), []);
  assert.deepEqual(until(p, 5), ['c03.news.basin', 'c03.news.basin.1', 'c03.news.desk']); assert.ok(p.q.has('c03.ring'));
  assert.deepEqual(until(p, 6), ['c03.news.note']); assert.equal(p.q.with('c03.ring'), 'nora');

  p = reach('c03.violet'); p.next(true); assert.equal(p.q.outcome('c03'), 'wrong'); // nobody gets a stamp
  assert.deepEqual(until(p, 5), []); assert.deepEqual(until(p, 6), ['c03.news.note']);
});

test('whoever was never called to the hatch still sees it go', () => {
  for (const [c, won, other] of [['c02', 'c02.tom', 'pruett'], ['c03', 'c03.violet', 'nora']] as const) {
    const p = at(c); p.force(won, 'released');
    assert.ok(p.q.said(`${c}.${other}.settled`)); assert.ok(!p.q.said(`${c}.${other}.hello`)); assert.equal(p.q.here(other), 'away'); assert.ok(p.q.done(c));
  }
});

test('the lady with the urn knows the coat, for whoever has given it away', () => {
  const p = reach('c02.tom'), coat = p.note('c02.coat#mend');
  p.force('c02.tom', 'refused'); p.force('c02.pruett', 'refused');
  while (p.save.now !== 'case:c03') p.next();
  assert.deepEqual(p.show('nora', coat), ['c03.nora.show.c02.coat']);
  p.frame('c02.pruett', coat, line('c03.nora.show.c02.coat.0'));
  assert.equal(answer(p.do({ do: 'stamp', slip: 'c02.pruett', verdict: 'released' })), 'filed');
});

// ── gifts
test('gifts: the coat, the ring, the boots; and everybody else says no in their own way', () => {
  const give = (p: Player, thing: string, who: string): string[] => said(p.do({ do: 'give', who, thing }));
  let p = reach('c02.tom');
  assert.deepEqual(give(p, 'shelf.coat', 'tom'), ['c02.tom.offer.shelf.coat']);
  assert.deepEqual(give(p, 'shelf.glasses', 'pruett'), ['people.pruett.offer.shelf.glasses']);
  stamp(p, 'c02.tom', 'refused', 'c02.letter#end', 'slip:c02.tom#name');
  const inside = structured(p);
  assert.deepEqual(give(inside, 'shelf.coat', 'tom'), ['people.tom.give.shelf.coat']);
  stamp(p, 'c02.pruett', 'released', 'c02.coat#cuff', 'pruett#right-hand'); p.hand('c02.coat', 'pruett');
  assert.deepEqual(said(p.next()), ['d01.tom.door']); // it is colder outside
  const later = structured(p);
  assert.deepEqual(give(p, 'shelf.coat', 'tom'), ['people.tom.give.shelf.coat']); assert.deepEqual(said(p.next()), []); assert.equal(p.q.given('shelf.coat'), 'tom');
  assert.deepEqual(said(later.next()), ['d01.tom.bye']);

  p = reach('c03.violet'); assert.doesNotMatch(text(p.story.find('violet', ['look.left-hand'])!), /band/); assert.deepEqual(give(p, 'shelf.ring', 'violet'), ['people.violet.offer.shelf.ring']);
  playTidy(p.story, { stop: s => s.save.now === 'scene:d01.glove' }); p.click();
  assert.equal(p.q.here('violet'), 'hatch'); assert.match(text(p.story.find('violet', ['look.left-hand'])!), /pale band/);
  assert.deepEqual(give(p, 'shelf.ring', 'violet'), ['people.violet.give.shelf.ring', 'people.violet.give.shelf.ring.1']);

  p = at('c01'); p.force('c01.sidney', 'released'); p.next(); assert.equal(p.q.here('tilda'), 'window');
  assert.deepEqual(give(p, 'shelf.coat', 'tilda'), ['people.tilda.no']);
  assert.equal(give(p, 'shelf.boots', 'tilda').length, 3); assert.equal(p.q.given('shelf.boots'), 'tilda');
});

// ── the find
const CASE = 'find.case';
test('the wet cigarette case: what holds, what waits, and what comes true by itself', () => {
  const strips = (p: Player, day: number): string[] => { const out: string[] = []; while (p.save.day < day) { const d = p.save.day; playTidy(p.story, { stop: s => s.save.day > d || (!s.save.now && !s.nextItem()) }); out.push(...p.do({ do: 'lampoff' }).flatMap(e => (e.ev === 'answer' ? [text(e.say)] : []))); } return out; };
  let p = at('c04');
  for (const [a, b] of [[`${CASE}#letters`, 'c04.case#letters'], [`${CASE}#corner`, 'c04.case#corner'], [`${CASE}#letters`, 'find.case.card#name'], [`${CASE}#letters`, 'line:c04.tarrant.ask.name'], [`${CASE}#corner`, 'line:c04.tarrant.ask.marks']] as const) {
    const q = structured(p); delete q.save.register[`${CASE}.owner`];
    const e = register(q, CASE, 'owner', 'tarrant', a, b); assert.equal(answer(e), 'filed', `${a} + ${b}`); assert.equal(strip(e), 'OWNER HAS IT. SO HAVE YOU. FILED.');
  }
  const clean = structured(p); clean.save.register = {};
  for (const b of ['room.fares#return', 'room.fares#from', 'room.calendar#date', 'courier.1030#lanterns', 'line:c04.tarrant.ask.when.1', 'room.ninth#duck', 'room.ninth#bob', 'c04.case#inside', 'find.case.ticket#date > line:c04.tarrant.show.find.case.ticket', 'courier.1030#boat > line:c04.tarrant.show.courier.nightboat']) {
    const e = register(structured(clean), CASE, 'loston', '11-12', 'find.case.ticket#date', b); assert.equal(answer(e), 'pending', b); assert.equal(strip(e), 'THE TWELFTH IS NOT OPEN YET. HELD OVER.');
  }
  const seen = structured(clean); seen.show('tarrant', seen.note('find.case.ticket#date')); // he may have seen it; it is not his claim that is being weighed
  assert.equal(answer(register(seen, CASE, 'loston', '11-12', 'find.case.ticket#date', 'line:c04.tarrant.ask.when.1')), 'pending');
  p = structured(clean);
  const twice = (field: 'loston' | 'owner' | 'lostby', value: string, a: string, b: string): string => { const q = structured(clean); assert.match(answer(register(q, CASE, field, value, a, b)), /^query (?!trap)/); return strip(register(q, CASE, field, value, a, b)); };
  assert.equal(twice('loston', '11-01', 'find.case.ticket#date', 'room.calendar#date'), 'THAT IS WHEN IT WAS FOUND.');
  assert.equal(twice('loston', '11-12', 'find.case.ticket#fare', 'room.fares#return'), 'THAT IS THE PRICE.');
  assert.equal(twice('loston', '11-12', 'find.case.ticket#date', 'find.case.ticket#out'), 'UNUSED IS NOT A DATE.');
  assert.equal(twice('owner', 'tilda', `${CASE}#letters`, 'tilda#basket'), 'FINDER IS NOT OWNER.');
  assert.equal(twice('owner', 'tarrant', `${CASE}#back`, 'c04.case#back'), 'MANY WERE MADE THAT YEAR.');
  assert.equal(strip(p.do({ do: 'register', thing: CASE, field: 'lostby', value: 'ditto', pair: null })), 'NOTED, NOT CHECKED.');
  assert.equal(twice('lostby', 'office', `${CASE}#thread low`, 'room.rules#knot'), 'IT IS A KNOT. WHICH KNOT?');
  for (const b of ['c04.case#lid', 'c04.case#lid > line:c04.tarrant.show.twin.lid', `${CASE}#scratch > line:c04.tarrant.show.case.scratch`]) assert.equal(strip(register(structured(p), CASE, 'damagedby', 'scratch', `${CASE}#scratch`, b)), 'OWNER REPORTS NO DAMAGE. HELD OVER.', b);
  register(p, CASE, 'damagedby', 'scratch', `${CASE}#scratch`, 'c04.case#lid');
  register(p, CASE, 'loston', '11-12', 'find.case.ticket#date', 'room.fares#return');
  assert.deepEqual(strips(p, 5).filter(s => s !== 'OWNER HAS IT. SO HAVE YOU. FILED.' && s !== 'ONE CASE RETURNED. ONE CASE HELD.'), []);
  assert.deepEqual(strips(p, 6), ['FILED.']); assert.deepEqual(strips(p, 7), []); assert.deepEqual(strips(p, 8), ['FILED.']); // Friday’s and Tuesday’s
});

test('nobody gets the old man to the hatch before his son has been answered', () => {
  const p = at('c01');
  for (const a of [{ do: 'call', who: 'silas' }, { do: 'ask', who: 'silas', heading: 'marks' }, { do: 'show', who: 'silas', note: p.note('c01.teeth#gold') }] as const) {
    const lines = said(p.do(a)); assert.equal(lines.length, 1); assert.match(lines[0]!, /^c01\.sidney\./); assert.equal(p.q.here('silas'), 'bench');
  }
  stamp(p, 'c01.sidney', 'refused', ...TEETH); assert.equal(p.q.here('silas'), 'hatch');
});

test('whoever stands at the hatch has something to say when the bell rings, and to a thing from the shelf', () => {
  let p = at('c04'); assert.equal(p.q.here('tarrant'), 'hatch');
  assert.deepEqual([1, 2, 3].flatMap(() => said(p.next())), ['c04.tarrant.idle', 'c04.tarrant.idle.1', 'c04.tarrant.idle']); assert.ok(!p.q.done('c04'));
  p = at('c03');
  const violet = p.q.here('violet') === 'hatch'; if (!violet) p.do({ do: 'call', who: 'violet' });
  const lines = said(p.do({ do: 'try', who: 'violet', thing: 'shelf.whistle' }));
  assert.match(lines.join(), /violet\.(no|offer)/); assert.ok(p.q.has('shelf.whistle')); assert.equal(p.save.tried.length, 0, 'offered, not put on');
});

test('the owner filed from papers alone waits for the gentleman, and files itself when he lays his own beside it', () => {
  const p = at('c02'); p.save.register = {};
  assert.equal(strip(register(p, CASE, 'owner', 'tarrant', `${CASE}#letters`, 'find.case.card#name')), 'OWNER NOT YET ASKED. HELD OVER.');
  playTidy(p.story, { stop: s => s.save.now === 'scene:d01.glove' || !s.save.now && s.nextItem() === 'case:c04' }); while (p.save.now) p.next(); p.click();
  assert.equal(strip(p.next()), 'OWNER HAS IT. SO HAVE YOU. FILED.');
});

test('the lamp does not go off before the owner is in the book, and then it does', () => {
  const p = at('c04'); p.save.register = {};
  assert.equal(why(p.off()), 'busy');
  p.hand('c04.case', 'tarrant'); assert.ok(p.q.done('c04'));
  assert.equal(why(p.off()), `must:${CASE}.owner`);
  assert.equal(answer(register(p, CASE, 'owner', 'tarrant', `${CASE}#letters`, 'find.case.card#name')), 'filed'); // he has gone home; papers and things are enough
  assert.ok(said(p.off()).includes('d01.night')); assert.equal(p.save.day, 2);
});

// ── the day
test('the day can be finished however it is played: every mixture of right, weak, wrong, and not at all', () => {
  const hows: How[] = ['right', 'weak', 'wrong'];
  for (const a of hows) for (const b of hows) for (const c of hows) for (const d of hows) {
    const story = new Story(index), how: Record<string, How> = { c01: a, c02: b, c03: c, c04: d };
    playTidy(story, { how: id => how[id]!, stop: s => s.save.day > 1 });
    assert.equal(story.save.day, 2);
    for (const id of ['c01', 'c02', 'c03']) assert.equal(story.q.outcome(id), { right: 'good', weak: 'weak', wrong: 'wrong' }[how[id]!]);
  }
  const p = new Player(long); // nobody gets a stamp, and nothing is looked at
  for (let i = 0; i < 40 && p.story.nextItem(); i++) { p.next(); if (p.save.now?.startsWith('case:') && p.save.now !== 'case:c04') p.next(true); else if (p.save.now === 'case:c04') p.hand('c04.case', 'tarrant'); else if (p.save.now) p.next(); }
  p.do({ do: 'open', thing: CASE, part: 'band', to: true });
  register(p, CASE, 'owner', 'tarrant', `${CASE}#letters`, 'find.case.card#name');
  p.off(); assert.equal(p.save.day, 2);
  assert.deepEqual(news(p).sort(), ['c01.news.note']);
});

test('the telephone: every number on the card answers, and again', () => {
  const p = at('c01'), ring = (q: Player, number: string): string[] => said(q.do({ do: 'ring', number }));
  for (const [n, who] of [['9', 'depot'], ['40', 'stores'], ['1', 'manager'], ['100', 'courier']] as const) { assert.deepEqual(ring(p, n), [`phone.${who}.first`]); assert.deepEqual(ring(p, n), [`phone.${who}.again`]); assert.deepEqual(ring(p, n), [`phone.${who}.again`]); }
  assert.equal(p.do({ do: 'ring', number: '77' }).find(e => e.ev === 'nothing')?.say, 'phone.nobody');
  assert.deepEqual(ring(p, '31'), ['d01.hotel.rooms']);
  assert.deepEqual(ring(p, '214'), ['people.askew.phone']);
  p.note('room.sample#marks'); assert.deepEqual(ring(p, '214'), ['people.askew.duck']);
  p.note('room.photo#spectacles'); assert.deepEqual(ring(p, '214'), ['people.askew.tray']); assert.deepEqual(ring(p, '214'), ['people.askew.phone']);
  const both = at('c01'); both.note('room.sample#marks'); both.note('room.photo#spectacles'); assert.deepEqual(ring(both, '214'), ['people.askew.tray']); assert.deepEqual(ring(both, '214'), ['people.askew.duck']);
  const c = at('c02'); assert.deepEqual(ring(c, '31'), ['d01.hotel.out']); assert.deepEqual(ring(c, '31'), ['d01.hotel.still']);
  assert.deepEqual(ring(at('c03'), '31'), ['d01.hotel.boots']); assert.deepEqual(ring(at('c04'), '31'), ['d01.hotel.with']);
  assert.ok(at('c04').q.said('c04.tarrant.seen')); // nobody rang; he saw it through the window
  playTidy(c.story, { stop: s => s.save.now === 'case:c04' }); assert.ok(c.q.said('c04.tarrant.rang'));
});

test('hints: three steps for every open question, and none for what must be found alone', () => {
  const topics = (p: Player): string[] => p.story.topics().map(t => t.id);
  assert.deepEqual(topics(at('c01')), ['c01.who']); assert.deepEqual(topics(silas()), ['c01.owner']);
  assert.ok(!topics(at('c03')).some(t => t.startsWith('c01') || t.startsWith('c02') || t.startsWith('find.spectacles')));
  const p = at('c02'); p.do({ do: 'ring', number: '214' });
  assert.deepEqual([1, 2, 3, 4].map(() => said(p.do({ do: 'ring', number: '214', topic: 'c02.letter' }))[0]), ['c02.hint.letter', 'c02.hint.letter.1', 'c02.hint.letter.2', 'c02.hint.letter.2']);
});

test('only poses are asked for that the portraits have', () => {
  const POSES: Record<string, string> = {
    sidney: 'salesman glance shut sheepish', silas: 'scarf c01.teeth down back teeth', tom: 'sorry c02.coat shelf.coat pockets found', pruett: 'letter boots window c02.coat c02.coat+window c02.coat+smile',
    violet: 'corrects cornered c03.ring glove shelf.ring', nora: 'laugh remember ring ribbon', tilda: 'sells reads biscuit nobiscuit still', tarrant: 'opens compares well alone',
  };
  const ix = new Index(game), wrong: string[] = []; let seen = 0;
  const ask = (who: string | undefined, mood: unknown): void => { seen++; if (!who || !['rest', 'speak', ...(POSES[who] ?? '').split(' ')].includes(String(mood))) wrong.push(`${who}: ${String(mood)}`); };
  const walk = (x: unknown): void => {
    if (Array.isArray(x)) x.forEach(walk);
    else if (x && typeof x === 'object') {
      const o = x as { mood?: string; moods?: Record<string, string>; who?: string; say?: string };
      if (o.mood) ask(o.who ?? (o.say && ix.speaker(o.say)), o.mood);
      for (const m of Object.values(o.moods ?? {})) ask(o.who, m);
      Object.values(x).forEach(walk);
    }
  };
  walk([game.cases.filter(c => c.day === 1), game.days[0], game.gifts]);
  assert.deepEqual(wrong, []); assert.ok(seen > 40);
});

// ── words
test('every name in the contract exists as a spot', () => {
  const doc = fs.readFileSync(new URL('../../docs/things/day-1.md', import.meta.url), 'utf8').split('## Names')[1]!, ix = new Index(game), missing: string[] = [];
  const need = (root: string, regions: string[]): void => { for (const r of regions) if (!ix.regions.get(root)?.includes(r)) missing.push(`${root}#${r}`); };
  for (const row of doc.split('\n').filter(l => l.startsWith('| `') && !l.includes('room.ninth') && !l.includes('letter.app'))) {
    const [, id, , cells] = row.split('|').map(x => x.trim()) as [string, string, string, string], root = /`([^`]+)`/.exec(id)![1]!;
    if (root.startsWith('shelf')) for (const [, s] of id.matchAll(/`([^`]+)`/g)) { need(s!, ['tag']); if ((ix.regions.get(s!)?.length ?? 0) < 3) missing.push(s!); }
    else if (cells?.startsWith('the same as')) need(root, ['letters', 'corner', 'lid', 'back', 'hinge', 'inside', 'bands', 'cigarettes']);
    else need(root, [...cells!.replace(/\([^)]*\)/g, ' ').matchAll(/`([a-z0-9-]+)`/g)].map(m => m[1]!));
  }
  need('room.ninth', ['pin', 'duck', 'bob', 'spectacles']); need('letter.askew', ['p1', 'p2', 'p3', 'p4']);
  need('room', ['clock', 'door', 'mirror', 'bench', 'window', 'bell', 'telephone', 'tube', 'lamp', 'string', 'stamps', 'pencil', 'nameplate', 'photo', 'cupboard', 'drawer', 'top', 'cat', 'stove', 'floor', 'ceiling']); need('room.photo', ['spectacles']);
  const bold: Record<string, string[]> = { sidney: ['mouth', 'hat', 'apron'], silas: ['scarf', 'mouth', 'pocket', 'cap'], tom: ['cuffs', 'jacket'], pruett: ['cap', 'moustache'], violet: ['hat', 'coat'], nora: ['ribbon', 'shawl', 'bun'], tilda: ['hand', 'basket', 'coat'], tarrant: ['collar', 'coat', 'buttons'] };
  for (const [who, regions] of Object.entries(bold)) need(who, ['face', 'left-hand', 'right-hand', ...regions]);
  assert.deepEqual(missing, []);
});

test('the lines quoted in the bible stand in the strings letter by letter', () => {
  const day = fs.readFileSync(new URL('../../docs/story-bible.md', import.meta.url), 'utf8').split('### DAY 1')[1]!.split('### DAY 2')[0]!;
  const files = ['c01', 'c02', 'c03', 'c04', 'd01', 'finds', 'people1', 'office', 'registry', 'papers1', 'room'].map(f => fs.readFileSync(new URL(`../../strings/en/${f}.json`, import.meta.url), 'utf8')).join('\n');
  const bare = (s: string): string => s.replace(/\\n/g, ' ').replace(/\{\w+\|([^}]*)\}/g, '$1').replace(/["“”’‘',.*]/g, '').replace(/\s+/g, ' ').toLowerCase();
  const all = bare(files.replace(/",\s*"(?:[\w.-]+":\s*")?/g, ' ')); // what stands in one breath there may be two lines here
  const lost = [...day.replace(/\n(?!\n)/g, ' ').matchAll(/"([^"]{4,})"/g)].map(m => m[1]!).filter(q => !all.includes(bare(q)));
  assert.deepEqual(lost, []);
});

test('until he has them in he does not use a certain letter, and nothing that is said is longer than two lines', () => {
  for (const key of game.strings.keys().filter(k => k.startsWith('c01.silas.') && !/slip|first|sixty|street|late/.test(k))) assert.doesNotMatch(text(key), /[szx]|c[eiy]/i, key);
  const papers = Object.keys(JSON.parse(fs.readFileSync(new URL('../../strings/en/papers1.json', import.meta.url), 'utf8')) as object);
  for (const key of game.strings.keys()) if (/^(c0\d|d01|find|people|phone|shelf)\./.test(key) && !papers.some(x => key.startsWith(`${x}.`))) for (const l of game.strings.list(key)) assert.ok(l.length <= 112, `${key}: ${l.length} letters`);
});

test('three transcripts: well, badly, and by somebody who shows everybody everything', { timeout: 60000 }, async () => {
  const { execFileSync } = await import('node:child_process'), root = new URL('../../', import.meta.url).pathname;
  const play = (name: string): string => execFileSync('node', ['tools/text.mjs', '--do', `tests/story/play/${name}.txt`], { cwd: root, encoding: 'utf8', input: '' });
  for (const name of ['d01-well', 'd01-badly', 'd01-shows-everything']) {
    const out = play(name);
    assert.match(out, /Askew\. How was the bell\?/, name); assert.doesNotMatch(out, /nothing: (?!it is so already)/, name);
  }
});
