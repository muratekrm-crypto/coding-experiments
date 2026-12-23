// The brief's budgets (docs/SPEC.md, "Budgets (measure them; they are part of "done")"): the table's limits in one
// place, what each measurement found, and the table of figures at the end of `npm run verify`.
//
//   node tools/budgets.ts     prints the table from the last measurements; exit code 1 when a figure fails or is missing
//
// Each figure is taken by a test (tests/budgets/, and the browser tests tagged @budget) or by the balance matrix, which
// is far too long to play twice; whoever takes one hands it to record(), and holds it to the limit record() returns.
// The brief's three rules for timings are here too:
//   - "Take the median of several runs": record() takes the runs, and the figure is their median;
//   - "Read the Node figures as targets for a current laptop-class core: if your machine is clearly slower, time a
//     fixed loop once, record the factor and scale them": machine() below;
//   - "Count a browser-side timing as failed only when it misses by more than double, and record smaller misses in
//     docs/KNOWN_ISSUES.md": a browser timing's `fails` is twice its budget, and the table says MISS in between.
// The measurements are kept in artifacts/budgets/ (not in the repository), one small file each. In a whole
// `npm run verify` (which sets HTS_VERIFY_BEGAN) one from before that run is none.

import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { loadavg } from 'node:os';
import { fileURLToPath } from 'node:url';

const DIR = fileURLToPath(new URL('../artifacts/budgets/', import.meta.url));

/** 'node': timed in Node, scaled on a slower machine. 'browser': timed in the page. 'count': the same on every machine. */
type Kind = 'node' | 'browser' | 'count';

interface Budget {
  /** The requirement's row in docs/requirements.json. */
  req: string;
  what: string;
  most: number;
  unit: string;
  kind: Kind;
}

const MB = 1_000_000;

/** The brief's table, row by row (a row with several limits has a line for each). */
export const BUDGETS = {
  tick: { req: 'TECH-043', what: 'a tick, every crew type maxed and the fan firing', most: 1.5, unit: 'ms', kind: 'node' },
  playthrough: { req: 'TECH-044', what: 'one playthrough of the reference policy', most: 180, unit: 's', kind: 'node' },
  matrix: { req: 'TECH-045', what: 'the whole policy-by-seed matrix, all cores', most: 3600, unit: 's', kind: 'node' },
  away: { req: 'TECH-046', what: '30 minutes of time away', most: 250, unit: 'ms', kind: 'node' },
  calls: { req: 'TECH-047', what: 'draw calls in the densest view at High', most: 200, unit: '', kind: 'count' },
  triangles: { req: 'TECH-047', what: 'triangles in the densest view at High', most: 1_200_000, unit: '', kind: 'count' },
  instances: { req: 'TECH-047', what: 'live instances in the densest view at High', most: 150_000, unit: '', kind: 'count' },
  script: { req: 'TECH-048', what: 'script time a frame, late game at Low, 95th percentile', most: 8, unit: 'ms', kind: 'browser' },
  heap: { req: 'TECH-049', what: 'heap after the second 30 minutes over the first', most: 10, unit: '%', kind: 'count' },
  saveRun: { req: 'TECH-050', what: 'the largest save of a whole reference run', most: MB, unit: 'bytes', kind: 'count' },
  saveWorst: { req: 'TECH-050', what: 'the largest save of the worst shift built', most: MB, unit: 'bytes', kind: 'count' },
  autosaveNode: { req: 'TECH-051', what: "an autosave's longest stretch, every region changed", most: 8, unit: 'ms', kind: 'node' },
  autosave: { req: 'TECH-051', what: "an autosave's longest stretch, in the browser", most: 8, unit: 'ms', kind: 'browser' },
  bundle: { req: 'TECH-052', what: 'the JavaScript of the build after gzip', most: 1.5 * MB, unit: 'bytes', kind: 'count' },
  playable: { req: 'TECH-053', what: 'from opening the page to playing, on localhost', most: 3, unit: 's', kind: 'browser' },
} as const satisfies Record<string, Budget>;

export type BudgetId = keyof typeof BUDGETS;

export interface Measured {
  id: BudgetId;
  /** The median of the runs. */
  figure: number;
  runs: number[];
  /** The most the figure may be before the check fails, and why it is not the budget itself when it is not. */
  fails: number;
  factor: number;
  /** What else the figure's reader should know, a few words. */
  note: string;
  /** The machine's one-minute load average when it was taken: 1 for each core kept busy, this measurement's own included. */
  load: number;
  at: string;
}

export const median = (xs: readonly number[]): number => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];

// ---------------------------------------------------------------------------
// This machine

/**
 * The fixed loop's time, in milliseconds, on the machine the figures in docs/ were taken on (a cloud server's Xeon at 2.1
 * GHz, four cores, 2026-12-23): its usual quickest, beside other jobs. No laptop was at hand to time it on. A server's core at that clock is
 * no faster than a current laptop's, and every Node budget is met on it unscaled, so it counts as 1: a machine as quick
 * or quicker is held to the brief's own figures.
 */
const LOOP_MS = 20;
/** "Clearly slower": from here on the budgets are scaled. (Its neighbours on the same server slow this one to 1.4 at times.) */
const CLEARLY = 1.5;

/** The fixed loop: what the rules do all day (bits of a large table, a hash, a little floating point), the same work every time. */
function fixedLoop(cells: Uint16Array): number {
  let h = 0x9e3779b9;
  let x = 0;
  for (let i = 0; i < 500_000; i++) {
    h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) + i;
    let m = cells[(h >>> 9) & (cells.length - 1)];
    let n = 0;
    while (m !== 0) {
      m &= m - 1;
      n++;
    }
    x += Math.sqrt(n + x * 0.25);
  }
  return x;
}

/**
 * How fast this machine is: the fixed loop's quickest of thirty runs (the quickest is the core's own speed, whatever else the
 * machine was doing) and the factor the Node budgets are scaled by: 1 unless the machine is clearly slower.
 */
export function machine(): { ms: number; factor: number } {
  const cells = new Uint16Array(1 << 20);
  for (let i = 0; i < cells.length; i++) cells[i] = Math.imul(i, 0x9e3779b1) >>> 16;
  let ms = Infinity;
  for (let i = 0; i < 30; i++) {
    const t0 = performance.now();
    if (Number.isNaN(fixedLoop(cells))) throw new Error('the fixed loop went wrong');
    ms = Math.min(ms, performance.now() - t0);
  }
  const slower = ms / LOOP_MS;
  return { ms, factor: slower > CLEARLY ? slower : 1 };
}

// ---------------------------------------------------------------------------
// Taking a figure

/**
 * Note what was measured for a row of the table, and say what it may come to: the figure (the median of `runs`) and the most it may
 * be. `factor` is machine().factor, from the process that did the timing.
 */
export function record(id: BudgetId, runs: readonly number[], opts: { factor?: number; note?: string } = {}): Measured {
  const b: Budget = BUDGETS[id];
  const factor = opts.factor ?? 1;
  const m: Measured = {
    id,
    figure: median(runs),
    runs: [...runs],
    fails: b.kind === 'browser' ? 2 * b.most : b.kind === 'node' ? factor * b.most : b.most,
    factor,
    note: opts.note ?? '',
    load: Math.round(loadavg()[0] * 10) / 10,
    at: new Date().toISOString(),
  };
  mkdirSync(DIR, { recursive: true });
  writeFileSync(`${DIR}${id}.json`, JSON.stringify(m) + '\n');
  return m;
}

const digits = (x: number, unit: string): string => (unit === 'bytes' || unit === '' ? Math.round(x).toLocaleString('en-US') : x < 1 ? x.toFixed(3) : x < 100 ? x.toFixed(2) : x.toFixed(0));

/** A measured row in words, for a test's log. */
export function shown(m: Measured): string {
  const b: Budget = BUDGETS[m.id];
  const unit = b.unit ? ` ${b.unit}` : '';
  const runs = m.runs.length > 1 ? `, the median of ${m.runs.length}: ${m.runs.map((x) => digits(x, b.unit)).join(', ')}` : '';
  return `[budget] ${b.req} ${b.what}: ${digits(m.figure, b.unit)}${unit} (budget ${digits(b.most, b.unit)}${unit}${runs}; load ${m.load}${m.factor === 1 ? '' : `; this machine is ${m.factor.toFixed(2)} times slower`})${m.note ? `; ${m.note}` : ''}`;
}

/** 'ok', 'MISS' (a browser timing over its budget by less than double: docs/KNOWN_ISSUES.md) or 'FAIL'. */
export function verdict(m: Measured): 'ok' | 'MISS' | 'FAIL' {
  if (!(m.figure <= m.fails)) return 'FAIL';
  return m.figure <= BUDGETS[m.id].most * m.factor ? 'ok' : 'MISS';
}

// ---------------------------------------------------------------------------
// The table

function table(): boolean {
  const began = process.env.HTS_VERIFY_BEGAN ?? '';
  const found = new Map<string, Measured>();
  let names: string[] = [];
  try {
    names = readdirSync(DIR);
  } catch {
    // nothing measured yet
  }
  for (const f of names) {
    if (!f.endsWith('.json')) continue;
    const m = JSON.parse(readFileSync(DIR + f, 'utf8')) as Measured;
    if (m.at >= began) found.set(m.id, m);
  }
  const speed = machine();
  const lines = [`Budgets (docs/SPEC.md), measured in software rendering on this machine: a fixed loop takes ${speed.ms.toFixed(1)} ms here (${LOOP_MS} ms where the limits were set), factor ${speed.factor.toFixed(2)}`];
  lines.push(`        ${'row'.padEnd(9)} ${'what'.padEnd(57)} ${'measured'.padStart(12)} ${'budget'.padStart(12)}        runs  load  taken`);
  let ok = true;
  for (const [id, b] of Object.entries(BUDGETS) as [BudgetId, Budget][]) {
    const m = found.get(id);
    const v = m ? verdict(m) : 'none';
    if (v === 'none' || v === 'FAIL') ok = false;
    lines.push(
      `  ${v.padEnd(5)} ${b.req.padEnd(9)} ${b.what.padEnd(57)} ${(m ? digits(m.figure, b.unit) : 'not measured').padStart(12)} ${digits(b.most, b.unit).padStart(12)} ${b.unit.padEnd(6)} ${m ? `${String(m.runs.length).padStart(4)}  ${m.load.toFixed(1).padStart(4)}  ${m.at.slice(0, 16)}Z${m.note ? `  ${m.note}` : ''}` : ''}`.trimEnd(),
    );
    if (v === 'MISS') lines.push(`        over its budget by less than double: a browser timing's small miss goes into docs/KNOWN_ISSUES.md`);
  }
  console.log(lines.join('\n'));
  mkdirSync(DIR, { recursive: true });
  writeFileSync(`${DIR}table.txt`, lines.join('\n') + '\n');
  return ok;
}

if (import.meta.main) process.exit(table() ? 0 : 1);
