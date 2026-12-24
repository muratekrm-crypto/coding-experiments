/**
 * What the hands know. Whoever has done something three times needs no words for it any more, in whichever shop. They come back
 * for somebody who stands there for a few seconds and does not go on, until the next movement.
 */
import type { Settings } from '../../settings';

export type Skill =
  | 'till.scan' | 'till.sweep' | 'till.weigh' | 'till.type'
  | 'till.give' | 'till.take_back' | 'till.hand_over' | 'till.card'
  | 'till.leave';

export interface Practice {
  /** Words about it are not wanted now. */
  has(skill: Skill): boolean;
  /** It was done once more. */
  does(skill: Skill): void;
  /** Something has happened, so nobody hesitates. */
  goesOn(): void;
  /** Once per picture. `isAwaited`: nothing goes on before the player does something. */
  frame(dt: number, isAwaited: boolean): void;
}

const ENOUGH = 3;
/** Seconds. */
const HESITATES = 4;

/** `changed` is told when somebody begins to hesitate, and when they go on. */
export function createPractice(settings: Settings, changed: () => void): Practice {
  let rests = 0;

  function goesOn(): void {
    const wasHesitating = rests >= HESITATES;
    rests = 0;
    if (wasHesitating) changed();
  }

  return {
    goesOn,
    has: (skill) => rests < HESITATES && (settings.get('known')[skill] ?? 0) >= ENOUGH,
    does(skill) {
      const known = settings.get('known');
      const times = (known[skill] ?? 0) + 1;
      if (times <= ENOUGH) settings.set('known', { ...known, [skill]: times });
    },
    frame(dt, isAwaited) {
      if (!isAwaited) goesOn();
      else if (rests < HESITATES && (rests += dt) >= HESITATES) changed();
    },
  };
}
