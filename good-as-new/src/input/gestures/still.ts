/** The two gestures of a hand that doesn't move: `click` and `hold`. */
import type { HoldReport, MakeRecogniser, Press, Recogniser, Report, Sample } from './types.ts';

const TREMBLE = 5;

const strays = (press: Press, sample: Sample, slop: number) => sample.at.distanceTo(press.at) > slop;

export const click: MakeRecogniser<'click'> = ({ slop = TREMBLE, within = 0.4 }, press): Recogniser => ({
  begun: false,
  sure: false,
  complete: true,
  over: false,
  add: (sample) => !strays(press, sample, slop),
  wait: (t) => t - press.t <= within,
  report: (base: Report) => base,
});

/** A press this long is no click any more. */
const MEANT = 0.18;

export const hold: MakeRecogniser<'hold'> = ({ seconds, slop = TREMBLE + 3 }, press): Recogniser<HoldReport> => {
  let progress = 0;
  let held = 0;
  return {
    get begun() {
      return held > 0;
    },
    get sure() {
      return held > MEANT;
    },
    get complete() {
      return progress >= 1;
    },
    get over() {
      return progress >= 1;
    },
    add: (sample) => !strays(press, sample, slop),
    wait(t) {
      held = t - press.t;
      progress = Math.min(1, held / Math.min(1, Math.max(0.01, seconds)) + 1e-9);
      return true;
    },
    report: (base) => ({ ...base, progress }),
  };
};
