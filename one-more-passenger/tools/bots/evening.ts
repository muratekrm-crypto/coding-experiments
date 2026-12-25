import { ACT1 } from '../../src/core/data/act1.ts';
import { ACT2 } from '../../src/core/data/act2.ts';
import { ACT3 } from '../../src/core/data/act3.ts';
import { ACT4 } from '../../src/core/data/act4.ts';
import type { Run } from './run.ts';
import { median } from './summary.ts';

// `report.mjs --all`: the whole evening of each player, from the new save to the million, and where in it nothing happens.

/** One thing that the player has not had before, one purchase, or one stamp. Seconds of play since the new save. */
export interface Moment {
  at: number;
  what: 'news' | 'buy' | 'stamp';
  id: string;
  /** The most people aboard so far. */
  people: number;
}

/** So many minutes are the most without anything new, and without a purchase. */
export const LIMITS: Readonly<Record<string, readonly [news: number, buy: number]>> = { careless: [8, 6] };
const USUAL = [5, 3] as const;
/** From here on there is no garage any more: that is the ending, not a gap. */
const END = 999_000;

const LEGS = [ACT1, ACT2, ACT3, ACT4].flatMap(({ milestones }, i) => milestones.map(({ id, at }) => ({ id, at, act: i + 1 })));
const ROMAN = ['', 'I', 'II', 'III', 'IV'];

export interface Gap {
  seed: number;
  from: number;
  to: number;
  people: number;
  then: number;
  before: string;
  after: string;
}

/** One game: its acts put together again. */
export interface Evening {
  seed: number;
  done: boolean;
  seconds: number;
  acts: number[];
  best: number;
  moments: Moment[];
  /** Hooks with something on them, as each door opened. */
  shelf: { at: number; act: number; filled: number }[];
  /** The last time that there were more aboard than ever. */
  lastRecord: number;
}

/** `act`: the last one that was to be played. */
export function eveningsOf(runs: readonly Run[], act = 4): Evening[] {
  return [...new Set(runs.map((r) => r.seed))].sort((a, b) => a - b).map((seed) => {
    const acts = runs.filter((r) => r.seed === seed).sort((a, b) => a.act - b.act);
    const e: Evening = { seed, done: acts.at(-1)!.act === act && acts.at(-1)!.done, seconds: 0, acts: [], best: acts.at(-1)!.best, moments: [], shelf: [], lastRecord: 0 };
    for (const r of acts) {
      e.moments.push(...r.moments.map((m) => ({ ...m, at: m.at + e.seconds })));
      e.shelf.push(...r.trips.map((t) => ({ at: e.seconds + t.from, act: r.act, filled: t.hooks })));
      if (r.records.length > 0) e.lastRecord = e.seconds + r.records.at(-1)!.at;
      e.seconds += r.seconds;
      e.acts[r.act - 1] = r.seconds;
    }
    return e;
  });
}

export function gapsOf(e: Evening, what: Moment['what']): Gap[] {
  const list = e.moments.filter((m) => m.what === what && (what !== 'buy' || m.people < END));
  const over = e.moments.find((m) => m.people >= END)?.at ?? e.seconds;
  const end = what === 'buy' ? over : e.seconds;
  const all: Moment[] = [{ at: 0, what, id: 'new save', people: 0 }, ...list, { at: Math.max(end, list.at(-1)?.at ?? 0), what, id: e.done ? 'the end' : 'gave up', people: e.best }];
  return all.slice(1).map((m, i) => ({ seed: e.seed, from: all[i]!.at, to: m.at, people: all[i]!.people, then: m.people, before: all[i]!.id, after: m.id }));
}

const long = (g: Gap): number => (g.to - g.from) / 60;
const time = (s: number): string => `${Math.floor(s / 3600)}:${String(Math.floor((s / 60) % 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const span = (minutes: number): string => (Number.isFinite(minutes) ? `${Math.floor(minutes)}:${String(Math.floor((minutes % 1) * 60)).padStart(2, '0')}` : '-');
const heads = (n: number): string => n.toLocaleString('en-US');
const mean = (l: readonly number[]): number => l.reduce((a, b) => a + b, 0) / Math.max(1, l.length);

function table(rows: readonly (readonly string[])[], left = 1): string {
  const wide = rows[0]!.map((_, i) => Math.max(...rows.map((r) => (r[i] ?? '').length)));
  return rows.map((r) => r.map((x, i) => (i < left ? x.padEnd(wide[i]!) : x.padStart(wide[i]!))).join('  ').trimEnd()).join('\n');
}

/** For evenings that begin with a later act: whoever was aboard before. */
const start = (e: Evening): number => (e.shelf[0]!.act === 1 ? 0 : LEGS.findLast((l) => l.act < e.shelf[0]!.act)!.at);
const legOf = (people: number): number => LEGS.findIndex((l) => l.at > people);

/** All players side by side. */
export function evenings(list: readonly { bot: string; its: readonly Evening[] }[]): string {
  const rows: [string, (its: readonly Evening[], limits: readonly [number, number]) => string][] = [
    ['got to the million', (its) => `${its.filter((e) => e.done).length}/${its.length}`],
    ['  or as far as', (its) => (its.every((e) => e.done) ? '-' : heads(Math.min(...its.map((e) => e.best))))],
    ['time to the end', (its) => time(median(its.map((e) => e.seconds)))],
    ['  fastest', (its) => time(Math.min(...its.map((e) => e.seconds)))],
    ['  slowest', (its) => time(Math.max(...its.map((e) => e.seconds)))],
    ...[1, 2, 3, 4].map((n): [string, (its: readonly Evening[]) => string] => [`  Act ${ROMAN[n]}`, (its) => span(median(its.flatMap((e) => (e.acts[n - 1] === undefined ? [] : [e.acts[n - 1]! / 60]))))]),
    ['nothing new for, median', (its) => span(median(its.map((e) => Math.max(...gapsOf(e, 'news').map(long)))))],
    ['  worst of all', (its) => span(Math.max(...its.map((e) => Math.max(...gapsOf(e, 'news').map(long)))))],
    ['  over the limit, a game', (its, [n]) => mean(its.map((e) => gapsOf(e, 'news').filter((g) => long(g) > n).length)).toFixed(1)],
    ['nothing bought for, median', (its) => span(median(its.map((e) => Math.max(...gapsOf(e, 'buy').map(long)))))],
    ['  worst of all', (its) => span(Math.max(...its.map((e) => Math.max(...gapsOf(e, 'buy').map(long)))))],
    ['  over the limit, a game', (its, [, n]) => mean(its.map((e) => gapsOf(e, 'buy').filter((g) => long(g) > n).length)).toFixed(1)],
    ['new things, purchases', (its) => `${Math.round(median(its.map((e) => e.moments.filter((m) => m.what === 'news').length)))}, ${Math.round(median(its.map((e) => e.moments.filter((m) => m.what === 'buy').length)))}`],
    ['stamps', (its) => String(Math.round(median(its.map((e) => e.moments.filter((m) => m.what === 'stamp').length))))],
    ['filled hooks, by act', (its) => [1, 2, 3, 4].map((n) => mean(its.flatMap((e) => e.shelf.filter((s) => s.act === n).map((s) => s.filled))).toFixed(1)).join(' ')],
    ['  doors with less than 3', (its) => [1, 2, 3, 4].map((n) => `${Math.round(100 * mean(its.flatMap((e) => e.shelf.filter((s) => s.act === n).map((s) => +(s.filled < 3)))))}%`).join(' ')],
    ['last record before the end', (its) => span(Math.max(...its.map((e) => (e.seconds - e.lastRecord) / 60)))],
  ];
  return table([['', ...list.map((l) => l.bot)], ...rows.map(([name, f]) => [name, ...list.map((l) => f(l.its, LIMITS[l.bot] ?? USUAL))])]);
}

const line = (g: Gap): string[] => {
  const leg = LEGS[Math.max(0, legOf(g.people))]!;
  return [span(long(g)), `${time(g.from)}-${time(g.to)}`, `Act ${ROMAN[leg.act]}`, g.people === g.then ? heads(g.people) : `${heads(g.people)} > ${heads(g.then)}`, `game ${g.seed}`, `after ${g.before}, before ${g.after}`];
};

/** One player: a game of usual length by five minutes, the longest gaps of all games, and how each stretch of road went. */
export function eveningOf(bot: string, its: readonly Evening[], most = 10): string {
  const limits = LIMITS[bot] ?? USUAL;
  const usual = [...its].sort((a, b) => a.seconds - b.seconds)[(its.length - 1) >> 1]!;
  const bins = Array.from({ length: Math.ceil(usual.seconds / 300) }, (_, i) => usual.moments.filter((m) => m.at >= i * 300 && m.at < (i + 1) * 300));
  let people = 0;
  const strip = bins.map((b, i) => {
    people = Math.max(people, ...b.map((m) => m.people));
    const names = (what: Moment['what']): string[] => b.filter((m) => m.what === what).map((m) => m.id);
    // What was both new and bought stands under new only.
    const news = names('news');
    const again = names('buy').filter((id) => !news.includes(`part ${id}`));
    return `${time(i * 300).slice(0, 4)}  ${heads(people).padStart(9)}  new: ${news.map((x) => x.replace('part ', '+').replace('milestone ', '* ')).join(', ') || '-----'}${again.length > 0 ? ` | again: ${again.join(', ')}` : ''}${names('stamp').length > 0 ? ` | ${names('stamp').length} stamps` : ''}`;
  });
  const worst = (what: Moment['what'], limit: number): string => {
    const all = its.flatMap((e) => gapsOf(e, what)).sort((a, b) => long(b) - long(a));
    const n = all.filter((g) => long(g) > limit).length;
    return `${n} over ${limit} min in ${its.length} games\n${table(all.slice(0, Math.max(5, Math.min(most, n))).map(line), 6)}`;
  };
  const legs = LEGS.map((leg, i) => {
    const from = LEGS[i - 1]?.at ?? 0;
    const on = its.filter((e) => leg.at > start(e)).map((e) => {
      const at = (n: number): number => (n <= start(e) ? 0 : (e.moments.find((m) => m.id.startsWith('milestone ') && m.people >= n)?.at ?? Number.NaN));
      const count = (what: Moment['what']): number => e.moments.filter((m) => m.what === what && m.at > at(from) && m.at <= at(leg.at)).length;
      const top = (what: Moment['what']): number => Math.max(0, ...gapsOf(e, what).filter((g) => g.from >= at(from) - 0.01 && g.from < at(leg.at)).map(long));
      return { minutes: (at(leg.at) - at(from)) / 60, news: count('news'), buys: count('buy'), stale: top('news'), dry: top('buy') };
    }).filter((x) => !Number.isNaN(x.minutes));
    if (on.length === 0) return null;
    const mark = (x: number, limit: number): string => `${span(x)}${x > limit ? ' !' : '  '}`;
    return [
      `${ROMAN[leg.act]}`, `to ${heads(leg.at)} ${leg.id}`, span(median(on.map((x) => x.minutes))), mean(on.map((x) => x.news)).toFixed(1), mean(on.map((x) => x.buys)).toFixed(1),
      span(median(on.map((x) => x.stale))), mark(Math.max(...on.map((x) => x.stale)), limits[0]), span(median(on.map((x) => x.dry))), mark(Math.max(...on.map((x) => x.dry)), limits[1]),
    ];
  }).filter((x) => x !== null);
  return [
    `===== ${bot} =====`,
    `Game ${usual.seed}, of usual length, by five minutes (+ part, * place on the road sign)\n${strip.join('\n')}`,
    `Longest without anything new: ${worst('news', limits[0])}`,
    `Longest without a purchase: ${worst('buy', limits[1])}`,
    `The road, all games: minutes, new things and purchases on each stretch, and the longest gaps that begin there\n${table([['', '', 'minutes', 'new', 'buys', 'no news', 'worst  ', 'no buy', 'worst  '], ...legs], 2)}`,
  ].join('\n\n');
}
