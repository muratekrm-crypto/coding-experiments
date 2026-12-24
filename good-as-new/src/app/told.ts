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
  counts: 'Sabri clears his throat, looks at the car, and holds up two fingers. He shakes them a little, in case you count slowly.',
  weighs: 'Sabri looks at the car, looks at you, holds out a flat hand and tips it to one side and to the other.',
  refuses: 'Sabri holds a hand over his ear and shakes his head at you.',
  listens: 'Sabri has stopped moving and listens.',
  doubts: 'Sabri looks over at the car as if something there bothered him.',
  eases: 'Sabri lifts his head, looks at the front of the engine, and nods, half.',
  nods: 'Sabri nods slowly, with half a smile.',
  winces: 'Sabri screws up his face.',
};

/** Whoever stands across the room turns round for the first. For the second one has to listen. */
const LOUD = 0.12;
const FAINT = 0.025;
/** With so much water on it a belt lets go of the pulley and grabs it again, once or twice a round. */
const STUTTERS = 0.12;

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

/** Each noise of the belt from 0 to 1, as it was when somebody last asked, and the loudest it has been since. */
export interface Noise {
  readonly before: number;
  readonly most: number;
}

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
  /** Whether they set out for something that goes round, and thought better of it. */
  readonly shied: boolean;
  /** What came from the front of the engine meanwhile. */
  readonly noises: Readonly<Partial<Record<NoiseKind, Noise>>>;
  /** What the radio on the bench does, or null while it is off. */
  readonly radio: 'plays' | 'hisses' | null;
}

/** A noise that is still there, how it has changed, or that there was one and it is gone. */
function noise(name: string, loud: number, { before, most }: Noise): string | null {
  const how = (much: number): string => (much > LOUD ? 'loud' : 'faint');
  if (loud > FAINT) {
    const changed = before <= FAINT ? '' : loud > before * 1.12 ? ', louder than before' : loud < before / 1.12 ? ', quieter than before' : '';
    return `From the front of it comes a ${how(loud)} ${name}${changed}.`;
  }
  return most > FAINT ? `There was a ${how(most)} ${name} from the front of it, and it has stopped.` : null;
}

export function told(signals: Signals, mood: Mood, { heard, thumb, refused, empty, shied, noises, radio }: Hands): string {
  const said = [engine(signals)];
  if (signals.lamps.head > 0.05) said.push('The headlamps are on.');
  for (const [kind, name] of Object.entries(NOISES) as [NoiseKind, string][]) {
    const loud = signals.noises.find((one) => one.kind === kind && one.at === 'belt')?.loud ?? 0;
    const line = noise(name, loud, noises[kind] ?? { before: 0, most: 0 });
    if (line !== null) said.push(line);
    if (kind === 'squeal' && loud > FAINT && signals.belt.wet > STUTTERS) said.push('It comes in bursts, each with a yelp.');
  }
  if (radio !== null) said.push(radio === 'plays' ? 'The radio plays.' : 'The radio hisses.');
  const counted = new Map<string, number>();
  for (const event of heard) {
    const what = HANDS[event];
    if (what !== undefined) counted.set(what, (counted.get(what) ?? 0) + 1);
  }
  if (counted.size > 0) said.push(`Since then: ${[...counted].map(([what, n]) => (n > 1 ? `${what} (${n} times)` : what)).join('; ')}.`);
  if (thumb !== null) said.push(`Under your thumb the belt went down by ${Math.round(thumb)} millimetres.`);
  if (empty) said.push('The ring ticks on an empty hole.');
  if (refused) said.push('You leaned on something that doesn’t budge.');
  if (shied) said.push('Your hand set out for something that goes round, and thought better of it. The old man clicked his tongue.');
  said.push(SABRI[mood]);
  return said.join(' ');
}
