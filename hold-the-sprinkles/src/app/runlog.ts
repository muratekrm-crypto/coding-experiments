// The local run log: when each purchase, unlock, certificate, finished zone and
// milestone happened, when each session began, the shift's end (Last Call, the
// last sprinkle, the bell), and the shift's totals once a minute of play, from
// which the export gives each minute's rates by source as the Time Clock shows
// them. It is kept with the save, read by nobody but the player, and exported
// as a CSV file a playtester can send back. Nothing is transmitted anywhere.
//
// Times are the shift's own clock (ticks), so the log lines up with the Time
// Clock and the balance reports; a session line also carries the wall-clock
// date it started, which is the only wall-clock time in the file.
//
// An unlock is a system becoming available to the player: a page of the
// Employee Handbook being issued (the brief: the handbook "unlocks its pages as
// systems appear"; content/handbook.ts names what issues each one: a tool or a
// crew bought, a system bought, the first star, the first find, a zone with
// popping candy certified, a small moment's first time), and the Staff Party
// Fund opening, the one system without a page.

import { CATALOG, findItem } from '../content/catalog.ts';
import { HANDBOOK, type HandbookPage } from '../content/handbook.ts';
import type { StatKey } from '../content/stats.ts';
import { MILESTONES, type MilestoneDef } from '../content/milestones.ts';
import { CREW_SRC } from '../sim/away.ts';
import { G_COUNT, groupOf, type Sim, type SimEvent, type SimEventType } from '../sim/state.ts';
import { WHO_GROUPS, type Who } from '../ui/clockdata.ts';
import { pageIssued } from '../ui/handbookdata.ts';

export type LogKind = 'session' | 'buy' | 'unlock' | 'cert' | 'zone' | 'milestone' | 'end' | 'away' | 'total';

export interface LogEntry {
  /** Shift tick. */
  t: number;
  k: LogKind;
  /**
   * session: the date it began. buy: the item. unlock: the handbook page's id (or 'fund'). cert, zone: the zone.
   * milestone: what it was ("1000 removed", "10% removed", "1000 left"). end: 'lastCall', 'cleared' or 'ending'.
   * away: how it ended.
   */
  d: string;
  /**
   * buy: level, price (mc). cert: price (mc), 1 when on credit. zone: bonus (mc). milestone: stars.
   * end: lastCall, sprinkles left; ending, the review's stars.
   * away (d: how it ended): ticks gone, ticks credited, removed by each crew source
   * (sim/away.ts CREW_SRC: ants, bots, posts, flies on the flag), earned (mc) by the
   * same, credit paid off (mc), tiles finished.
   * total: remaining, money, earned, then removal and value (mc) by source group.
   */
  n: number[];
}

/** A total line is written every this many ticks of play (one minute). */
export const TOTAL_EVERY = 3600;
/**
 * The log never grows past this many lines: about three whole shifts of the reference player's. It is the one part of a save
 * that grows with the time played and is not compressed: at 20,000 lines, its cap until job M7-12, it alone could pass the megabyte the
 * brief allows a save (tests/budgets/save-size.test.ts). A full log makes room by joining minutes, not by stopping (thin()).
 */
export const LOG_CAP = 2400;
/** The minutes that a full log leaves as they are: the last hour's. */
const KEPT_MINUTES = 60;
/** Pages are looked at again at least this often (ticks), in case one was issued by something no event names. */
const CHECK_EVERY = 60;
const KINDS: ReadonlySet<string> = new Set<LogKind>(['session', 'buy', 'unlock', 'cert', 'zone', 'milestone', 'end', 'away', 'total']);
/** Which of the conditions that issue a handbook page (PageOpens) an event can meet; 'all' for any of them. */
type Opens = 'stat' | 'cert' | 'star' | 'find' | 'moment' | 'all';
/**
 * The events after which a handbook page may have been issued, and by what: the pages it could issue are looked at
 * then, so an unlock is stamped with its own tick and follows the line of what made it, even when several land in
 * one tick (the commands of a tick are all applied before its events are read, so the state is the tick's end). A
 * purchase looks only at the pages its own stat issues (below).
 */
const ISSUING: Partial<Record<SimEventType, Opens>> = {
  perk: 'stat',
  cert: 'cert',
  stars: 'star',
  findUncovered: 'find',
  find: 'find',
  drip: 'moment',
  flyShooed: 'moment',
  rushServed: 'moment',
  away: 'all',
};

/** Can a page be issued by something of this kind (and, for a purchase, this stat)? */
function issuedBy(page: HandbookPage, kind: Opens, stat: StatKey | null): boolean {
  if (kind === 'all') return true;
  for (let i = 0; i < page.opens.length; i++) {
    const o = page.opens[i];
    if ('stat' in o ? kind === 'stat' && (stat === null || o.stat === stat) : 'cert' in o ? kind === 'cert' : 'star' in o ? kind === 'star' : 'find' in o ? kind === 'find' : 'moment' in o && kind === 'moment') return true;
  }
  return false;
}

/** The Time Clock's rows, in its order: the player, each crew type, and the rest. */
export const LOG_WHO: readonly Who[] = ['you', 'ants', 'bots', 'posts', 'flies', 'other'];

/** Each source group's row in LOG_WHO. */
const WHO_OF_GROUP: readonly number[] = Array.from({ length: G_COUNT }, (_, g) => LOG_WHO.findIndex((w) => WHO_GROUPS[w].includes(g)));

/** A milestone as the log names it. */
export function milestoneText(def: MilestoneDef): string {
  if (def.kind === 'ladder') return `${def.n} removed`;
  if (def.kind === 'share') return `${Math.round(def.n * 1000) / 10}% removed`;
  return `${def.n} left`;
}

/**
 * A stretch of the shift with its rates: a minute of play (a total line, less any time away within it) or an
 * absence's credit (an away line). What each of the Time Clock's rows removed and earned in it.
 */
export interface MinuteRates {
  k: 'total' | 'away';
  /** The line's place in the log, and its tick. */
  i: number;
  t: number;
  /**
   * Ticks it covers. A total line: since the total line before (since the shift began, for the first), less the
   * ticks credited to absences in between. An away line: the ticks credited.
   */
  span: number;
  /** Sprinkles removed and value earned (mc) in the span, by LOG_WHO. */
  removed: number[];
  mc: number[];
}

export class RunLog {
  readonly entries: LogEntry[] = [];
  private nextTotal = TOTAL_EVERY;
  /** Which handbook pages the log has seen issued (set from the state when the first session begins). */
  private issued: Uint8Array | null = null;
  private fundSeen = false;
  private nextCheck = 0;

  /** Read a log written by toJSON(). Anything malformed, or of a kind this build does not know, is dropped line by line, never thrown. */
  static parse(text: string | undefined, tick: number): RunLog {
    const log = new RunLog();
    log.nextTotal = (Math.floor(tick / TOTAL_EVERY) + 1) * TOTAL_EVERY;
    if (!text) return log;
    let raw: unknown;
    try {
      raw = JSON.parse(text);
    } catch {
      return log;
    }
    if (!Array.isArray(raw)) return log;
    for (const row of raw) {
      if (!Array.isArray(row) || row.length < 3) continue;
      const [t, k, d, ...n] = row as unknown[];
      if (typeof t !== 'number' || !Number.isFinite(t) || typeof d !== 'string') continue;
      if (typeof k !== 'string' || !KINDS.has(k)) continue;
      if (!n.every((x) => typeof x === 'number' && Number.isFinite(x))) continue;
      log.add({ t, k: k as LogKind, d, n: n as number[] });
    }
    return log;
  }

  /** The lines written out so far, and how many: a line never changes once it is in the log (and thin() starts again). */
  private text = '';
  private written = 0;

  /**
   * Compact JSON: one array per line. A save asks for it every half minute, so only the lines added since the last time
   * are made into text (job M7-10: the whole log again would cost each save a little more than the one before).
   */
  toJSON(): string {
    for (; this.written < this.entries.length; this.written++) {
      const e = this.entries[this.written];
      this.text += (this.written > 0 ? ',' : '') + JSON.stringify([e.t, e.k, e.d, ...e.n]);
    }
    return `[${this.text}]`;
  }

  private add(e: LogEntry): void {
    if (this.entries.length >= LOG_CAP) this.thin();
    if (this.entries.length < LOG_CAP) this.entries.push(e);
  }

  /**
   * Room in a full log: every other total line but the last hour's goes, the oldest first. A total line holds the shift's
   * counters as they stood, so the line after one that went covers its minutes with its own (minutes(): its span is as much longer),
   * and nothing is missing from the sums. Purchases, certificates and the rest all stay.
   */
  private thin(): void {
    const all = this.entries;
    let left = -KEPT_MINUTES;
    for (const e of all) if (e.k === 'total') left++;
    let to = 0;
    let odd = false;
    for (const e of all) {
      if (e.k === 'total' && left-- > 0) {
        odd = !odd;
        if (odd) continue;
      }
      all[to++] = e;
    }
    all.length = to;
    this.text = '';
    this.written = 0;
  }

  /**
   * A session begins (the game was opened on this slot). The first one also notes what the shift has already
   * unlocked, so that only what is unlocked from now on is written (a log from an older build has no unlock lines,
   * and the times of those it missed are not known).
   */
  session(sim: Sim, date: Date): void {
    this.add({ t: sim.s.tick, k: 'session', d: date.toISOString(), n: [] });
    if (this.issued === null) {
      this.issued = new Uint8Array(HANDBOOK.length);
      for (let i = 0; i < HANDBOOK.length; i++) this.issued[i] = pageIssued(sim, HANDBOOK[i]) ? 1 : 0;
      this.fundSeen = sim.s.fundAt >= 0;
    }
    this.nextCheck = sim.s.tick + CHECK_EVERY;
  }

  event(ev: SimEvent, sim: Sim): void {
    const t = sim.s.tick;
    switch (ev.t) {
      case 'buy': {
        this.add({ t, k: 'buy', d: ev.item, n: [ev.level, ev.mc] });
        const stat = CATALOG[findItem(ev.item)]?.stat;
        if (stat) this.unlocks(sim, 'stat', stat);
        break;
      }
      case 'cert':
        this.add({ t, k: 'cert', d: String(ev.zone), n: [ev.mc, ev.credit ? 1 : 0] });
        break;
      case 'zoneDone':
        this.add({ t, k: 'zone', d: String(ev.zone), n: [ev.bonus] });
        break;
      case 'milestone': {
        const def = MILESTONES[ev.index];
        if (def) this.add({ t, k: 'milestone', d: milestoneText(def), n: [ev.stars] });
        break;
      }
      case 'fundOpen':
        if (!this.fundSeen) {
          this.fundSeen = true;
          this.add({ t, k: 'unlock', d: 'fund', n: [] });
        }
        break;
      case 'lastCall':
        this.add({ t, k: 'end', d: 'lastCall', n: [ev.left] });
        break;
      case 'cleared':
        this.add({ t, k: 'end', d: 'cleared', n: [] });
        break;
      case 'ending':
        this.add({ t, k: 'end', d: 'ending', n: [ev.review] });
        break;
      case 'away':
        this.add({ t, k: 'away', d: ev.end, n: [ev.asked, ev.ticks, ...ev.removed, ...ev.mc, ev.repaid, ev.tiles] });
        break;
      default:
        break;
    }
    const by = ISSUING[ev.t];
    if (by) this.unlocks(sim, by, null);
  }

  /** Write a line for each handbook page issued since the log last looked, of those something of `kind` can issue. */
  private unlocks(sim: Sim, kind: Opens, stat: StatKey | null): void {
    const seen = this.issued;
    if (seen === null) return;
    if (kind === 'all') this.nextCheck = sim.s.tick + CHECK_EVERY;
    for (let i = 0; i < HANDBOOK.length; i++) {
      if (seen[i] === 1 || !issuedBy(HANDBOOK[i], kind, stat) || !pageIssued(sim, HANDBOOK[i])) continue;
      seen[i] = 1;
      this.add({ t: sim.s.tick, k: 'unlock', d: HANDBOOK[i].id, n: [] });
    }
  }

  /** Once a frame: a total line once each minute of play has passed (stamped with the tick it was read at). */
  frame(sim: Sim): void {
    const s = sim.s;
    if (s.tick >= this.nextCheck) this.unlocks(sim, 'all', null);
    if (s.tick < this.nextTotal) return;
    const rem = new Array<number>(G_COUNT).fill(0);
    const val = new Array<number>(G_COUNT).fill(0);
    for (let src = 0; src < s.removedBy.length; src++) {
      rem[groupOf(src)] += s.removedBy[src];
      val[groupOf(src)] += s.valueBy[src];
    }
    this.add({ t: s.tick, k: 'total', d: '', n: [s.remaining, s.money, s.earned, ...rem, ...val] });
    this.nextTotal = (Math.floor(s.tick / TOTAL_EVERY) + 1) * TOTAL_EVERY;
  }

  /**
   * Each total line's minute and each absence, in the log's order. A minute holds what each of the Time Clock's
   * rows removed and earned since the total line before (the first, since the shift began: every counter starts
   * at nought on tick 0), less what absences in between were credited with, over the ticks of play alone; an
   * absence holds its own credit over the ticks credited (sim/away.ts moves the shift clock on by them and adds
   * the crew's work to the counters at once). The minutes and the absences up to the last total line add up to
   * its counters, row by row.
   */
  minutes(): MinuteRates[] {
    const out: MinuteRates[] = [];
    let prev: LogEntry | null = null;
    // what absences since the last total line were credited with, by LOG_WHO, and their ticks
    const awayRem = new Array<number>(LOG_WHO.length).fill(0);
    const awayMc = new Array<number>(LOG_WHO.length).fill(0);
    let awayTicks = 0;
    for (let i = 0; i < this.entries.length; i++) {
      const e = this.entries[i];
      if (e.k === 'away') {
        const a = awayCredit(e);
        if (!a) continue;
        for (let w = 0; w < LOG_WHO.length; w++) {
          awayRem[w] += a.removed[w];
          awayMc[w] += a.mc[w];
        }
        awayTicks += a.span;
        out.push({ k: 'away', i, t: e.t, ...a });
        continue;
      }
      if (e.k !== 'total') continue;
      const removed: number[] = [];
      const mc: number[] = [];
      for (let w = 0; w < LOG_WHO.length; w++) {
        let r = 0;
        let m = 0;
        for (const g of WHO_GROUPS[LOG_WHO[w]]) {
          r += (e.n[3 + g] ?? 0) - (prev ? (prev.n[3 + g] ?? 0) : 0);
          m += (e.n[3 + G_COUNT + g] ?? 0) - (prev ? (prev.n[3 + G_COUNT + g] ?? 0) : 0);
        }
        removed.push(r - awayRem[w]);
        mc.push(m - awayMc[w]);
      }
      out.push({ k: 'total', i, t: e.t, span: Math.max(0, e.t - (prev ? prev.t : 0) - awayTicks), removed, mc });
      prev = e;
      awayRem.fill(0);
      awayMc.fill(0);
      awayTicks = 0;
    }
    return out;
  }

  /**
   * The log as CSV, a header line naming each column first: one row per line, shift time in seconds and as
   * h:mm:ss. A minute's row ("total") also carries the rates of the minute it closes, as the Time Clock gives
   * them: sprinkles a second and dollars a minute for the player, each crew type and the rest, and all together,
   * over `span_s` seconds (the time played since the minute row before); an away row carries the rates of what
   * its absence was credited with, over the time credited (minutes()).
   */
  csv(): string {
    const rateHead = [...LOG_WHO, 'all'].map((w) => `${w}_sprinkles_per_s`).concat([...LOG_WHO, 'all'].map((w) => `${w}_usd_per_min`));
    const head = ['seconds', 'shift_time', 'event', 'what', 'level', 'price_usd', 'on_credit', 'bonus_usd', 'stars', 'remaining', 'money_usd', 'earned_usd', 'span_s', ...rateHead];
    const RATES = 13;
    const rows = [head.join(',')];
    const usd = (mc: number): string => (Math.floor(mc / 1000) / 100).toFixed(2);
    const rates = new Map(this.minutes().map((r) => [r.i, r]));
    for (let i = 0; i < this.entries.length; i++) {
      const e = this.entries[i];
      const secs = Math.floor(e.t / 60);
      const clock = `${Math.floor(secs / 3600)}:${String(Math.floor(secs / 60) % 60).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`;
      const c: string[] = new Array<string>(head.length).fill('');
      c[0] = String(secs);
      c[1] = clock;
      c[2] = e.k;
      c[3] = csvText(e.d);
      if (e.k === 'buy') {
        c[4] = String(e.n[0]);
        c[5] = usd(e.n[1]);
      } else if (e.k === 'cert') {
        c[5] = usd(e.n[0]);
        c[6] = e.n[1] ? 'yes' : 'no';
      } else if (e.k === 'zone') {
        c[7] = usd(e.n[0]);
      } else if (e.k === 'milestone') {
        c[8] = String(e.n[0]);
      } else if (e.k === 'end' && e.d === 'lastCall') {
        c[9] = String(e.n[0]);
      } else if (e.k === 'away') {
        c[12] = (e.n[1] / 60).toFixed(1);
      } else if (e.k === 'total') {
        c[9] = String(e.n[0]);
        c[10] = usd(e.n[1]);
        c[11] = usd(e.n[2]);
      }
      const r = rates.get(i);
      if (r) {
        c[12] = (r.span / 60).toFixed(1);
        if (r.span > 0) {
          const secsIn = r.span / 60;
          let all = 0;
          let allMc = 0;
          for (let w = 0; w < LOG_WHO.length; w++) {
            all += r.removed[w];
            allMc += r.mc[w];
            c[RATES + w] = (r.removed[w] / secsIn).toFixed(2);
            c[RATES + LOG_WHO.length + 1 + w] = (r.mc[w] / 100_000 / (secsIn / 60)).toFixed(2);
          }
          c[RATES + LOG_WHO.length] = (all / secsIn).toFixed(2);
          c[RATES + 2 * LOG_WHO.length + 1] = (allMc / 100_000 / (secsIn / 60)).toFixed(2);
        }
      }
      rows.push(c.join(','));
    }
    return rows.join('\n') + '\n';
  }
}

/**
 * An away line's credit by LOG_WHO, and the ticks credited. Its numbers are the ticks gone and credited, then
 * removed and earned by each crew source in CREW_SRC's order (an older build may have written fewer of them),
 * then the credit paid off and the tiles finished; each source goes to the row its group belongs to.
 */
function awayCredit(e: LogEntry): { span: number; removed: number[]; mc: number[] } | null {
  const k = (e.n.length - 4) / 2;
  if (!Number.isInteger(k) || k < 1 || k > CREW_SRC.length) return null;
  const removed = new Array<number>(LOG_WHO.length).fill(0);
  const mc = new Array<number>(LOG_WHO.length).fill(0);
  for (let j = 0; j < k; j++) {
    const w = WHO_OF_GROUP[groupOf(CREW_SRC[j])];
    removed[w] += e.n[2 + j];
    mc[w] += e.n[2 + k + j];
  }
  return { span: Math.max(0, e.n[1]), removed, mc };
}

function csvText(s: string): string {
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
