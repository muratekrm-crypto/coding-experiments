/** The save as data: a new one, an old one brought up to date, a strange one checked. Nothing in here throws. */
import type { Index } from './book.ts';
import type { Save } from './types.ts';

export const VERSION = 1;
type Old = Record<string, unknown>;
/** MIGRATIONS[0] turns a save of version 1 into one of version 2, and so on. Never change an old entry; add one and raise VERSION. */
export const MIGRATIONS: ((old: Old) => Old)[] = [];

export function newSave(ix: Index): Save {
  return {
    v: VERSION, book: ix.book.id, day: ix.days[0]?.n ?? 1, clock: '8:00', over: false,
    now: null, guests: [], done: [], due: [], begun: [], came: [], wrongs: [], sent: [],
    flags: {}, people: {}, things: {}, slips: {}, hands: {}, said: [], notes: [], tried: [],
    asked: {}, turns: {}, queries: {}, hints: {}, fired: [], register: {}, given: {}, signed: {}, unplayed: [],
  };
}

export function migrate(raw: Old, list = MIGRATIONS, to = VERSION): Old | null {
  let s = raw;
  for (let v = Number(s.v); v !== to; v++) {
    const step = list[v - 1];
    if (!step || v > to) return null;
    s = { ...step(s), v: v + 1 };
  }
  return s;
}

// A few checks that can be put together to describe the shape of a save.
type Check = (v: unknown) => boolean;
const is = (type: string): Check => v => typeof v === type;
const str = is('string'), bool = is('boolean'), num: Check = v => Number.isFinite(v), id: Check = v => Number.isInteger(v) && (v as number) >= 0;
const isObj = (v: unknown): v is Old => typeof v === 'object' && v !== null && !Array.isArray(v);
const opt = (c: Check): Check => v => v === undefined || c(v), or = (...cs: Check[]): Check => v => cs.some(c => c(v)), nil: Check = v => v === null;
const one = (...vals: string[]): Check => v => vals.includes(v as string);
const list = (c: Check): Check => v => Array.isArray(v) && v.every(c), map = (c: Check): Check => v => isObj(v) && Object.values(v).every(c);
const obj = (shape: Record<string, Check>): Check => v => isObj(v) && Object.entries(shape).every(([k, c]) => c(v[k]));
const ref = or(id, str), slot = or(nil, ref), two = (c: Check): Check => v => Array.isArray(v) && v.length === 2 && v.every(c), names = list(str), counts = map(id);

const SHAPE: Record<keyof Save, Check> = {
  v: num, book: str, day: num, clock: str, over: bool, now: or(nil, str), guests: names, done: names, due: names, begun: names, came: names, wrongs: names, sent: names,
  flags: map(or(str, num, bool)),
  people: map(obj({ at: one('hatch', 'bench', 'door', 'window', 'away'), mood: str, knows: names })),
  things: map(obj({ at: one('desk', 'shelf', 'out'), with: opt(str), open: names, seen: names, flags: names })),
  slips: map(obj({ id: str, state: one('open', 'filed', 'stands', 'closed'), frames: two(slot), verdict: opt(one('released', 'refused')), as: opt(str), used: opt(names), due: opt(bool), was: opt(str), drawer: opt(str), remark: opt(str) })),
  hands: map(obj({ at: map(str), state: one('open', 'good', 'wrong') })),
  said: list(obj({ id, key: str, who: str, day: num, case: opt(str), spoiled: bool, dead: opt(names), by: opt(str) })),
  notes: list(obj({ id, src: str, low: bool, day: num, spoiled: bool, shown: names, word: opt(str), by: opt(str) })),
  tried: names, asked: counts, turns: counts, queries: counts, hints: counts, fired: names,
  register: map(obj({ value: str, state: one('noted', 'pending', 'filed'), remark: str, pair: or(nil, two(ref)), used: opt(names) })),
  given: map(str), signed: map(str), unplayed: list(or(obj({ ev: one('line'), who: str, key: str, id }), v => isObj(v) && str(v.ev) && v.ev !== 'line')),
};

/** Anything → a save that the engine can go on with, or null. Things and people that are no longer in the book are left out. */
export function readSave(ix: Index, raw: unknown): Save | null {
  try {
    const data: unknown = JSON.parse(typeof raw === 'string' ? raw : JSON.stringify(raw));
    const now = isObj(data) ? migrate(data) : null;
    if (!now || !obj(SHAPE)(now) || now.book !== ix.book.id) return null;
    const s = now as unknown as Save;
    if (!ix.days.some(d => d.n === s.day)) return null;
    const keep = <T>(m: Record<string, T>, ok: (k: string, v: T) => boolean): Record<string, T> => Object.fromEntries(Object.entries(m).filter(([k, v]) => ok(k, v)));
    const item = (i: string): boolean => ix.scenes.has(i) || ix.news.has(i) || (i.startsWith('case:') && ix.cases.has(i.slice(5))) || (i.startsWith('late:') && !!s.slips[i.slice(5)]);
    s.people = keep(s.people, k => ix.people.has(k));
    s.things = keep(s.things, k => ix.things.has(k));
    s.slips = keep(s.slips, (k, v) => ix.slips.has(k) && v.id === k);
    s.came = s.came.filter(x => ix.slips.has(x));
    s.begun = s.begun.filter(x => ix.cases.has(x));
    s.hands = keep(s.hands, k => !!ix.cases.get(k)?.hand);
    s.register = keep(s.register, k => ix.finds.has(k.slice(0, k.lastIndexOf('.'))));
    s.due = s.due.filter(item);
    if (s.now !== null && !item(s.now)) s.now = null;
    s.guests = s.guests.filter(x => ix.people.has(x));
    return s;
  } catch { return null; }
}
