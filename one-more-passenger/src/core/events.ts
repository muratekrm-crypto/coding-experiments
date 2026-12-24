import type { ActEvent } from './acts/index.ts';
import type { StampId } from './data/stamps.ts';
import type { Receipt } from './fares.ts';
import type { Cause, Party, Phase, Shove } from './state.ts';

/** Small things people and parts do, for a voice, a face and a puff of smoke. */
export type Cue = 'soothe' | 'sigh' | 'slick' | 'hiccup' | 'shout' | 'tip';

/** What the people and animals of a stop with a mood do. */
export type Antic =
  /** The cars honk. n = how often so far. */
  | 'honk'
  /** The umbrella springs open in the hand, or stays shut. */
  | 'umbrella' | 'dry'
  /** The pigeons come down, take a coin, are chased away. n = share of the coins that is left. */
  | 'land' | 'steal' | 'shoo'
  /** Somebody gets into the other bus (n = how many it has), and it drives off. */
  | 'boards' | 'gone'
  /** So many have come along by the hand. */
  | 'chain'
  /** The bet has doubled (n = how often), or is lost. */
  | 'double' | 'lost'
  /** The officer turns to the bus or away from it; sees a shove, or does not. */
  | 'looks' | 'looksAway' | 'seen' | 'unseen'
  /** A guest pins gold on the bride (n = how much of it there is, 0..1); she is in. */
  | 'gold' | 'bride'
  /** Somebody aboard wants to get off; is out; has given up. */
  | 'asks' | 'off' | 'stays'
  // Act II
  /** The wasp settles somewhere else, stings, is chased from its place, leaves for good. n = share of the chases. */
  | 'flies' | 'stings' | 'shooed' | 'out'
  /** A shove has come back. n = how good it was. */
  | 'echo'
  // Act III
  /** Somebody has lost something in the door (n = the how manieth); it is picked up (n = share of all); somebody trips over it. */
  | 'drops' | 'found' | 'trips'
  /** The cat lies down in another opening (n = its number), wakes, or purrs. n = share of the pot. */
  | 'lies' | 'wakes' | 'purrs'
  /** A perfect shove in the dark: somebody finds a match. */
  | 'light';

/** What happened, in order. `level` says on which bus: 0 is the one in the street. Payloads are for reading only. */
export type BaseEvent =
  // The hand and the door
  | { type: 'took'; level: number; party: Party; opening: string; /** Seconds until they are at the opening. */ reach: number }
  | { type: 'aimed'; level: number; party: Party; opening: string | null; reach: number }
  | { type: 'putBack'; level: number; party: Party }
  | { type: 'shoved'; level: number; shove: Shove }
  | { type: 'joined'; level: number; party: Party }
  | { type: 'walkedOn'; level: number; party: Party }
  /** `from`: the kind or part that does it. */
  | { type: 'cue'; level: number; cue: Cue; from: string; party?: Party }
  // Strain
  | { type: 'scream'; level: number; seconds: number; cause: Cause }
  /** Pulled away in the scream: these fall out at the back. */
  | { type: 'spilled'; level: number; parties: readonly Party[] }
  | { type: 'rescued'; level: number; part: string }
  | { type: 'burst'; level: number; people: number; coins: number; cause: Cause; /** False once the body has all its patches. */ patched: boolean }
  // The trip
  | { type: 'phase'; level: number; phase: Phase; /** How long it takes. 0 = until something happens. */ seconds: number }
  | { type: 'paid'; level: number; receipt: Receipt }
  /** Another stop comes into sight. The queue is a new one from here on: those who wait there follow as 'joined'. */
  | { type: 'stop'; level: number; place: number }
  // What is going on at a stop
  /** It is in force from now on: the stop comes into sight. */
  | { type: 'mood'; level: number; id: string }
  /** Something about it has happened: see `Antic`. `n` is a number that goes with it. */
  | { type: 'antic'; level: number; mood: string; what: Antic; n: number; party?: Party }
  /** It is over: the bus has left or burst. `won` = coins that it brought. */
  | { type: 'moodOver'; level: number; id: string; won: number }
  // The garage
  | { type: 'hung'; part: string; hook: number }
  /** So many shoves without a purchase: the mechanic paints a lower price on every tag. `share` of the full one is left. */
  | { type: 'haggled'; share: number }
  | { type: 'bought'; part: string; /** Its level now. */ owned: number; price: number }
  // Goals
  | { type: 'record'; people: number }
  | { type: 'milestone'; id: string; at: number }
  | { type: 'news'; what: string; id: string }
  /** One more in the album. Told right after what has won it; those that an old save has proven come without a word. */
  | { type: 'stamp'; id: StampId }
  | { type: 'actDone'; act: string }
  | { type: 'act'; act: string; before: string }
  /** A good moment to write the save. */
  | { type: 'save'; why: 'trip' | 'burst' | 'purchase' | 'act' | 'option' };

export type GameEvent = BaseEvent | ActEvent;
/** For a listener by name. */
export type GameEvents = { [E in GameEvent as E['type']]: E };
