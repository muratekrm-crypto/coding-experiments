/** From the noises a car makes to what a person hears of them: distance, metal, and what drowns what. */
import { clamp } from '../../num.ts';
import type { CarRun } from '../run.ts';
import type { Noise, Signals } from '../signals.ts';
import type { NodeId } from '../types.ts';
import type { Beat, Heard, Mood, Spot } from './types.ts';

/** Metres in the car's space. `muffled`: what a closed bulkhead or a floor takes away. */
const SPOTS: Record<Spot, { at: readonly [number, number, number]; muffled: number }> = {
  front: { at: [0, 1.25, -2.1], muffled: 1 },
  left: { at: [-1, 1.3, -1.15], muffled: 1 },
  right: { at: [1, 1.3, -1.15], muffled: 1 },
  cabin: { at: [-0.35, 1.1, 0.3], muffled: 0.55 },
  under: { at: [0, -0.5, 0], muffled: 1 },
  rear: { at: [0, 1.1, 2.4], muffled: 1 },
};

/** Where one stands to be closest to something. */
export function closest(run: CarRun, node: NodeId): Spot {
  const [x, , z] = run.spec.nodes[node]!.at;
  const away = (spot: Spot): number => Math.hypot(SPOTS[spot].at[0] - x, SPOTS[spot].at[2] - z);
  return (['front', 'left', 'right', 'rear'] as const).reduce((best, spot) => (away(spot) < away(best) ? spot : best));
}

export function moodOf(run: CarRun): Mood {
  const { running, mean } = run.live;
  return { runs: running, rpm: running ? mean.rpm : 0, uneven: running ? mean.uneven : 0 };
}

function beatOf({ sync, rate }: Noise): Beat {
  if (sync === 'event') return 'once';
  // One that keeps time with nothing is a rattle if it is fast, and if it is slow it simply comes when it likes.
  if (sync === 'free') return rate > 2.5 ? 'rapid' : rate > 0 ? 'drifts' : 'steady';
  if (sync === 'wheel' || sync === 'prop') return 'with the wheels';
  if (sync === 'belt') return 'drifts';
  if (rate > 1) return 'many a mark';
  return sync === 'cam' ? 'every second mark' : 'every mark';
}

/** How much noise engine and tyres make by themselves, that everything else has to get past. */
function din(out: Signals): number {
  const rolls = (0.08 * out.speed) / 100;
  return rolls + (out.rpm > 60 ? 0.1 + 0.2 * out.load + (0.25 * out.rpm) / 6000 : 0.02);
}

/** What is left once the loud has drowned the quiet. Loudest first. */
function audible(all: Heard[], floor: number): Heard[] {
  const loudest = Math.max(0, ...all.map(({ loud }) => loud));
  return all.filter(({ loud }) => loud > floor && loud > 0.2 * loudest).sort((a, b) => b.loud - a.loud);
}

const heardAs = (noise: Noise, loud: number, from: string): Heard =>
  ({ kind: noise.kind, beat: beatOf(noise), loud: clamp(loud), bright: noise.bright, rough: noise.rough, from });

/** Two noises nobody could tell apart are one noise. */
function merged(all: Heard[]): Heard[] {
  const by = new Map<string, Heard>();
  for (const one of all) {
    const key = `${one.kind}/${one.beat}/${one.from}`;
    const same = by.get(key);
    if (same === undefined) by.set(key, { ...one });
    else same.loud = clamp(Math.max(same.loud, one.loud) + 0.25 * Math.min(same.loud, one.loud));
  }
  return [...by.values()];
}

/** The piece of metal one hears a noise from, and what gets from there to somebody's ears. */
interface Way {
  share: number;
  air: number;
  away: number;
  zone: string;
}

/** Metal and ears stay where they are, so each way is looked for once. */
const ways = new WeakMap<CarRun['plan'], Map<string, Way>>();

function wayTo({ plan, spec }: CarRun, from: NodeId, spot: Spot): Way {
  let known = ways.get(plan);
  if (known === undefined) ways.set(plan, known = new Map());
  const name = `${spot}/${from}`;
  const old = known.get(name);
  if (old !== undefined) return old;
  const { at } = SPOTS[spot];
  let most = 0;
  let best: Way = { share: 0, air: 0, away: 0, zone: spec.nodes[from]!.zone };
  for (const [node, share] of plan.reach.get(from)!) {
    const { at: there, air, zone } = spec.nodes[node]!;
    const away = Math.hypot(at[0] - there[0], at[1] - there[1], at[2] - there[2]);
    const arrives = (share * air * 2) / (1 + away * away);
    if (arrives > most) [most, best] = [arrives, { share, air, away, zone }];
  }
  known.set(name, best);
  return best;
}

/** With nothing but ears. */
export function byEar(run: CarRun, out: Signals, spot: Spot): Heard[] {
  const { muffled } = SPOTS[spot];
  const all = out.noises.map((noise) => {
    const { share, air, away, zone } = wayTo(run, noise.at, spot);
    return heardAs(noise, ((noise.loud * share * air * 2) / (1 + away * away)) * muffled, zone);
  });
  return audible(merged(all), 0.03 + 0.28 * din(out));
}

/** With the rod, or the Scribbler's needle, on one piece of metal. */
export function byRod(run: CarRun, out: Signals, at: NodeId): Heard[] {
  const { name } = run.spec.nodes[at]!;
  const all = out.noises.map((noise) => heardAs(noise, noise.loud * (run.plan.reach.get(noise.at)!.get(at) ?? 0), name));
  return audible(merged(all), 0.025);
}
