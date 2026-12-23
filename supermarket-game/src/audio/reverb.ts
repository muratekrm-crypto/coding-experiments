/** Two small rooms made of noise: a shop with wood and goods in it, and a narrow street. */
import { createRng, random } from '../shared/rng';

export interface Reverb {
  readonly input: AudioNode;
  /** Seconds until it is silent. The room changes without a click, and only if it is worth it. */
  resize(seconds: number): void;
}

/** A difference in length nobody hears. */
const SAME = 0.04;

export function createReverb(context: BaseAudioContext, out: AudioNode, kind: 'shop' | 'street' = 'shop'): Reverb {
  const input = new GainNode(context);
  let length = kind === 'street' ? 0.95 : 0.46;
  let tail = place(length);

  function place(seconds: number) {
    const convolver = new ConvolverNode(context, { disableNormalization: true, buffer: impulse(context, seconds, kind) });
    const level = new GainNode(context, { gain: 1 });
    input.connect(convolver).connect(level).connect(out);
    return { convolver, level };
  }

  return {
    input,
    resize(seconds) {
      if (Math.abs(seconds - length) < SAME) return;
      length = seconds;
      const old = tail;
      const now = context.currentTime;
      old.level.gain.setTargetAtTime(0, now, 0.08);
      setTimeout(() => {
        input.disconnect(old.convolver);
        old.level.disconnect();
      }, 1000);
      tail = place(seconds);
      tail.level.gain.setValueAtTime(0, now);
      tail.level.gain.setTargetAtTime(1, now, 0.08);
    },
  };
}

/** Left and right differ, so that the room lies around the head and not in it. */
function impulse(context: BaseAudioContext, seconds: number, kind: 'shop' | 'street'): AudioBuffer {
  const rate = context.sampleRate;
  const size = Math.ceil(seconds * 1.1 * rate);
  const buffer = new AudioBuffer({ length: size, sampleRate: rate, numberOfChannels: 2 });
  const street = kind === 'street';
  for (let channel = 0; channel < 2; channel++) {
    const rng = createRng(7 + channel, `reverb.${kind}`);
    const out = buffer.getChannelData(channel);
    // The first answers from walls, counters and ceiling; in the street from the house opposite.
    for (let i = 0; i < 9; i++) {
      const at = street ? 0.018 + 0.011 * i * (1 + 0.4 * random(rng)) : 0.0032 + 0.0031 * i * (1 + 0.5 * random(rng));
      const sample = Math.floor(at * rate);
      if (sample < size) out[sample] = (random(rng) < 0.5 ? -1 : 1) * 0.42 * 0.8 ** i * (street ? 0.6 : 1);
    }
    // The rest is noise that gets darker while it dies away: soap and paper swallow the high tones first.
    let [smooth, smoother] = [0, 0];
    const start = Math.floor((street ? 0.03 : 0.006) * rate);
    for (let i = start; i < size; i++) {
      const way = (i - start) / rate / seconds;
      const soft = Math.exp((-2 * Math.PI * (street ? 3400 : 5200) * (1 - 0.72 * Math.min(1, way))) / rate);
      smooth = smooth * soft + (random(rng) * 2 - 1) * (1 - soft);
      smoother = smoother * soft + smooth * (1 - soft);
      const rise = Math.min(1, (i - start) / (0.008 * rate));
      out[i] = (out[i] as number) + smoother * rise * 10 ** (-3 * way);
    }
    // The same energy for each size: how much of it is heard is decided by the sender.
    let energy = 0;
    let rumble = 0;
    for (let i = 0; i < size; i++) {
      rumble += ((out[i] as number) - rumble) * 0.018;
      out[i] = (out[i] as number) - rumble;
      energy += (out[i] as number) ** 2;
    }
    const scale = 1 / Math.sqrt(energy);
    for (let i = 0; i < size; i++) out[i] = (out[i] as number) * scale;
  }
  return buffer;
}
