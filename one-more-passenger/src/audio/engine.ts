import { hash, Rng } from '../engine/rng.ts';
import { DEEPEST, OPEN, veil } from './depth.ts';
import { Bank, type TakeName } from './sfx/bank.ts';
import { clamp, dB, Noise, num } from './sfx/dsp.ts';
import { HICAZ, newBreath, TimeLock, until, type Breath, type Tuning } from './sfx/timing.ts';

export { airflow, lungs, note, until, type Breath, type Tuning } from './sfx/timing.ts';

export const BUSES = ['effects', 'crowd', 'music', 'ui'] as const;
export type BusId = (typeof BUSES)[number];
export type VolumeId = BusId | 'master';

/** What the game tells the engine once per frame. */
export interface AudioFrame {
  /** Game time in seconds: `clock.time`. */
  time: number;
  /** Game seconds per real second, if not 1. */
  speed?: number;
  breath?: Partial<Breath>;
}

export interface Shot {
  take: TakeName;
  /** Which take; default: a random one, never the same twice in a row. */
  i?: number;
  bus?: BusId;
  /** dB on top of the take's own level */
  gain?: number;
  /** Speed, and with it pitch. */
  rate?: number;
  /** Seconds from now, default 0. */
  delay?: number;
  /** Place on the screen in design units, 0..1920. Default: the middle. */
  x?: number;
  /** In here with you: neither `muffle` nor `dive` touch it. */
  inside?: boolean;
  /** Act III: which bus it belongs to, 0 = the big one. How it sounds then follows from `dive`. Default 0. */
  level?: number;
  /** Low-pass in Hz. */
  dull?: number;
  /** Cut after this many seconds, with a short fade. */
  cut?: number;
  /** When there are too many sounds, the lowest goes first. Default 1. */
  rank?: number;
  /** Random spread of pitch and level: 1 = about a quarter tone and 1 dB. */
  vary?: number;
  /** At most this many of this take at once, default 6. */
  max?: number;
}

export interface Voice {
  readonly take: TakeName;
  readonly rank: number;
  readonly start: number;
  end: number;
  stop(fade?: number): void;
}

interface Playing extends Voice {
  nodes: AudioNode[];
}

interface Strip {
  /** From outside: passes the muffle. */
  outside: GainNode;
  inside: GainNode;
  muffle: BiquadFilterNode;
  hush: GainNode;
  duck: GainNode;
  volume: GainNode;
  ducks: { gain: number; until: number }[];
  ducked: number;
}

/** One bus of the desk on a level inside: colour → veil → wide and narrow → dry (no echo: everything in there is soft). */
interface Place {
  input: GainNode;
  veil: BiquadFilterNode;
  wide: GainNode;
  narrow: GainNode;
}
/** What is added for Act III when it is first asked for; until then not one node of it is there. */
interface Depths {
  /** By bus: the middle of the street, for when it is far away. */
  narrow: Record<Heard, GainNode>;
  /** By bus: past the echo. */
  dry: Record<Heard, { duck: GainNode; volume: GainNode }>;
  /** By level (1, 2) and bus. */
  places: Record<Heard, Place>[];
}
type Heard = 'effects' | 'crowd' | 'music';
const HEARD: readonly Heard[] = ['effects', 'crowd', 'music'];

export interface AudioOpts {
  seed?: number;
  /** For rendering to a file: an OfflineAudioContext. No gesture is needed then. */
  context?: BaseAudioContext;
  /** ms per frame spent on making sounds until all are made. */
  budget?: number;
}

/** At most this many one-shots at a time. */
export const MAX_VOICES = 40;
/** Room for each bus. Buttons are not in the street. */
const ROOM: Record<BusId, number> = { effects: 0.16, crowd: 0.2, music: 0.1, ui: 0 };
/** What the browser's compressor adds by itself (WebAudio spec, "makeup gain") at the settings below. */
const MAKEUP = 1.532;
const RANGE = 4;

/**
 * Everything audible goes through here.
 *
 *   shots, loops → bus (outside: muffle) → duck → volume → [pause] → compressor → rounding of peaks → master volume
 *
 * In Act III there are three worlds at once, one inside the other: `dive(depth)` says where the ear is, `level` where a sound is.
 *
 * The browser gives sound only after the player's first click or key, so `ctx` is null until then; calls before that do nothing.
 * Takes are made meanwhile. No worklets: a strict CSP refuses them, blob: included.
 */
export class AudioEngine {
  ctx: BaseAudioContext | null = null;
  readonly bank: Bank;
  /** For choices that only sound makes. Never the game's own. */
  readonly rng: Rng;
  /** Game time ↔ audio time. */
  readonly time = new TimeLock();
  /** Live object; the game sets it through `update`. */
  readonly breath: Breath = newBreath();
  /** The music sets this when it changes key; pops, coins and fanfares follow. */
  tuning: Tuning = HICAZ;

  private readonly budget: number;
  private readonly offline: boolean;
  private strips: Record<BusId, Strip> | null = null;
  private world: GainNode | null = null;
  /** The music has its own door out, so that a menu may keep it. */
  private band: GainNode | null = null;
  private out: GainNode | null = null;
  private readonly volumes: Record<VolumeId, number> = { master: 1, effects: 1, crowd: 1, music: 1, ui: 1 };
  private readonly voices = new Set<Playing>();
  private readonly lastTake = new Map<TakeName, number>();
  private readonly starters: ((ctx: BaseAudioContext) => void)[] = [];
  private readonly updaters: ((frame: AudioFrame) => void)[] = [];
  private readonly makers: ((ms: number) => boolean)[] = [];
  private turn = 0;
  private readonly offs: (() => void)[] = [];
  private waking = -1e9;
  private paused = false;
  private pausedBand = 0;
  private hidden = false;
  private muffled = 0;
  private deep = 0;
  private depths: Depths | null = null;
  private awake: ConstantSourceNode | null = null;
  private fixedNodes = 0;
  /** Loops add their nodes here, for `stats`. */
  loopNodes = 0;

  constructor(opts: AudioOpts = {}) {
    const seed = opts.seed ?? 1;
    this.bank = new Bank(seed);
    this.rng = new Rng(hash(`sound ${seed}`));
    this.budget = opts.budget ?? 3;
    this.offline = opts.context !== undefined;
    if (opts.context) this.build(opts.context);
  }

  // Life

  /** Starts sound at the first click, touch or key, and wakes it again whenever the system has put it to sleep. */
  listen(target: Window = window): this {
    const doc = target.document;
    const wake = (): void => this.wake();
    const look = (): void => (doc.hidden ? this.sleep() : this.unhide());
    // Which of these counts as a gesture differs between browsers and between mouse and touch; waking twice is harmless.
    for (const type of ['pointerdown', 'mousedown', 'pointerup', 'touchend', 'click', 'keydown'] as const) {
      target.addEventListener(type, wake, { capture: true, passive: true });
      this.offs.push(() => target.removeEventListener(type, wake, { capture: true }));
    }
    doc.addEventListener('visibilitychange', look);
    this.offs.push(() => doc.removeEventListener('visibilitychange', look));
    return this;
  }

  /** Call inside a click or key handler. `listen()` does it for you. */
  wake(): void {
    if (this.offline || this.hidden) return;
    if (!this.ctx) {
      try {
        this.build(new AudioContext({ latencyHint: 'interactive' }));
      } catch {
        return; // No sound card, or none for us: the game goes on in silence.
      }
    }
    const ctx = this.ctx as AudioContext | null;
    if (!ctx || ctx.state === 'running' || ctx.state === 'closed') return;
    this.waking = performance.now();
    ctx.resume().catch(() => {});
  }

  private sleep(): void {
    this.hidden = true;
    const ctx = this.ctx;
    if (!ctx || this.offline) return;
    this.out!.gain.setTargetAtTime(0, ctx.currentTime, 0.008);
    // Real time, not game time: this only lets the fade finish before the sound card stops.
    setTimeout(() => {
      if (this.hidden) (ctx as AudioContext).suspend().catch(() => {});
    }, 50);
  }

  private unhide(): void {
    this.hidden = false;
    const ctx = this.ctx as AudioContext | null;
    if (!ctx || this.offline) return;
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    this.setVolume('master', this.volumes.master);
  }

  /** Silences the street, not the buttons, so that a pause menu still clicks. `share`: how much of the music stays, 0..1. */
  pause(on: boolean, share = 0): void {
    const music = num(share);
    if (on === this.paused && music === this.pausedBand) return;
    this.paused = on;
    this.pausedBand = music;
    if (!this.ctx) return;
    const t = this.ctx.currentTime, tau = on ? 0.03 : 0.08;
    this.world!.gain.setTargetAtTime(on ? 0 : 1, t, tau);
    this.band!.gain.setTargetAtTime(on ? music : 1, t, tau);
  }

  dispose(): void {
    for (const off of this.offs.splice(0)) off();
    if (this.ctx && !this.offline) (this.ctx as AudioContext).close().catch(() => {});
    this.ctx = null;
    this.strips = null;
    this.depths = null;
    this.voices.clear();
  }

  /** True when a sound played now would be heard. While the machine sleeps, sounds are dropped, not saved up. */
  get on(): boolean {
    if (!this.ctx) return false;
    return this.offline || this.ctx.state === 'running' || performance.now() - this.waking < 400;
  }

  /** Audio time in seconds. */
  get now(): number {
    return this.ctx?.currentTime ?? 0;
  }

  /** Seconds between scheduling a sound and hearing it: compressor, mixer and sound card. */
  get latency(): number {
    const c = this.ctx as AudioContext | null;
    return 0.006 + (c?.baseLatency ?? 0) + (c?.outputLatency ?? 0);
  }

  /** Runs `fn` when sound becomes possible, or now if it already is. Build your nodes there. */
  onStart(fn: (ctx: BaseAudioContext) => void): void {
    if (this.ctx) fn(this.ctx);
    else this.starters.push(fn);
  }

  /** Runs `fn` in every `update`, once sound is on. */
  onUpdate(fn: (frame: AudioFrame) => void): () => void {
    this.updaters.push(fn);
    return () => void this.updaters.splice(this.updaters.indexOf(fn) >>> 0, 1);
  }

  /** Somebody else has sounds to make: `fn` works for about `ms` milliseconds and returns true when all is done. Takes turns with the bank. */
  alsoMake(fn: (ms: number) => boolean): void {
    this.makers.push(fn);
  }

  private make(): void {
    const other = this.makers[0];
    if (other && this.turn++ % 2 === 1) {
      if (other(this.budget)) this.makers.shift();
    } else if (this.bank.prepare(this.budget) && other && other(this.budget)) this.makers.shift();
  }

  /** Once per frame, from `clock.onFrame`. */
  update(told: AudioFrame): void {
    const frame = Number.isFinite(told.time) ? told : { ...told, time: this.time.game };
    this.inhale(frame.breath);
    if (!this.offline) this.make();
    if (!this.ctx) return;
    const now = this.now;
    this.time.tell(frame.time, now, Math.max(0, num(frame.speed, 1)));
    this.sweep(now);
    for (const id of BUSES) this.applyDucks(id, now);
    if (this.on) for (const fn of [...this.updaters]) fn(frame);
  }

  /** Takes over what makes sense. A breath that is no number would be the end of the band. */
  private inhale(b: Partial<Breath> = {}): void {
    const { breath } = this;
    breath.phase = num(b.phase, breath.phase);
    if (num(b.period) > 0) breath.period = b.period!;
    if (num(b.exhale) > 0 && b.exhale! < 1) breath.exhale = b.exhale!;
  }

  /** Audio time of the next moment at which the bar reaches `phase`, for example `breath.exhale`. */
  nextPhase(phase: number): number {
    return num(this.time.toAudio(this.time.game + until(this.breath, num(phase))), this.now);
  }

  // Mixing desk

  /** Where to plug in your own nodes. `inside` is not muffled. `level` as for `play`. */
  input(bus: BusId, inside = false, level = 0): AudioNode {
    if (!this.strips) throw new Error('AudioEngine.input: sound has not started; use onStart');
    if (level > 0 && !inside && bus !== 'ui') return this.dig().places[Math.min(DEEPEST, Math.round(level)) - 1]![bus].input;
    return inside ? this.strips[bus].inside : this.strips[bus].outside;
  }

  volume(id: VolumeId): number {
    return this.volumes[id];
  }

  /** 1 = as it was mixed; as on a slider, half of that sounds half as loud. Up to 1.3 (+4.5 dB) for those who want more. */
  setVolume(id: VolumeId, v: number): void {
    this.volumes[id] = clamp(v, 0, 1.3);
    if (!this.ctx) return;
    const nodes = id === 'master' ? [this.out!] : [this.strips![id].volume];
    if (this.depths && id !== 'master' && id !== 'ui') nodes.push(this.depths.dry[id].volume);
    for (const node of nodes) node.gain.setTargetAtTime(this.volumes[id] ** 1.7, this.now, 0.02);
  }

  /** Makes room: lowers a bus by `db` (negative) for `hold` seconds. Several at once do not add up; the deepest counts. */
  duck(bus: BusId, db: number, hold: number): void {
    if (!this.on) return;
    this.strips![bus].ducks.push({ gain: dB(Math.min(0, num(db))), until: this.now + num(hold) });
    this.applyDucks(bus, this.now);
  }

  /** 0 = in the street, 1 = deep inside the bus with the street outside. */
  muffle(amount: number): void {
    const a = clamp(amount);
    if (a === this.muffled) return;
    this.muffled = a;
    if (this.strips) for (const id of BUSES) this.applyMuffle(id);
  }

  /** How much of the street is shut out, 0..1. */
  get muffling(): number {
    return Math.max(this.muffled, Math.min(1, this.deep));
  }

  /**
   * Act III: where the ear is. 0 = in the street, 1 = in the belly, 2 = in the belly of the bus in there, and everything between. Call it
   * every frame with where the camera is; it may turn round at any point. `Sfx.dive` does it for you and adds the sound of the way.
   */
  dive(depth: number): void {
    const d = clamp(depth, 0, DEEPEST);
    if (d === this.deep) return;
    this.deep = d;
    if (!this.strips) return;
    this.dig();
    for (const id of HEARD) {
      this.applyMuffle(id);
      this.applyVeil(id);
    }
  }

  get depth(): number {
    return this.deep;
  }

  /** The two levels inside, for whom `veil` says what stands between them and the ear. */
  private applyVeil(id: Heard): void {
    this.depths!.places.forEach((p, k) => {
      const v = veil(id, k + 1, this.deep), now = this.now;
      p[id].veil.frequency.setTargetAtTime(Math.min(v.hz, this.ctx!.sampleRate / 2), now, NEAR);
      p[id].wide.gain.setTargetAtTime(v.gain * v.width, now, NEAR);
      p[id].narrow.gain.setTargetAtTime(v.gain * (1 - v.width), now, NEAR);
    });
  }

  private applyMuffle(id: BusId): void {
    if (id === 'ui') return;
    const s = this.strips![id], top = Math.min(20000, this.ctx!.sampleRate / 2);
    if (this.depths) {
      const v = veil(id, 0, this.deep), shut = top * (380 / top) ** this.muffled ** 0.6, g = v.gain * (1 - 0.62 * this.muffled), now = this.now;
      s.muffle.frequency.setTargetAtTime(Math.min(shut, v.hz), now, NEAR);
      s.hush.gain.setTargetAtTime(g * v.width, now, NEAR);
      this.depths.narrow[id].gain.setTargetAtTime(g * (1 - v.width), now, NEAR);
      return;
    }
    s.muffle.frequency.setTargetAtTime(top * (380 / top) ** this.muffled ** 0.6, this.now, 0.06);
    s.hush.gain.setTargetAtTime(1 - 0.62 * this.muffled, this.now, 0.06);
  }

  private applyDucks(id: BusId, now: number): void {
    const s = this.strips![id];
    if (s.ducks.length > 0) s.ducks = s.ducks.filter((d) => d.until > now);
    const g = s.ducks.reduce((m, d) => Math.min(m, d.gain), 1);
    if (g === s.ducked) return;
    s.duck.gain.setTargetAtTime(g, now, g < s.ducked ? 0.018 : 0.22);
    if (this.depths && id !== 'ui') this.depths.dry[id].duck.gain.setTargetAtTime(g, now, g < s.ducked ? 0.018 : 0.22);
    s.ducked = g;
  }

  // Sounds

  /** Place on the screen → left and right. Never fully to one side: that is unpleasant with headphones. */
  pan(x: number | undefined): number {
    return x === undefined ? 0 : clamp((num(x, 960) - 960) / 960, -1, 1) * 0.62;
  }

  /** Plays one take. Returns null when there is no sound, or no room for one this unimportant. */
  play(s: Shot): Voice | null {
    const ctx = this.ctx;
    if (!ctx || !this.on) return null;
    const vary = num(s.vary, 1), delay = num(s.delay), cut = s.cut === undefined ? undefined : num(s.cut);
    const away = s.inside || s.bus === 'ui' ? 0 : num(s.level) - this.deep;
    // Two walls in, a pin has dropped. And what is on another level gives way to what is on this one.
    if (away > 1.6) return null;
    const rank = num(s.rank, 1) - 3 * Math.min(1, Math.abs(away));
    const now = this.now;
    if (!this.makeRoom(s, rank, now)) return null;
    const r = this.rng;
    const i = s.i !== undefined && s.i >= 0 && s.i < this.bank.count(s.take) ? Math.floor(s.i) : this.choose(s.take);
    const rate = Math.max(0.02, num(s.rate, 1)) * 2 ** ((r.range(-0.5, 0.5) * vary) / 12);
    const gain = dB(Math.min(40, num(s.gain)) + r.range(-1, 1) * vary);
    const buffer = this.bank.buffer(s.take, i);
    const src = new AudioBufferSourceNode(ctx, { buffer, playbackRate: rate });
    const amp = new GainNode(ctx, { gain });
    const nodes: AudioNode[] = [src];
    if (s.dull !== undefined) nodes.push(new BiquadFilterNode(ctx, { type: 'lowpass', frequency: clamp(s.dull, 10, ctx.sampleRate / 2), Q: -3 }));
    nodes.push(amp);
    if (s.x !== undefined) nodes.push(new StereoPannerNode(ctx, { pan: this.pan(s.x) }));
    for (let k = 1; k < nodes.length; k++) nodes[k - 1]!.connect(nodes[k]!);
    nodes[nodes.length - 1]!.connect(this.input(s.bus ?? 'effects', s.inside, s.level));
    const start = now + delay;
    const length = Math.min(buffer.duration / rate, cut === undefined ? Infinity : cut + 0.08);
    src.start(delay > 0 ? start : 0);
    const v: Playing = {
      take: s.take, rank, start, end: start + length, nodes,
      stop: (wish = 0.03) => {
        const t = this.now, fade = Math.max(0.001, num(wish, 0.03));
        if (t >= v.end) return;
        if (t < v.start) {
          src.stop(0);
          v.end = t;
          return;
        }
        amp.gain.cancelScheduledValues(t);
        amp.gain.setTargetAtTime(0, t, fade / 4);
        src.stop(t + fade * 1.5);
        v.end = Math.min(v.end, t + fade * 1.5);
      },
    };
    if (cut !== undefined && cut < length) {
      amp.gain.setTargetAtTime(0, start + cut, 0.018);
      src.stop(start + length);
    }
    this.voices.add(v);
    return v;
  }

  private choose(name: TakeName): number {
    const n = this.bank.count(name);
    if (n === 1) return 0;
    const last = this.lastTake.get(name);
    let i = this.rng.int(last === undefined ? n : n - 1);
    if (last !== undefined && i >= last) i++;
    this.lastTake.set(name, i);
    return i;
  }

  private makeRoom(s: Shot, rank: number, now: number): boolean {
    this.sweep(now);
    let same = 0;
    let oldest: Playing | null = null, weakest: Playing | null = null;
    for (const v of this.voices) {
      if (v.take === s.take) {
        same++;
        if (!oldest || v.start < oldest.start) oldest = v;
      }
      if (!weakest || v.rank < weakest.rank || (v.rank === weakest.rank && v.start < weakest.start)) weakest = v;
    }
    if (same >= (s.max ?? 6)) {
      // A sound that is only planned gives way itself; one that plays is cut for the new one.
      if ((s.delay ?? 0) > 0) return false;
      this.drop(oldest!);
    } else if (this.voices.size >= MAX_VOICES) {
      if (weakest!.rank > rank) return false;
      this.drop(weakest!);
    }
    return true;
  }

  private drop(v: Playing): void {
    v.stop(0.012);
    // Leaves the count at once; its nodes follow when the fade is over.
    this.voices.delete(v);
    this.leaving.push(v);
  }
  private leaving: Playing[] = [];

  private sweep(now: number): void {
    const gone = (v: Playing): boolean => {
      if (v.end + 0.05 > now) return false;
      for (const n of v.nodes) n.disconnect();
      return true;
    };
    for (const v of this.voices) if (gone(v)) this.voices.delete(v);
    if (this.leaving.length > 0) this.leaving = this.leaving.filter((v) => !gone(v));
  }

  /** Stops every one-shot. */
  hushAll(fade = 0.05): void {
    for (const v of this.voices) v.stop(fade);
  }

  stats(): { state: string; voices: number; nodes: number; made: number; cost: number } {
    let nodes = this.fixedNodes + this.loopNodes;
    for (const v of this.voices) nodes += v.nodes.length;
    for (const v of this.leaving) nodes += v.nodes.length;
    return {
      state: this.ctx?.state ?? 'silent', voices: this.voices.size, nodes, made: this.bank.progress, cost: Math.round(this.bank.cost),
    };
  }

  // Wiring

  private build(ctx: BaseAudioContext): void {
    this.ctx = ctx;
    const sum = new GainNode(ctx);
    const comp = new DynamicsCompressorNode(ctx, { threshold: -14, knee: 10, ratio: 5, attack: 0.003, release: 0.16 });
    const trim = new GainNode(ctx, { gain: 1 / MAKEUP / RANGE });
    const round = new WaveShaperNode(ctx, { curve: rounding() });
    this.out = new GainNode(ctx, { gain: this.volumes.master ** 1.7 });
    sum.connect(comp).connect(trim).connect(round).connect(this.out).connect(ctx.destination);
    this.world = new GainNode(ctx, { gain: this.paused ? 0 : 1 });
    this.world.connect(sum);
    this.band = new GainNode(ctx, { gain: this.paused ? this.pausedBand : 1 });
    this.band.connect(sum);
    const room = new ConvolverNode(ctx, { buffer: roomSound(ctx.sampleRate, new Noise(new Rng(7))) });
    room.connect(this.world);

    const strip = (id: BusId): Strip => {
      const s: Strip = {
        outside: new GainNode(ctx), inside: new GainNode(ctx),
        muffle: new BiquadFilterNode(ctx, { type: 'lowpass', frequency: Math.min(20000, ctx.sampleRate / 2), Q: -3 }),
        hush: new GainNode(ctx), duck: new GainNode(ctx), volume: new GainNode(ctx, { gain: this.volumes[id] ** 1.7 }), ducks: [], ducked: 1,
      };
      if (id === 'ui') s.outside.connect(s.duck);
      else s.outside.connect(s.muffle).connect(s.hush).connect(s.duck);
      s.inside.connect(s.duck);
      s.duck.connect(s.volume).connect(id === 'ui' ? sum : id === 'music' ? this.band! : this.world!);
      if (ROOM[id] > 0) s.volume.connect(new GainNode(ctx, { gain: ROOM[id] })).connect(room);
      return s;
    };
    this.strips = { effects: strip('effects'), crowd: strip('crowd'), music: strip('music'), ui: strip('ui') };
    // Chromium lets a node without sound sleep, and starts a fade that was asked for meanwhile only when the next sound arrives:
    // the first shove after a dive would come through unmuffled. A silent source keeps the desk awake.
    const awake = (this.awake = new ConstantSourceNode(ctx, { offset: 0 }));
    for (const id of BUSES) for (const input of [this.strips[id].outside, this.strips[id].inside]) awake.connect(input);
    awake.start();
    this.fixedNodes = 9 + BUSES.length * 7;
    if (this.deep > 0) this.dig();
    if (this.muffled > 0 || this.deep > 0) for (const id of BUSES) this.applyMuffle(id);
    for (const fn of this.starters.splice(0)) fn(ctx);
  }

  /** Makes room for Act III beside what is there. Nothing that exists is moved, so nothing can click. */
  private dig(): Depths {
    if (this.depths) return this.depths;
    const ctx = this.ctx!, strips = this.strips!, top = Math.min(OPEN, ctx.sampleRate / 2);
    // One channel: what comes in from both sides goes out in the middle.
    const middle = (gain = 0): GainNode => new GainNode(ctx, { gain, channelCount: 1, channelCountMode: 'explicit' });
    const by = <T>(make: (id: Heard) => T): Record<Heard, T> => ({ effects: make('effects'), crowd: make('crowd'), music: make('music') });
    const narrow = by((id) => {
      const g = middle();
      strips[id].muffle.connect(g).connect(strips[id].duck);
      return g;
    });
    const dry = by((id) => {
      const d = { duck: new GainNode(ctx, { gain: strips[id].ducked }), volume: new GainNode(ctx, { gain: this.volumes[id] ** 1.7 }) };
      d.duck.connect(d.volume).connect(id === 'music' ? this.band! : this.world!);
      return d;
    });
    const places = [1, 2].map((level) => by((id): Place => {
      const v = veil(id, level, this.deep), input = new GainNode(ctx, { gain: NEARBY });
      // Plush swallows the edge of everything; and a toy has no belly.
      const colour = level === 1 ? new BiquadFilterNode(ctx, { type: 'highshelf', frequency: 5000, gain: -5 }) : new BiquadFilterNode(ctx, { type: 'highpass', frequency: 300, Q: 0 });
      const p: Place = {
        input, veil: new BiquadFilterNode(ctx, { type: 'lowpass', frequency: Math.min(v.hz, top), Q: -3 }), wide: new GainNode(ctx, { gain: v.gain * v.width }), narrow: middle(v.gain * (1 - v.width)),
      };
      input.connect(colour).connect(p.veil);
      p.veil.connect(p.wide).connect(dry[id].duck);
      p.veil.connect(p.narrow).connect(dry[id].duck);
      this.awake!.connect(input);
      return p;
    }));
    this.fixedNodes += 3 + 6 + 6 * 5;
    return (this.depths = { narrow, dry, places });
  }
}

/** Seconds in which the desk follows the ear: quick enough to belong to the picture, slow enough that no frame can be heard. */
const NEAR = 0.028;
/** What the missing echo leaves room for. */
const NEARBY = 1.12;

/** Straight up to 0.7, then bends and never reaches 1. */
function rounding(): Float32Array<ArrayBuffer> {
  const n = 8193, c = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = ((i / (n - 1)) * 2 - 1) * RANGE, a = Math.abs(x);
    c[i] = Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.27 * Math.tanh((a - 0.7) / 0.27));
  }
  return c;
}

/** A side street: a few walls close by, then half a second of soft dust. */
function roomSound(sr: number, noise: Noise): AudioBuffer {
  const n = Math.round(sr * 0.5);
  const b = new AudioBuffer({ length: n, numberOfChannels: 2, sampleRate: sr });
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch);
    let y = 0;
    for (let i = 0; i < n; i++) {
      const t = i / sr;
      // Walls swallow the high end first.
      const c = 0.5 * Math.exp(-t / 0.12) + 0.06;
      y += (noise.tick() - y) * c;
      d[i] = y * Math.exp(-t / 0.085) * Math.min(1, t / 0.012) * (1 - t / 0.5) * 0.9;
    }
    for (const [ms, g] of ch === 0 ? [[7.1, 0.5], [13.3, 0.34], [22.7, 0.22], [34.1, 0.13]] as const : [[8.9, 0.46], [11.7, 0.36], [25.3, 0.2], [31.9, 0.14]] as const) {
      const at = Math.round((ms / 1000) * sr);
      for (let k = 0; k < 24; k++) d[at + k]! += g * Math.exp(-k / 5) * 0.4;
    }
  }
  return b;
}
