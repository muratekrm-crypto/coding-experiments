/**
 * How a run of the engine sounded to somebody who has heard ten thousand of them. The first build has
 * had this for the belt (`src/world/scenes/onebolt/listener.ts`); here it can be saved, and hears a
 * missing beat as well. It knows the noises and how the engine shakes, and nothing of what was done:
 * only that somebody has had their hands in there meanwhile.
 */
import type { Signals } from '../sim/index.ts';
import type { Heard } from './names.ts';
import type { Ear } from './state.ts';

/** Seconds from the first turn: before that every engine makes a noise, and after that he knows. */
const EARLY = 0.25;
const ENOUGH = 5;
/** So loud somebody across the room turns round, and so loud only he hears it. */
export const LOUD = 0.12;
const FAINT = 0.025;
/** So uneven that there is a hole in the beat, and not only an old engine. */
const HOLE = 0.45;
/** Seconds it has to be quiet before he believes it. */
const BELIEVES = 2.5;

export const deaf = (): Ear =>
  ({ runs: 0, noise: 0, squealed: 0, last: 0, whine: 0, whined: 0, uneven: 0, limped: 0, touched: false, quiet: 0, eased: false, before: 'none', noisy: false, hands: false });

/** Somebody has had a hand in there. */
export function touch(ear: Ear): void {
  ear.hands ||= ear.noisy;
  ear.touched ||= ear.squealed > FAINT || ear.whined > FAINT || ear.limped > HOLE;
}

const off = (ear: Ear): Ear => ({ ...deaf(), before: ear.runs > EARLY ? verdict(ear) : ear.before, noisy: ear.noisy, hands: ear.hands });

export function hear(ear: Ear, dt: number, signals: Signals | null): Ear {
  if (signals === null || signals.rpm < 420) return ear.runs === 0 ? ear : off(ear);
  const now = { ...ear, runs: ear.runs + dt };
  const loudest = (kind: string) => signals.noises.reduce((most, one) => (one.kind === kind && one.at === 'belt' ? Math.max(most, one.loud) : most), 0);
  const [squeal, whine] = [loudest('squeal'), loudest('whine')];
  now.uneven += (signals.shake.uneven - now.uneven) * Math.min(1, dt / 1.2);
  now.noise = Math.max(squeal, whine, now.uneven > HOLE && now.runs > 2 ? LOUD : 0);
  if (now.runs < EARLY) return now;
  now.squealed = Math.max(now.squealed, squeal);
  if (squeal > FAINT) now.last = now.runs;
  now.whine += (whine - now.whine) * Math.min(1, dt / 0.5);
  now.whined = Math.max(now.whined, now.whine);
  if (now.runs > 2) now.limped = now.uneven;
  now.quiet = now.noise > FAINT ? 0 : now.quiet + dt;
  const heard = verdict(now);
  if (heard !== 'wait' && heard !== 'quiet' && heard !== 'eased') now.noisy = true;
  // Pulled right through the quiet and out at the other end: the scream is over, and the whine is what there is.
  if (now.touched && now.squealed > FAINT && now.whine > FAINT && now.runs - now.last > BELIEVES) now.squealed = now.last = 0;
  if (!now.touched || now.quiet < BELIEVES) return now;
  // What was, was: he listens anew from here.
  return { ...now, touched: false, eased: true, squealed: 0, last: 0, whine: 0, whined: 0, limped: 0 };
}

/** Of this start, not of this moment: a belt that has stopped screaming by itself has still screamed. Unless somebody has seen to it. */
export function verdict({ runs, squealed, last, whined, limped, eased }: Ear): Heard {
  if (runs === 0) return 'none';
  if (limped > HOLE) return 'limps';
  if (squealed > LOUD && last > 1.2) return 'squeals';
  if (runs >= ENOUGH && whined > FAINT) return 'whines';
  if (eased) return 'eased';
  if (runs < ENOUGH) return 'wait';
  return squealed > FAINT ? 'chirps' : 'quiet';
}
