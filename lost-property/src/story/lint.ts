/**
 * Checks everything that can go wrong in the data of the story, and lets the tidy player go through all of it.
 * An error is a bug the player would meet; a warning is worth a look.
 */
import { FIELDS, HEADINGS, Index, type SlipDef, VERDICTS, baseOf, pairOf, sideOf } from './book.ts';
import { game } from './content.ts';
import { Story } from './engine.ts';
import { meet } from './registry.ts';
import { sample } from './sample/index.ts';
import { type How, playTidy } from './tidy.ts';
import type { Book, FactId, Grounds, Key, PersonId, Trap, Verdict } from './types.ts';

export interface Problem { level: 'error' | 'warn'; where: string; what: string }
export interface LintOptions {
  /** Added to the list of the book: a word (or phrase) that must not be read before the day on which the flag is set. */
  forbidden?: { word: string; before: string }[];
  /** First parts of keys that belong to somebody else and are not looked at: 'ui', 'credits'. */
  others?: string[];
  /** Skip the tidy player. */
  quick?: boolean;
}

/** Without a book: the game and, so that it stays a good example, the sample. */
export function lintStory(book?: Book, o: LintOptions = {}): Problem[] {
  if (!book) return [...lintStory(game, o), ...lintStory(sample, { ...o, forbidden: [] }).map(p => ({ ...p, where: `sample: ${p.where}` }))];
  return new Lint(book, o).run();
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'], WEEK = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const DATE = /\b(Mon|Tue|Tues|Wed|Thu|Thur|Thurs|Fri|Sat|Sun|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday),? (?:the )?(\d{1,2})(?:st|nd|rd|th)?\b(?: (?:of )?(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?)?(?: (\d{4}))?/g;
const LENGTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31], SHIFT = [0, 3, 2, 5, 0, 3, 5, 1, 4, 6, 2, 4];
/** 0 is Sunday; undefined if there is no such day. Months count from 0. */
const weekday = (y: number, m: number, d: number): number | undefined => {
  const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0, z = m < 2 ? y - 1 : y;
  return d < 1 || d > (LENGTH[m] ?? 0) + (m === 1 && leap ? 1 : 0) ? undefined : (z + Math.floor(z / 4) - Math.floor(z / 100) + Math.floor(z / 400) + SHIFT[m]! + d) % 7;
};
/** Kinds of lines a person or claimant can have; the rest of the key says to what. */
const VERDICT_LINES = ['good', 'weak', 'wrong', 'after', 'late'];

class Lint {
  private readonly out: Problem[] = [];
  private readonly ix: Index;
  private readonly book: Book;
  private readonly o: LintOptions;
  /** Keys that the data names or that a convention asks for. */
  private readonly used = new Set<Key>();
  private readonly usedFacts = new Set<FactId>();
  private readonly flags = new Map<string, number>();

  constructor(book: Book, o: LintOptions) { this.book = book; this.o = o; this.ix = new Index(book); }

  run(): Problem[] {
    this.structure();
    for (const [name, part, day] of this.parts()) this.walk(part, name, day);
    for (const [name, part] of this.parts()) this.conditions(part, name);
    this.facts();
    for (const d of this.ix.slips.values()) this.claimant(d);
    this.cases(); this.finds(); this.people(); this.dates(); this.unused(); this.forbidden();
    if (!this.o.quick && !this.out.some(p => p.level === 'error')) this.play();
    return this.out;
  }

  private error(where: string, what: string): void { this.out.push({ level: 'error', where, what }); }
  private warn(where: string, what: string): void { this.out.push({ level: 'warn', where, what }); }
  private need(key: Key, where: string, lines?: number, orMore = false): void {
    this.used.add(key);
    const n = this.ix.strings.list(key).length;
    if (!n) this.error(where, `no string ${key}`); else if (lines && (orMore ? n < lines : n !== lines)) this.error(where, `${key} needs ${lines} lines${orMore ? ' or more' : ''}, has ${n}`);
  }
  private fact(f: FactId, where: string): void { this.usedFacts.add(f); if (!this.ix.facts.has(f)) this.error(where, `unknown fact ${f}`); }
  private person(p: PersonId, where: string): void { if (!this.ix.people.has(p) && !['registry', 'paper'].includes(p)) this.error(where, `unknown person ${p}`); }
  private thing(t: string, where: string): void { if (!this.ix.things.has(t)) this.error(where, `unknown thing ${t}`); }

  /** Every part of the book that has data of its own, with its name and day. */
  private parts(): [string, unknown, number][] {
    const { book, ix } = this, first = ix.days[0]?.n ?? 1;
    const { cases: _c, days: _d, finds: _f, strings: _s, people: _p, shelf: _h, room: _r, ...rest } = book;
    return [['book', rest, first], ...book.cases.map(c => [c.id, c, c.day] as [string, unknown, number]), ...book.days.map(d => [d.id, d, d.n] as [string, unknown, number]),
      ...[...ix.finds].map(([id, f]) => [id, f, f.day] as [string, unknown, number])];
  }

  private structure(): void {
    const { book, ix } = this, twice = (name: string, ids: string[]): void => { for (const id of new Set(ids.filter((x, i) => ids.indexOf(x) !== i))) this.error(id, `two ${name} with this id`); };
    twice('people', book.people.map(p => p.id)); twice('cases', book.cases.map(c => c.id)); twice('days', book.days.map(d => d.id)); twice('finds', [...book.finds].map(f => (typeof f.thing === 'string' ? f.thing : f.thing.id)));
    for (const f of new Set(ix.doubleFacts)) this.error(f, 'this fact is defined in two places');
    for (const k of ix.strings.twice) this.error(k, 'this string is given twice');
    const run = book.days.flatMap(d => d.run.flatMap(r => ('case' in r ? [{ id: r.case, day: d.n }] : [])));
    for (const c of book.cases) {
      const on = run.filter(r => r.id === c.id);
      if (on.length !== 1) this.error(c.id, `is in the list of ${on.length} days, should be in one`); else if (on[0]!.day !== c.day) this.error(c.id, `says day ${c.day}, but is in the list of day ${on[0]!.day}`);
    }
    for (const r of run) if (!ix.cases.has(r.id)) this.error(`day ${r.day}`, `unknown case ${r.id}`);
    for (const h of ix.heldBy.keys()) this.thing(h, ix.heldBy.get(h)!.thing);
    for (const id of ix.slips.keys()) if (ix.things.has(id)) this.error(id, 'a thing and a slip have the same name');
  }

  /** Beats, traps and the like: every key, person, thing, fact that is named directly. */
  private walk(x: unknown, where: string, day: number): void {
    if (Array.isArray(x)) return x.forEach((y, i) => this.walk(y, `${where}.${i}`, day));
    if (typeof x !== 'object' || x === null) return;
    if (typeof (x as { do?: unknown }).do === 'string') return; // an action of the tidy player
    const b = x as Record<string, unknown>, s = (k: string): string | undefined => (typeof b[k] === 'string' ? b[k] : undefined);
    if (s('say')) { this.need(s('say')!, where); if (s('who') && !('verdict' in b || 'pair' in b || 'fact' in b)) this.person(s('who')!, where); else if (!('fact' in b || 'pair' in b || 'verdict' in b || 'value' in b || 'if' in b) && !this.ix.speaker(s('say')!)) this.warn(where, `who says ${s('say')}?`); }
    if (s('wait')) this.need(s('wait')!, where);
    for (const k of ['arrive', 'leave', 'call']) if (s(k)) this.person(s(k)!, where);
    for (const k of ['put', 'take', 'mark']) if (s(k)) this.thing(s(k)!, where);
    if (s('set')) this.flags.set(s('set')!, Math.min(day, this.flags.get(s('set')!) ?? Infinity));
    if (s('fact')) this.fact(s('fact')!, where);
    if (s('slip') && !this.ix.slips.has(`${where.split('.')[0]}.${s('slip')}`)) this.error(where, `unknown slip ${s('slip')}`);
    if ('on' in b) for (const t of [b.on].flat()) this.trigger(String(t), where);
    if ('scene' in b && !('do' in b)) this.error(where, 'a scene without beats');
    for (const [k, y] of Object.entries(b)) if (k !== 'facts') this.walk(y, `${where}.${k}`, day);
  }

  private trigger(t: string, where: string): void {
    const [verb, ...rest] = t.split(':'), a = rest.join(':'), wild = (v: string | undefined): boolean => !v || v.includes('*');
    const VERBS = ['start', 'settled', 'close', 'ask', 'said', 'call', 'show', 'overhear', 'try', 'open', 'shut', 'note', 'filed', 'stands', 'refiled', 'query', 'handover', 'drawer', 'give', 'offer', 'form9', 'keep', 'ring', 'register', 'pending'];
    if (!VERBS.includes(verb!)) return this.error(where, `unknown trigger ${t}`);
    const what = (v: string | undefined): void => { if (wild(v)) return; if (this.ix.facts.has(v!)) this.usedFacts.add(v!); else if (!this.ix.things.has(v!) && !v!.includes('#') && !v!.startsWith('line')) this.error(where, `${t}: unknown fact, thing or address ${v}`); };
    const who = (v: string | undefined): void => { if (!wild(v)) this.person(v!, `${where} ${t}`); };
    if (verb === 'show') { who(rest[0]); what(rest.slice(1).join(':')); }
    else if (verb === 'overhear') { if (rest.length > 1) who(rest[0]); const f = rest.at(-1); if (!wild(f)) this.fact(f!, where); }
    else if (verb === 'note') what(a);
    else if (verb === 'try') { who(rest[0]); if (!wild(rest[1])) this.thing(rest[1]!.split('+')[0]!, where); }
    else if (verb === 'open' || verb === 'shut') { if (!wild(rest[0]) && !wild(rest[1]) && !this.ix.things.get(rest[0]!)?.parts?.[rest[1]!]) this.error(where, `${t}: no such part`); }
    else if (verb === 'said') { if (!wild(a) && !this.ix.strings.has(a)) this.error(where, `${t}: no such line`); }
    else if (['filed', 'stands', 'refiled'].includes(verb!) && !wild(a) && a !== 'hand') {
      const m = /^(.*)\.(released|refused|hand)$/.exec(a), of = where.split('.')[0];
      if (!m || (m[2] !== 'hand' && !this.ix.slips.has(m[1]!) && !this.ix.slips.has(`${of}.${m[1]}`))) this.error(where, `${t}: no such slip or verdict`);
    } else if (verb === 'call' || verb === 'handover') who(rest[0]);
    else if (verb === 'give' || verb === 'offer') { if (!wild(rest[0])) this.thing(rest[0]!, where); who(rest[1]); }
    else if (verb === 'form9' || verb === 'keep') { who(rest[0]); if (!wild(rest[1])) this.thing(rest[1]!, where); }
    else if (verb === 'register' || verb === 'pending') { const [thing, field] = this.field(rest[0] ?? ''); if (!wild(a) && !this.ix.finds.get(thing)?.fields[field as 'owner']) this.error(where, `${t}: no such field`); }
  }
  private field(id: string): [string, string] { const i = id.lastIndexOf('.'); return [id.slice(0, i), id.slice(i + 1)]; }

  /** Conditions are code; the names in them are read out of it, because a typing mistake there would never show. */
  private conditions(x: unknown, where: string): void {
    if (typeof x === 'function') {
      for (const m of String(x).matchAll(/\bq\.(\w+)\(\s*(['"`])(.*?)\2(?:\s*,\s*(['"`])(.*?)\4)?/g)) {
        const [, f, , a, , b] = m as unknown as [string, string, string, string, string, string | undefined];
        const slip = (): void => { if (!this.ix.cases.has(a)) this.error(where, `q.${f}: unknown case ${a}`); else if (b && !this.ix.slips.has(`${a}.${b}`) && !this.ix.people.has(b)) this.error(where, `q.${f}: nobody called ${b} in ${a}`); };
        if (f === 'noted') this.fact(a, where);
        else if (f === 'shown') { this.person(a, where); if (b) this.fact(b, where); }
        else if (f === 'here' || f === 'asked') { if (f === 'here' || !this.ix.people.has(a)) this.person(a, where); }
        else if (['verdict', 'outcome', 'grounds'].includes(f) || (f === 'used' && !a.includes('.'))) slip();
        else if (['has', 'thing', 'with', 'given', 'signed', 'register'].includes(f)) this.thing(a, where);
        else if (f === 'flag') { if (!this.flags.has(a)) this.error(where, `q.flag: nothing ever sets ${a}`); }
        else if (f === 'said') { if (!this.ix.strings.has(a)) this.error(where, `q.said: no string ${a}`); }
        else if (f === 'done' && !this.ix.cases.has(a) && !this.ix.scenes.has(`scene:${a}`) && !this.ix.news.has(`news:${a}`)) this.error(where, `q.done: unknown ${a}`);
      }
      for (const m of String(x).matchAll(/\.includes\((['"])(.*?)\1\)/g)) if (/q\.used\(/.test(String(x))) this.fact(m[2]!, where);
      return;
    }
    if (typeof x === 'object' && x !== null) for (const [k, y] of Object.entries(x)) this.conditions(y, `${where}.${k}`);
  }

  private facts(): void {
    const { ix } = this, { strings } = ix;
    for (const [fact, list] of ix.facts) for (const f of list) {
      const src = f.src, base = baseOf(src), region = base ? src.slice(base.length + 1) : '';
      for (const s of f.spoiledBy ?? []) this.fact(s, fact);
      if (f.spoiledBy && !src.startsWith('line:')) this.error(fact, `${src}: only spoken lines can be spoiled`);
      if (src.startsWith('line:')) { if (!strings.has(src.slice(5))) this.error(fact, `no such line: ${src}`); }
      else if (src.startsWith('try:')) {
        const [head, ...flags] = src.slice(4).split('+'), [thing, who] = head!.split('@');
        this.thing(thing!, fact); this.person(who ?? '', fact);
        this.need(`${thing}.on.${who}${flags.map(x => '+' + x).join('')}`, fact);
        if (flags.join() !== [...flags].sort().join()) this.error(fact, `${src}: flags in the order of the alphabet`);
      } else if (src.startsWith('slip:')) {
        if (!ix.slips.has(base!.slice(5)) || (region !== '*' && !HEADINGS.includes(region as 'name'))) this.error(fact, `no such field: ${src}`);
      } else if (!base || (base !== 'room' && !ix.things.has(base) && !ix.people.has(base))) this.error(fact, `strange address ${src}`);
      else if (region === '*' ? !ix.regions.get(base)?.length : !ix.regions.get(base)?.includes(region.replace(/\.\d+$/, ''))) this.error(fact, `nothing is written about ${src}: string ${ix.people.has(base) ? `people.${base}.look` : base}.${region}`);
      if (f.low && region !== '*' && base && !strings.has(`${base}.${region}.low`)) this.error(fact, `what does the low lamp show? string ${base}.${region}.low`);
    }
  }

  private claimant(d: SlipDef): void {
    const { ix } = this, { strings } = ix, c = d.claim, id = d.id;
    this.person(c.who, id);
    if (c.claims === false) return;
    const voices = [id, `${d.case.id}.${c.who}`, `people.${c.who}`];
    for (const h of HEADINGS) {
      this.need(`${id}.slip.${h}`, id);
      if (!c.old && !voices.some(v => strings.has(`${v}.ask.${h}`))) this.error(id, `no string ${id}.ask.${h}`);
    }
    if (!c.old) this.need(`${id}.hello`, id);
    if (c.waits) this.need(`${id}.waits`, id);
    if (d.article) this.thing(d.article, id);
    const all = [...d.released, ...d.refused], open = ix.right(d, 'released') && ix.right(d, 'refused');
    const stands = c.stands !== false, lines = ['good', 'late', ...(stands ? ['weak'] : []), ...(open || !stands ? [] : ['wrong']), ...(c.released?.length && !c.request ? ['after'] : [])];
    for (const what of lines) if (!c.scenes?.[what as 'good'] && !strings.has(`${id}.${what}`)) this.error(id, `no string ${id}.${what}, and no scene`);

    for (const g of all) for (const f of pairOf(g).flatMap(sideOf)) this.fact(f, id);
    const safe = (f: FactId, v: Verdict): boolean => (ix.facts.get(f) ?? []).some(x => !x.spoiledBy?.length || !ix.favours(d, v, ix.speaker(x.src.slice(5)) ?? '')), silent = (f: FactId): boolean => (ix.facts.get(f) ?? []).some(x => !x.src.startsWith('line:'));
    const every = (test: (f: FactId, v: Verdict) => boolean): boolean => VERDICTS.some(v => d[v].some(g => pairOf(g).every(side => sideOf(side).some(f => test(f, v)))));
    if (c.stands === false && !this.always(all, d.article)) this.error(id, 'never stands without grounds, but every accepted pair needs somebody to be here; one must need only papers and things');
    if (all.length < 2) this.error(id, `has ${all.length} accepted pairs, needs two`);
    if (all.length && !every(safe)) this.error(id, 'every accepted pair can be spoiled; one must not');
    if (c.released?.length && all.length && !every(silent)) this.warn(id, 'every accepted pair needs a spoken line, so it may be impossible to file it on a later day');
  }

  /** One of the pairs can be shown without anybody's help, from papers and things that do not leave. */
  private always(pairs: Grounds[], own?: string): boolean {
    const { ix, book } = this, goes = new Set([...ix.shelf, ...[...ix.slips.values()].map(d => d.article), ...book.cases.flatMap(c => Object.keys(c.hand ?? {}))].filter(t => t !== own));
    const there = (f: FactId): boolean => (ix.facts.get(f) ?? []).some(x => (x.src.startsWith('line:') ? !/\.(ask|show|try|give|form9|hand)\./.test(x.src) : !x.src.startsWith('try:') && !ix.people.has(baseOf(x.src)!) && !goes.has(baseOf(x.src)!)));
    return pairs.some(g => pairOf(g).every(side => sideOf(side).some(there)));
  }

  private traps(traps: Trap[], where: string, accepted: (t: Trap) => { name: string; pairs: Parameters<typeof pairOf>[0][] }[]): void {
    traps.forEach((t, i) => {
      for (const f of [...sideOf(t.fact), ...(t.pair ?? []).flatMap(sideOf)]) this.fact(f, `${where}.${i}`);
      if (t.pair) for (const a of accepted(t)) for (const g of a.pairs) if (meet(t.pair, sideOf(pairOf(g)[0]), sideOf(pairOf(g)[1]))) this.error(`${where}.${i}`, `trap ${t.say} and an accepted pair of ${a.name} are the same: ${JSON.stringify(pairOf(g))}`);
    });
  }

  private cases(): void {
    const { ix } = this;
    for (const c of ix.cases.values()) {
      const slips = [...ix.slips.values()].filter(d => d.case === c && d.claim.claims !== false);
      this.traps(c.traps ?? [], `${c.id}.traps`, t => slips.filter(d => !t.who || t.who === d.name).flatMap(d => VERDICTS.filter(v => !t.verdict || t.verdict === v).map(v => ({ name: `${d.id} ${v}`, pairs: d[v] }))));
      for (const t of c.traps ?? []) if (t.who && !slips.some(d => d.name === t.who)) this.error(`${c.id}.traps`, `no claimant ${t.who}`);
      if (c.owner && !slips.some(d => d.claim.who === c.owner && d.claim.released?.length)) this.error(c.id, `the owner ${c.owner} has no slip that can be released`);
      if (!slips.length && !c.hand && !c.until) this.error(c.id, "without slips or things to hand over it needs 'until'");
      if (!c.hints?.length) this.error(c.id, 'has no hints');
      if (c.sent !== undefined) this.need(`${c.id}.sent`, c.id);
      for (const [t, who] of Object.entries(c.hand ?? {})) { this.thing(t, `${c.id}.hand`); if (who) { this.person(who, `${c.id}.hand`); for (const w of ['right', 'wrong']) if (!ix.strings.has(`${c.id}.${who}.hand.${w}`)) this.error(`${c.id}.hand`, `no string ${c.id}.${who}.hand.${w}`); } }
      for (const n of c.news ?? []) if (!n.do) this.need(`${c.id}.news.${n.id}`, c.id);
    }
    for (const s of ix.sources) {
      for (const h of s.ex.hints ?? []) { const k = ix.topicKeys(s, h); this.need(k.topic, s.id, 1); this.need(k.steps, s.id, 3); }
      for (const g of s.ex.gifts ?? []) { this.person(g.to, `${s.id}.gifts`); if (!ix.shelf.includes(g.thing)) this.error(`${s.id}.gifts`, `${g.thing} is not on the ninety-day shelf`); if (!g.do && !this.voice(g.to, `give.${g.thing}`)) this.error(`${s.id}.gifts`, `no lines ${g.to}.give.${g.thing}, and no scene`); }
      for (const f of s.ex.form9 ?? []) { this.person(f.who, `${s.id}.form9`); this.thing(f.thing, `${s.id}.form9`); for (const x of f.because ?? []) this.fact(x, `${s.id}.form9`); if (!f.do && !this.voice(f.who, `form9.${f.thing}`)) this.error(`${s.id}.form9`, `no lines ${f.who}.form9.${f.thing}, and no scene`); }
      for (const p of s.ex.phones ?? []) this.person(p.who, `${s.id}.phones`);
    }
  }
  /** Some voice of the person has this line. */
  private voice(who: PersonId, name: string): boolean { return this.ix.strings.keys().some(k => k.endsWith(`.${name}`) && this.ix.speaker(k) === who); }

  private finds(): void {
    for (const [id, f] of this.ix.finds) for (const [field, x] of Object.entries(f.fields)) {
      if (!FIELDS.includes(field as 'owner')) this.error(id, `unknown field ${field}`);
      this.traps(x.traps ?? [], `${id}.${field}.traps`, t => x.values.filter(v => !t.value || t.value === v.value).map(v => ({ name: v.value, pairs: v.pairs })));
      for (const v of x.values) {
        for (const g of v.pairs) for (const y of pairOf(g).flatMap(sideOf)) this.fact(y, `${id}.${field}`);
        if (!v.pairs.length) this.error(`${id}.${field}`, `nothing proves ${v.value}`);
        const m = /^(\d\d)-(\d\d)$/.exec(v.value);
        if (field === 'loston' && (!m || weekday(this.book.year, Number(m[1]) - 1, Number(m[2])) === undefined)) this.error(`${id}.${field}`, `${v.value} is no date like 11-05`);
      }
      if (!f.hints?.some(h => h.id === field)) this.error(id, `no hint for ${field}`);
      if (x.must && !x.values.some(v => this.always(v.pairs))) this.error(`${id}.${field}`, 'must be filed before the day can end, but every accepted pair needs somebody to be here; one must need only papers and things');
      if (x.must) for (const d of this.ix.days) if (d.n === f.day) this.need(`${d.id}.notyet`, id);
    }
  }

  private people(): void {
    const { book } = this, has = (t: boolean, ...keys: string[]): void => { if (t) for (const k of keys) this.need(`registry.${k}`, 'registry'); };
    for (const p of book.people) {
      this.need(`people.${p.id}.name`, p.id); this.need(`people.${p.id}.shrug`, p.id, 3, true); this.need(`people.${p.id}.no`, p.id); this.need(`people.${p.id}.keep`, p.id);
      if (this.ix.regions.has(p.id)) for (const k of ['own', 'said']) this.need(`people.${p.id}.${k}`, p.id, 2, true); // whoever comes in person is shown what was said
    }
    const pairs = book.cases.some(c => c.claimants.some(x => x.claims !== false)), finds = book.finds.length > 0;
    has(pairs || finds, 'filed', 'stands', 'none', 'ground1', 'ground2', 'apart', 'spoiled', 'light');
    has(pairs, 'opposite'); has(finds, 'value', 'pending', 'ditto');
    has(book.cases.some(c => c.hand), 'notall', 'allcorrect'); has(book.cases.some(c => c.claimants.some(x => x.letter)), 'letter');
    if (this.ix.sources.some(s => s.ex.phones?.length)) this.need('phone.nobody', 'phones');
  }

  private dates(): void {
    const { book, ix } = this;
    let last = '';
    for (const d of ix.days) {
      const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(d.date), t = m ? weekday(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : undefined;
      if (t === undefined) this.error(d.id, `strange date ${d.date}`);
      else { if (Number(d.date.slice(0, 4)) !== book.year) this.error(d.id, `${d.date} is not in ${book.year}`); if (t === 0) this.warn(d.id, `${d.date} is a Sunday`); }
      if (d.date <= last) this.error(d.id, 'is not after the day before it');
      last = d.date;
    }
    const months = [...new Set(ix.days.map(d => Number(d.date.slice(5, 7)) - 1).flatMap(m => [m, (m + 11) % 12]))];
    for (const key of ix.strings.keys()) for (const m of ix.strings.get(key)!.matchAll(DATE)) {
      const own = Object.entries(book.years ?? {}).filter(([k]) => key.startsWith(k)).sort((a, b) => b[0].length - a[0].length)[0]?.[1] ?? book.year;
      const day = Number(m[2]), week = WEEK.indexOf(m[1]!.slice(0, 3).toLowerCase()), year = m[4] ? Number(m[4]) : own;
      const on = (m[3] ? [MONTHS.indexOf(m[3].toLowerCase())] : months).map(x => weekday(year, x, day));
      if (!on.includes(week)) this.error(key, `"${m[0]}" does not fit the calendar of ${year}`);
    }
  }

  /** Every string must have a reader. The reason is found in its name. */
  private unused(): void {
    const { ix, book } = this, others = this.o.others ?? ['ui', 'credits'];
    const roots = [...ix.slips.keys(), ...book.cases.flatMap(c => book.people.map(p => `${c.id}.${p.id}`)), ...book.days.flatMap(d => book.people.map(p => `${d.id}.${p.id}`)), ...book.people.map(p => `people.${p.id}`)].sort((a, b) => b.length - a.length);
    const things = [...ix.things.keys(), 'room'];
    for (const key of ix.strings.keys()) {
      if (this.used.has(key) || others.includes(key.split('.')[0]!)) continue;
      const root = roots.find(r => key.startsWith(r + '.'));
      if (root && !things.some(t => t.startsWith(root) && key.startsWith(t + '.'))) { const why = this.reader(root, key.slice(root.length + 1)); if (why) this.error(key, why); }
      else if (!things.some(t => key.startsWith(t + '.')) && !/\.registry\.\w+$/.test(key)) this.error(key, 'nobody uses this string');
    }
    for (const [root, list] of ix.regions) for (const r of list) if (this.used.has(`${root}.${r}`)) this.error(`${root}.${r}`, 'is a remark, but looks like a spot that can be pointed at; call it THING.say.NAME');
    for (const f of ix.facts.keys()) if (!this.usedFacts.has(f)) this.warn(f, 'nothing uses this fact');
  }
  /** Why a line of a person is of no use; undefined if it is. */
  private reader(root: string, rest: string): string | undefined {
    const { ix } = this, [kind, ...more] = rest.split('.'), of = more.join('.'), d = ix.slips.get(root), who = d?.claim.who ?? root.split('.')[1]!;
    const known = (x: string): boolean => { if (ix.facts.has(x)) { this.usedFacts.add(x); return true; } return ix.things.has(x) || ix.people.has(x) || x.startsWith('line:') || (x.includes('#') && (x.startsWith('slip:') || x.startsWith('room#') || ix.things.has(x.split('#')[0]!) || ix.people.has(x.split('#')[0]!))); };
    const bad = `${root} never says this: ${rest}`;
    switch (kind) {
      case 'shrug': case 'own': case 'said': case 'idle': case 'no': return of ? bad : undefined;
      case 'keep': return !of || ix.things.has(of) ? undefined : bad;
      case 'look': return undefined;
      case 'ask': return HEADINGS.includes(of as 'name') ? undefined : bad;
      case 'show': return known(of) ? undefined : `nothing called ${of} can be shown`;
      case 'try': return ix.things.has(of.split('+')[0]!) ? undefined : `unknown thing ${of}`;
      case 'offer': return ix.shelf.includes(of) ? undefined : `${of} is not on the ninety-day shelf`;
      case 'give': return ix.sources.some(s => s.ex.gifts?.some(g => g.to === who && g.thing === of)) ? undefined : `no gift ${of} for ${who}`;
      case 'form9': return ix.sources.some(s => s.ex.form9?.some(f => f.who === who && f.thing === of)) ? undefined : `no Form 9 for ${of} and ${who}`;
      case 'hand': return ix.cases.get(root.split('.')[0]!)?.hand && (of === 'right' || of === 'wrong' || ix.things.has(of)) ? undefined : bad;
      case 'hello': case 'back': case 'settled': case 'waits': return d && !of ? undefined : bad;
      default:
        if (!d || !VERDICT_LINES.includes(kind!)) return bad;
        if (d.claim.stands === false && (kind === 'weak' || kind === 'wrong')) return `${root} never stands without grounds, so nobody says this: ${rest}`;
        if (!of) return undefined;
        return known(of) || [...d.released, ...d.refused].some(g => !Array.isArray(g) && g.as === of) ? undefined : `no grounds called ${of}`;
    }
  }

  /** The earliest day on which a string can be read. */
  private dayOf(key: Key): number {
    const { ix } = this, first = ix.days[0]?.n ?? 1, [a, b] = key.split('.') as [string, string | undefined];
    const news = [...ix.news.values()].find(n => key === `${n.case.id}.news.${n.news.id}`);
    if (news) return news.case.day + (news.news.after ?? 1);
    const find = [...ix.finds].find(([id]) => key.startsWith(id + '.')), day = ix.days.find(d => d.id === a);
    if (find) return find[1].day;
    if (day) return day.n;
    if (ix.cases.has(a)) return ix.cases.get(a)!.day;
    // What somebody says to a fact or a thing cannot be read before the fact or the thing is there.
    const shown = key.startsWith(`people.${b}.show.`) ? key.slice(`people.${b}.show.`.length).replace(/#.*/, '') : '';
    if (ix.things.has(shown)) return this.dayOf(shown + '.x');
    const src = ix.sources.find(s => s.ex.facts && shown in s.ex.facts);
    if (src) return src.case ? ix.cases.get(src.case)!.day : src.find ? ix.finds.get(src.find)!.day : src.day ?? first;
    return first;
  }
  private forbidden(): void {
    for (const { word, before } of [...(this.book.forbidden ?? []), ...(this.o.forbidden ?? [])]) {
      const day = this.flags.get(before), re = new RegExp(`(?<![\\w])${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w])`, 'i');
      if (day === undefined) { this.error('forbidden', `nothing ever sets the flag ${before}`); continue; }
      for (const key of this.ix.strings.keys()) if (this.dayOf(key) < day && re.test(this.ix.strings.get(key)!)) this.error(key, `"${word}" must not be read before ${before} (day ${day})`);
    }
  }

  private play(): void {
    if (!this.ix.days.length) return;
    for (const how of ['right', 'weak', 'wrong'] as How[]) {
      const story = new Story(this.ix);
      let steps = 0;
      try { playTidy(story, { how: () => how, log: () => { if (++steps > 20000) throw new Error('The tidy player never comes to an end.'); } }); }
      catch (e) { this.error(`played ${how}`, e instanceof Error ? e.message : String(e)); continue; }
      if (how === 'right') for (const c of this.book.cases) if (story.q.outcome(c.id) !== 'good') this.error(c.id, `played with good grounds, the outcome is ${story.q.outcome(c.id)}`);
    }
  }
}
