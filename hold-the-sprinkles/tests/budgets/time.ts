// The Node budgets' timed parts, run as plain Node (`node tests/budgets/time.ts
// <what>`, see PARTS at the end), and printed as one line of JSON for the budget tests to check.
// The brief times these budgets "on a plain Node core": inside the test
// runner every import becomes a getter on a module object, which made the
// crew's hot loops three to five times slower than plain Node or the bundled
// game, so the tests start this script as a child process instead (D116).
// Each also says how fast the machine is (tools/budgets.ts, machine): the factor its budget is scaled by.

import { LOG_CAP, RunLog, TOTAL_EVERY } from '../../src/app/runlog.ts';
import { RecordMaker, toFile } from '../../src/app/save.ts';
import { TOOL_VAC } from '../../src/content/tools.ts';
import { HOUSE_SEED } from '../../src/content/zones.ts';
import { wrapPi } from '../../src/sim/dmath.ts';
import { R_TUBE, V_MAX, aimAngles, ringAt, surfDist, tileAt } from '../../src/sim/geom.ts';
import {
  BTN_GUST,
  BTN_POUR,
  BTN_SPRINT,
  BTN_USE,
  REGIONS,
  SRC_ANTS,
  SRC_BOTS,
  SRC_FAN,
  SRC_FLIES,
  SRC_FLIES_PARKED,
  SRC_POSTS,
  applyCommand,
  clearDirty,
  clearFx,
  fanEye,
  fanReady,
  isPlayerSource,
  neutralInput,
  newGustPlan,
  planGust,
  regionCells,
  step,
  travelling,
  type InputFrame,
  type Sim,
  type SimEvent,
} from '../../src/sim/index.ts';
import { Bot } from '../../tools/balance/bot.ts';
import { LAST_CAP_SECS, buildFixture } from '../../tools/balance/fixtures.ts';
import { MODELS } from '../../tools/balance/models.ts';
import { runModel, settleTick } from '../../tools/balance/sim-run.ts';
import { machine, median } from '../../tools/budgets.ts';
import { assertConservation, assertHealthy, newSim } from '../rules/helpers.ts';
import { crewAtScale, crewWaiting, maxOut } from './scale.ts';

const HALF_HOUR = 30 * 3600;

/**
 * 30 minutes away with the crew at its caps (or another staging), on a fresh
 * copy each time: the first run warms up, the next five are timed.
 */
export function timeAway(build: () => Sim = crewAtScale): Record<string, unknown> {
  const xs: number[] = [];
  let receipt: Extract<SimEvent, { t: 'away' }> | null = null;
  let crew = '';
  let left = 0;
  for (let i = 0; i <= 5; i++) {
    const sim = build();
    crew = `${sim.s.colonies.length} colonies, ${sim.s.inlets.filter((x) => x.kind === 2).length} posts, ${sim.s.bots.length} busbots, ${sim.s.flag ? 'the swarm on its flag' : 'no swarm'}`;
    const t0 = performance.now();
    applyCommand(sim, { t: 'away', ticks: HALF_HOUR });
    const ms = performance.now() - t0;
    receipt = sim.ev.find((e): e is Extract<SimEvent, { t: 'away' }> => e.t === 'away') ?? null;
    left = sim.s.remaining;
    if (i > 0) xs.push(ms);
  }
  return { crew, runs: xs, median: median(xs), end: receipt?.end, ticks: receipt?.ticks, removed: receipt ? receipt.removed.reduce((a, b) => a + b, 0) : 0, flies: receipt?.removed[3], left };
}

/** Turns away from straight ahead a gust is looked for in, and how far ahead of the feet it is pointed (metres). */
const GUST_TURNS = [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3, Math.PI];
const GUST_AHEAD = 14;
const gustPlan = newGustPlan();

/** Sprinkles left on the tiles under the swath of `gustPlan`, looked at every metre. */
function underGust(sim: Sim): number {
  const { tu, tv, yaw, len } = gustPlan;
  let n = 0;
  for (let d = 0; d < len; d++) {
    const v = tv + (d * Math.sin(yaw)) / R_TUBE;
    if (Math.abs(v) < V_MAX) n += sim.s.tileRem[tileAt((tu + (d * Math.cos(yaw)) / ringAt(v) + 4 * Math.PI) % (2 * Math.PI), v)];
  }
  return n;
}

/**
 * Call the next gust the moment the fan is cool, whatever the hands are doing: pointed, of ten ways round the player, down the one
 * with the most left on it. (The reference player calls one only where it is worth one: about two in five of these.)
 */
function gustNow(sim: Sim, inp: InputFrame): void {
  if (!fanReady(sim) || travelling(sim) || (sim.s.p.prevButtons & BTN_GUST) !== 0) return;
  const p = sim.s.p;
  const aim = [0, 0];
  let most = 0;
  for (const turn of GUST_TURNS) {
    const a = p.yaw + turn;
    aimAngles(p.u, p.v, fanEye(sim), p.u + (GUST_AHEAD * Math.cos(a)) / ringAt(p.v), p.v + (GUST_AHEAD * Math.sin(a)) / R_TUBE, aim);
    if (!planGust(sim, aim[0], aim[1], gustPlan)) continue;
    const n = underGust(sim);
    if (n <= most) continue;
    most = n;
    inp.aimYaw = aim[0];
    inp.aimPitch = aim[1];
    inp.buttons |= BTN_GUST;
  }
}

/**
 * Ten simulated minutes with every crew type at its caps, a gust as often as the fan's cooldown allows and the reference
 * player at work (see tick.test.ts); only the rules' step is timed.
 */
export function timeTicks(minutes = 10): Record<string, unknown> {
  const PER_MINUTE = 3600;
  const { sim } = buildFixture('2h');
  maxOut(sim, true);
  const s = sim.s;
  const units = { inlets: s.inlets.filter((x) => x.kind === 1).length, posts: s.inlets.filter((x) => x.kind === 2).length, colonies: s.colonies.length, bots: s.bots.length, flag: s.flag !== null };
  const bot = new Bot(sim, MODELS.steady, HOUSE_SEED);
  const player = (): number => s.removedBy.reduce((a, n, src) => (isPlayerSource(src) ? a + n : a), 0);
  const count = (): Record<string, number> => ({
    player: player(),
    ants: s.removedBy[SRC_ANTS],
    bots: s.removedBy[SRC_BOTS],
    posts: s.removedBy[SRC_POSTS],
    fliesFollowing: s.removedBy[SRC_FLIES],
    fliesParked: s.removedBy[SRC_FLIES_PARKED],
    fan: s.removedBy[SRC_FAN],
    gusts: s.gusts,
  });
  const less = (a: Record<string, number>, b: Record<string, number>): Record<string, number> => Object.fromEntries(Object.keys(a).map((k) => [k, a[k] - b[k]]));

  // a minute of warm-up (the JIT, the first plans), not timed
  for (let i = 0; i < PER_MINUTE; i++) {
    const inp = bot.tick();
    gustNow(sim, inp);
    step(sim, inp);
    settleTick(sim, bot);
  }
  const first = count();
  let lastStart = first;
  const perMinute: number[] = [];
  let longest = 0;
  for (let m = 0; m < minutes; m++) {
    lastStart = count();
    let ms = 0;
    for (let i = 0; i < PER_MINUTE; i++) {
      const inp = bot.tick();
      gustNow(sim, inp);
      const t0 = performance.now();
      step(sim, inp);
      const one = performance.now() - t0;
      ms += one;
      longest = Math.max(longest, one);
      settleTick(sim, bot);
    }
    perMinute.push(ms / PER_MINUTE);
    assertConservation(sim);
  }
  assertHealthy(sim);
  const end = count();
  return { units, minutes, cooldown: sim.d.fanCooldown, mean: perMinute.reduce((a, b) => a + b, 0) / minutes, perMinute, longest, removed: less(end, first), lastMinute: less(end, lastStart) };
}

/**
 * Three whole playthroughs of the reference policy, one after another: the house seed's three draws, from a new game to the bell,
 * by the balance simulator's own runner (runModel), which is what a retune waits for.
 */
export function timeRuns(): Record<string, unknown> {
  const runs = [0, 1, 2].map((draw) => runModel(HOUSE_SEED, 'steady', LAST_CAP_SECS, undefined, undefined, draw));
  return { runs: runs.map((r) => r.ms / 1000), finishes: runs.map((r) => r.finish) };
}

/**
 * The rules' step with the same equipment early in a shift and late in it: the reference player's shift at half an hour
 * and at four hours, both raised to the same caps, played on by turns a minute at a time (so what else the machine
 * does falls on both), the first minute of each a warm-up. The late one has twenty million fewer sprinkles left, eight
 * times the ticks and all of the shift's purchases, snapshots and finds behind it.
 */
export function timeFlat(minutes = 6): Record<string, unknown> {
  const PER_MINUTE = 3600;
  const shifts = (['30min', '4h'] as const).map((name) => {
    const { sim } = buildFixture(name);
    const { tick, remaining } = sim.s;
    maxOut(sim, true);
    return { name, tick, remaining, sim, bot: new Bot(sim, MODELS.steady, HOUSE_SEED), perMinute: [] as number[] };
  });
  for (let m = 0; m <= minutes; m++) {
    for (const x of shifts) {
      let ms = 0;
      for (let i = 0; i < PER_MINUTE; i++) {
        const inp = x.bot.tick();
        const t0 = performance.now();
        step(x.sim, inp);
        ms += performance.now() - t0;
        settleTick(x.sim, x.bot);
      }
      if (m > 0) x.perMinute.push(ms / PER_MINUTE);
    }
  }
  return { shifts: shifts.map(({ name, tick, remaining, sim, perMinute }) => ({ name, tick, remaining, left: sim.s.remaining, perMinute, median: median(perMinute) })) };
}

/** How large the game's saves come, with what is in them (bytes): the compressed mask and tile flags, the state's header, the run log. */
interface SaveSize {
  minute: number;
  mask: number;
  header: number;
  log: number;
  total: number;
  /** The same save as an exported file (its mask in base64). */
  file: number;
}

async function sizeOf(maker: RecordMaker, sim: Sim, log: string): Promise<SaveSize> {
  const rec = await maker.make({ sim, extras: { yaw: 0, pitch: 0 }, log }, 1);
  const mask = rec.regions.reduce((n, x) => n + x.length, 0) + rec.tileDone.length;
  const header = Buffer.byteLength(rec.header);
  const text = Buffer.byteLength(rec.log);
  // (and the sums: a four-byte number for each part)
  return { minute: Math.round(sim.s.tick / 3600), mask, header, log: text, total: mask + header + text + 4 * (rec.sums.length + 1), file: Buffer.byteLength(toFile(rec)) };
}

const largest = (xs: readonly SaveSize[]): SaveSize => xs.reduce((a, b) => (b.total > a.total ? b : a));

/** The reference player's whole shift, from a new game to the bell, saved every minute of it as the game saves it. */
export async function saveSizes(): Promise<Record<string, unknown>> {
  const sim = newSim();
  const s = sim.s;
  const bot = new Bot(sim, MODELS.steady, HOUSE_SEED);
  const log = new RunLog();
  log.session(sim, new Date(0));
  const maker = new RecordMaker();
  const sizes = [await sizeOf(maker, sim, log.toJSON())];
  while (s.endTick < 0 && s.tick < LAST_CAP_SECS * 60) {
    step(sim, bot.tick());
    for (const ev of sim.ev) log.event(ev, sim);
    log.frame(sim);
    settleTick(sim, bot);
    if (s.tick % 3600 === 0 || s.endTick >= 0) sizes.push(await sizeOf(maker, sim, log.toJSON()));
  }
  return { finished: s.endTick >= 0, saves: sizes.length, first: sizes[0], last: sizes[sizes.length - 1], largest: largest(sizes) };
}

/**
 * The worst shift for a save that could be built within the rules: everything bought and every perk held, the crew at its caps at
 * work, every zone open from the first minute, and a player who runs about at random with the Crumb Vac held down, going to an inlet
 * only to pour, and finishes nothing on purpose. (What a save costs is the ragged edges on the glaze: a finished tile
 * costs nothing. Of the tools carried about like this the vac leaves the most.) Saved every ten minutes until well past the largest.
 */
export async function saveWorst(minutes = 80): Promise<Record<string, unknown>> {
  const sim = crewAtScale(true);
  const s = sim.s;
  const p = s.p;
  applyCommand(sim, { t: 'tool', tool: TOOL_VAC });
  const maker = new RecordMaker();
  const log = new RunLog();
  log.session(sim, new Date(0));
  const sizes: SaveSize[] = [];
  let seed = 12345;
  const random = (): number => {
    seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
    return (seed >>> 8) / 2 ** 24;
  };
  const inp = neutralInput(p.yaw);
  let yaw = 0;
  let turn = 0;
  let full = 0;
  for (let i = 1; i <= minutes * 3600; i++) {
    if (i % 120 === 1) turn = (random() - 0.5) * 1.2;
    // the pouch full: to the nearest inlet, until it is empty
    if (s.pouchN >= sim.d.pouchCap) full = 1;
    else if (s.pouchN === 0) full = 0;
    if (full === 1) {
      const at = s.inlets.filter((x) => x.kind !== 2).reduce((a, b) => (surfDist(p.u, p.v, b.u, b.v) < surfDist(p.u, p.v, a.u, a.v) ? b : a));
      yaw = Math.atan2((at.v - p.v) * R_TUBE, wrapPi(at.u - p.u) * ringAt(p.v));
      inp.mf = surfDist(p.u, p.v, at.u, at.v) > 1 ? 1 : 0;
    } else {
      // away from the frosting's edge, going on the way it was round the donut
      if (Math.abs(p.v) > V_MAX - 0.12) yaw = -Math.sign(p.v) * (Math.cos(yaw) > 0 ? 1 : Math.PI - 1);
      else yaw += turn / 60;
      inp.mf = 1;
    }
    inp.yaw = inp.aimYaw = yaw;
    inp.aimPitch = -0.9;
    inp.buttons = BTN_USE | BTN_SPRINT | BTN_POUR;
    step(sim, inp);
    for (const ev of sim.ev) log.event(ev, sim);
    log.frame(sim);
    sim.ev.length = 0;
    clearFx(sim);
    clearDirty(sim);
    if (i % 36_000 === 0) sizes.push(await sizeOf(maker, sim, log.toJSON()));
  }
  let regions = 0;
  for (let r = 0; r < REGIONS; r++) {
    const was = regionCells(sim.world.orig, r);
    if (regionCells(s.rem, r).some((m, k) => m !== was[k])) regions++;
  }
  return { regions, levels: s.levels.reduce((a, b) => a + b, 0), perks: s.perks.reduce((a, b) => a + b, 0), crew: s.colonies.length + s.inlets.length + s.bots.length, poured: s.poured, left: s.remaining, sizes: sizes.map((x) => x.total), largest: largest(sizes), fullLog: fullLog().length };
}

/**
 * A run log at its cap (src/app/runlog.ts), every line of the longest kind there is: a minute's totals, with counters as long as at the
 * end of a shift.
 */
function fullLog(): string {
  const { s } = newSim();
  s.money = s.earned = 123_456_789_012_345;
  s.removedBy.fill(3_141_592);
  s.valueBy.fill(12_345_678_901_234);
  const log = new RunLog();
  for (let i = 0; i < LOG_CAP; i++) {
    s.tick += TOTAL_EVERY;
    log.frame({ s } as Sim);
  }
  return log.toJSON();
}

const PARTS: Record<string, () => Record<string, unknown> | Promise<Record<string, unknown>>> = {
  away: () => timeAway(),
  awayWaiting: () => timeAway(crewWaiting),
  tick: () => timeTicks(),
  flat: () => timeFlat(),
  runs: () => timeRuns(),
  saves: () => saveSizes(),
  savesWorst: () => saveWorst(),
};

if (import.meta.main) {
  const part = PARTS[process.argv[2]];
  if (!part) throw new Error(`usage: node tests/budgets/time.ts ${Object.keys(PARTS).join('|')}`);
  const speed = machine();
  console.log(JSON.stringify({ speed, ...(await part()) }));
}
