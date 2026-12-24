/** The same chain without loudspeakers: for tests, and for pictures of what one would hear. */
import type { Bank } from './bank';
import { createMixer, decibels, type Veil } from './mixer';
import { createPlayer } from './player';
import type { Played } from './diary';
import type { Harmony } from './notes';
import type { Loop, SoundOptions } from './rules';
import { createHouse, type Ear, type Spot } from './space';
import { createChain } from './speaker';
import { RATE, type SoundId } from './table';

/** Samples that a browser works out at once. */
const BLOCK = 128;

export interface Scripted {
  /** Seconds from the beginning. */
  time: number;
  /** A sound that starts, or one that sounds without end. */
  id?: SoundId;
  loop?: boolean;
  options?: SoundOptions;
  /** Or something that changes. */
  veil?: Veil;
  ear?: Ear;
  harmony?: Harmony;
  /** Music from a file, from so many seconds on. */
  song?: { url: string; from?: number; db?: number };
  /** Where the radio stands, from which it comes, or the piano upstairs. Without either it goes straight into the ears. */
  radio?: Spot;
  piano?: Spot;
  /** Everything that sounds without end from now on, as the rules say it. */
  loops?: readonly Loop[];
  /** The doors that stand open from now on. */
  doors?: readonly string[];
}

export interface Rendered {
  rate: number;
  /** Left and right as 32-bit floats, in base64: numbers would take minutes on their way out of the page. */
  channels: [string, string];
  diary: Played[];
  /** The largest number of voices at one time. */
  most: number;
}

export async function render(bank: Bank, script: readonly Scripted[], seconds: number): Promise<Rendered> {
  const context = new OfflineAudioContext({ numberOfChannels: 2, length: Math.ceil(seconds * RATE), sampleRate: RATE });
  const mixer = createMixer(context);
  const player = createPlayer(1, Infinity);
  const house = createHouse((room) => room === 'shop' || room === 'back');
  mixer.rooms.inside.resize(house.echo(4, -3));
  const doors = new Set<string>();
  player.house(house, doors);
  player.use({ mixer, bank });
  const chain = createChain(mixer);
  chain.through(script.some(({ radio }) => radio) ? 'radio' : script.some(({ piano }) => piano) ? 'upstairs' : 'straight');
  const songs = new Map<string, AudioBuffer>();
  for (const { song } of script) if (song && !songs.has(song.url)) songs.set(song.url, await context.decodeAudioData(await (await fetch(song.url)).arrayBuffer()));

  let radio: Spot | undefined;
  let ear: Ear = { x: 4, y: 1.62, z: -3, heading: Math.PI };
  let loops: Loop[] = [];
  let most = 0;
  const act = (time: number, steps: readonly Scripted[]) => {
    for (const step of steps) {
      ear = step.ear ?? ear;
      radio = step.radio ?? step.piano ?? radio;
      if (step.loops) loops = [...step.loops];
      if (!step.doors) continue;
      doors.clear();
      for (const id of step.doors) doors.add(id);
    }
    if (radio) chain.hear(house.hear(ear, radio, doors));
    player.frame(time, Math.floor(time * 10), ear);
    for (const { id, loop, options = {}, veil, harmony, song } of steps) {
      if (song) {
        const source = new AudioBufferSourceNode(context, { buffer: songs.get(song.url) ?? null });
        source.connect(new GainNode(context, { gain: decibels(song.db ?? 0) })).connect(chain.input);
        source.start(0, song.from ?? 0);
      }
      if (veil) mixer.veil(veil);
      if (harmony) player.harmony = harmony;
      if (!id) continue;
      if (loop) loops.push({ key: id, sound: id, ...options });
      else player.play(id, options, 'script');
    }
    player.loops(loops);
    const now = context.currentTime;
    most = Math.max(most, player.voices?.active.filter((voice) => voice.from <= now && voice.until > now).length ?? 0);
  };

  // An offline context can stop at a given time and let us act, as if somebody played. It stops only between two
  // blocks, and once at each: so steps in the same block belong together.
  const blockOf = (time: number) => Math.round((Math.max(0, time) * RATE) / BLOCK) * BLOCK / RATE;
  const moments = [...new Set(script.map(({ time }) => blockOf(time)))].filter((time) => time > 0 && time < seconds);
  const at = (moment: number) => script.filter(({ time }) => blockOf(time) === moment);
  act(0, at(0));
  for (const time of moments) {
    const steps = at(time);
    void context.suspend(time).then(() => {
      act(time, steps);
      return context.resume();
    });
  }
  const buffer = await context.startRendering();
  return { rate: RATE, channels: [encode(buffer.getChannelData(0)), encode(buffer.getChannelData(1))], diary: player.diary.read(), most };
}

function encode(samples: Float32Array): string {
  const bytes = new Uint8Array(samples.buffer, samples.byteOffset, samples.byteLength);
  let text = '';
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(text);
}
