// One model player playing one seed for a while: the bot drives the real
// simulation tick by tick, and this records what the bands need.

import { ACHIEVEMENTS } from '../../src/content/achievements.ts';
import { BEATS } from '../../src/content/beats.ts';
import { CATALOG, CATALOG_INDEX } from '../../src/content/catalog.ts';
import { MILESTONES } from '../../src/content/milestones.ts';
import { TICKETS } from '../../src/content/tickets.ts';
import { TOOL_COUNT, TOOLS } from '../../src/content/tools.ts';
import { TOTAL_SPRINKLES } from '../../src/sim/geom.ts';
import { attachSim, createSim, generateWorld, isCrewSource, isPlayerSource, refreshDerived, secondHelpingFrom, starsEarned, step, topCertified, workRate, type Sim, type World } from '../../src/sim/index.ts';
import { Bot, type PerkTaken, type Purchase } from './bot.ts';
import { MODELS, type PolicyId } from './models.ts';

export interface Sample {
  t: number;
  remaining: number;
  removedPlayer: number;
  removedCrew: number;
  /** Removed by the small moments, which count for nobody (docs/SPEC.md, the player's share). */
  removedNobody: number;
  money: number;
  earned: number;
  pouchCap: number;
  tool: number;
  topZone: number;
  colonies: number;
  inlets: number;
  debt: number;
  /** Seconds spent at work with each tool so far (in hand and in use, the pouch not full), in the order of TOOLS. */
  toolWork: number[];
  /** Sprinkles each tool has taken so far (its own source: what the swarm adds is not in it), in the order of TOOLS. */
  removedTool: number[];
}

/**
 * A tool's opening (docs/SPEC.md, "Rules for tools"): when its unlock was bought, seconds into the shift, and the
 * work rate (src/sim/econ.ts workRate) of every tool on the player's stats just after it, in the order of TOOLS: the
 * new tool as it opens, the others as the player had them then.
 */
export interface Opening {
  t: number;
  tool: number;
  rate: number[];
}

export interface Beat {
  t: number;
  /** The id of the planned beat it is (content/beats.ts). */
  id: string;
  what: string;
}

/** A loop closed that is bigger than a tile (docs/SPEC.md, "Cadence"), seconds into the shift. */
export interface Loop {
  t: number;
  kind: 'ticket' | 'find' | 'milestone' | 'tool' | 'zone';
}

export interface RunResult {
  model: PolicyId;
  seed: number;
  /** Which draw of the player's coin it played (`coinSeed`), and how many times it flipped the coin (D237). */
  draw: number;
  flips: number;
  secs: number;
  firsts: Record<string, number | null>;
  purchases: Purchase[];
  samples: Sample[];
  beats: Beat[];
  /** Tickets of the deck (not the tutorial's) the first time each printed, seconds. */
  dealt: { t: number; k: number }[];
  /** Tickets done (the tutorial's too), finds picked up and milestones reached, seconds. */
  ticketsDone: { t: number; k: number }[];
  finds: { t: number; k: number }[];
  milestones: { t: number; index: number }[];
  loops: Loop[];
  /** When each achievement was earned, seconds into the shift (-1: not by the end), in the table's order. */
  plaques: number[];
  /** The kind of shift (sim/modes.ts), and the perks held at the end (1: held), which a Second Helping keeps. */
  mode: number;
  perksHeld: number[];
  /** What the player had seen and read by the end (Bot.seen), which a Second Helping brings along. */
  seen: string[];
  /** Stars earned by the end, and the perks taken (in order). */
  stars: number;
  perks: PerkTaken[];
  habits: Bot['habits'];
  /** Each tool unlocked, as it opened (the starting tool has none). */
  openings: Opening[];
  /** Share of all sprinkles removed at each checkpoint (minutes -> share). */
  share: Record<number, number>;
  /** When Last Call began, when the last sprinkle was the only one left, and when the bell ended the shift (seconds), or null. */
  lastCall: number | null;
  lastOne: number | null;
  finish: number | null;
  goalSecs: Record<string, number>;
  ms: number;
}

const worlds = new Map<number, World>();
export function worldOf(seed: number): World {
  let w = worlds.get(seed);
  if (!w) {
    w = generateWorld(seed);
    worlds.set(seed, w);
  }
  return w;
}

/**
 * After each tick of a model player: it sees the tick's events (its income
 * windows and goals read them), then the events, effects and dirty tiles that a
 * display would have consumed are dropped. Every runner of a model player
 * calls this, so that the balance runs and the fixtures play the same shift.
 */
export function settleTick(sim: Sim, bot: Bot): void {
  bot.observe(sim.ev);
  sim.ev.length = 0;
  sim.fx.n = 0;
  if (sim.dirty.n > 0) {
    for (let k = 0; k < sim.dirty.n; k++) sim.dirty.flag[sim.dirty.list[k]] = 0;
    sim.dirty.n = 0;
  }
}

/** The planned beats bought from the catalog, by item and level (zones are counted at their certificates). */
const BUY_BEATS = new Map(BEATS.filter((b) => b.item && b.kind !== 'zone').map((b) => [`${b.item}#${b.level ?? 1}`, b]));
const BEAT_TEXT: Record<string, string> = {
  'tool.brush': 'tool: pastry brush',
  'tool.scraper': 'tool: bench scraper',
  'tool.fork': 'tool: dowsing fork',
  'tool.vac': 'tool: crumb vac',
  'tool.ride': 'tool: the Glazier',
  'tool.fan': 'tool: fan remote',
  'crew.ants': 'crew: ants',
  'crew.bots': 'crew: busbots',
  'crew.posts': 'crew: suction posts',
  'crew.flies': 'crew: trained flies',
  'system.inlets': 'system: tube inlets',
  'system.pager': 'system: pager',
  'system.tubePass': 'system: tube travel',
  'system.hookup': 'system: hookup',
  'system.zipline': 'system: zipline',
  'system.planner': 'system: route planner',
  'system.flag': 'system: the swarm flag',
  'system.needle': "system: the fork's needle",
  'system.readout': "system: the fork's readout",
};

/** The milestones that are beats (something new, "a major milestone"): the tenths of the donut and the start of the countdown (content/beats.ts, D199). */
const MILESTONE_BEATS = new Map(
  BEATS.filter((b) => b.kind === 'milestone' && b.share !== undefined).map((b) => {
    const i = MILESTONES.findIndex((m) => (m.kind === 'share' && Math.abs(m.n - b.share!) < 1e-9) || (m.kind === 'countdown' && Math.abs(1 - m.n / TOTAL_SPRINKLES - b.share!) < 1e-9));
    if (i < 0) throw new Error(`no milestone for beat ${b.id}`);
    return [i, b] as const;
  }),
);

/** Checkpoints (minutes) at which the share removed is recorded. */
export const CHECKPOINTS = [10, 20, 30, 45, 60, 90, 120, 150, 180, 210, 240, 270, 300];

/**
 * A Second Helping to start from instead of a first shift: its mode, the perks the shift before held at its end, and
 * what its player saw on it (RunResult.seen), which is no first sight on this one (D200).
 */
export interface HelpingFrom {
  mode: number;
  perks: number[];
  seen: readonly string[];
}

/**
 * The seed of a model player's coin (the one purchase in five that is any affordable item, and the random players'
 * choices) for one draw of it on a seed. Draw 0 is the seed itself; other draws play the same donut with the same
 * policy and other throws of the coin. The matrix plays draws 0, 1 and 2 of every player whose run depends on its coin
 * and judges a band two of three (D237); the Second Helping reading plays one more (D200).
 */
export function coinSeed(seed: number, draw: number): number {
  return draw === 0 ? seed : seed + 7919 * draw;
}

export function runModel(seed: number, model: PolicyId, untilSecs: number, onMinute?: (sim: Sim, bot: Bot) => void, from?: HelpingFrom, draw = 0): RunResult {
  const t0 = performance.now();
  const world = worldOf(seed);
  const sim = from ? attachSim(world, secondHelpingFrom(world, from.mode, from.perks, ACHIEVEMENTS.map(() => 0))) : createSim({ seed, world });
  refreshDerived(sim);
  const bot = new Bot(sim, MODELS[model], coinSeed(seed, draw), from?.seen ?? []);
  const firsts: Record<string, number | null> = {
    pluck: null,
    sale: null,
    purchase: null,
    brush: null,
    tile: null,
    inlet: null,
    cert2: null,
    crew: null,
    scraper: null,
    vac: null,
    ride: null,
  };
  const beats: Beat[] = [];
  const samples: Sample[] = [];
  const dealt: { t: number; k: number }[] = [];
  const ticketsDone: { t: number; k: number }[] = [];
  const finds: { t: number; k: number }[] = [];
  const milestones: { t: number; index: number }[] = [];
  const loops: Loop[] = [];
  const openings: Opening[] = [];
  const printed = new Set<number>();
  // the first of each M4 system (content/beats.ts names them)
  const firstOf = (id: string, t: number, what: string): void => {
    if (!beats.some((b) => b.id === id)) beats.push({ t, id, what });
  };
  const share: Record<number, number> = {};
  let lastCall: number | null = null;
  let lastOne: number | null = null;
  let finish: number | null = null;
  const ticks = Math.round(untilSecs * 60);
  const s = sim.s;
  for (let i = 0; i < ticks && finish === null; i++) {
    const inp = bot.tick();
    step(sim, inp);
    const t = s.tick / 60;
    for (const e of sim.ev) {
      switch (e.t) {
        case 'pluck':
          if (firsts.pluck === null) firsts.pluck = t;
          break;
        case 'buy': {
          if (firsts.purchase === null) firsts.purchase = t;
          if (e.item === 'brush.unlock') firsts.brush = t;
          else if (e.item === 'scraper.unlock') firsts.scraper = t;
          else if (e.item === 'vac.unlock') firsts.vac = t;
          else if (e.item === 'ride.unlock') firsts.ride = t;
          // a tool opened: every tool's work rate on the stats it opened with
          const tool = TOOLS.findIndex((x) => x.unlock !== null && x.unlock === CATALOG[CATALOG_INDEX.get(e.item)!].stat);
          if (tool >= 0) openings.push({ t, tool, rate: TOOLS.map((_, k) => workRate(k, sim.d)) });
          // a tool unlocked closes a loop (the fork is a tool too)
          if (/^(brush|scraper|vac|ride|fan|fork)\.unlock$/.test(e.item)) loops.push({ t, kind: 'tool' });
          // a planned beat bought from the catalog (zones come from their certificates)
          const def = BUY_BEATS.get(`${e.item}#${e.level}`);
          if (def) beats.push({ t, id: def.id, what: BEAT_TEXT[def.id] ?? def.id });
          break;
        }
        case 'cert':
          if (e.zone === 2 && firsts.cert2 === null) firsts.cert2 = t;
          beats.push({ t, id: `zone.${e.zone}`, what: `zone ${e.zone} certified${e.credit ? ' (on credit)' : ''}` });
          break;
        case 'tileDone':
          if (firsts.tile === null) {
            firsts.tile = t;
            beats.push({ t, id: 'tile.first', what: 'first tile finished' });
          }
          break;
        case 'zoneDone':
          // a closed loop, not something new: a zone is new when its certificate opens it (D199)
          loops.push({ t, kind: 'zone' });
          break;
        case 'ticketPrinted':
          if (!TICKETS[e.ticket].tutorial && !printed.has(e.ticket)) {
            printed.add(e.ticket);
            dealt.push({ t, k: e.ticket });
            firstOf('system.tickets', t, 'system: order tickets (the first from a table)');
          }
          break;
        case 'ticketDone':
          ticketsDone.push({ t, k: e.ticket });
          loops.push({ t, kind: 'ticket' });
          break;
        case 'find':
          finds.push({ t, k: e.find });
          loops.push({ t, kind: 'find' });
          firstOf('system.finds', t, 'system: the first find');
          break;
        case 'milestone': {
          milestones.push({ t, index: e.index });
          loops.push({ t, kind: 'milestone' });
          const b = MILESTONE_BEATS.get(e.index);
          if (b) beats.push({ t, id: b.id, what: b.id === 'milestone.countdown' ? 'milestone: the countdown begins' : `milestone: ${Math.round(b.share! * 100)}% of the donut` });
          break;
        }
        case 'perk':
          if (e.on) firstOf('system.perks', t, 'system: the first perk');
          break;
        case 'lastCall':
          lastCall = t;
          firstOf('system.lastCall', t, 'system: Last Call');
          break;
        case 'fundOpen':
          firstOf('system.staffParty', t, 'system: the catalog bought out opens the Staff Party Fund');
          break;
        case 'lastOne':
          lastOne = t;
          break;
        case 'ending':
          finish = t;
          firstOf('ending', t, 'the last sprinkle and the bell');
          break;
        case 'mugLifted':
        case 'flyLanded':
        case 'lunchRush':
          firstOf('system.moments', t, 'system: the first small moment');
          break;
        case 'chain':
          if (isPlayerSource(e.src)) firstOf('system.candy', t, 'system: the first popping-candy chain');
          break;
        case 'place':
          if (e.kind === 'inlet' && firsts.inlet === null) firsts.inlet = t;
          if (e.kind === 'colony' && firsts.crew === null) firsts.crew = t;
          break;
        default:
          break;
      }
    }
    if (firsts.sale === null && s.earned > 0) firsts.sale = t;
    settleTick(sim, bot);
    if (s.tick % 3600 === 0) {
      let player = 0;
      let crew = 0;
      let nobody = 0;
      for (let src = 0; src < s.removedBy.length; src++) {
        if (isPlayerSource(src)) player += s.removedBy[src];
        else if (isCrewSource(src)) crew += s.removedBy[src];
        else nobody += s.removedBy[src];
      }
      samples.push({
        t: s.tick / 60,
        remaining: s.remaining,
        removedPlayer: player,
        removedCrew: crew,
        removedNobody: nobody,
        money: s.money,
        earned: s.earned,
        pouchCap: sim.d.pouchCap,
        tool: s.p.tool,
        topZone: topCertified(sim),
        colonies: s.colonies.length,
        inlets: s.inlets.length - 1,
        debt: s.debt,
        toolWork: Array.from(s.toolWork, (x) => x / 60),
        removedTool: Array.from(s.removedBy.subarray(0, TOOL_COUNT)),
      });
      const min = s.tick / 3600;
      if (CHECKPOINTS.includes(min)) share[min] = (TOTAL_SPRINKLES - s.remaining) / TOTAL_SPRINKLES;
      onMinute?.(sim, bot);
    }
  }
  const goalSecs: Record<string, number> = {};
  for (const [k, v] of Object.entries(bot.goalTicks)) goalSecs[k] = v / 60;
  beats.sort((a, b) => a.t - b.t);
  return {
    model,
    seed,
    draw,
    flips: bot.policy.flips,
    secs: s.tick / 60,
    firsts,
    openings,
    purchases: bot.purchases,
    samples,
    beats,
    dealt,
    ticketsDone,
    finds,
    milestones,
    loops,
    plaques: ACHIEVEMENTS.map((_, i) => (s.ach[i] > 0 ? (s.ach[i] - 1) / 60 : -1)),
    mode: s.mode,
    perksHeld: Array.from(s.perks),
    seen: [...bot.seen],
    stars: starsEarned(s),
    perks: bot.perks,
    habits: bot.habits,
    share,
    lastCall,
    lastOne,
    finish,
    goalSecs,
    ms: performance.now() - t0,
  };
}
