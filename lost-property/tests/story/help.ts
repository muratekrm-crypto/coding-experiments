/** Short names for what a player does, for the tests. Everything runs on the sample book. */
import { Story } from '../../src/story/engine.ts';
import { sample } from '../../src/story/sample/index.ts';
import type { Action, Book, Case, Claimant, Event, Heading, Ref, Src, Verdict } from '../../src/story/types.ts';

export const COAT = 't01.coat', ARM = 't01.coat#left', BILL = 't01.bill#orders';
export const line = (key: string): Ref => `line:${key}`;

export class Player {
  readonly story: Story;
  constructor(book: Book = sample, story = new Story(book, null, { strict: true })) { this.story = story; this.click(); }
  get save(): Story['save'] { return this.story.save; }
  get q(): Story['q'] { return this.story.q; }
  /** Clicks through all lines. */
  click(): void { while (this.story.save.unplayed.length) this.story.do({ do: 'next' }); }
  do(a: Action): Event[] { const e = this.story.do(a); this.click(); return e; }
  next(leave?: true): Event[] { return this.do({ do: 'next', ...(leave ? { leave } : {}) }); }
  ask(who: string, heading: Heading, times = 1): string[] {
    if (this.q.here(who) !== 'hatch') this.do({ do: 'call', who });
    return Array.from({ length: times }, () => said(this.do({ do: 'ask', who, heading }))[0]!);
  }
  note(src: Src, low = false): number { return this.do({ do: 'note', src, low, view: null }).find(e => e.ev === 'noted')!.note; }
  show(who: string, note: Ref): string[] { return said(this.do({ do: 'show', who, note })); }
  frame(slip: string, a: Ref | null, b: Ref | null): void { [a, b].forEach((note, slot) => this.do({ do: 'frame', slip, slot: slot as 0 | 1, note })); }
  /** Fills the frames and stamps; what the Registry says to it. */
  stamp(slip: string, verdict: Verdict, a: Ref, b: Ref): string { this.frame(slip, a, b); return answer(this.do({ do: 'stamp', slip, verdict })); }
  /** Three stamps without any grounds. */
  force(slip: string, verdict: Verdict): string[] { const a = this.note('room#floor'), b = this.note('room#ceiling'); return [1, 2, 3].map(() => this.stamp(slip, verdict, a, b)); }
  hand(thing: string, who: string | null): Event[] { return this.do({ do: 'handover', thing, who }); }
  off(): Event[] { return this.do({ do: 'lampoff' }); }
}

/** The keys of the lines that were said, without the number at the end. */
export const said = (events: Event[]): string[] => events.flatMap(e => (e.ev === 'line' ? [e.key.replace(/\.0$/, '')] : []));
/** 'filed', 'query spoiled', 'stands' … ('' if the Registry said nothing) */
export const answer = (events: Event[]): string => { const e = events.find(x => x.ev === 'answer'); return e ? [e.kind, e.why].filter(Boolean).join(' ') : ''; };
export const why = (events: Event[]): string | undefined => events.find(e => e.ev === 'nothing')?.why;

/** The sample with one case changed. */
export function changed(id: string, change: (c: Case) => Partial<Case>): Book {
  return { ...sample, cases: sample.cases.map(c => (c.id === id ? { ...c, ...change(c) } : c)) };
}
export const claimant = (c: Case, name: string, change: Partial<Claimant>): Claimant[] => c.claimants.map(x => ((x.id ?? x.who) === name ? { ...x, ...change } : x));

/** At the hatch: the first caller of the first day. */
export function coat(book?: Book): Player { const p = new Player(book); p.next(); return p; }
/** Tripp refused with grounds, his mother's slip, too. Nunn is still to come. */
export function untilNunn(p = coat()): Player {
  p.ask('tripp', 'marks');
  p.stamp('t01.tripp', 'refused', line('t01.tripp.ask.marks.0'), p.note(ARM, true));
  p.show('mother', p.note('slip:t01.widow#article'));
  p.stamp('t01.widow', 'refused', p.note('slip:t01.widow#article'), line('t01.mother.show.widow.late.0'));
  p.do({ do: 'drawer', slip: 't01.widow', letter: 'T' });
  return p;
}
/** The register line that has to be there before the lamp goes off. */
export const beater = (p: Player): string => answer(p.do({ do: 'register', thing: 'find.beater', field: 'owner', value: 'tripp', pair: [p.note('find.beater#cork'), p.note('tripp#hands')] }));
