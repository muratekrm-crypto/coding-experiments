/** Every voice the worklet can host. A new voice needs one line in each of the two lists. */
import type { Voice } from '../dsp/core.ts';
import { ENGINE_OUTPUTS, Engine } from '../dsp/engine.ts';
import type { EngineParams } from '../dsp/engine.ts';
import { SQUEAL_OUTPUTS, Squeal } from '../dsp/squeal.ts';
import type { SquealParams } from '../dsp/squeal.ts';
import { HIT_OUTPUTS, Hit } from '../dsp/hit.ts';
import type { HitParams } from '../dsp/hit.ts';
import { RUB_OUTPUTS, Rub } from '../dsp/rub.ts';
import type { RubParams } from '../dsp/rub.ts';
import { NOISE_OUTPUTS, Noise } from '../dsp/noise.ts';
import type { NoiseParams } from '../dsp/noise.ts';
import { ROD_OUTPUTS, Rod } from '../dsp/noise-rod.ts';
import type { RodParams } from '../dsp/noise-rod.ts';
import type { BusId } from './levels.ts';

export interface VoiceParams {
  engine: EngineParams;
  squeal: SquealParams;
  hit: HitParams;
  rub: RubParams;
  noise: NoiseParams;
  rod: RodParams;
}

export type VoiceKind = keyof VoiceParams;

interface Maker<P> {
  readonly outputs: readonly string[];
  /** Where it goes unless somebody says otherwise. */
  readonly bus: BusId;
  make(sampleRate: number): Voice<P>;
}

export const VOICES: { readonly [K in VoiceKind]: Maker<VoiceParams[K]> } = {
  engine: { outputs: ENGINE_OUTPUTS, bus: 'engine', make: (rate) => new Engine(rate) },
  squeal: { outputs: SQUEAL_OUTPUTS, bus: 'engine', make: (rate) => new Squeal(rate) },
  hit: { outputs: HIT_OUTPUTS, bus: 'hands', make: (rate) => new Hit(rate) },
  rub: { outputs: RUB_OUTPUTS, bus: 'hands', make: (rate) => new Rub(rate) },
  noise: { outputs: NOISE_OUTPUTS, bus: 'engine', make: (rate) => new Noise(rate) },
  rod: { outputs: ROD_OUTPUTS, bus: 'rod', make: (rate) => new Rod(rate) },
};
