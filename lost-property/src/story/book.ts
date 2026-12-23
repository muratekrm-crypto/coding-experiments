/** The book of the game, sorted so that the engine finds things: slips, facts by address, scenes by id, string conventions. */
import type { Strings } from '../core/strings.ts';
import type { Book, Case, CaseId, Claimant, Day, Extras, FactId, Facts, FactSrc, FindLine, Hint, Key, News, Pair, Person, PersonId, Ref, Save, Scene, Src, Grounds, Thing, ThingId, Verdict } from './types.ts';

export const HEADINGS = ['name', 'article', 'where', 'when', 'marks'] as const;
export const FIELDS = ['owner', 'lostby', 'loston', 'lostat', 'damagedby'] as const;
export const VERDICTS = ['released', 'refused'] as const;

/** A part of the book that brings rules, facts, hints … along. */
export interface Source { id: string; ex: Extras; case?: CaseId; day?: number; find?: ThingId }
/**
 * A claimant's slip. `name`: the claimant's id. `matter`: all slips for the same article are one matter; releasing one settles the others.
 * `released`, `refused`: accepted grounds, with those that rivals get from the owner's.
 */
export interface SlipDef { id: string; name: string; claim: Claimant; case: Case; article?: ThingId; matter: string; released: Grounds[]; refused: Grounds[] }
export interface FactAt { fact: FactId; src: Src; low?: true; spoiledBy?: FactId[] }
/** What a note or a line proves: `dim` would count under a low lamp, `dead` had been shown to the speaker. */
export interface Carried { src: Src; live: FactId[]; dim: FactId[]; dead: FactId[] }

/** What somebody is arguing for. */
export interface Plea { slip: SlipDef; verdict: Verdict }

export const pairOf = (g: Grounds): Pair => (Array.isArray(g) ? g : g.pair);
export const sideOf = (s: FactId | FactId[] | undefined): FactId[] => (s === undefined ? [] : Array.isArray(s) ? s : [s]);
export const claimId = (c: Claimant): string => c.id ?? c.who;
const thingOf = (t: ThingId | Thing): Thing => (typeof t === 'string' ? { id: t } : t);
const full = (s: FactSrc): Exclude<FactSrc, string> => (typeof s === 'string' ? { src: s } : s);
/** 'c01.teeth#gold' → 'c01.teeth'; 'slip:c01.sidney#name' → 'slip:c01.sidney'. Lines have none. */
export const baseOf = (src: Src): string | undefined => (src.startsWith('line:') || !src.includes('#') ? undefined : src.slice(0, src.indexOf('#')));

/** Parts of a text that can be pointed at on their own, as papers mark them: {id|words}, crossed out {id~|words}. */
const innerSpots = (text: string): [id: string, words: string][] => [...text.matchAll(/\{([\w-]+)~?\|([^{}]*)\}/g)].map(m => [m[1]!, m[2]!]);

export class Index {
  readonly book: Book;
  readonly strings: Strings;
  readonly people = new Map<PersonId, Person>();
  readonly things = new Map<ThingId, Thing>();
  /** Which part of which thing holds it. */
  readonly heldBy = new Map<ThingId, { thing: ThingId; part: string }>();
  readonly shelf: ThingId[];
  readonly room: ThingId[];
  readonly cases = new Map<CaseId, Case>();
  readonly slips = new Map<string, SlipDef>();
  readonly finds = new Map<ThingId, FindLine>();
  readonly scenes = new Map<string, Scene>();
  readonly news = new Map<string, { news: News; case: Case }>();
  readonly days: Day[];
  readonly sources: Source[] = [];
  readonly facts = new Map<FactId, FactAt[]>();
  /** Facts that are given in two places; the lint complains. */
  readonly doubleFacts: FactId[] = [];
  /** What can be pointed at on a thing, in the room or on a person: its strings, THING.region. */
  readonly regions = new Map<string, string[]>();
  /** The words of spots inside a text: 'c02.letter.end' for {end|and I} in c02.letter.p3. */
  readonly inner = new Map<string, string>();
  private readonly bySrc = new Map<Src, FactAt[]>();

  constructor(book: Book) {
    this.book = book;
    this.strings = book.strings;
    this.days = [...book.days].sort((a, b) => a.n - b.n);
    for (const p of book.people) this.people.set(p.id, p);
    this.shelf = book.shelf.map(s => this.addThing(s));
    this.room = (book.room ?? []).map(s => this.addThing(s));
    this.addSource({ id: 'book', ex: book });
    for (const c of book.cases) {
      this.cases.set(c.id, c);
      this.addSource({ id: c.id, ex: c, case: c.id });
      c.things.forEach(x => this.addThing(x));
      for (const claim of c.claimants) {
        const name = claimId(claim), id = `${c.id}.${name}`, article = claim.article ?? c.article;
        this.slips.set(id, { id, name, claim, case: c, article, matter: claim.request || !article ? `slip:${id}` : article, released: claim.released ?? [], refused: claim.refused ?? [] });
      }
      this.shareGrounds(c);
      for (const n of c.news ?? []) this.news.set(`news:${c.id}.${n.id}`, { news: n, case: c });
    }
    for (const f of book.finds) { const id = this.addThing(f.thing); this.finds.set(id, f); this.addSource({ id, ex: f, find: id }); }
    for (const d of this.days) {
      this.addSource({ id: d.id, ex: d, day: d.n });
      for (const s of d.run) if ('scene' in s) this.scenes.set(`scene:${d.id}.${s.scene}`, s);
    }
    this.findRegions();
  }

  private addThing(x: ThingId | Thing): ThingId {
    const it = thingOf(x);
    if (!this.things.has(it.id) || typeof x !== 'string') this.things.set(it.id, it);
    for (const [part, p] of Object.entries(it.parts ?? {})) for (const h of p.holds ?? []) this.heldBy.set(h, { thing: it.id, part });
    return it.id;
  }
  /** Whatever proves that it is the owner's proves that it is not the rival's. */
  private shareGrounds(c: Case): void {
    const all = [...this.slips.values()].filter(d => d.case === c && d.claim.claims !== false && !d.claim.request);
    for (const d of all) {
      if (d.claim.released?.length) continue;
      const owners = all.filter(o => o.matter === d.matter && o.claim.who !== d.claim.who && o.claim.released?.length);
      d.refused = [...d.refused, ...owners.flatMap(o => o.released)];
    }
  }
  private addSource(s: Source): void {
    this.sources.push(s);
    for (const [fact, srcs] of Object.entries((s.ex.facts ?? {}) as Facts)) {
      if (this.facts.has(fact)) this.doubleFacts.push(fact);
      const list = (Array.isArray(srcs) ? srcs : [srcs]).map(x => ({ ...full(x), fact }));
      this.facts.set(fact, [...(this.facts.get(fact) ?? []), ...list]);
      for (const f of list) this.bySrc.set(f.src, [...(this.bySrc.get(f.src) ?? []), f]);
    }
  }
  private findRegions(): void {
    const roots = new Map<string, string>([['room', 'room']]);
    for (const id of this.things.keys()) roots.set(id, id);
    for (const p of this.people.values()) roots.set(`people.${p.id}.look`, p.id);
    for (const s of this.slips.values()) roots.set(`${s.id}.look`, s.claim.who);
    for (const key of this.strings.keys()) {
      const m = /^(.*)\.([^.]+)$/.exec(key), root = m && roots.get(m[1]!);
      if (!root || !m) continue;
      const list = this.regions.get(root) ?? [], add = (id: string): void => { if (!list.includes(id)) list.push(id); };
      add(m[2]!);
      for (const line of this.strings.list(key)) for (const [id, words] of innerSpots(line)) { add(id); this.inner.set(`${root}.${id}`, words); }
      this.regions.set(root, list);
    }
  }

  /** Would this verdict suit the one who speaks? What they say after they have been shown something counts only against them. */
  favours(d: SlipDef, v: Verdict, who: PersonId): boolean {
    if (d.claim.who === who) return v === 'released';
    const rival = [...this.slips.values()].some(x => x.matter === d.matter && x.claim.who === who && x.claim.claims !== false);
    return !rival || v === 'refused'; // for a witness, spoiled is spoiled
  }

  /** All facts a spot could show, whatever the light. */
  factsAt(src: Src): FactAt[] {
    const tries = [src];
    const line = /^(line:.+|.+#.+)\.\d+$/.exec(src);
    if (line) tries.push(line[1]!);
    const base = src.startsWith('try:') ? undefined : baseOf(src);
    if (base) tries.push(`${base}#*`);
    return tries.flatMap(a => this.bySrc.get(a) ?? []);
  }

  /** What a note or line proves; with `plea`, for this verdict. */
  carried(save: Save, ref: Ref, plea?: Plea): Carried {
    const note = typeof ref === 'number' ? save.notes.find(n => n.id === ref) : undefined;
    const src = note ? note.src : String(ref), low = note?.low ?? false;
    const said = src.startsWith('line:') ? save.said.find(s => s.key === src.slice(5)) : undefined;
    const out: Carried = { src, live: [], dim: [], dead: [] }, dead = said && plea && !this.favours(plea.slip, plea.verdict, said.who) ? [] : said?.dead ?? [];
    for (const f of this.factsAt(src)) {
      if (f.low && !low) out.dim.push(f.fact); else if (dead.includes(f.fact)) out.dead.push(f.fact); else out.live.push(f.fact);
    }
    out.dim = out.dim.filter(f => !out.live.includes(f));
    return out;
  }

  /** The player may use this: one of their notes, or a line that was said. */
  knownRef(save: Save, ref: Ref): boolean {
    return typeof ref === 'number' ? save.notes.some(n => n.id === ref) : ref.startsWith('line:') && save.said.some(s => `line:${s.key}` === ref);
  }

  /** Who says a line: the first person (or claimant) named in its key. */
  speaker(key: Key): PersonId | undefined {
    const parts = key.split('.'), slip = this.slips.get(parts.slice(0, 2).join('.'));
    return slip?.claim.who ?? parts.find(p => this.people.has(p));
  }

  /** Whether a verdict on this slip is right, grounds or not. */
  right(d: SlipDef, v: Verdict): boolean { return !!d.claim.open || d[v].length > 0; }

  /** Things a case puts on the desk when it begins. */
  firstThings(c: Case): ThingId[] { return c.things.map(thingOf).filter(x => !x.later && !this.heldBy.has(x.id)).map(x => x.id); }

  topicKeys(s: Source, h: Hint): { id: string; topic: Key; steps: Key } {
    return { id: `${s.id}.${h.id}`, topic: `${s.id}.topic.${h.id}`, steps: `${s.id}.hint.${h.id}` };
  }
}
