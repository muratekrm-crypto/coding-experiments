// The open air: not a hall. A few faint answers from the wood's edge and the hills, and a thin dark tail between them.
import { ease, filter, RATE, white, type Wave } from './dsp.ts';
import { Random } from './random.ts';

const SECONDS = 1.2;

let made: readonly [left: Wave, right: Wave] | undefined;

/** The same for everyone, so it is made once. */
export const openAir = (): readonly [left: Wave, right: Wave] => (made ??= make(1));

function make(seed: number): readonly [left: Wave, right: Wave] {
  const r = new Random(seed);
  const side = () => {
    const tail = white(r, SECONDS);
    for (let i = 0; i < tail.length; i++) {
      const t = i / RATE;
      // It gathers for a moment, for the nearest wall of trees is some way off.
      tail[i] *= ease(0.008, 0.07, t) * Math.exp(-t / 0.15) * (1 - ease(SECONDS - 0.2, SECONDS, t));
    }
    // Every metre of air takes treble, so the tail grows darker as it goes.
    filter(tail, 'low', (t) => 900 + 3600 * Math.exp(-t / 0.16));
    filter(tail, 'high', 170);
    const answers = white(r, SECONDS);
    const hills = [0.094, 0.173, 0.291, 0.44].map((t, k) => ({ at: r.near(t, 0.07), long: 0.012 + 0.012 * k, gain: 0.55 * 0.62 ** k }));
    for (let i = 0; i < answers.length; i++) {
      const t = i / RATE;
      let g = 0;
      for (const h of hills) if (t > h.at && t < h.at + h.long * 6) g += h.gain * ((t - h.at) / h.long) * Math.exp(1 - (t - h.at) / h.long);
      answers[i] *= g;
    }
    filter(answers, 'low', 1500);
    filter(answers, 'high', 220);
    let power = 0;
    for (let i = 0; i < tail.length; i++) {
      tail[i] += answers[i];
      power += tail[i] * tail[i];
    }
    const g = 1 / Math.sqrt(power);
    for (let i = 0; i < tail.length; i++) tail[i] *= g;
    return tail;
  };
  return [side(), side()];
}
