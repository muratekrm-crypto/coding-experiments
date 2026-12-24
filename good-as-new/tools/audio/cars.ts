/**
 * The real thing: for each of the twelve noises a car of the simulation, with nothing else to be heard.
 * What people make of it is held against this by the scenes, the bench page and `alike.ts`.
 */
import type { EngineParams } from '../../src/audio/dsp/engine.ts';
import type { NoiseParams } from '../../src/audio/dsp/noise.ts';
import { InAir, QUEUE, engineOf } from '../../src/audio/machine.ts';
import { drive, signals, stepCar } from '../../src/sim/index.ts';
import type { CarRun, NoiseKind, Signals } from '../../src/sim/index.ts';
import type { Noise } from '../../src/audio/dsp/mouth-noises.ts';
import { KINDS } from './scenes-noises.ts';

const DT = 1 / 120;
/** Whoever does the noise afterwards stood at the open bonnet. */
const EAR = [0.15, 1.62, -2.2] as const;

/** Seconds into its scene at which each is worth hearing. The others idle, and always are. */
const FROM: Partial<Record<NoiseKind, number>> = { rattle: 2.5, hum: 1.5, clunk: 0.7, pop: 0.7 };
/** A loose shield is silent at idle and rattles at one speed only. */
const RATTLES_AT = 1900;

export interface Heard {
  noise: NoiseParams;
  /** Only for the cylinder that is missing. That is a noise of the engine itself. */
  engine?: Partial<EngineParams>;
}

export class Original {
  readonly #kind: NoiseKind;
  readonly #run: CarRun;
  readonly #air: InAir;
  #time = 0;
  #left = 0;
  #now: Signals;

  constructor(kind: NoiseKind) {
    this.#kind = kind;
    this.#run = KINDS[kind].car();
    this.#air = new InAir(this.#run);
    this.#now = signals(this.#run);
    this.#go(FROM[kind] ?? DT);
  }

  /** The next `dt` seconds. `ahead`: how long until they are heard. */
  next(dt: number, ahead = QUEUE): Heard {
    this.#go(dt);
    const noises = this.#now.noises.filter(({ kind }) => kind === this.#kind);
    const heard: Heard = { noise: { notes: this.#air.hear({ ...this.#now, noises }, EAR, ahead).map(({ note }) => note) } };
    if (this.#kind === 'miss') heard.engine = engineOf(this.#now, { character: 'saloon' }, ahead);
    return heard;
  }

  /** What somebody with good ears would say it does, as `sim/people` puts it. */
  get told(): Pick<Noise, 'rhythm' | 'rate' | 'loud'> {
    const { sync, rate, hz, loud } = this.#now.noises.filter(({ kind }) => kind === this.#kind).reduce((a, b) => (b.loud > a.loud ? b : a));
    const rhythm = this.#kind === 'miss' ? 'gap' : sync === 'event' ? 'once' : sync === 'belt' ? 'drifts' : rate > 0 ? 'even' : 'steady';
    return { rhythm, rate: hz, loud };
  }

  #go(seconds: number): void {
    const { cue, bend = (s: Signals) => s } = KINDS[this.#kind];
    this.#left += seconds;
    for (; this.#left > DT / 2; this.#left -= DT) {
      // The scenes also put a foot down. Nobody could say how fast that was.
      if (this.#kind === 'rattle') Object.assign(this.#run.live.wheel, { wish: 'rev', aim: RATTLES_AT });
      if (this.#kind === 'hum') cue?.(this.#time, this.#run);
      drive(this.#run, DT);
      stepCar(this.#run, DT);
      this.#time += DT;
      this.#now = bend(signals(this.#run), this.#time);
    }
  }
}
