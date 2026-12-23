// The desk: the sound card (if there is one), the clock, a channel for each kind of sound, and one gentle hand on the total.
// Everything here may be called at any time. Without a context, or while it sleeps, the calls do nothing and nobody notices.
import { openAir } from './air.ts';
import { db, mix, RATE, type Wave } from './dsp.ts';

export const BUSES = ['hand', 'land', 'post', 'room', 'music', 'interface'] as const;
export type Bus = (typeof BUSES)[number];

export interface Channel {
  /** Play into this. */
  readonly input: AudioNode;
  /** The same sound again, as much of it as should come back from the hills. */
  readonly air: AudioNode;
}

interface Strip extends Channel { input: GainNode; air: GainNode; duck: GainNode; duckAir: GainNode }

export interface EngineOptions {
  /** A context that exists already: an OfflineAudioContext for tests and pictures. */
  context?: BaseAudioContext;
  /** Makes the context at the first press. May throw or be missing: then the game is silent. */
  make?: () => AudioContext;
  /** Seconds that go on by themselves, for `now` while there is no context. */
  clock?: () => number;
}

// The limiter touches only what would come near the top. The browser's own compressor looks 6 ms ahead, so all sound leaves
// 6 ms late, and it lifts everything by a fixed amount (0.6 of what it would take off a full-scale sound), which we take back.
const LIMIT = { threshold: -3, ratio: 20 };
const LIFT = 0.6 * -(LIMIT.threshold - LIMIT.threshold / LIMIT.ratio);
export const LATENCY = 0.006;
/** Nothing leaves louder than this, in dB below full scale. */
export const CEILING = -1.2;

const FADE = 0.06;

/** Straight up to a knee, then bending towards the ceiling, which it cannot pass. */
function safety(): Float32Array<ArrayBuffer> {
  const n = 4097;
  const top = db(CEILING);
  const knee = db(-2.6);
  return Float32Array.from({ length: n }, (_, i) => {
    const x = (i / (n - 1)) * 2 - 1;
    const a = Math.abs(x);
    return Math.sign(x) * (a < knee ? a : knee + (top - knee) * Math.tanh((a - knee) / (top - knee)));
  });
}

export class Engine {
  private readonly make?: () => AudioContext;
  private readonly clock: () => number;
  private ctx?: BaseAudioContext;
  private strips?: Record<Bus, Strip>;
  private fader?: GainNode;
  private total?: GainNode;
  private readonly volumes = Object.fromEntries([...BUSES, 'all'].map((b) => [b, 1])) as Record<Bus | 'all', number>;
  private stopped = false;
  private sleep?: ReturnType<typeof setTimeout>;
  private readonly offline: boolean;
  private readonly listeners: (() => void)[] = [];

  constructor({ context, make = () => freshContext(), clock = () => performance.now() / 1000 }: EngineOptions = {}) {
    this.make = make;
    this.clock = clock;
    this.offline = !!context && 'startRendering' in context;
    if (context) this.build(context);
  }

  /** Where nodes are made. Only there once the player has pressed something. */
  get context(): BaseAudioContext | undefined {
    return this.ctx;
  }

  /** True if a sound asked for now would be heard. */
  get live(): boolean {
    return !!this.ctx && !this.stopped && (this.offline || this.ctx.state === 'running');
  }

  /** Seconds. Goes on evenly while sound is live; every time given to a sound is on this clock. Do not keep one across `wake`. */
  get now(): number {
    return this.ctx ? this.ctx.currentTime : this.clock();
  }

  /** When to start a node so that it is heard at `at`: the limiter's delay is taken off, as far as there is time for it. */
  start(at: number): number {
    return Math.max(at - LATENCY, this.now);
  }

  /** Calls back each time sound becomes live, so that lasting sounds can be set up. At once if it is already. */
  whenLive(act: () => void): void {
    this.listeners.push(act);
    if (this.live) act();
  }

  /** To be called from a press of a key or button; browsers allow no sound before one. True if there is sound now. */
  async wake(): Promise<boolean> {
    if (this.offline) return true;
    try {
      if (!this.ctx || this.ctx.state === 'closed') {
        if (!this.make) return false;
        this.build(this.make());
      }
      const ctx = this.ctx as AudioContext;
      if (this.stopped) return false;
      if (ctx.state !== 'running') {
        // Where there is no sound card this promise may stay open for ever.
        await Promise.race([ctx.resume(), new Promise((done) => setTimeout(done, 1500))]);
      }
    } catch {
      return false;
    }
    return this.live;
  }

  /** Wakes at the player's first press, and again after a phone call, a nap or anything else that took the sound away. */
  wakeOn(target: EventTarget): () => void {
    const press = () => {
      if (!this.live && !this.stopped) void this.wake();
    };
    const kinds = ['pointerdown', 'pointerup', 'keydown'];
    for (const k of kinds) target.addEventListener(k, press, { capture: true, passive: true });
    return () => kinds.forEach((k) => target.removeEventListener(k, press, { capture: true }));
  }

  bus(name: Bus): Channel | undefined {
    return this.strips?.[name];
  }

  /** The player's sliders, 0 to 1. Squared, because that is how even steps of a slider sound even. */
  volume(name: Bus | 'all', value: number, seconds = 0.12, at = this.now): void {
    const v = Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 1;
    this.volumes[name] = v;
    if (!this.strips || !this.total) return;
    const params = name === 'all' ? [this.total.gain] : [this.strips[name].input.gain, this.strips[name].air.gain];
    for (const p of params) p.setTargetAtTime(v * v, at, seconds / 4);
  }

  /** Lowers a channel for a moment so that something else stands clear of it. */
  duck(name: Bus, at: number, depth: number, hold: number, release: number): void {
    const strip = this.strips?.[name];
    if (!strip) return;
    for (const { gain } of [strip.duck, strip.duckAir]) {
      gain.setTargetAtTime(db(-depth), Math.max(this.now, at - 0.02), 0.012);
      gain.setTargetAtTime(1, at + hold, release / 3);
    }
  }

  /** For menus and hidden windows. Fades, then stops the clock of sound, so that everything goes on later where it was. */
  pause(): void {
    if (this.stopped) return;
    this.stopped = true;
    this.fade(0);
    const ctx = this.ctx;
    if (!ctx || this.offline) return;
    clearTimeout(this.sleep);
    this.sleep = setTimeout(() => {
      if (this.stopped && ctx.state === 'running') (ctx as AudioContext).suspend().catch(() => {});
    }, FADE * 1000 + 60);
  }

  async resume(): Promise<boolean> {
    if (!this.stopped) return this.live;
    this.stopped = false;
    clearTimeout(this.sleep);
    if (!this.ctx) return false;
    const awake = await this.wake();
    if (!this.stopped) this.fade(1);
    return awake;
  }

  async close(): Promise<void> {
    const ctx = this.ctx;
    this.stopped = true;
    clearTimeout(this.sleep);
    this.ctx = this.strips = undefined;
    if (ctx && !this.offline && ctx.state !== 'closed') await (ctx as AudioContext).close().catch(() => {});
  }

  private fade(to: number): void {
    if (!this.fader) return;
    const { gain } = this.fader;
    // `now` stands at the start of the block being mixed; a ramp that began there would begin with a step.
    const at = this.now + 0.005;
    gain.cancelScheduledValues(at);
    gain.setTargetAtTime(to, at, FADE / 5);
  }

  private build(ctx: BaseAudioContext): void {
    const node = (value = 1) => {
      const g = ctx.createGain();
      g.gain.value = value;
      return g;
    };
    const sum = node();
    const hills = ctx.createConvolver();
    hills.normalize = false; // openAir has unit power already
    const sides = openAir().map((x) => atRate(x, ctx.sampleRate));
    const tail = ctx.createBuffer(2, sides[0].length, ctx.sampleRate);
    sides.forEach((x, i) => tail.copyToChannel(x, i));
    hills.buffer = tail;
    hills.connect(sum);

    const strips = Object.fromEntries(BUSES.map((name) => {
      const v = this.volumes[name] ** 2;
      const strip: Strip = { input: node(v), air: node(v), duck: node(), duckAir: node() };
      strip.input.connect(strip.duck).connect(sum);
      strip.air.connect(strip.duckAir).connect(hills);
      return [name, strip];
    })) as Record<Bus, Strip>;

    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = LIMIT.threshold;
    limiter.knee.value = 0;
    limiter.ratio.value = LIMIT.ratio;
    limiter.attack.value = 0.001;
    limiter.release.value = 0.12;
    const total = node(this.volumes.all ** 2);
    const fader = node(db(-LIFT));
    const guard = ctx.createWaveShaper();
    guard.curve = safety();
    const hush = node(this.stopped ? 0 : 1);
    sum.connect(total).connect(limiter).connect(fader).connect(guard).connect(hush).connect(ctx.destination);

    this.ctx = ctx;
    this.strips = strips;
    this.total = total;
    this.fader = hush;
    if (!this.offline) {
      ctx.addEventListener('statechange', () => {
        if (this.live) for (const act of this.listeners) act();
      });
    }
  }
}

/** A convolver, unlike a player of buffers, takes only its context's own rate. The hills are dark enough for straight lines. */
function atRate(x: Wave, rate: number): Wave {
  if (rate === RATE) return x;
  const speed = RATE / rate;
  const g = Math.sqrt(speed); // more samples a second, so each must weigh less
  return Float32Array.from({ length: Math.floor((x.length - 1) / speed) }, (_, i) => {
    const k = Math.floor(i * speed);
    return g * mix(x[k], x[k + 1], i * speed - k);
  });
}

/** Our own buffers are at this rate, so nothing need be converted twice; where that is refused, take what there is. */
function freshContext(): AudioContext {
  try {
    return new AudioContext({ latencyHint: 'interactive', sampleRate: RATE });
  } catch {
    return new AudioContext({ latencyHint: 'interactive' });
  }
}
