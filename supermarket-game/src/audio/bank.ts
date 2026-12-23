/** Loads the pack of sounds and turns its clips into samples, before the first click if the browser lets us. */
import { loadPack } from '../render/pack';
import { RATE, soundIds, sounds, type SoundId } from './table';

export interface Clip {
  buffer: AudioBuffer;
  /** Seconds: where a take begins, and how long it is. */
  take(index: number): { start: number; length: number };
}

export interface Bank {
  get(id: SoundId): Clip | null;
}

/** Where the click of the ruler sits in its clip: see art/sound/lib/codec.py. */
const RULER = 0.1 + 1 / RATE;

/** Resolves when all sounds are ready. Throws if the pack does not arrive; single clips that fail are named in `onError`. */
export async function loadBank(url: string, onError: (error: Error) => void): Promise<Bank> {
  const { blocks } = await loadPack(url);
  // Works without a click and without a device; a live context would complain in the console.
  const decoder = new OfflineAudioContext(1, 1, RATE);
  const decode = async (id: string): Promise<AudioBuffer> => {
    const block = blocks[id];
    if (!block) throw new Error(`The pack of sounds has no ${id}`);
    return decoder.decodeAudioData(new Uint8Array(block).buffer);
  };

  // Browsers differ in how much silence they leave before an MP3. A click at a known place tells how much this one does.
  const moved = loudest(await decode('ruler')) - RULER;
  const clips = new Map<SoundId, Clip>();
  await Promise.all(
    soundIds.map(async (id) => {
      try {
        const buffer = await decode(id);
        clips.set(id, {
          buffer,
          take(index) {
            const [start, length] = sounds[id].at[index] as [number, number];
            return { start: Math.max(0, start / RATE + moved), length: length / RATE };
          },
        });
      } catch (error) {
        onError(new Error(`The sound ${id} cannot be read`, { cause: error }));
      }
    }),
  );
  return { get: (id) => clips.get(id) ?? null };
}

function loudest(buffer: AudioBuffer): number {
  const samples = buffer.getChannelData(0);
  let at = 0;
  for (let i = 1; i < samples.length; i++) if (Math.abs(samples[i] as number) > Math.abs(samples[at] as number)) at = i;
  return at / buffer.sampleRate;
}
