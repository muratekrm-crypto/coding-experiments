/** Plays a scene in Node exactly as the worklet would: parameters per frame, sound per 128 samples. */
import type { Voice } from '../../src/audio/dsp/core.ts';
import { VOICES } from '../../src/audio/worklet/voices.ts';
import type { VoiceKind } from '../../src/audio/worklet/voices.ts';
import type { Scene } from './scenes.ts';
import type { Stem } from './mix.ts';

const QUANTUM = 128;
const FRAME = 1 / 60;

interface Player {
  kind: VoiceKind;
  voice: Voice<object>;
  buffers: Float32Array[];
}

/** One stem per output of every voice the scene uses. */
export function perform(scene: Scene, rate = 48000): Stem[] {
  const lead = Math.round(((scene.lead ?? 0) * rate) / QUANTUM) * QUANTUM;
  const length = Math.round((scene.seconds * rate) / QUANTUM) * QUANTUM + lead;
  const players = new Map<VoiceKind, Player>();
  const frame = scene.start();
  let next = 0;
  for (let at = 0; at < length; at += QUANTUM) {
    const t = at / rate;
    while (t >= next) {
      const params = frame(Math.max(0, next - lead / rate), FRAME);
      for (const kind of Object.keys(params) as VoiceKind[]) {
        let player = players.get(kind);
        if (!player) {
          const voice = VOICES[kind].make(rate) as Voice<object>;
          player = { kind, voice, buffers: voice.outputs.map(() => new Float32Array(length)) };
          players.set(kind, player);
        }
        player.voice.set(params[kind]!);
      }
      next += FRAME;
    }
    for (const { voice, buffers } of players.values()) {
      voice.render(buffers.map((b) => b.subarray(at, at + QUANTUM)), QUANTUM);
    }
  }
  return [...players.values()].flatMap(({ kind, voice, buffers }) =>
    voice.outputs.map((name, i) => ({ name, bus: VOICES[kind].bus, sound: buffers[i]!.subarray(lead) })));
}

/** What a millisecond of `yard()` is worth: how long it takes when nothing else runs on the machine this was written on. */
const YARD = 15.5;
const LINE = new Float32Array(1024);

/** A piece of arithmetic that is always the same, a sine through a filter with a delay line, and the time of its own it took. */
function yard(): number {
  const before = process.cpuUsage();
  let a = 0;
  let b = 0;
  let x = 0;
  for (let i = 0; i < 1e6; i++) {
    x += 0.0371;
    const y = Math.sin(x) + 1.6 * a - 0.7 * b + 0.1 * LINE[i & 1023]!;
    b = a;
    a = y;
    LINE[i & 1023] = 0.3 * y;
  }
  const { user, system } = process.cpuUsage(before);
  return (user + system) / 1e3;
}

/**
 * Percent of one core that `work` needs for a second of sound, as if nothing else ran on the machine. Whoever shares a
 * processor makes everything dearer, also what one counts in one's own time, by a half or twice as much. But `yard()`,
 * done in between, gets dearer with it: a piece of work costs so and so many yards, however crowded it is.
 */
export function percent(work: () => void, rounds = 12): number {
  const each: number[] = [];
  for (let round = 0; round < rounds + 2; round++) {
    const [first, before] = [yard(), process.cpuUsage()];
    work();
    const { user, system } = process.cpuUsage(before);
    // The first two rounds still include compiling.
    if (round >= 2) each.push(((user + system) / 1e4 / ((first + yard()) / 2)) * YARD);
  }
  return each.sort((a, b) => a - b)[each.length >> 1]!;
}

/** Percent of one core a voice needs with these parameters. */
export function cost<K extends VoiceKind>(kind: K, params: Parameters<ReturnType<(typeof VOICES)[K]['make']>['set']>[0], rate = 48000): number {
  const voice = VOICES[kind].make(rate) as Voice<object>;
  const out = voice.outputs.map(() => new Float32Array(QUANTUM));
  voice.set(params);
  return percent(() => {
    for (let at = 0; at < rate; at += QUANTUM) voice.render(out, QUANTUM);
  });
}
