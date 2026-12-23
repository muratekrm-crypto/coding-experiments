/**
 * The mixing desk, on any audio context: live, or offline in a test.
 *
 *     hands, room, people, ambience, reverberation → world ┐
 *     music → its own volume ──────────────────────────────┴→ soft low-pass ┬→ volume → limiter → out
 *     interface ────────────────────────────────────────────────────────────┘
 */
import type { SettingValues } from '../settings';
import { createReverb, type Reverb } from './reverb';
import type { Bus } from './table';

export type Volumes = Pick<SettingValues, 'volume' | 'volumeMusic' | 'volumeEffects' | 'volumeVoices' | 'volumeAmbience'>;

/** What lies over the whole picture. */
export interface Veil {
  /** Somebody talks to us: the radio makes room. */
  dialogue: boolean;
  /** The opera glasses: looking hard makes deaf. */
  glasses: boolean;
  paused: boolean;
}

export interface Mixer {
  readonly context: BaseAudioContext;
  readonly buses: Readonly<Record<Bus, GainNode>>;
  /** Sends into the reverberation of the room one is in, and of the street. */
  readonly rooms: Readonly<Record<'inside' | 'outside', Reverb>>;
  volumes(values: Volumes): void;
  veil(veil: Veil): void;
}

export const decibels = (db: number) => 10 ** (db / 20);

/** Ears count in steps, not in energy: half way up should sound half as loud. */
export const volumeCurve = (value: number) => Math.max(0, Math.min(1, value)) ** 2;

/** Seconds. Every change of volume takes its time, or it clicks. */
const GLIDE = 0.06;
const DUCK = 5;
const CEILING = decibels(-1.2);

/** Moves a parameter without a step. */
export function glide(parameter: AudioParam, value: number, context: BaseAudioContext, seconds = GLIDE): void {
  const now = context.currentTime;
  parameter.cancelScheduledValues(now);
  parameter.setTargetAtTime(value, now, seconds);
}

export function createMixer(context: BaseAudioContext, out: AudioNode = context.destination): Mixer {
  const gain = (to: AudioNode, value = 1) => {
    const node = new GainNode(context, { gain: value });
    node.connect(to);
    return node;
  };
  const volume = gain(createLimiter(context, out));
  const veiled = new BiquadFilterNode(context, { type: 'lowpass', frequency: 20000, Q: 0.4 });
  veiled.connect(volume);
  const world = gain(veiled);
  const music = gain(veiled);
  const buses = { music: gain(music), hands: gain(world), room: gain(world), people: gain(world), ambience: gain(world), interface: gain(volume) };

  return {
    context,
    buses,
    rooms: { inside: createReverb(context, world), outside: createReverb(context, world, 'street') },
    volumes(values) {
      glide(volume.gain, volumeCurve(values.volume), context);
      glide(buses.music.gain, volumeCurve(values.volumeMusic), context);
      glide(buses.people.gain, volumeCurve(values.volumeVoices), context);
      glide(buses.ambience.gain, volumeCurve(values.volumeAmbience), context);
      for (const bus of ['hands', 'room', 'interface'] as const) glide(buses[bus].gain, volumeCurve(values.volumeEffects), context);
    },
    veil({ dialogue, glasses, paused }) {
      glide(world.gain, paused ? 0 : glasses ? decibels(-3) : 1, context, 0.09);
      glide(music.gain, decibels((paused ? -6 : 0) - (glasses ? 3 : 0) - (dialogue && !paused ? DUCK : 0)), context, 0.18);
      glide(veiled.frequency, paused ? 650 : glasses ? 850 : 20000, context, 0.09);
    },
  };
}

/** Holds back what gets too loud, softly; and behind it a curve that no sample can pass, whatever happens. */
function createLimiter(context: BaseAudioContext, out: AudioNode): AudioNode {
  const [threshold, ratio] = [-9, 8];
  const limiter = new DynamicsCompressorNode(context, { threshold, knee: 0, ratio, attack: 0.002, release: 0.16 });
  // Browsers make everything louder behind a compressor, by this rule of the standard. We take it back.
  const madeUp = (threshold / ratio - threshold) * 0.6;
  // The curve reaches to ±2, so that overshoots of the attack are bent and not cut.
  const points = 4097;
  const curve = Float32Array.from({ length: points }, (_, i) => {
    const x = (i / (points - 1)) * 4 - 2;
    const knee = CEILING * 0.72;
    const over = Math.abs(x) - knee;
    return over <= 0 ? x : Math.sign(x) * (knee + (CEILING - knee) * Math.tanh(over / (CEILING - knee)));
  });
  const half = new GainNode(context, { gain: decibels(-madeUp) / 2 });
  const bend = new WaveShaperNode(context, { curve });
  limiter.connect(half).connect(bend).connect(out);
  return limiter;
}
