// One model player playing one seed for a while: the bot drives the real
// simulation tick by tick, and this records what the bands need.

import { BEATS } from '../../src/content/beats.ts';
import { TOTAL_SPRINKLES } from '../../src/sim/geom.ts';
import { createSim, generateWorld, isCrewSource, isPlayerSource, refreshDerived, step, topCertified, type Sim, type World } from '../../src/sim/index.ts';
import { Bot, type Purchase } from './bot.ts';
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
}

export interface Beat {
  t: number;
  /** The id of the planned beat it is (content/beats.ts). */
  id: string;
  what: string;
}

export interface RunResult {
  model: PolicyId;
  seed: number;
  secs: number;
  firsts: Record<string, number | null>;
  purchases: Purchase[];
  samples: Sample[];
  beats: Beat[];
  /** Share of all sprinkles removed at each checkpoint (minutes -> share). */
  share: Record<number, number>;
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
};

/** Checkpoints (minutes) at which the share removed is recorded. */
export const CHECKPOINTS = [10, 20, 30, 45, 60, 90, 120, 150, 180, 210, 240, 270, 300];

export function runModel(seed: number, model: PolicyId, untilSecs: number, onMinute?: (sim: Sim, bot: Bot) => void): RunResult {
  const t0 = performance.now();
  const sim = createSim({ seed, world: worldOf(seed) });
  refreshDerived(sim);
  const bot = new Bot(sim, MODELS[model], seed);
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
  const share: Record<number, number> = {};
  const ticks = Math.round(untilSecs * 60);
  const s = sim.s;
  for (let i = 0; i < ticks; i++) {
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
          beats.push({ t, id: `zone.${e.zone}.done`, what: `zone ${e.zone} finished` });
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
      });
      const min = s.tick / 3600;
      if (CHECKPOINTS.includes(min)) share[min] = (TOTAL_SPRINKLES - s.remaining) / TOTAL_SPRINKLES;
      onMinute?.(sim, bot);
    }
  }
  const goalSecs: Record<string, number> = {};
  for (const [k, v] of Object.entries(bot.goalTicks)) goalSecs[k] = v / 60;
  return { model, seed, secs: untilSecs, firsts, purchases: bot.purchases, samples, beats, share, goalSecs, ms: performance.now() - t0 };
}
