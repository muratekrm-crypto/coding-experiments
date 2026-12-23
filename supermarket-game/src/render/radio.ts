/** The radio stands on the counter, at the counter's socket `radio`. Knobs, dial and light show what the state says. */
import { Matrix4 } from 'three';
import type { RadioState } from '../sim/systems/radio';
import type { Solid, Solids } from './solids/solids';

export interface Radio {
  /** The counter has moved. */
  stand(): void;
  follow(state: RadioState): void;
  /** With the socket `speaker`, where the sound comes from. */
  readonly solid: Solid;
}

const DEGREE = Math.PI / 180;
/** Knobs and pointer go from the left end of their scale to the right end. */
const SWEEP = 270 * DEGREE;
/** Where the pointer stands for each station: Dot has marked the first one with a corner of a paper bag. */
const PLACES: Record<string, number> = { ternsea: 162 * DEGREE };
/** How deep a key goes in, in metres. */
const PRESSED = 0.004;

const place = new Matrix4();

/** null if there is no model yet, or nowhere to put it. */
export function createRadio(solids: Solids, counter: Solid): Radio | null {
  if (!solids.has('radio') || !counter.socket('radio', place)) return null;
  const solid = solids.add('radio', place);
  return {
    solid,
    stand() {
      counter.socket('radio', place);
      solid.moveTo(place);
    },
    follow({ on, volume, station }) {
      const dial = PLACES[station] ?? SWEEP / 2;
      solid.move('pointer', dial);
      solid.move('tune', dial);
      solid.move('volume', volume * SWEEP);
      solid.move('keys_on', on ? PRESSED : 0);
      solid.glow(on ? 1 : 0);
    },
  };
}
