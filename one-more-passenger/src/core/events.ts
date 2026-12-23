import type { ActEvent } from './acts/index.ts';
import type { Receipt } from './fares.ts';
import type { Cause, Party, Phase, Shove } from './state.ts';

/** Small things people and parts do, for a voice, a face and a puff of smoke. */
export type Cue = 'soothe' | 'sigh' | 'slick' | 'hiccup' | 'shout' | 'tip';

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
  // The garage
  | { type: 'hung'; part: string; hook: number }
  /** So many shoves without a purchase: the mechanic paints a lower price on every tag. `share` of the full one is left. */
  | { type: 'haggled'; share: number }
  | { type: 'bought'; part: string; /** Its level now. */ owned: number; price: number }
  // Goals
  | { type: 'record'; people: number }
  | { type: 'milestone'; id: string; at: number }
  | { type: 'news'; what: string; id: string }
  | { type: 'actDone'; act: string }
  | { type: 'act'; act: string; before: string }
  /** A good moment to write the save. */
  | { type: 'save'; why: 'trip' | 'burst' | 'purchase' | 'act' | 'option' };

export type GameEvent = BaseEvent | ActEvent;
/** For a listener by name. */
export type GameEvents = { [E in GameEvent as E['type']]: E };
