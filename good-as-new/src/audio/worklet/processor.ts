/**
 * Runs on the browser's audio thread. One module for everything: any number of voices, the room
 * and the limiter. All it does is carry samples; the sound itself is made in `dsp`.
 */
import type { Voice } from '../dsp/core.ts';
import { Rest } from './rest.ts';
import { Limiter, Room } from './room.ts';
import type { PlaceId } from './room.ts';
import { VOICES } from './voices.ts';
import type { VoiceKind } from './voices.ts';

// The audio thread's own globals, which TypeScript's DOM library doesn't describe.
declare const sampleRate: number;
declare function registerProcessor(name: string, processor: unknown): void;
declare class AudioWorkletProcessor {
  readonly port: MessagePort;
  constructor(options?: unknown);
}

type Channels = readonly (readonly Float32Array[])[];

class VoiceHost extends AudioWorkletProcessor {
  readonly #voice: Voice<object>;
  readonly #buffers: Float32Array[] = [];
  readonly #rest: Rest;
  #alive = true;

  constructor(options: { processorOptions: { kind: VoiceKind } }) {
    super(options);
    const { make, apart } = VOICES[options.processorOptions.kind];
    this.#voice = make(sampleRate) as Voice<object>;
    this.#rest = new Rest(this.#voice.outputs.length, sampleRate, apart);
    this.port.onmessage = ({ data }: MessageEvent<object | null>) => {
      if (data === null) {
        this.#alive = false;
        return;
      }
      this.#voice.set(data);
      this.#rest.hear();
    };
  }

  process(_inputs: Channels, outputs: Channels): boolean {
    const count = this.#voice.outputs.length;
    for (let k = 0; k < count; k++) this.#buffers[k] = outputs[k]![0]!;
    const n = this.#buffers[0]!.length;
    this.#voice.render(this.#buffers, n);
    const news = this.#rest.step(this.#buffers, n);
    if (news !== null) this.port.postMessage(news);
    return this.#alive;
  }
}

class RoomHost extends AudioWorkletProcessor {
  readonly #room = new Room(sampleRate);

  constructor(options: unknown) {
    super(options);
    this.port.onmessage = ({ data }: MessageEvent<PlaceId>) => this.#room.set(data);
  }

  process([input]: Channels, [output]: Channels): boolean {
    const x = input?.[0];
    if (x) this.#room.render(x, output![0]!, output![1]!, x.length);
    return true;
  }
}

class LimiterHost extends AudioWorkletProcessor {
  readonly #limiter = new Limiter(sampleRate);

  process([input]: Channels, [output]: Channels): boolean {
    const [left, right] = output as readonly [Float32Array, Float32Array];
    if (input?.[0]) {
      left.set(input[0]);
      right.set(input[1] ?? input[0]);
    }
    this.#limiter.render(left, right, left.length);
    return true;
  }
}

registerProcessor('gan-voice', VoiceHost);
registerProcessor('gan-room', RoomHost);
registerProcessor('gan-limiter', LimiterHost);
