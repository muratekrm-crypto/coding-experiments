/**
 * The way from voices to loudspeakers: seven buses, places in the world, one room, one limiter.
 *
 * Everything here may be called at any time, also before the first click and on a machine without
 * sound. Nothing throws; it just stays quiet, and what was set is used once sound begins.
 */
import { Glides } from './glide.ts';
import { BEHIND_GLASS, BUSES, BUS_GAIN, COVERED, GLASS, IN_WORLD, distanceGain, echoGain } from './worklet/levels.ts';
import type { BusId } from './worklet/levels.ts';
import { Joined } from './worklet/rest.ts';
import type { Report } from './worklet/rest.ts';
import type { PlaceId } from './worklet/room.ts';
import { VOICES } from './worklet/voices.ts';
import type { VoiceKind, VoiceParams } from './worklet/voices.ts';

export type { BusId } from './worklet/levels.ts';
export type { PlaceId } from './worklet/room.ts';
export type { VoiceKind, VoiceParams } from './worklet/voices.ts';

export type Spot = readonly [x: number, y: number, z: number];

/** `locked` before the first click, `none` when this machine or browser won't make sound. */
export type SoundState = 'locked' | 'starting' | 'running' | 'none';

/** Parameters go to the audio thread at most this often, in milliseconds. */
const POST_EVERY = 15;
/** Seconds in which a moved sound or a changed level arrives. */
const GLIDE = 0.03;
/** The same for a hand that covers an ear. */
const COVER = 0.12;
/** Metres a place has to move, and how far a head has to turn, before anybody could hear it. */
const STEP = 0.004;

export interface VoiceHandle<K extends VoiceKind> {
  /** Any part of the parameters. Cheap: calls are collected and sent sixty times a second. */
  set(params: Partial<VoiceParams[K]>): void;
  /**
   * Where in the world an output sounds from. Outputs without a place sit in the listener's head.
   * It gets there in a few hundredths of a second, or at once with `glide` 0, for a voice that is silent.
   */
  move(output: string, spot: Spot, glide?: number): void;
  /** Loudness of the whole voice, 1 as it was made. */
  level(gain: number): void;
  /** Ends the voice for good. */
  stop(): void;
}

export interface VoiceOptions {
  bus?: BusId;
  spots?: Readonly<Record<string, Spot>>;
  level?: number;
  /** It is wide, like rain on a roof: left and right will do, which costs a tenth of a place one can point at. */
  wide?: boolean;
}

/** Anything that has to be rebuilt when sound begins. */
interface Live {
  begin(): void;
  /** The listener moved. */
  hear(): void;
}

interface Output {
  spot: Spot | null;
  /** How loud it is, the first thing behind the voice. */
  gain: GainNode | null;
  /** What distance leaves of it. */
  far: GainNode | null;
  panner: PannerNode | null;
  /** Where the panner has it. */
  placed: Spot | null;
  echo: GainNode | null;
}

export class AudioGraph {
  #state: SoundState = 'locked';
  #context: AudioContext | null = null;
  #unlocking: Promise<boolean> | null = null;
  #room: AudioWorkletNode | null = null;
  readonly #buses = new Map<BusId, GainNode>();
  /** Ways into the room: one for what is near the listener, one through the glass of the car. */
  #sendNear: GainNode | null = null;
  #sendGlass: AudioNode | null = null;
  readonly #glass: BiquadFilterNode[] = [];
  #tap: AnalyserNode | null = null;
  readonly #levels = new Map<BusId, number>(BUSES.map((bus) => [bus, 1]));
  /** What is left of the world while something is held to the ear, and the filter it goes through. */
  #cover: Partial<Record<BusId, number>> | null = null;
  #world: BiquadFilterNode | null = null;
  readonly #live = new Set<Live>();
  #place: PlaceId = 'shop';
  #volume = 1;
  #output: GainNode | null = null;
  #ear: { at: Spot; ahead: Spot; up: Spot } = { at: [0, 1.6, 0], ahead: [0, 0, -1], up: [0, 1, 0] };
  /** The ear as the browser knows it. */
  #put: readonly number[] = [];
  readonly #glides = new Glides();

  get state(): SoundState {
    return this.#state;
  }

  /** Seconds between giving a voice its parameters and hearing them. */
  get latency(): number {
    const context = this.#context;
    if (!context) return 0;
    const output = Number.isFinite(context.outputLatency) ? context.outputLatency : 0;
    return Math.min(0.25, (context.baseLatency || 0) + output);
  }

  /**
   * Call this inside the first click or key press; browsers allow no sound earlier. True when
   * sound is running. Safe to call again and again.
   */
  unlock(): Promise<boolean> {
    if (this.#state === 'running') {
      // A phone call or a closed laptop can put it back to sleep.
      if (this.#context?.state !== 'running') this.#context?.resume().catch(() => {});
      return Promise.resolve(true);
    }
    this.#unlocking ??= this.#begin().then((worked) => {
      this.#state = worked ? 'running' : 'none';
      this.#unlocking = null;
      return worked;
    });
    return this.#unlocking;
  }

  /** Stops and continues time for all sounds. */
  pause(on: boolean): void {
    const context = this.#context;
    if (!context) return;
    (on ? context.suspend() : context.resume()).catch(() => {});
  }

  /** 0 to 1, for the settings page. */
  volume(gain: number): void {
    this.#volume = gain;
    this.#glide(this.#output?.gain, gain);
  }

  /** 0 to 1 for one kind of sound. The rod has no level of its own: what it says is the engine, too. */
  level(bus: Exclude<BusId, 'rod'>, gain: number): void {
    this.#levels.set(bus, gain);
    if (bus === 'engine') this.#levels.set('rod', gain);
    for (const one of bus === 'engine' ? ['engine', 'rod'] as const : [bus]) this.#glide(this.#buses.get(one)?.gain, this.loudness(one));
  }

  /**
   * Something is held to the ear: `left` says how much of each bus still gets past it, and all of
   * it is dull. Null takes it away again. The levels of the settings stay as they are.
   */
  cover(left: Partial<Record<BusId, number>> | null): void {
    this.#cover = left;
    for (const bus of BUSES) this.#glide(this.#buses.get(bus)?.gain, this.loudness(bus), COVER);
    this.#glide(this.#world?.gain, left ? COVERED.gain : 0, COVER);
    for (const live of this.#live) live.hear();
  }

  /** What a bus lets through at this moment, settings and the rod at the ear included. */
  loudness(bus: BusId): number {
    return BUS_GAIN[bus] * this.#levels.get(bus)! * (this.#cover ? this.#cover[bus] ?? 1 : 1);
  }

  /** What is around the listener: shop, cabin or outside. */
  place(place: PlaceId): void {
    this.#place = place;
    this.#room?.port.postMessage(place);
    for (const pane of this.#glass) this.#glide(pane.gain, place === 'cabin' ? GLASS.gain : 0);
  }

  /** What leaves for the loudspeakers, for meters and tests. Null until sound runs. */
  get tap(): AnalyserNode | null {
    return this.#tap;
  }

  /** Where the listener's head is and where it looks. Once per frame is fine. */
  listen(at: Spot, ahead: Spot, up: Spot = [0, 1, 0]): void {
    this.#ear = { at, ahead, up };
    this.#placeEar();
    for (const live of this.#live) live.hear();
  }

  voice<K extends VoiceKind>(kind: K, { bus = VOICES[kind].bus, spots = {}, level = 1, wide = false }: VoiceOptions = {}): VoiceHandle<K> {
    const { outputs: names } = VOICES[kind];
    const outputs: Output[] = names.map((name) => ({ spot: spots[name] ?? null, gain: null, far: null, panner: null, placed: null, echo: null }));
    let node: AudioWorkletNode | null = null;
    let loudness = level;
    // Everything ever set, so a voice made before the first click starts in the right state.
    const known: Partial<VoiceParams[K]> = {};
    let pending: Partial<VoiceParams[K]> | null = null;
    let posted = 0;
    let timer: ReturnType<typeof setTimeout> | null = null;

    /** What the way to the ear leaves of an output. */
    const arrive = (output: Output, glide = GLIDE): void => {
      const { spot, far, echo } = output;
      const away = spot && this.#distance(spot);
      if (far && away !== null) this.#glide(far.gain, distanceGain(away), glide);
      if (echo) this.#glide(echo.gain, this.loudness(bus) * (away === null ? 1 : echoGain(away)), glide);
    };
    const joined = new Joined(names.length, (i, on) => {
      const output = outputs[i]!;
      if (!node || !output.gain) return;
      if (on) {
        arrive(output, 0);
        node.connect(output.gain, i);
      } else node.disconnect(output.gain, i);
    });
    const post = (params: Partial<VoiceParams[K]>): void => {
      posted = performance.now();
      pending = null;
      joined.say();
      node!.port.postMessage(params);
    };

    const live: Live = {
      begin: () => {
        const context = this.#context!;
        const master = this.#buses.get(bus)!;
        node = new AudioWorkletNode(context, 'gan-voice', {
          numberOfInputs: 0,
          numberOfOutputs: names.length,
          outputChannelCount: names.map(() => 1),
          processorOptions: { kind },
        });
        for (const output of outputs) {
          output.gain = new GainNode(context, { gain: loudness });
          if (IN_WORLD[bus]) {
            output.echo = new GainNode(context, { gain: 0 });
            output.gain.connect(output.echo).connect((BEHIND_GLASS[bus] ? this.#sendGlass : this.#sendNear)!);
          }
          this.#connect(output, master, wide);
        }
        node.port.onmessage = ({ data }: MessageEvent<Report>) => joined.hear(data);
        post(known);
      },
      hear: () => outputs.forEach((output, i) => { if (joined.has(i)) arrive(output); }),
    };
    this.#live.add(live);
    if (this.#state === 'running') live.begin();

    return {
      set: (params) => {
        Object.assign(known, params);
        if (!node) return;
        pending = { ...pending, ...params };
        if (timer !== null) return;
        const wait = POST_EVERY - (performance.now() - posted);
        if (wait <= 0) post(pending);
        else timer = setTimeout(() => {
          timer = null;
          if (node && pending) post(pending);
        }, wait);
      },
      move: (name, spot, glide) => {
        const output = outputs[names.indexOf(name)];
        if (!output) return;
        const had = output.spot !== null;
        output.spot = spot;
        if (!output.gain) return;
        if (had) this.#carry(output);
        else {
          output.gain.disconnect(this.#buses.get(bus)!);
          this.#connect(output, this.#buses.get(bus)!, wide);
        }
        arrive(output, glide);
      },
      level: (gain) => {
        loudness = gain;
        for (const output of outputs) this.#glide(output.gain?.gain, gain);
      },
      stop: () => {
        this.#live.delete(live);
        if (timer !== null) clearTimeout(timer);
        for (const output of outputs) this.#glide(output.gain?.gain, 0);
        const old = node;
        node = null;
        // Only once nobody hears it any more.
        if (old) setTimeout(() => {
          old.port.postMessage(null);
          old.disconnect();
        }, GLIDE * 8000);
      },
    };
  }

  async #begin(): Promise<boolean> {
    try {
      this.#state = 'starting';
      const context = new AudioContext({ latencyHint: 'interactive' });
      this.#context = context;
      // Has to happen while the click is still being handled, before anything is awaited.
      context.resume().catch(() => {});
      await loadModule(context);

      const limiter = new AudioWorkletNode(context, 'gan-limiter', { outputChannelCount: [2] });
      this.#output = new GainNode(context, { gain: this.#volume });
      limiter.connect(this.#output).connect(context.destination);
      this.#tap = new AnalyserNode(context, { fftSize: 8192, smoothingTimeConstant: 0 });
      this.#output.connect(this.#tap);
      this.#room = new AudioWorkletNode(context, 'gan-room', {
        outputChannelCount: [2], channelCount: 1, channelCountMode: 'explicit',
      });
      this.#room.port.postMessage(this.#place);
      // The rod is the one thing that doesn't come through the air.
      this.#world = new BiquadFilterNode(context, {
        type: 'highshelf', frequency: COVERED.hz, gain: this.#cover ? COVERED.gain : 0,
      });
      this.#world.connect(limiter);
      this.#room.connect(this.#world);
      this.#sendNear = new GainNode(context);
      this.#sendNear.connect(this.#room);
      this.#sendGlass = this.#pane(context, this.#room);
      for (const bus of BUSES) {
        const gain = new GainNode(context, { gain: this.loudness(bus) });
        gain.connect(BEHIND_GLASS[bus] ? this.#pane(context, this.#world) : IN_WORLD[bus] ? this.#world : limiter);
        this.#buses.set(bus, gain);
      }
      this.#placeEar();
      for (const live of this.#live) live.begin();
      return true;
    } catch {
      // No sound card, no AudioWorklet, or forbidden by the page around us. The game goes on.
      this.#context?.close().catch(() => {});
      this.#context = null;
      return false;
    }
  }

  /** A pane of glass on the way to `to`. It is only felt from inside the car. */
  #pane(context: AudioContext, to: AudioNode): AudioNode {
    const pane = new BiquadFilterNode(context, {
      type: 'highshelf', frequency: GLASS.hz, gain: this.#place === 'cabin' ? GLASS.gain : 0,
    });
    pane.connect(to);
    this.#glass.push(pane);
    return pane;
  }

  #connect(output: Output, to: AudioNode, wide: boolean): void {
    const from = output.gain!;
    if (!output.spot) {
      from.connect(to);
      return;
    }
    const context = this.#context!;
    // It only says from where. How far is a level like any other, and may glide.
    output.panner = new PannerNode(context, { panningModel: wide ? 'equalpower' : 'HRTF', distanceModel: 'inverse', rolloffFactor: 0 });
    output.placed = null;
    this.#carry(output);
    output.far = new GainNode(context, { gain: distanceGain(this.#distance(output.spot)) });
    from.connect(output.far).connect(output.panner).connect(to);
  }

  /**
   * A place is simply set, never glided to: the panner itself blends from one direction into the next. As long as a
   * place glides every single sample gets a direction of its own, which is three times the work for the audio thread,
   * and an exponential glide never ends.
   */
  #carry(output: Output): void {
    const { panner, spot, placed } = output;
    if (!panner || !spot || !spot.every(Number.isFinite)) return;
    if (placed && spot.every((v, i) => Math.abs(v - placed[i]!) < STEP)) return;
    output.placed = spot;
    [panner.positionX.value, panner.positionY.value, panner.positionZ.value] = spot;
  }

  #placeEar(): void {
    const ear = this.#context?.listener;
    if (!ear) return;
    const { at, ahead, up } = this.#ear;
    const now = [...at, ...ahead, ...up];
    if (!now.every(Number.isFinite) || (this.#put.length > 0 && now.every((v, i) => Math.abs(v - this.#put[i]!) < STEP))) return;
    this.#put = now;
    // Firefox had only the old functions for a long time.
    if (!ear.positionX) {
      ear.setPosition(...at);
      ear.setOrientation(...ahead, ...up);
      return;
    }
    [ear.positionX.value, ear.positionY.value, ear.positionZ.value] = at;
    [ear.forwardX.value, ear.forwardY.value, ear.forwardZ.value] = ahead;
    [ear.upX.value, ear.upY.value, ear.upZ.value] = up;
  }

  #distance([x, y, z]: Spot): number {
    const [a, b, c] = this.#ear.at;
    return Math.hypot(x - a, y - b, z - c);
  }

  #glide(param: AudioParam | undefined, value: number, seconds = GLIDE): void {
    if (param && this.#context && Number.isFinite(value)) this.#glides.to(param, value, this.#context.currentTime, seconds);
  }
}

/** Loads the worklet from memory. The file itself is one of the game's own, fetched like a script. */
async function loadModule(context: AudioContext): Promise<void> {
  // Asked for only here, so that everything else in this file also runs in Node.
  const { default: moduleUrl } = await import('./worklet/processor.ts?worker&url');
  if (import.meta.env.DEV) {
    // While developing it is many small files that import each other, which a blob couldn't find.
    await context.audioWorklet.addModule(moduleUrl);
    return;
  }
  const code = await (await fetch(moduleUrl)).text();
  const blob = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
  try {
    await context.audioWorklet.addModule(blob);
  } finally {
    URL.revokeObjectURL(blob);
  }
}

