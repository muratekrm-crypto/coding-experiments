/**
 * What somebody who stands there hears and sees, in words, for players who can only read. It knows
 * as little as they would: what a noise is like and which end of the engine it comes from, what their
 * own hands were heard doing, what Sabri does. Never what is the matter.
 */
import type { FoleyEvent } from '../audio/foley.ts';
import type { NoiseKind, Signals } from '../sim/index.ts';
import type { Mood } from '../world/scenes/onebolt/sabri.ts';

const SABRI: Readonly<Record<Mood, string>> = {
  calm: 'Sabri sits on his stool.',
  greets: 'Sabri looks up at you.',
  shows: 'Sabri looks at the car, looks at you, and turns something in the air with two fingers, twice.',
  shuts: 'Sabri looks at the car, looks at you, and moves a flat hand down through the air, twice.',
  listens: 'Sabri has stopped moving and listens.',
  doubts: 'Sabri looks over at the car as if something there bothered him.',
  eases: 'Sabri lifts his head, looks at the front of the engine, and nods, half.',
  nods: 'Sabri nods slowly, with half a smile.',
  winces: 'Sabri screws up his face.',
};

/** Whoever stands across the room turns round for the first. For the second one has to listen. */
const LOUD = 0.12;
const FAINT = 0.025;

const NOISES: Readonly<Partial<Record<NoiseKind, string>>> = { squeal: 'screech', whine: 'thin, high whine' };

const HANDS: Readonly<Partial<Record<FoleyEvent, string>>> = {
  'spanner.fit': 'a spanner sits down on a bolt',
  'spanner.slip': 'the spanner slips off',
  'bolt.creak': 'a bolt creaks',
  'bolt.crack': 'a bolt lets go with a crack',
  'ratchet.click': 'the ratchet clicks',
  'bolt.spin': 'a bolt runs through the fingers',
  'bolt.seat': 'a bolt comes to rest, tight',
  'bolt.strip': 'a thread gives way',
  'bolt.tray': 'something small drops into the tray',
  'belt.walk': 'rubber creaks on iron',
  knock: 'a knock',
  switch: 'a switch',
  'liquid.pour': 'water runs',
  'liquid.splash': 'water splashes',
};

const engine = ({ rpm, engine: { starter } }: Signals): string => {
  if (starter > 0.05) return 'The starter turns the engine over.';
  if (rpm < 20) return 'The engine stands.';
  return rpm < 1200 ? 'The engine runs, slowly, by itself.' : 'The engine runs fast.';
};

/** Since somebody last asked. */
export interface Hands {
  /** What they were heard doing. */
  readonly heard: readonly FoleyEvent[];
  /** Millimetres the belt gave under a thumb, or null when nobody put one there. */
  readonly thumb: number | null;
  /** Whether they pulled at something that is still bolted down. */
  readonly refused: boolean;
  /** Whether the ring went to a hole and found no bolt in it. */
  readonly empty: boolean;
}

export function told(signals: Signals, mood: Mood, { heard, thumb, refused, empty }: Hands): string {
  const said = [engine(signals)];
  if (signals.lamps.head > 0.05) said.push('The headlamps are on.');
  for (const { kind, at, loud } of signals.noises) {
    const noise = at === 'belt' && loud > FAINT ? NOISES[kind] : undefined;
    if (noise !== undefined) said.push(`From the front of it comes a ${loud > LOUD ? 'loud' : 'faint'} ${noise}.`);
  }
  const counted = new Map<string, number>();
  for (const event of heard) {
    const what = HANDS[event];
    if (what !== undefined) counted.set(what, (counted.get(what) ?? 0) + 1);
  }
  if (counted.size > 0) said.push(`Since then: ${[...counted].map(([what, n]) => (n > 1 ? `${what} (${n} times)` : what)).join('; ')}.`);
  if (thumb !== null) said.push(`Under your thumb the belt went down by ${Math.round(thumb)} millimetres.`);
  if (empty) said.push('The ring ticks on an empty hole.');
  if (refused) said.push('You leaned on something that doesn’t budge.');
  said.push(SABRI[mood]);
  return said.join(' ');
}
