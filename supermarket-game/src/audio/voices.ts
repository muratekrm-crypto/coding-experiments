/** Everything that sounds at this moment. There is room for so many; when it is full, the least important one gives way. */
import { glide, type Mixer } from './mixer';
import type { Heard } from './space';
import type { Bus, OwnId, SoundId } from './table';

export const MOST_VOICES = 32;
/** Seconds in which a voice that has to stop is gone: too short to notice, too long to click. */
const LEAVE = 0.012;

export interface VoiceOrder {
  id: SoundId | OwnId;
  buffer: AudioBuffer;
  /** Seconds in the buffer. */
  start: number;
  length: number;
  loop: boolean;
  /** When it starts, on the clock of the context; now if that has passed. */
  when: number;
  rate: number;
  gain: number;
  bus: Bus;
  /** Higher stays longer. */
  weight: number;
  /** How many of the same sound may overlap, within one line. */
  most: number;
  line: string;
  heard: Heard;
  /** Outdoors the street answers, not the shop. */
  outside: boolean;
  /** Seconds to rise from silence, for loops. */
  fade?: number;
}

export interface Voice {
  readonly id: SoundId | OwnId;
  readonly line: string;
  readonly weight: number;
  readonly from: number;
  readonly until: number;
  /** The ear or the source has moved. */
  hear(heard: Heard): void;
  /** Volume as in the order. */
  level(gain: number, seconds?: number): void;
  stop(fade?: number): void;
}

export interface Voices {
  /** null: there was no room for it. */
  play(order: VoiceOrder): Voice | null;
  readonly active: readonly Voice[];
  stopAll(fade?: number): void;
}

export function createVoices({ context, buses, rooms }: Mixer): Voices {
  let active: Voice[] = [];

  function start(order: VoiceOrder): Voice {
    const { buffer, loop, rate, heard } = order;
    const from = Math.max(order.when, context.currentTime);
    const source = new AudioBufferSourceNode(context, { buffer, playbackRate: rate, loop, loopStart: order.start, loopEnd: order.start + order.length });
    const muffle = new BiquadFilterNode(context, { type: 'lowpass', frequency: Math.min(heard.cutoff, context.sampleRate / 2), Q: 0.3 });
    const volume = new GainNode(context, { gain: order.fade ? 0 : order.gain });
    const place = new GainNode(context, { gain: heard.gain });
    const pan = new StereoPannerNode(context, { pan: heard.pan });
    const send = new GainNode(context, { gain: heard.gain * heard.wet });
    source.connect(muffle).connect(volume);
    volume.connect(place).connect(pan).connect(buses[order.bus]);
    volume.connect(send);
    // The interface has no room around it.
    if (order.bus !== 'interface') send.connect(rooms[order.outside ? 'outside' : 'inside'].input);
    if (order.fade) volume.gain.setTargetAtTime(order.gain, from, order.fade / 3);
    if (loop) source.start(from, order.start);
    else source.start(from, order.start, order.length);

    let until = loop ? Infinity : from + order.length / rate;
    const voice: Voice = {
      id: order.id,
      line: order.line,
      weight: loop ? Infinity : order.weight,
      from,
      get until() {
        return until;
      },
      hear(next) {
        glide(place.gain, next.gain, context, 0.04);
        glide(send.gain, next.gain * next.wet, context, 0.04);
        glide(pan.pan, next.pan, context, 0.04);
        glide(muffle.frequency, Math.min(next.cutoff, context.sampleRate / 2), context, 0.04);
      },
      level: (gain, seconds = 0.1) => glide(volume.gain, gain, context, seconds),
      stop(fade = LEAVE) {
        const now = context.currentTime;
        if (now >= until) return;
        until = now + fade;
        if (from > now) {
          source.stop();
          return;
        }
        glide(volume.gain, 0, context, fade / 5);
        source.stop(until + fade * 0.6);
      },
    };
    source.addEventListener('ended', () => {
      pan.disconnect();
      send.disconnect();
      active = active.filter((other) => other !== voice);
    });
    return voice;
  }

  return {
    play(order) {
      const at = Math.max(order.when, context.currentTime);
      const end = at + order.length / order.rate;
      active = active.filter((voice) => voice.until > context.currentTime);
      // Some wait for their turn: what counts is who sounds at the same time.
      const together = active.filter((voice) => voice.until > at && voice.from < end);
      const same = together.filter((voice) => voice.id === order.id && voice.line === order.line);
      if (same.length >= order.most) {
        // The oldest one is the most faded already.
        const [oldest] = same.toSorted((a, b) => a.from - b.from);
        if (oldest) leave(oldest);
      } else if (together.length >= MOST_VOICES) {
        const [least] = together.toSorted((a, b) => a.weight - b.weight || a.from - b.from);
        if (!least || least.weight > order.weight) return null;
        leave(least);
      }
      const voice = start(order);
      active.push(voice);
      return voice;
    },
    get active() {
      return active;
    },
    stopAll(fade) {
      for (const voice of active) voice.stop(fade);
      active = [];
    },
  };

  function leave(voice: Voice): void {
    voice.stop();
    active = active.filter((other) => other !== voice);
  }
}
