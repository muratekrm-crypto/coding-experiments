/** Movement that answers a press. Movement that belongs to a state stands in the style sheets. */
import { cue } from './cues';
import { after } from './timers';
import { TIMES } from './tokens';

const EASE = 'cubic-bezier(0.2, 0.75, 0.25, 1)';

let less = false;
export function setLessMotion(on: boolean): void {
  less = on;
  document.documentElement.dataset['motion'] = on ? 'less' : 'full';
}
export const hasLessMotion = (): boolean => less;

/** Plays once on top of what the style sheets say. With less motion it is a short fade. */
export function play(element: Element | null, frames: Keyframe[], seconds: number, easing = EASE): Animation | null {
  if (!element) return null;
  if (less) return element.animate([{ opacity: 0.6 }, { opacity: 1 }], { duration: TIMES.flip * 1000 });
  return element.animate(frames, { duration: seconds * 1000, easing });
}

/** "No" without a word. */
export const shake = (element: Element | null) =>
  play(element, [{ translate: '0' }, { translate: '-5px' }, { translate: '4px' }, { translate: '-2px' }, { translate: '0' }], 0.2, 'linear');

/** A press by key looks like a press by hand. */
export const dip = (element: Element | null) => play(element, [{ translate: '0 2px' }, { translate: '0 2px', offset: 0.4 }, { translate: '0' }], TIMES.flip);

/** A number that has just changed jumps up or down to its place, like the wheels of a counter. */
export const roll = (element: Element | null, up: boolean) => play(element, [{ translate: `0 ${up ? 35 : -35}%`, opacity: 0.2 }, { translate: '0', opacity: 1 }], TIMES.flip);

/** A receipt or a coupon comes off along its holes and drops out of the picture; then `done` takes it away for good. */
export function tearOff(element: Element | null, done: () => void): void {
  cue('tear', { where: element });
  const frames = [{ translate: '0', rotate: '0deg' }, { translate: '0 0.5rem', rotate: '-1.2deg', offset: 0.35 }, { translate: '0 100vh', rotate: '3deg' }];
  // It stays away until `done` has worked.
  play(element, frames, TIMES.tear, 'ease-in')?.effect?.updateTiming({ fill: 'forwards' });
  after(TIMES.tear, done);
}
