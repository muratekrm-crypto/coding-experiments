/**
 * The logic of the game. `story.do(action)` changes the save and returns what happened, in order.
 * It knows no pictures and no clock; the same actions always give the same save and the same events.
 */
import { type Carried, FIELDS, HEADINGS, Index, type Plea, type SlipDef, type Source, VERDICTS, baseOf } from './book.ts';
import { type Answer, type Question, judge } from './registry.ts';
import { newSave } from './save.ts';
import type { Action, AnswerKind, Beat, Book, By, Case, Day, Event, FactId, FactSrc, Field, Heading, Key, Mood, Outcome, PersonId, Place, Query, Ref, Rule, Save, Scene, Slip, Src, ThingId, Trap, Verdict, Why } from './types.ts';

/** From worst to best: a case is as good as the worst thing in it. */
const ORDER: Outcome[] = ['open', 'wrong', 'weak', 'mended', 'good'];
const worst = (all: Outcome[]): Outcome => ORDER.find(o => all.includes(o)) ?? 'good';
/** The first query is flat; after it, all traps may answer. */
const traps = (all: Trap[] | undefined, queries: number): Trap[] => (all ?? []).filter(t => queries > 0 || t.first);
const plain = (v: unknown): unknown => { try { return JSON.parse(JSON.stringify(v ?? null)) as unknown; } catch { return null; } };
const fits = (pattern: string, name: string): boolean => pattern === name
  || (pattern.includes('*') && new RegExp('^' + pattern.split('*').map(x => x.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*') + '$').test(name));

/** Names of something that happened: `on` for everybody, `own` only for the rules of the source `in`. */
interface Happening { on?: string[]; own?: string[]; in?: string }
interface Saying { who?: PersonId; mood?: Mood; by?: By }
type PlainBeat = Extract<Event, { ev: 'beat' }>['beat'];

export class Story {
  readonly ix: Index;
  save: Save;
  /** Read-only view for conditions. */
  readonly q: Query;
  /** Errors in the data, if `strict` is off. The action is undone and the game goes on. */
  readonly errors: unknown[] = [];
  private readonly strict: boolean;
  private out: Event[] = [];
  private depth = 0;

  constructor(book: Book | Index, save?: Save | null, opts: { strict?: boolean } = {}) {
    this.ix = book instanceof Index ? book : new Index(book);
    this.strict = opts.strict ?? true;
    this.save = save ?? newSave(this.ix);
    this.q = this.makeQuery();
    if (save) return;
    for (const id of [...this.ix.room, ...this.ix.shelf]) this.thing(id);
    const first = this.ix.days[0];
    if (first) this.startDay(first);
    this.save.unplayed = structuredClone(this.out);
  }

  /**
   * One action of the player. Events with lines are kept in `save.unplayed` until the player has clicked through them:
   * each 'next' takes away everything up to the next line. Any other action drops the rest.
   */
  do(a: Action): Event[] {
    const waiting = this.save.unplayed;
    if (a.do === 'next' && waiting.length) {
      const line = waiting.findIndex(e => e.ev === 'line'), rest = line < 0 ? [] : waiting.slice(line + 1);
      this.save.unplayed = rest.some(e => e.ev === 'line') ? rest : [];
      return [];
    }
    const before = structuredClone(this.save);
    this.out = []; this.depth = 0;
    try {
      this.act(a);
      for (let i = 0; i < 100 && (this.comeTrue() || this.arrivals() || this.caseOver() || this.sceneOver()); i++);
    } catch (e) {
      this.save = before;
      if (this.strict) throw e;
      this.errors.push(e);
      this.out = [{ ev: 'nothing', why: 'error' }];
    }
    if (!this.out.length) this.nothing('same');
    if (this.out.some(e => e.ev !== 'nothing')) this.save.unplayed = this.out.some(e => e.ev === 'line' || e.ev === 'day') ? structuredClone(this.out) : [];
    return this.out;
  }

  // ───────────────────────────────────────────────── actions

  private act(a: Action): void {
    switch (a.do) {
      case 'ask': return this.ask(a.who, a.heading);
      case 'show': return this.show(a.who, a.note);
      case 'try': return this.tryOn(a.who, a.thing);
      case 'give': return this.give(a.who, a.thing);
      case 'open': return this.open(a.thing, a.part, a.to);
      case 'note': return this.note(a.src, a.low, a.view);
      case 'word': return this.word(a.note, a.text);
      case 'call': return this.call(a.who);
      case 'frame': return this.frame(a.slip, a.slot, a.note);
      case 'stamp': return this.stamp(a.slip, a.verdict);
      case 'drawer': return this.drawer(a.slip, a.letter);
      case 'handover': return this.handover(a.thing, a.who);
      case 'register': return this.register(a.thing, a.field, a.value, a.pair);
      case 'form9': return this.form9(a.who, a.thing, a.because);
      case 'ring': return this.ring(a.number, a.topic);
      case 'next': return this.next(!!a.leave);
      case 'lampoff': return this.lampoff();
      default: return this.nothing('unknown');
    }
  }

  private ask(who: PersonId, heading: Heading): void {
    const d = this.claimOf(who), at = this.at(who);
    if (at === 'away' || !HEADINGS.includes(heading)) return this.nothing('away');
    if (d && at !== 'hatch') return this.nothing('bench');
    const key = d?.claim.asks?.[heading]?.find(x => x.if(this.q))?.say ?? this.find(who, [`ask.${heading}`]);
    if (!key) return this.nothing('silent');
    const n = `${d?.id ?? who}.${heading}`;
    this.save.asked[n] = (this.save.asked[n] ?? 0) + 1;
    this.respond({ on: [`ask:${n}`], own: [`ask:${d?.name ?? who}.${heading}`], in: d?.case.id }, () => this.sayNext(key, who));
  }

  private show(who: PersonId, ref: Ref): void {
    if (this.at(who) === 'away') return this.nothing('away');
    if (!this.ix.knownRef(this.save, ref)) return this.nothing('note');
    const c = this.ix.carried(this.save, ref), base = baseOf(c.src);
    const note = this.save.notes.find(n => n.id === ref);
    if (note) for (const p of this.present()) if (!note.shown.includes(p)) note.shown.push(p);
    this.learn(c.live, this.present(), who);
    const names = [c.src, ...c.live, ...(base ? [base] : [])], from = this.wordsOf(c.src);
    this.respond({ on: names.map(n => `show:${who}:${n}`) }, () => this.react(who, [...names.map(n => `show.${n}`), ...(from === who ? ['own'] : from && c.src.startsWith('line:') ? ['said'] : []), 'shrug']));
  }
  /** Whose words these are, if they are words. */
  private wordsOf(src: Src): PersonId | undefined {
    return src.startsWith('line:') ? this.save.said.find(x => `line:${x.key}` === src)?.who : src.startsWith('slip:') ? this.ix.slips.get(src.slice(5).split('#')[0]!)?.claim.who : undefined;
  }

  private tryOn(who: PersonId, thing: ThingId): void {
    if (this.at(who) === 'away') return this.nothing('away');
    if (!this.inOffice(thing)) return this.nothing('thing');
    if (this.ix.shelf.includes(thing)) return this.give(who, thing); // from the ninety-day shelf one offers, and does not dress people
    const flags = this.flagsOf(thing), what = [thing, ...flags].join('+'), src = ['try:' + thing + '@' + who, ...flags].join('+');
    if (!this.save.tried.includes(src)) this.save.tried.push(src);
    this.emit({ ev: 'tried', src });
    this.learn(this.ix.carried(this.save, src).live, this.present(), who);
    this.respond({ on: [...new Set([`try:${who}:${what}`, `try:${who}:${thing}`])] }, () => this.react(who, [`try.${what}`, `try.${thing}`, 'shrug']));
  }

  private give(who: PersonId, thing: ThingId): void {
    if (this.at(who) === 'away') return this.nothing('away');
    if (!this.ix.shelf.includes(thing) || !this.inOffice(thing)) return this.nothing('thing');
    const gift = this.active().flatMap(s => s.ex.gifts ?? []).find(g => g.thing === thing && g.to === who && (g.when?.(this.q) ?? true));
    if (!gift) return this.respond({ on: [`offer:${thing}:${who}`] }, () => this.react(who, [`offer.${thing}`, 'no']));
    this.save.given[thing] = who;
    this.take(thing, who);
    this.respond({ on: [`give:${thing}:${who}`] }, () => this.play(who, gift.do, `give.${thing}`));
  }

  private open(thing: ThingId, part: string, to: boolean): void {
    const p = this.ix.things.get(thing)?.parts?.[part], s = this.save.things[thing];
    if (!p || !s || s.at === 'out') return this.nothing('part');
    if (s.open.includes(part) === to) return this.nothing('same');
    s.open = to ? [...s.open, part] : s.open.filter(x => x !== part);
    this.emit({ ev: 'opened', thing, part, to });
    if (to && !s.seen.includes(part)) { s.seen.push(part); for (const h of p.holds ?? []) this.put(h); }
    this.respond({ on: [`${to ? 'open' : 'shut'}:${thing}:${part}`] });
  }

  private note(src: Src, low: boolean, view: unknown): void {
    const said = src.startsWith('line:') ? this.save.said.find(x => `line:${x.key}` === src) : undefined;
    if (!src || (src.startsWith('line:') && !said) || (src.startsWith('try:') && !this.save.tried.includes(src))) return this.nothing('spot');
    const old = this.save.notes.find(n => n.src === src && n.low === low && !n.by);
    if (old) { old.view = plain(view); return this.emit({ ev: 'noted', note: old.id }); }
    const id = this.addNote({ src, low, view, spoiled: said?.spoiled });
    this.emit({ ev: 'noted', note: id });
    this.respond({ on: [src, ...this.ix.carried(this.save, id).live].map(x => `note:${x}`) });
  }
  private addNote(n: { src: Src; low: boolean; view?: unknown; spoiled?: boolean; by?: PersonId }): number {
    const id = this.save.notes.reduce((m, x) => Math.max(m, x.id), 0) + 1;
    this.save.notes.push({ id, src: n.src, low: n.low, day: this.save.day, spoiled: n.spoiled ?? false, shown: [], ...(n.by ? { by: n.by } : {}), view: plain(n.view) });
    return id;
  }

  private word(id: number, text: string): void {
    const note = this.save.notes.find(n => n.id === id), word = String(text).trim().split(/\s+/)[0]!.slice(0, 24);
    if (!note || (note.word ?? '') === word) return this.nothing(note ? 'same' : 'note');
    if (word) note.word = word; else delete note.word;
    this.emit({ ev: 'noted', note: id });
  }

  private call(who: PersonId): void {
    if (this.at(who) !== 'bench' && this.at(who) !== 'door') return this.nothing('away');
    const c = this.running(), mine = c ? this.slipsOf(c).filter(d => d.claim.who === who && d.claim.claims !== false && this.save.came.includes(d.id)) : [];
    this.respond({ on: [`call:${who}`] }, () => {
      this.toHatch(who, { call: who });
      // Somebody else has got it: they hear so and go.
      if (!mine.length || !mine.every(d => { const won = this.released(d); return won && won.claim.who !== who; })) return;
      this.sayIf(`${mine.at(-1)!.id}.settled`);
      this.leave(who);
    });
  }

  private frame(id: string, slot: 0 | 1, ref: Ref | null): void {
    const slip = this.save.slips[id];
    if (!slip || !this.canStamp(id)) return this.nothing('slip');
    if (ref !== null && !this.ix.knownRef(this.save, ref)) return this.nothing('note');
    if ((slot !== 0 && slot !== 1) || slip.frames[slot] === ref) return this.nothing('same');
    const other = slot ? 0 : 1, there = slip.frames[other];
    if (ref !== null && there !== null && this.spot(ref) === this.spot(there)) { slip.frames[other] = null; this.emit({ ev: 'framed', slip: id, slot: other, note: null }); }
    slip.frames[slot] = ref;
    this.emit({ ev: 'framed', slip: id, slot, note: ref });
  }
  /** Two notes are the same grounds if they are of the same spot in the same light. */
  private spot(ref: Ref): string {
    const n = this.save.notes.find(x => x.id === ref);
    return n ? n.src + (n.low ? ' low' : '') : String(ref);
  }

  private stamp(id: string, verdict: Verdict): void {
    const d = this.ix.slips.get(id), slip = this.save.slips[id];
    if (!d || !slip || !this.canStamp(id) || !VERDICTS.includes(verdict)) return this.nothing('slip');
    const [x, y] = slip.frames, who = d.claim.who, away = this.at(who) === 'away';
    if (x === null || y === null) return this.nothing('frames');
    const book = slip.state !== 'open' || this.running() !== d.case, late = book || (away && !!d.claim.old);
    if (!late && away) return this.nothing('away');
    if (!late && this.at(who) !== 'hatch') this.toHatch(who, { call: who });
    const n = this.save.queries[id] ?? 0;
    const a = this.judge({ accepted: d[verdict], other: d[verdict === 'released' ? 'refused' : 'released'], traps: traps(d.case.traps, n), who: d.name, verdict }, x, y, { slip: d, verdict });
    if (a.filed) return late ? this.refile(d, slip, verdict, a) : this.file(d, slip, verdict, a);
    this.save.queries[id] = n + 1;
    if (!book && n >= 2 && d.claim.stands !== false) return this.stand(d, slip, verdict);
    slip.remark = this.answer(id, 'query', { say: a.say, why: a.why, late, of: d.case.id });
    this.respond({ on: [`query:${id}`], own: [`query:${d.name}`], in: d.case.id });
  }

  /** Filed: the grounds hold. The scene follows; a released article waits to be handed over. */
  private file(d: SlipDef, slip: Slip, verdict: Verdict, a: Answer & { filed: true }): void {
    if (this.save.wrongs.includes(this.matterKey(d))) slip.was = 'wrong';
    this.settle(d, slip, 'filed', verdict, a);
    slip.remark = this.answer(d.id, 'filed', { of: d.case.id });
    const hand = verdict === 'released' && !d.claim.request && !!d.article;
    if (hand) slip.due = true;
    this.verdictScene(d, 'good', 'filed', verdict, !hand);
  }
  /** The third stamp stands on the clerk's authority, right or wrong. */
  private stand(d: SlipDef, slip: Slip, verdict: Verdict): void {
    this.settle(d, slip, 'stands', verdict);
    slip.remark = this.answer(d.id, 'stands', { of: d.case.id });
    const what = this.ix.right(d, verdict) ? 'weak' : 'wrong';
    if (what === 'wrong') this.markWrong(d);
    const here = this.at(d.claim.who) !== 'away';
    this.verdictScene(d, what, 'stands', verdict, true, () => {
      if (here && verdict === 'released' && !d.claim.request && d.article && this.inOffice(d.article) && !(what === 'weak' && d.claim.declines)) this.take(d.article, d.claim.who);
    });
  }
  /** Good grounds that come later, out of the book. The person's answer to them comes as the next thing. */
  private refile(d: SlipDef, slip: Slip, verdict: Verdict, a: Answer & { filed: true }): void {
    const had = slip.verdict, hand = verdict === 'released' && !d.claim.request, thing = d.article ? this.save.things[d.article] : undefined;
    slip.was = this.matterOutcome(d) === 'wrong' ? 'wrong' : this.slipOutcome(d);
    this.settle(d, slip, 'filed', verdict, a);
    slip.remark = this.answer(d.id, 'filed', { late: true, of: d.case.id });
    if (thing && hand) { thing.at = 'out'; thing.with = d.claim.who; }
    if (thing && !hand && had === 'released') { thing.at = 'shelf'; delete thing.with; }
    this.respond({ on: [`refiled:${d.id}.${verdict}`], own: [`refiled:${d.name}.${verdict}`], in: d.case.id });
    this.save.due.push(`late:${d.id}`);
    const again = `case:${d.case.id}`;
    if (this.running() !== d.case && !this.save.due.includes(again) && this.unheard(d.case).length) this.save.due.push(again);
  }
  private settle(d: SlipDef, slip: Slip, state: 'filed' | 'stands', verdict: Verdict, a?: Answer & { filed: true }): void {
    Object.assign(slip, { state, verdict }, a ? { used: a.used } : {}, a?.as ? { as: a.as } : {});
    if (verdict === 'released' && !d.claim.request) for (const o of this.matter(d)) {
      const other = this.save.slips[o.id];
      if (o !== d && other && (other.state === 'open' || other.verdict === 'released')) { other.state = 'closed'; delete other.verdict; delete other.due; }
    }
  }
  private verdictScene(d: SlipDef, what: 'good' | 'weak' | 'wrong' | 'after', event: string, verdict: Verdict, leaves: boolean, then?: () => void): void {
    const beats = d.claim.scenes?.[what];
    this.respond(event ? { on: [`${event}:${d.id}.${verdict}`], own: [`${event}:${d.name}.${verdict}`], in: d.case.id } : {}, () => {
      if (this.at(d.claim.who) === 'away') return; // an old slip; nobody is here to read it
      if (beats) this.run(beats); else this.sayVerdict(d, what);
      then?.();
      if (leaves && !beats && !this.stays(d.claim.who)) this.leave(d.claim.who);
    });
  }
  /** They still have a slip without a stamp, or something to be handed over. */
  private stays(who: PersonId): boolean {
    const c = this.running();
    return !!c && this.slipsOf(c).some(d => { const s = this.save.slips[d.id]; return d.claim.who === who && !!s && (!!s.due || (s.state === 'open' && !d.claim.old && !this.released(d))); });
  }
  /** The lines to a verdict; they may depend on the grounds that were given. */
  private verdictKey(d: SlipDef, what: string): Key | undefined {
    const s = this.save.slips[d.id];
    return [...(s?.as ? [s.as] : []), ...(s?.used ?? [])].map(x => `${d.id}.${what}.${x}`).concat(`${d.id}.${what}`).find(k => this.ix.strings.has(k));
  }
  private sayVerdict(d: SlipDef, what: string): void { const key = this.verdictKey(d, what); if (key) this.say(key, {}); }

  private drawer(id: string, letter: string): void {
    const d = this.ix.slips.get(id), slip = this.save.slips[id];
    if (!d?.claim.letter || !slip || slip.verdict !== 'refused' || slip.drawer) return this.nothing('slip');
    if (letter.toUpperCase() !== d.claim.letter) return this.nothing('letter', this.remark(id, d.case.id, 'letter'));
    slip.drawer = d.claim.letter;
    this.emit({ ev: 'drawer', slip: id, letter: slip.drawer });
    this.respond({ on: [`drawer:${id}`], own: [`drawer:${d.name}`], in: d.case.id });
  }

  private handover(thing: ThingId, who: PersonId | null): void {
    if (who !== null && this.at(who) === 'away') return this.nothing('away');
    const d = [...this.ix.slips.values()].find(x => this.save.slips[x.id]?.due && x.article === thing && x.claim.who === who);
    if (!d || who === null) return this.handDirect(thing, who);
    if (d.claim.waits?.(this.q)) { const key = `${d.id}.waits`; return this.ix.strings.has(key) ? this.sayNext(key, who) : this.nothing('waits'); }
    if (this.at(who) !== 'hatch') this.toHatch(who, { call: who });
    delete this.save.slips[d.id]!.due;
    this.take(thing, who);
    this.verdictScene(d, 'after', '', 'released', true);
    this.respond({ on: [`handover:${who}`, `handover:${who}:${thing}`] });
  }
  /** Things that go to people without a slip. The engine knows who is right, and whether everything has been handed out. */
  private handDirect(thing: ThingId, who: PersonId | null): void {
    const c = this.running(), plan = c?.hand, hands = c && this.save.hands[c.id];
    if (!plan || !(thing in plan) || hands?.state !== 'open') return this.nothing('grounds');
    if ((hands.at[thing] ?? null) === who) return this.nothing('same');
    if (who === null) { delete hands.at[thing]; this.put(thing); } else this.handed(thing, who, plan[thing] === who, hands);
    if (Object.keys(plan).some(t => plan[t] !== null && !hands.at[t])) return;
    const all = Object.keys(plan).every(t => (hands.at[t] ?? null) === plan[t]);
    if (!all && who === null) return; // taking something back is no mistake
    const n = this.save.queries[c.id] = (this.save.queries[c.id] ?? 0) + (all ? 0 : 1);
    if (!all && n < 3) {
      this.answer(c.id, 'query', { kind: 'notall', why: 'hand', of: c.id });
      return this.respond({ on: [`query:${c.id}`] });
    }
    hands.state = all ? 'good' : 'wrong';
    const word = all ? 'filed' : 'stands';
    this.answer(c.id, word, { kind: all ? 'allcorrect' : 'stands', of: c.id });
    this.respond({ on: [`${word}:${c.id}.hand`], own: [`${word}:hand`], in: c.id });
  }
  private handed(thing: ThingId, who: PersonId, right: boolean, hands: Save['hands'][string]): void {
    hands.at[thing] = who;
    this.take(thing, who);
    this.emit({ ev: 'handed', thing, who, right });
    this.respond({ on: [`handover:${who}`, `handover:${who}:${thing}`] }, () => { const key = this.find(who, [`hand.${thing}`, right ? 'hand.right' : 'hand.wrong']); if (key) this.sayNext(key, who); });
  }

  private register(thing: ThingId, field: Field, value: string, pair: [Ref, Ref] | null): void {
    const find = this.ix.finds.get(thing), id = `${thing}.${field}`, old = this.save.register[id];
    if (!find || !this.save.things[thing] || !FIELDS.includes(field) || !value) return this.nothing('field');
    if (old?.state === 'filed') return this.nothing('filed');
    if (field === 'lostby' && value === 'ditto') {
      if (old?.value === value) return this.nothing('same');
      this.save.register[id] = { value, state: 'noted', remark: this.answer(id, 'noted', { kind: 'ditto', of: thing }), pair: null };
      return;
    }
    if (!pair || pair.some(r => !this.ix.knownRef(this.save, r)) || this.spot(pair[0]) === this.spot(pair[1])) return this.nothing('frames');
    const f = find.fields[field], def = f?.values.find(v => v.value === value), n = this.save.queries[id] ?? 0;
    const a = this.judge({ accepted: def?.pairs ?? [], other: (f?.values ?? []).filter(v => v !== def).flatMap(v => v.pairs), traps: traps(f?.traps, n), value }, ...pair);
    if (a.filed) {
      const wait = !!def?.pending && !def.pending(this.q);
      const remark = this.answer(id, wait ? 'pending' : 'filed', { say: wait ? def?.wait : def?.say, of: thing });
      this.save.register[id] = { value, state: wait ? 'pending' : 'filed', remark, pair, used: a.used };
      return this.respond({ on: [`${wait ? 'pending' : 'register'}:${id}:${value}`] });
    }
    this.save.queries[id] = n + 1;
    this.answer(id, 'query', { say: a.say, kind: a.why === 'opposite' ? 'value' : a.why, why: a.why, of: thing });
    this.respond({ on: [`query:${id}`] });
  }
  /** Lines of the register that were accepted too early and have now come true. */
  private comeTrue(): boolean {
    for (const [id, e] of Object.entries(this.save.register)) {
      if (e.state !== 'pending') continue;
      const cut = id.lastIndexOf('.'), thing = id.slice(0, cut);
      const def = this.ix.finds.get(thing)?.fields[id.slice(cut + 1) as Field]?.values.find(v => v.value === e.value);
      if (def?.pending && !def.pending(this.q)) continue;
      e.state = 'filed';
      e.remark = this.answer(id, 'filed', { say: def?.say, late: true, of: thing });
      this.respond({ on: [`register:${id}:${e.value}`] });
      return true;
    }
    return false;
  }

  private form9(who: PersonId, thing: ThingId, because: Ref | null): void {
    if (this.at(who) === 'away') return this.nothing('away');
    if (this.save.signed[thing]) return this.nothing('same');
    if (because !== null && !this.ix.knownRef(this.save, because)) return this.nothing('note');
    const facts = because === null ? [] : this.ix.carried(this.save, because).live;
    this.learn(facts, this.present(), who);
    const f = this.active().flatMap(s => s.ex.form9 ?? []).find(x => x.who === who && x.thing === thing && (x.when?.(this.q) ?? true));
    if (!f || (f.because && !f.because.some(x => facts.includes(x)))) return this.respond({ on: [`keep:${who}:${thing}`] }, () => this.react(who, [`keep.${thing}`, 'keep']));
    this.save.signed[thing] = who;
    const t = this.thing(thing); t.at = 'desk'; delete t.with;
    this.emit({ ev: 'signed', who, thing });
    this.respond({ on: [`form9:${who}:${thing}`] }, () => this.play(who, f.do, `form9.${thing}`));
  }

  private ring(number: string, topic?: string): void {
    const p = this.active().flatMap(s => s.ex.phones ?? []).find(x => x.number === number && (x.when?.(this.q) ?? true));
    if (!p) return this.nothing('number', 'phone.nobody');
    if (!p.hints || topic === undefined) {
      this.respond({ on: [`ring:${number}`] }, () => this.run(p.do ?? []));
      if (p.hints) this.emit({ ev: 'topics', topics: this.topics().map(({ id, topic: key, given }) => ({ id, key, steps: given })) });
      return;
    }
    const t = this.topics().find(x => x.id === topic);
    if (!t) return this.nothing('topic');
    this.save.hints[t.id] = Math.min(3, t.given + 1);
    this.sayLine(t.steps, Math.min(2, t.given), { who: p.who, by: 'phone' });
  }
  /** The matters one can ask about on the hint number, with the steps given so far. */
  topics(): { id: string; topic: Key; steps: Key; given: number }[] {
    return this.active().flatMap(s => (s.ex.hints ?? []).filter(h => {
      if (s.case && ['good', 'mended'].includes(this.outcome(s.case))) return false;
      if (s.find && ['filed', 'pending'].includes(this.save.register[`${s.id}.${h.id}`]?.state ?? '')) return false;
      return h.when?.(this.q) ?? true;
    }).map(h => { const k = this.ix.topicKeys(s, h); return { ...k, given: this.save.hints[k.id] ?? 0 }; }));
  }

  // ───────────────────────────────────────────────── the day

  private startDay(d: Day): void {
    const s = this.save;
    s.day = d.n; s.now = null; s.guests = []; s.clock = '8:00';
    for (const p of Object.values(s.people)) p.at = 'away';
    for (const t of Object.values(s.things)) if (t.at === 'desk') t.at = 'shelf';
    this.emit({ ev: 'day', day: d.id });
    this.run(d.open);
    this.sendOn();
    this.respond({ own: ['start'], in: d.id });
  }
  /** What nobody was given in time goes to its owner without a slip. */
  private sendOn(): void {
    for (const c of this.ix.cases.values()) {
      if (c.sent === undefined || this.save.day < c.sent || this.save.sent.includes(c.id) || !this.save.begun.includes(c.id)) continue;
      const lost = this.slipsOf(c).filter(d => d.article && this.ix.right(d, 'released') && !this.ix.right(d, 'refused') && this.matterOutcome(d) === 'wrong');
      if (!lost.length) continue;
      this.save.sent.push(c.id);
      for (const d of lost) this.take(d.article!, d.claim.who);
      this.say(`${c.id}.sent`, { who: 'registry', by: 'tube' });
    }
  }

  /** What comes next: answers to slips filed late, news of earlier cases, then the list of the day. */
  nextItem(): string | undefined {
    const s = this.save, { q } = this, day = this.day();
    if (s.over || !day) return undefined;
    if (s.due.length) return s.due[0];
    const free = (id: string): boolean => id !== s.now && !s.done.includes(id);
    for (const [id, { news: n, case: c }] of this.ix.news) if (free(id) && s.done.includes(`case:${c.id}`) && s.day >= c.day + (n.after ?? 1) && n.when(q)) return id;
    for (const it of day.run) {
      const id = 'case' in it ? `case:${it.case}` : `scene:${day.id}.${it.scene}`;
      if (free(id) && (it.when?.(q) ?? true)) return id;
    }
    return undefined;
  }

  private next(leave: boolean): void {
    const s = this.save, c = this.running(), scene = this.scene();
    if (c) {
      if (leave) return this.canLeave(c) ? this.leaveCase(c) : this.nothing('busy');
      const due = this.slipsOf(c).find(d => this.save.slips[d.id]?.due && this.at(d.claim.who) === 'away');
      if (due) return this.arrive(due.claim.who, 'hatch');
      const waiting = this.unheard(c), back = waiting.find(d => !d.claim.old && this.at(d.claim.who) === 'away');
      if (!back || waiting.some(d => this.at(d.claim.who) !== 'away')) return this.waits();
      return this.arrive(back.claim.who, 'hatch');
    }
    if (scene) {
      if (scene.until && !scene.until(this.q)) return this.nothing('until');
      if (scene.end) this.run(scene.end);
      return this.endScene();
    }
    const id = this.nextItem();
    if (!id) return this.nothing('empty');
    if (s.due[0] === id) s.due.shift();
    s.now = id; s.guests = [];
    const k = this.running();
    if (!k) return this.run(this.scene()?.do ?? []);
    if (!s.begun.includes(k.id)) {
      s.begun.push(k.id);
      if (k.hand) s.hands[k.id] = { at: {}, state: 'open' };
      for (const t of this.ix.firstThings(k)) this.put(t);
      this.respond({ own: ['start'], in: k.id });
    } else for (const d of this.unheard(k)) if (!d.claim.old && s.came.includes(d.id) && this.at(d.claim.who) === 'away') this.arrive(d.claim.who, this.hatch() ? 'bench' : 'hatch');
  }

  /** The bell rings while somebody stands there and has no answer yet: they say what they think of it. */
  private waits(): void {
    const who = this.hatch(), key = who && this.find(who, ['idle']);
    if (who && key) this.sayNext(key, who, true); else this.nothing('busy');
  }

  private lampoff(): void {
    const s = this.save, day = this.day(), c = this.running();
    if (!day || s.over) return this.nothing('over');
    if (s.now && !(c && this.canLeave(c))) return this.nothing('busy');
    if (this.nextItem()) return this.nothing('waiting');
    for (const [thing, f] of this.ix.finds) for (const [field, x] of Object.entries(f.fields)) {
      const id = `${thing}.${field}`;
      if (x.must && s.things[thing] && !['filed', 'pending'].includes(s.register[id]?.state ?? '')) return this.nothing(`must:${id}`, `${day.id}.notyet`);
    }
    if (c) this.leaveCase(c);
    for (const k of this.ix.cases.values()) if (k.day === s.day && s.begun.includes(k.id)) this.respond({ own: ['close'], in: k.id });
    for (const id of ['book', day.id]) this.respond({ own: ['close'], in: id });
    this.run(day.close);
    const after = this.ix.days.find(d => d.n > s.day);
    if (after) return this.startDay(after);
    s.over = true;
    for (const p of Object.values(s.people)) p.at = 'away';
    this.emit({ ev: 'end' });
  }

  /** The scene that is going on, if it is not a case: of the day, news, or the late answer to a slip. */
  private scene(): Scene | undefined {
    const now = this.save.now;
    if (!now || now.startsWith('case:')) return undefined;
    const news = this.ix.news.get(now), late = now.startsWith('late:') ? this.ix.slips.get(now.slice(5)) : undefined;
    if (news) {
      const { news: n, case: c } = news, say = `${c.id}.news.${n.id}`, who = n.who ?? (n.by === 'paper' ? 'paper' : c.owner ?? undefined);
      return { scene: now, do: n.do ?? (n.by !== 'visit' ? [{ say, who, by: n.by }] : who ? [{ arrive: who }, { say, who }] : [{ say }]), end: n.end };
    }
    if (late) {
      const who = late.claim.who, say = this.verdictKey(late, 'late');
      const lines: Beat[] = !say ? [] : late.claim.late === 'visit' ? [{ arrive: who }, { say, who }] : [{ say, who, by: 'letter' }];
      return { scene: now, do: late.claim.scenes?.late ?? lines };
    }
    return this.ix.scenes.get(now);
  }
  private sceneOver(): boolean {
    const scene = this.scene();
    if (!scene || (scene.until ? !scene.until(this.q) : scene.end) || this.save.guests.some(p => this.at(p) !== 'away')) return false;
    this.endScene();
    return true;
  }
  private endScene(): void {
    for (const p of this.save.guests) this.leave(p);
    this.finish();
  }
  private finish(): void {
    const s = this.save, item = s.now!;
    if (!s.done.includes(item)) s.done.push(item);
    s.now = null; s.guests = [];
    this.emit({ ev: 'done', item });
  }

  // ───────────────────────────────────────────────── a case

  private running(): Case | undefined { const n = this.save.now; return n?.startsWith('case:') ? this.ix.cases.get(n.slice(5)) : undefined; }
  /** The case that is being talked about, also in its news and late answers. */
  private about(): Case | undefined { const n = this.save.now; return n ? this.ix.cases.get(n.slice(n.indexOf(':') + 1).split('.')[0]!) : undefined; }
  /** All slips of a case; companions are in the list, too, but have none. */
  private slipsOf(c: Case): SlipDef[] { return [...this.ix.slips.values()].filter(d => d.case === c); }
  private matter(d: SlipDef): SlipDef[] { return this.slipsOf(d.case).filter(x => x.matter === d.matter && x.claim.claims !== false); }
  private matterKey(d: SlipDef): string { return `${d.case.id}/${d.matter}`; }
  private released(d: SlipDef): SlipDef | undefined {
    return this.matter(d).find(x => { const s = this.save.slips[x.id]; return !x.claim.request && s?.verdict === 'released' && (s.state === 'filed' || s.state === 'stands'); });
  }
  /** Claimants whose matter is open and who have no stamp yet. Old slips count once they are out of the drawer. */
  private unheard(c: Case): SlipDef[] {
    return this.slipsOf(c).filter(d => {
      const slip = this.save.slips[d.id];
      if (d.claim.claims === false || this.released(d) || (slip && slip.state !== 'open')) return false;
      return d.claim.old ? !!slip : this.save.came.includes(d.id) || (d.claim.when?.(this.q) ?? true);
    });
  }
  /** The slip this person speaks about now: the last one they came with. */
  private claimOf(who: PersonId): SlipDef | undefined {
    const c = this.about(), came = this.save.came;
    return c && this.slipsOf(c).filter(d => d.claim.who === who && d.claim.claims !== false && !d.claim.old && came.includes(d.id)).sort((a, b) => came.indexOf(b.id) - came.indexOf(a.id))[0];
  }
  /** A slip can be stamped (and its frames filled) while it is open, and again as long as its matter is weak or wrong. */
  canStamp(id: string): boolean {
    const d = this.ix.slips.get(id), slip = this.save.slips[id];
    if (!d || !slip || slip.due || slip.state === 'filed') return false;
    return slip.state === 'open' || ['weak', 'wrong'].includes(this.slipOutcome(d)) || this.matterOutcome(d) === 'wrong';
  }

  private arrivals(): boolean {
    const c = this.running(), d = c && this.slipsOf(c).find(x => !this.save.came.includes(x.id) && !x.claim.old && (x.claim.when?.(this.q) ?? true) && (x.claim.claims === false || !this.released(x)));
    if (!d) return false;
    const who = d.claim.who, hatch = this.hatch();
    this.save.came.push(d.id);
    if (d.claim.claims === false) { if (this.at(who) === 'away') this.arrive(who, 'bench'); }
    else if (hatch === who) this.greet(who, false);
    else if (!hatch) this.arrive(who, 'hatch');
    else if (this.at(who) === 'away') this.arrive(who, 'bench');
    return true;
  }
  /** Whoever stands at the hatch for the first time says what they want and hands in the slip. */
  private greet(who: PersonId, back: boolean): void {
    const c = this.running();
    if (!c) return;
    for (const d of this.slipsOf(c)) {
      if (d.claim.who !== who || d.claim.claims === false || d.claim.old || !this.save.came.includes(d.id) || this.released(d)) continue;
      const slip = this.save.slips[d.id];
      if (!slip) { this.sayIf(`${d.id}.hello`); this.handIn(d); } else if (back && slip.state === 'open') this.sayIf(`${d.id}.back`);
    }
  }
  private handIn(d: SlipDef): void {
    if (this.save.slips[d.id]) return;
    if (!this.save.came.includes(d.id)) this.save.came.push(d.id);
    for (const o of this.matter(d)) { const old = this.save.slips[o.id]; if (o.claim.who === d.claim.who && old?.state === 'open') old.state = 'closed'; }
    const put = (f: FactSrc | undefined): Ref | null => (!f ? null : this.addNote({ src: typeof f === 'string' ? f : f.src, low: typeof f !== 'string' && !!f.low, by: d.claim.who }));
    this.save.slips[d.id] = { id: d.id, state: 'open', frames: [put(d.claim.frames?.[0]), put(d.claim.frames?.[1])] };
    this.emit({ ev: 'slip', slip: d.id });
  }

  /** Something in the case has to be done before anybody can go home. */
  private held(c: Case): boolean {
    if ((c.until && !c.until(this.q)) || this.save.hands[c.id]?.state === 'open') return true;
    return this.slipsOf(c).some(d => { const s = this.save.slips[d.id]; return !!s && (!!s.due || (!!d.claim.letter && s.verdict === 'refused' && s.state !== 'closed' && !s.drawer)); });
  }
  private isOpen(c: Case): boolean { return this.held(c) || this.unheard(c).length > 0; }
  /** Slips may be left unstamped; they stay in the book. */
  canLeave(c: Case): boolean { return !this.held(c); }
  private leaveCase(c: Case): void {
    for (const d of this.unheard(c)) if (this.save.came.includes(d.id)) this.handIn(d);
    this.endCase(c);
  }
  private caseOver(): boolean {
    const c = this.running();
    if (!c || this.isOpen(c)) return false;
    this.respond({ own: ['settled'], in: c.id });
    if (!this.isOpen(c)) this.endCase(c);
    return true;
  }
  private endCase(c: Case): void {
    for (const d of this.slipsOf(c)) {
      if (this.at(d.claim.who) === 'away' || !this.save.came.includes(d.id)) continue;
      if (this.save.slips[d.id]?.state === 'closed') this.sayIf(`${d.id}.settled`);
      this.leave(d.claim.who);
    }
    for (const t of c.things) { const s = this.save.things[typeof t === 'string' ? t : t.id]; if (s?.at === 'desk') s.at = 'shelf'; }
    this.finish();
    for (const d of this.slipsOf(c)) if (d.claim.claims !== false && this.matterOutcome(d) === 'wrong') this.markWrong(d);
  }
  private markWrong(d: SlipDef): void { const k = this.matterKey(d); if (!this.save.wrongs.includes(k)) this.save.wrongs.push(k); }

  private slipOutcome(d: SlipDef): Outcome {
    const s = this.save.slips[d.id];
    if (s?.state === 'filed') return s.was === 'wrong' ? 'mended' : 'good';
    if (s?.state === 'stands') return this.ix.right(d, s.verdict!) ? 'weak' : 'wrong';
    return s?.state === 'closed' || this.save.done.includes(`case:${d.case.id}`) ? this.matterOutcome(d) : 'open';
  }
  /** The article went to somebody: as good as that. It stayed here although it has an owner: wrong. Otherwise as good as the refusals. */
  private matterOutcome(d: SlipDef): Outcome {
    const won = this.released(d), over = this.save.done.includes(`case:${d.case.id}`);
    if (won) return this.slipOutcome(won);
    const all = this.matter(d);
    if (all.some(x => !x.claim.request && this.ix.right(x, 'released') && !this.ix.right(x, 'refused') && (!x.claim.old || this.save.slips[x.id]))) return over ? 'wrong' : 'open';
    return worst(all.map(x => {
      const s = this.save.slips[x.id];
      if (!s) return over || x.claim.old ? 'good' : 'open';
      return s.state === 'closed' ? 'good' : s.state === 'open' ? (over ? 'wrong' : 'open') : this.slipOutcome(x);
    }));
  }
  private outcome(id: string, who?: string): Outcome {
    const c = this.ix.cases.get(id), hands = this.save.hands[id], over = this.save.done.includes(`case:${id}`), came = this.save.came;
    if (!c || !this.save.begun.includes(id)) return 'open';
    const claims = this.slipsOf(c).filter(d => d.claim.claims !== false);
    if (who !== undefined) {
      const d = claims.find(x => x.id === `${id}.${who}`) ?? claims.filter(x => x.claim.who === who).sort((a, b) => came.indexOf(b.id) - came.indexOf(a.id))[0];
      if (d) return this.slipOutcome(d);
      if (!c.hand || !hands || hands.state === 'open') return 'open';
      return Object.keys(c.hand).every(t => (c.hand![t] === who) === (hands.at[t] === who)) ? 'good' : 'wrong';
    }
    const all = claims.map(d => this.matterOutcome(d));
    if (hands) all.push(hands.state);
    if (!all.length || c.until) all.push(over ? 'good' : 'open');
    return worst(all);
  }

  // ───────────────────────────────────────────────── scenes, people, things

  private run(beats: Beat[]): void { for (const b of beats) this.beat(b); }
  private beat(b: Beat): void {
    if ('if' in b) return this.run(b.if(this.q) ? b.then : b.else ?? []);
    if ('say' in b) return b.round ? this.sayNext(b.say, b.who, true, b) : this.say(b.say, b);
    if ('arrive' in b) return this.arrive(b.arrive, b.at ?? 'hatch');
    if ('leave' in b) return this.leave(b.leave, b.how);
    if ('call' in b) return this.at(b.call) === 'away' ? this.arrive(b.call, 'hatch') : this.toHatch(b.call, b);
    if ('slip' in b) { const c = this.about(), d = c && this.ix.slips.get(`${c.id}.${b.slip}`); if (d) this.handIn(d); return; }
    if ('put' in b) return this.put(b.put, b.from);
    if ('take' in b) return this.take(b.take, b.by);
    if ('set' in b) this.save.flags[b.set] = b.to ?? true;
    else if ('mark' in b) { const t = this.thing(b.mark); t.flags = t.flags.filter(f => f !== b.flag); if (!b.off) t.flags.push(b.flag); }
    else if ('fact' in b) this.learn([b.fact], b.who ? [b.who] : this.present());
    else if ('clock' in b) this.save.clock = b.clock;
    else if ('mood' in b) { const who = b.who ?? this.hatch(); if (who) this.person(who).mood = b.mood; }
    this.emit({ ev: 'beat', beat: b });
  }

  private person(who: PersonId): Save['people'][string] { return this.save.people[who] ??= { at: 'away', mood: this.ix.people.get(who)?.mood ?? '', knows: [] }; }
  private at(who: PersonId): Place { return this.save.people[who]?.at ?? 'away'; }
  private hatch(): PersonId | undefined { return this.present().find(p => this.at(p) === 'hatch'); }
  /** Everybody who is here, in the order of the book. */
  present(): PersonId[] { return [...this.ix.people.keys()].filter(p => this.at(p) !== 'away'); }
  private arrive(who: PersonId, at: Exclude<Place, 'away'>): void {
    const back = this.at(who) === 'away';
    if (this.save.now && !this.running() && !this.save.guests.includes(who)) this.save.guests.push(who);
    if (at === 'hatch') return this.toHatch(who, { arrive: who, at }, back);
    this.person(who).at = at;
    this.emit({ ev: 'beat', beat: { arrive: who, at } });
  }
  private toHatch(who: PersonId, beat: PlainBeat, back = false): void {
    const old = this.hatch();
    if (old && old !== who) { this.person(old).at = 'bench'; this.emit({ ev: 'beat', beat: { arrive: old, at: 'bench' } }); }
    this.person(who).at = 'hatch';
    this.emit({ ev: 'beat', beat });
    this.greet(who, back);
  }
  private leave(who: PersonId, how?: string): void {
    if (this.at(who) === 'away') return;
    this.person(who).at = 'away';
    this.emit({ ev: 'beat', beat: how ? { leave: who, how } : { leave: who } });
  }

  private thing(id: ThingId): Save['things'][string] { return this.save.things[id] ??= { at: 'shelf', open: [], seen: [], flags: [] }; }
  private inOffice(id: ThingId): boolean { const t = this.save.things[id]; return !!t && t.at !== 'out'; }
  private put(id: ThingId, from?: string): void {
    const t = this.thing(id); t.at = 'desk'; delete t.with;
    this.emit({ ev: 'beat', beat: from ? { put: id, from } : { put: id } });
  }
  private take(id: ThingId, by?: PersonId): void {
    const t = this.thing(id); t.at = 'out'; if (by) t.with = by; else delete t.with;
    this.emit({ ev: 'beat', beat: by ? { take: id, by } : { take: id } });
  }
  /** Flags of a thing: those set by beats, and those of its open and shut parts. */
  flagsOf(id: ThingId): string[] {
    const s = this.save.things[id], out = new Set(s?.flags ?? []);
    for (const [part, p] of Object.entries(this.ix.things.get(id)?.parts ?? {})) {
      if (p.flag && (s?.open.includes(part) ?? false) === !p.flag.startsWith('!')) out.add(p.flag.replace('!', ''));
    }
    return [...out].sort();
  }

  /** Everybody in `who` knows the facts from now on. Those who were not meant have overheard them. */
  private learn(facts: FactId[], who: PersonId[], meant?: PersonId): void {
    const heard: [PersonId, FactId][] = [];
    for (const p of who) for (const f of facts) {
      const knows = this.person(p).knows;
      if (knows.includes(f)) continue;
      knows.push(f);
      if (p !== meant) heard.push([p, f]);
    }
    for (const [p, f] of heard) this.respond({ on: [`overhear:${p}:${f}`, `overhear:${f}`] });
  }

  // ───────────────────────────────────────────────── lines and answers

  /** Where this person's lines are looked for: the slip they came with, the case, the day, their own strings. */
  private voices(who: PersonId): Key[] {
    const c = this.about(), d = this.claimOf(who), day = this.day();
    return [...new Set([...(d ? [d.id] : []), ...(c ? [`${c.id}.${who}`] : []), ...(day ? [`${day.id}.${who}`] : []), `people.${who}`])];
  }
  /** The first of these lines that the person has. Also for what one sees of them: find('tom', ['look.hands']). */
  find(who: PersonId, names: string[]): Key | undefined {
    for (const n of names) for (const v of this.voices(who)) if (this.ix.strings.has(`${v}.${n}`)) return `${v}.${n}`;
    return undefined;
  }
  /** The most specific thing this person has to say. General answers go round, special ones stay at the last line. */
  private react(who: PersonId, names: string[]): void {
    const key = this.find(who, names);
    if (key) this.sayNext(key, who, /\.(shrug|own|said|no|keep)$/.test(key));
  }
  /** A small scene: its beats, or all lines of that name. */
  private play(who: PersonId, beats: Beat[] | undefined, name: string): void {
    const key = this.find(who, [name]);
    if (beats) this.run(beats); else if (key) this.say(key, { who });
  }
  private sayNext(key: Key, who?: PersonId, round = false, how: Saying = {}): void {
    const n = Math.max(1, this.ix.strings.list(key).length), turn = this.save.turns[key] ?? 0;
    this.save.turns[key] = round ? (turn + 1) % n : Math.min(turn + 1, n);
    this.sayLine(key, Math.min(turn, n - 1), { ...how, ...(who ? { who } : {}) });
  }
  private sayIf(key: Key): boolean { const is = this.ix.strings.has(key); if (is) this.say(key, {}); return is; }
  private say(key: Key, how: Saying): void { for (let i = 0; i < Math.max(1, this.ix.strings.list(key).length); i++) this.sayLine(key, i, how); }
  private sayLine(key: Key, n: number, how: Saying): void {
    const line = `${key}.${n}`, who = how.who ?? this.ix.speaker(key) ?? this.hatch() ?? 'registry', c = this.about(), by = how.by ? { by: how.by } : {};
    let said = this.save.said.find(s => s.key === line);
    const again = !!said;
    if (!said) {
      const knows = this.save.people[who]?.knows ?? [];
      const dead = [...new Set(this.ix.factsAt(`line:${line}`).filter(f => f.spoiledBy?.some(x => knows.includes(x))).map(f => f.fact))];
      said = { id: this.save.said.length + 1, key: line, who, day: this.save.day, ...(c ? { case: c.id } : {}), spoiled: dead.length > 0, ...(dead.length ? { dead } : {}), ...by };
      this.save.said.push(said);
    }
    const d = this.ix.slips.get(key.split('.').slice(0, 2).join('.')), rest = d ? key.slice(d.id.length + 1) : '', of = (m?: Record<string, string>): string | undefined => m?.[`${rest}.${n}`] ?? m?.[rest];
    const act = of(d?.claim.acts), mood = how.mood ?? of(d?.claim.moods) ?? this.save.people[who]?.mood;
    if (act) this.emit({ ev: 'beat', beat: { act, who } });
    this.emit({ ev: 'line', who, key: line, id: said.id, spoiled: said.spoiled, ...(again ? { again: true as const } : {}), ...(mood ? { mood } : {}), ...by });
    if (!again) this.respond({ on: [`said:${key}`, `said:${line}`] });
  }

  private judge(q: Question, a: Ref, b: Ref, plea?: Plea): Answer {
    const c = (r: Ref): Carried => this.ix.carried(this.save, r, plea);
    return judge(q, c(a), c(b));
  }
  /** Remarks: SLIP.registry.KIND, else CASE.registry.KIND, else registry.KIND. */
  private remark(id: string, of: string, name: string): Key {
    return [`${id}.registry.${name}`, `${of}.registry.${name}`].find(k => this.ix.strings.has(k)) ?? `registry.${name}`;
  }
  /** Sends the Registry's answer. A list of remarks goes round. */
  private answer(id: string, kind: AnswerKind, o: { say?: Key; kind?: string; why?: Why; late?: boolean; of: string }): Key {
    const name = o.kind ?? o.why ?? kind;
    const key = o.say ?? this.remark(id, o.of, name);
    const n = Math.max(1, this.ix.strings.list(key).length), turn = this.save.turns[key] ?? 0, say = `${key}.${turn % n}`;
    this.save.turns[key] = (turn + 1) % n;
    this.emit({ ev: 'answer', slip: id, kind, say, ...(o.why ? { why: o.why } : {}), ...(o.late ? { late: true as const } : {}) });
    return say;
  }

  // ───────────────────────────────────────────────── rules

  private day(): Day | undefined { return this.ix.days.find(d => d.n === this.save.day); }
  /** The parts of the book that have a say now. */
  private active(): Source[] {
    return this.ix.sources.filter(s => (s.case ? this.save.begun.includes(s.case) : s.find ? !!this.save.things[s.find] : s.day === undefined || s.day === this.save.day));
  }
  /** Runs the rules for what has happened. If one of them is marked `instead`, the usual answer is left out. */
  private respond(h: Happening, usual?: () => void): void {
    const found: { rule: Rule; id: string }[] = [];
    for (const s of this.active()) (s.ex.rules ?? []).forEach((rule, i) => {
      const names = [...(h.on ?? []), ...(s.id === h.in ? h.own ?? [] : [])], id = `${s.id}/${i}`;
      if ([rule.on].flat().some(p => names.some(n => fits(p, n))) && !(rule.once && this.save.fired.includes(id)) && (rule.if?.(this.q) ?? true)) found.push({ rule, id });
    });
    if (++this.depth > 40) throw new Error(`Rules go round in a circle at ${[...(h.on ?? []), ...(h.own ?? [])].join(', ')}`);
    const go = (r: { rule: Rule; id: string }): void => { if (r.rule.once) this.save.fired.push(r.id); this.run(r.rule.do); };
    const instead = found.filter(r => r.rule.instead);
    if (instead.length) instead.forEach(go); else usual?.();
    found.filter(r => !r.rule.instead).forEach(go);
    this.depth--;
  }

  private emit(e: Event): void { this.out.push(e); }
  private nothing(why: string, say?: Key): void { this.emit(say ? { ev: 'nothing', why, say } : { ev: 'nothing', why }); }

  private makeQuery(): Query {
    const s = (): Save => this.save;
    /** The slip of this claimant or person; without `who`, the released one, otherwise the last one with a stamp. */
    const slip = (c: string, who?: string): Slip | undefined => {
      const all = s().came.filter(id => id.startsWith(c + '.') && s().slips[id]).map(id => s().slips[id]!);
      return who === undefined ? all.find(x => x.verdict === 'released') ?? all.filter(x => x.verdict).pop() : s().slips[`${c}.${who}`] ?? all.filter(x => this.ix.slips.get(x.id)?.claim.who === who).pop();
    };
    return {
      get day() { return s().day; },
      flag: id => s().flags[id],
      asked: (who, h) => Object.entries(s().asked).reduce((n, [k, v]) => n + (k === `${who}.${h}` || k.endsWith(`.${who}.${h}`) ? v : 0), 0),
      said: key => s().said.some(x => x.key === key || x.key.replace(/\.\d+$/, '') === key),
      shown: (who, fact) => s().people[who]?.knows.includes(fact) ?? false,
      noted: fact => s().notes.some(n => !n.by && this.ix.carried(s(), n.id).live.includes(fact)),
      verdict: (c, who) => {
        if (who !== undefined) return slip(c, who)?.verdict;
        const all = Object.values(s().slips).filter(x => x.id.startsWith(c + '.')).map(x => x.verdict);
        return all.includes('released') ? 'released' : all.length && all.every(v => v === 'refused') ? 'refused' : undefined;
      },
      outcome: (c, who) => this.outcome(c, who),
      grounds: (c, who) => slip(c, who)?.as,
      used: (id, who) => s().register[id]?.used ?? slip(id, who)?.used ?? [],
      queries: id => s().queries[id] ?? 0,
      done: id => s().done.some(x => x.slice(x.indexOf(':') + 1) === id),
      has: thing => this.inOffice(thing),
      thing: (thing, flag) => this.flagsOf(thing).includes(flag),
      with: thing => s().things[thing]?.with,
      given: thing => s().given[thing],
      signed: thing => !!s().signed[thing],
      register: (thing, field, only) => {
        const e = s().register[`${thing}.${field}`];
        return e && (e.state === 'filed' || (e.state === 'pending' && !only)) ? e.value : undefined;
      },
      here: who => this.at(who),
    };
  }
}
