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

/** Percent of one core a voice needs with these parameters. The best of a few runs, to leave out other programs. */
export function cost<K extends VoiceKind>(kind: K, params: Parameters<ReturnType<(typeof VOICES)[K]['make']>['set']>[0], rate = 48000): number {
  const voice = VOICES[kind].make(rate) as Voice<object>;
  const out = voice.outputs.map(() => new Float32Array(QUANTUM));
  voice.set(params);
  let best = Infinity;
  for (let round = 0; round < 6; round++) {
    const seconds = 3;
    const before = process.cpuUsage();
    for (let at = 0; at < seconds * rate; at += QUANTUM) voice.render(out, QUANTUM);
    const { user, system } = process.cpuUsage(before);
    // The first round still includes compiling.
    if (round > 0) best = Math.min(best, (user + system) / 1e4 / seconds);
  }
  return best;
}
