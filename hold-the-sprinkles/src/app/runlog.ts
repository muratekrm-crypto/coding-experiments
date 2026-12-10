// The local run log: when each purchase, certificate and finished zone happened,
// when each session began, and the shift's totals once a minute of play. It is
// kept with the save, read by nobody but the player, and exported as a CSV file
// a playtester can send back. Nothing is transmitted anywhere.
//
// Times are the shift's own clock (ticks), so the log lines up with the Time
// Clock and the balance reports; a session line also carries the wall-clock
// date it started, which is the only wall-clock time in the file.

import { G_COUNT, G_OTHER, groupOf, type Sim, type SimEvent } from '../sim/state.ts';

export type LogKind = 'session' | 'buy' | 'cert' | 'zone' | 'away' | 'total';

export interface LogEntry {
  /** Shift tick. */
  t: number;
  k: LogKind;
  /** Item id, zone number or date, by kind. */
  d: string;
  /**
   * buy: level, price (mc). cert: price (mc), 1 when on credit. zone: bonus (mc).
   * away (d: how it ended): ticks gone, ticks credited, removed by ants, bots and
   * posts, earned (mc) by the same, credit paid off (mc), tiles finished.
   * total: remaining, money, earned, then removal and value (mc) by source group.
   */
  n: number[];
}

/** A total line is written every this many ticks of play (one minute). */
export const TOTAL_EVERY = 3600;
/** The log never grows past this many lines (a whole shift needs about a tenth of it). */
export const LOG_CAP = 20_000;
const KINDS: ReadonlySet<string> = new Set<LogKind>(['session', 'buy', 'cert', 'zone', 'away', 'total']);

export class RunLog {
  readonly entries: LogEntry[] = [];
  private nextTotal = TOTAL_EVERY;

  /** Read a log written by toJSON(). Anything malformed is dropped line by line, never thrown. */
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
      log.entries.push({ t, k: k as LogKind, d, n: n as number[] });
      if (log.entries.length >= LOG_CAP) break;
    }
    return log;
  }

  /** Compact JSON: one array per line. */
  toJSON(): string {
    return JSON.stringify(this.entries.map((e) => [e.t, e.k, e.d, ...e.n]));
  }

  private add(e: LogEntry): void {
    if (this.entries.length < LOG_CAP) this.entries.push(e);
  }

  /** A session begins (the game was opened on this slot). */
  session(sim: Sim, date: Date): void {
    this.add({ t: sim.s.tick, k: 'session', d: date.toISOString(), n: [] });
  }

  event(ev: SimEvent, sim: Sim): void {
    const t = sim.s.tick;
    switch (ev.t) {
      case 'buy':
        this.add({ t, k: 'buy', d: ev.item, n: [ev.level, ev.mc] });
        break;
      case 'cert':
        this.add({ t, k: 'cert', d: String(ev.zone), n: [ev.mc, ev.credit ? 1 : 0] });
        break;
      case 'zoneDone':
        this.add({ t, k: 'zone', d: String(ev.zone), n: [ev.bonus] });
        break;
      case 'away':
        this.add({ t, k: 'away', d: ev.end, n: [ev.asked, ev.ticks, ...ev.removed, ...ev.mc, ev.repaid, ev.tiles] });
        break;
      default:
        break;
    }
  }

  /** Once a frame: a total line once each minute of play has passed (stamped with the tick it was read at). */
  frame(sim: Sim): void {
    const s = sim.s;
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
   * The log as CSV: one row per line, shift time in seconds and as h:mm:ss.
   * Total rows also carry sprinkles a second since the total before, for the
   * player's tweezers, their other tools and the crew together (small moments,
   * which count for nobody, are left out).
   */
  csv(): string {
    const head = 'seconds,shift_time,event,what,level,price_usd,on_credit,bonus_usd,remaining,money_usd,earned_usd,per_s_tweezers,per_s_tools,per_s_crew';
    const rows = [head];
    let prev: LogEntry | null = null;
    const usd = (mc: number): string => (Math.floor(mc / 1000) / 100).toFixed(2);
    for (const e of this.entries) {
      const secs = Math.floor(e.t / 60);
      const clock = `${Math.floor(secs / 3600)}:${String(Math.floor(secs / 60) % 60).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`;
      const c: string[] = [String(secs), clock, e.k, csvText(e.d), '', '', '', '', '', '', '', '', '', ''];
      if (e.k === 'buy') {
        c[4] = String(e.n[0]);
        c[5] = usd(e.n[1]);
      } else if (e.k === 'cert') {
        c[5] = usd(e.n[0]);
        c[6] = e.n[1] ? 'yes' : 'no';
      } else if (e.k === 'zone') {
        c[7] = usd(e.n[0]);
      } else if (e.k === 'total') {
        c[8] = String(e.n[0]);
        c[9] = usd(e.n[1]);
        c[10] = usd(e.n[2]);
        if (prev) {
          const dt = (e.t - prev.t) / 60;
          const per = (g0: number, g1: number): string => {
            let d = 0;
            for (let g = g0; g < g1; g++) d += e.n[3 + g] - prev!.n[3 + g];
            return dt > 0 ? (d / dt).toFixed(2) : '';
          };
          c[11] = per(0, 1);
          c[12] = per(1, 2);
          c[13] = per(2, G_OTHER);
        }
        prev = e;
      }
      rows.push(c.join(','));
    }
    return rows.join('\n') + '\n';
  }
}

function csvText(s: string): string {
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
