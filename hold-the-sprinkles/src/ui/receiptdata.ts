// What the receipt at the ending prints (docs/SPEC.md, "The ending": "Credits
// roll over a receipt of the run: time, sprinkles by type and by source, money,
// distance walked, a graph of progress over time, the review card"). Read from
// the rules' state alone, so it is the same however the run was played, after
// a reload or on a machine that never saw the shift: the progress record is
// part of the save (sim/history.ts). No DOM: src/ui/ending.ts prints it, and
// tests/rules/receiptdata.test.ts checks it against the rules.

import { ACHIEVEMENTS } from '../content/achievements.ts';
import { TOPPINGS } from '../content/toppings.ts';
import { ZONES } from '../content/zones.ts';
import type { StrKey } from '../i18n/index.ts';
import { TOTAL_SPRINKLES, tileOfCell } from '../sim/geom.ts';
import {
  SRC_ANTS,
  SRC_BOTS,
  SRC_BRUSH,
  SRC_FAN,
  SRC_FLIES,
  SRC_FLIES_PARKED,
  SRC_MOMENT,
  SRC_POSTS,
  SRC_RIDE,
  SRC_SCRAPER,
  SRC_TWEEZERS,
  SRC_VAC,
  TICK_HZ,
  type Sim,
} from '../sim/state.ts';

/** Who removed them, in the order the receipt lists them, and the words for each. */
export const SOURCE_LINES: readonly { src: number; key: StrKey }[] = [
  { src: SRC_TWEEZERS, key: 'tool.tweezers.name' },
  { src: SRC_BRUSH, key: 'tool.brush.name' },
  { src: SRC_SCRAPER, key: 'tool.scraper.name' },
  { src: SRC_VAC, key: 'tool.vac.name' },
  { src: SRC_RIDE, key: 'tool.rideon.name' },
  { src: SRC_FAN, key: 'tool.fan.name' },
  { src: SRC_FLIES, key: 'receipt.src.swarm' },
  { src: SRC_ANTS, key: 'clock.ants' },
  { src: SRC_BOTS, key: 'clock.bots' },
  { src: SRC_POSTS, key: 'clock.posts' },
  { src: SRC_FLIES_PARKED, key: 'clock.flies' },
  { src: SRC_MOMENT, key: 'receipt.src.drip' },
];

export interface TypeLine {
  /** The zone the topping is on (one topping to a zone). */
  zone: number;
  key: StrKey;
  n: number;
}

export interface SourceLine {
  src: number;
  key: StrKey;
  n: number;
}

/** A point of the progress graph: seconds of the shift clock, sprinkles left. */
export interface GraphPoint {
  secs: number;
  left: number;
}

export interface Receipt {
  /** True once the bell has ended the shift; before then the receipt reads up to now. */
  ended: boolean;
  /** The shift clock at the bell (or now), seconds: time played plus away time credited. */
  secs: number;
  /** Sprinkles removed by type, zone by zone (the protected one counted in its zone once it is gone). */
  byType: TypeLine[];
  /** Sprinkles removed by who removed them; only those who removed any. */
  bySource: SourceLine[];
  /** All removed: the sum of either list. */
  removed: number;
  /** Wages earned over the shift, and what is left of them, mc (at the bell, or now). */
  earned: number;
  money: number;
  /** Metres walked or driven (at the bell, or now). */
  walked: number;
  /** The progress record as points from the full donut at the start of the shift to the bell (or now). */
  graph: GraphPoint[];
  /** The customer's review card (0 before the ending). */
  review: number;
  /** The shift clock at the bell (or now), ticks: what a best time is kept in. */
  ticks: number;
  /** The kind of shift (sim/modes.ts). */
  mode: number;
  /** Plaques held (earned on this shift or kept from an earlier one), and how many there are. */
  plaques: number;
  plaquesTotal: number;
  /** The Second Helping badges held, as indices into ACHIEVEMENTS. */
  badges: number[];
  /**
   * The Staff Party Fund: open (the catalog is bought out), what has been paid into it (mc), and how many
   * decorations are up. Like the review, these stand as they are now: the party goes on after the bell.
   */
  fund: boolean;
  fundMc: number;
  party: number;
}

/** Read the receipt of a shift from its state. */
export function receiptOf(sim: Sim): Receipt {
  const s = sim.s;
  const w = sim.world;
  const ended = s.endTick >= 0;
  const lastZone = w.tileZone[tileOfCell(w.lastCell)];
  const byType: TypeLine[] = [];
  for (const z of ZONES) {
    const n = w.zoneStart[z.id] - s.zoneRem[z.id] + (z.id === lastZone && s.lastAlive === 0 ? 1 : 0);
    byType.push({ zone: z.id, key: `topping.${TOPPINGS[z.topping].id}.name` as StrKey, n });
  }
  const bySource: SourceLine[] = [];
  let removed = 0;
  for (const line of SOURCE_LINES) {
    const n = s.removedBy[line.src];
    removed += n;
    if (n > 0) bySource.push({ src: line.src, key: line.key, n });
  }
  const graph: GraphPoint[] = [];
  const prog = s.prog;
  if (prog.length === 0 || prog[0] > 0) graph.push({ secs: 0, left: TOTAL_SPRINKLES });
  for (let i = 0; i < prog.length; i += 2) graph.push({ secs: prog[i] / TICK_HZ, left: prog[i + 1] });
  const end = ended ? s.endTick : s.tick;
  const last = graph[graph.length - 1];
  if (!ended && (last.secs < end / TICK_HZ || last.left !== s.remaining)) graph.push({ secs: end / TICK_HZ, left: s.remaining });
  return {
    ended,
    secs: end / TICK_HZ,
    byType,
    bySource,
    removed,
    // the shift as it stood at the bell: the save goes on, and so do the wages and the walking
    earned: ended ? s.endStats[0] : s.earned,
    money: ended ? s.endStats[1] : s.money,
    walked: ended ? s.endStats[2] : s.p.dist,
    graph,
    review: s.review,
    ticks: end,
    mode: s.mode,
    plaques: ACHIEVEMENTS.filter((a, i) => !a.badge && s.ach[i] !== 0).length,
    plaquesTotal: ACHIEVEMENTS.filter((a) => !a.badge).length,
    badges: ACHIEVEMENTS.flatMap((a, i) => (a.badge && s.ach[i] !== 0 ? [i] : [])),
    fund: s.fundAt >= 0,
    fundMc: s.fund,
    party: s.party,
  };
}

/**
 * The graph as a polyline in a box `w` wide and `h` high (y down): time runs
 * left to right over the whole shift, sprinkles left from the top (all of them)
 * to the bottom (none). Points closer than `minDx` across to the one before are
 * dropped, except the last, so a long shift does not draw thousands of dots.
 */
export function graphPath(graph: readonly GraphPoint[], w: number, h: number, minDx = 0): [number, number][] {
  if (graph.length === 0) return [];
  const t1 = Math.max(graph[graph.length - 1].secs, 1);
  const out: [number, number][] = [];
  for (let i = 0; i < graph.length; i++) {
    const x = (graph[i].secs / t1) * w;
    const y = (1 - graph[i].left / TOTAL_SPRINKLES) * h;
    if (out.length > 0 && i < graph.length - 1 && x - out[out.length - 1][0] < minDx) continue;
    out.push([x, y]);
  }
  return out;
}
