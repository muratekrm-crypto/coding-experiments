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
import { Band } from '../music/band.ts';
import type { BandParams } from '../music/band.ts';
import { RADIO_OUTPUTS, Radio } from '../music/radio-voice.ts';
import type { RadioParams } from '../music/radio-voice.ts';
import { BAND_OUTPUTS } from '../music/take.ts';
import { AIR_OUTPUTS, Air } from '../dsp/air.ts';
import type { AirParams } from '../dsp/air.ts';
import { BED_OUTPUTS, Bed } from '../dsp/air-bed.ts';
import type { BedParams } from '../dsp/air-bed.ts';
import { FAR_OUTPUTS, Far } from '../dsp/air-far.ts';
import type { FarParams } from '../dsp/air-far.ts';
import { MOTOR_OUTPUTS, Motor } from '../dsp/air-motor.ts';
import type { MotorParams } from '../dsp/air-motor.ts';
import { SHUTTER_OUTPUTS, Shutter } from '../dsp/hit-shutter.ts';
import type { ShutterParams } from '../dsp/hit-shutter.ts';
import { LIQUID_OUTPUTS, Liquid } from '../dsp/liquid.ts';
import type { LiquidParams } from '../dsp/liquid.ts';
import { RAIN_OUTPUTS, Rain } from '../dsp/liquid-rain.ts';
import type { RainParams } from '../dsp/liquid-rain.ts';
import { NOISE_OUTPUTS, Noise } from '../dsp/noise.ts';
import type { NoiseParams } from '../dsp/noise.ts';
import { ROD_OUTPUTS, Rod } from '../dsp/noise-rod.ts';
import type { RodParams } from '../dsp/noise-rod.ts';
import { MOUTH_OUTPUTS, Mouth } from '../dsp/mouth.ts';
import type { MouthParams } from '../dsp/mouth.ts';
import type { BusId } from './levels.ts';

export interface VoiceParams {
  engine: EngineParams;
  squeal: SquealParams;
  hit: HitParams;
  rub: RubParams;
  band: BandParams;
  radio: RadioParams;
  liquid: LiquidParams;
  air: AirParams;
  motor: MotorParams;
  shutter: ShutterParams;
  far: FarParams;
  bed: BedParams;
  rain: RainParams;
  noise: NoiseParams;
  rod: RodParams;
  mouth: MouthParams;
}

export type VoiceKind = keyof VoiceParams;

interface Maker<P> {
  readonly outputs: readonly string[];
  /** Where it goes unless somebody says otherwise. */
  readonly bus: BusId;
  /** Its outputs have nothing to do with each other. See `rest.ts`. */
  readonly apart?: boolean;
  make(sampleRate: number): Voice<P>;
}

export const VOICES: { readonly [K in VoiceKind]: Maker<VoiceParams[K]> } = {
  engine: { outputs: ENGINE_OUTPUTS, bus: 'engine', make: (rate) => new Engine(rate) },
  squeal: { outputs: SQUEAL_OUTPUTS, bus: 'engine', make: (rate) => new Squeal(rate) },
  hit: { outputs: HIT_OUTPUTS, bus: 'hands', make: (rate) => new Hit(rate) },
  rub: { outputs: RUB_OUTPUTS, bus: 'hands', make: (rate) => new Rub(rate) },
  band: { outputs: BAND_OUTPUTS, bus: 'music', make: (rate) => new Band(rate) },
  radio: { outputs: RADIO_OUTPUTS, bus: 'music', make: (rate) => new Radio(rate) },
  liquid: { outputs: LIQUID_OUTPUTS, bus: 'hands', make: (rate) => new Liquid(rate) },
  air: { outputs: AIR_OUTPUTS, bus: 'hands', make: (rate) => new Air(rate) },
  motor: { outputs: MOTOR_OUTPUTS, bus: 'hands', make: (rate) => new Motor(rate) },
  shutter: { outputs: SHUTTER_OUTPUTS, bus: 'hands', make: (rate) => new Shutter(rate) },
  far: { outputs: FAR_OUTPUTS, bus: 'street', make: (rate) => new Far(rate) },
  bed: { outputs: BED_OUTPUTS, bus: 'street', make: (rate) => new Bed(rate) },
  rain: { outputs: RAIN_OUTPUTS, bus: 'street', make: (rate) => new Rain(rate) },
  noise: { outputs: NOISE_OUTPUTS, bus: 'engine', apart: true, make: (rate) => new Noise(rate) },
  rod: { outputs: ROD_OUTPUTS, bus: 'rod', make: (rate) => new Rod(rate) },
  mouth: { outputs: MOUTH_OUTPUTS, bus: 'voices', make: (rate) => new Mouth(rate) },
};
