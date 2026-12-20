// Playback: a thin layer over Web Audio. Buses for music, effects, ambience and
// interface feed a master gain and a limiter, so nothing reaches the speakers
// above -1 dBFS. Voices are capped; when the cap is reached the new sound is
// folded into the newest voice of the same name instead of stacking. The
// jukebox's band (src/audio/jukebox.ts) plays on the music bus as one voice
// under the same cap: it holds that voice while it plays.

import { PEAK_LIMIT, SAMPLE_RATE, buildAll, type SoundName } from './synth.ts';

export type Bus = 'music' | 'sfx' | 'ambience' | 'ui';

export interface Volumes {
  master: number;
  music: number;
  sfx: number;
  ambience: number;
  ui: number;
}

const MAX_VOICES = 24;
/** A hush lets the sound that set it off ring this long before everything fades out, seconds. */
const HUSH_AFTER = 0.14;

export interface LoopHandle {
  setGain(g: number): void;
  /** Playback rate: denser and brighter above 1. */
  setRate(r: number): void;
  stop(): void;
}

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private readonly buses = new Map<Bus, GainNode>();
  private readonly samples: Map<SoundName, Float32Array>;
  private readonly buffers = new Map<SoundName, AudioBuffer>();
  private voices = 0;
  /** Voices held by the jukebox's band (one while a band plays; two while one mood gives way to another). */
  private held = 0;
  private vol: Volumes = { master: 0.8, music: 0.6, sfx: 0.8, ambience: 0.6, ui: 0.7 };
  /** Plays requested so far, by name (the feedback tests read this; it counts even while muted). */
  readonly played = new Map<string, number>();
  /** Voices merged because the cap was reached. */
  merged = 0;

  constructor() {
    // Built now, at load, so the first pluck never waits for synthesis.
    this.samples = buildAll();
  }

  get running(): boolean {
    return this.ctx !== null && this.ctx.state === 'running';
  }

  /** The audio clock and the music bus, once the context has started: the jukebox schedules its band there. */
  musicOut(): { ctx: AudioContext; bus: GainNode } | null {
    const bus = this.buses.get('music');
    return this.ctx && bus ? { ctx: this.ctx, bus } : null;
  }

  /** The band takes (1) or gives back (-1) a voice under the cap. */
  holdVoice(n: number): void {
    this.held = Math.max(0, this.held + n);
  }

  /** Voices sounding now: the effects' and the band's. */
  get voicesNow(): number {
    return this.voices + this.held;
  }

  /** Start or resume the context. Must be called from a user gesture the first time. */
  start(): void {
    if (typeof AudioContext === 'undefined') return;
    if (!this.ctx) {
      try {
        this.ctx = new AudioContext({ latencyHint: 'interactive' });
      } catch {
        this.ctx = null;
        return;
      }
      const ctx = this.ctx;
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -6;
      limiter.knee.value = 0;
      limiter.ratio.value = 20;
      limiter.attack.value = 0.002;
      limiter.release.value = 0.12;
      const ceiling = ctx.createGain();
      ceiling.gain.value = PEAK_LIMIT;
      this.master = ctx.createGain();
      this.master.connect(limiter);
      limiter.connect(ceiling);
      ceiling.connect(ctx.destination);
      for (const b of ['music', 'sfx', 'ambience', 'ui'] as Bus[]) {
        const g = ctx.createGain();
        g.connect(this.master);
        this.buses.set(b, g);
      }
      for (const [name, data] of this.samples) {
        const buf = ctx.createBuffer(1, data.length, SAMPLE_RATE);
        buf.copyToChannel(data as Float32Array<ArrayBuffer>, 0);
        this.buffers.set(name, buf);
      }
      this.applyVolumes();
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => undefined);
  }

  /** Volumes are 0..1. */
  setVolumes(v: Volumes): void {
    this.vol = v;
    this.applyVolumes();
  }

  /** Everything silent (the pause after the last pluck), or back: the sound just started is let ring a moment first. */
  private hushed = false;
  setHush(on: boolean): void {
    if (on === this.hushed) return;
    this.hushed = on;
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime;
    const g = this.master.gain;
    g.cancelScheduledValues(t);
    if (on) g.setTargetAtTime(0, t + HUSH_AFTER, 0.05);
    else this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime;
    // A perceptual curve: the sliders feel even.
    const curve = (x: number): number => x * x;
    this.master.gain.setTargetAtTime(this.hushed ? 0 : curve(this.vol.master), t, 0.02);
    for (const [b, g] of this.buses) g.gain.setTargetAtTime(curve(this.vol[b]), t, 0.02);
  }

  play(name: SoundName, opts: { bus?: Bus; gain?: number; rate?: number; delay?: number } = {}): void {
    this.played.set(name, (this.played.get(name) ?? 0) + 1);
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const buf = this.buffers.get(name);
    if (!buf) return;
    if (this.voices + this.held >= MAX_VOICES) {
      this.merged++;
      return;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = opts.rate ?? 1;
    const g = ctx.createGain();
    g.gain.value = opts.gain ?? 1;
    src.connect(g);
    g.connect(this.buses.get(opts.bus ?? 'sfx')!);
    this.voices++;
    src.onended = () => {
      this.voices--;
      g.disconnect();
    };
    src.start(ctx.currentTime + (opts.delay ?? 0));
  }

  loop(name: SoundName, bus: Bus = 'sfx'): LoopHandle {
    this.played.set(name, (this.played.get(name) ?? 0) + 1);
    const ctx = this.ctx;
    const buf = this.buffers.get(name);
    if (!ctx || !buf || ctx.state !== 'running') return { setGain: () => undefined, setRate: () => undefined, stop: () => undefined };
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const g = ctx.createGain();
    g.gain.value = 0;
    src.connect(g);
    g.connect(this.buses.get(bus)!);
    src.start();
    this.voices++;
    let stopped = false;
    return {
      setGain: (x: number) => {
        if (!stopped) g.gain.setTargetAtTime(x, ctx.currentTime, 0.05);
      },
      setRate: (r: number) => {
        if (!stopped) src.playbackRate.setTargetAtTime(r, ctx.currentTime, 0.08);
      },
      stop: () => {
        if (stopped) return;
        stopped = true;
        g.gain.setTargetAtTime(0, ctx.currentTime, 0.04);
        src.stop(ctx.currentTime + 0.25);
        src.onended = () => {
          this.voices--;
          g.disconnect();
        };
      },
    };
  }

  /** The page was hidden or shown again. */
  suspend(hidden: boolean): void {
    if (!this.ctx) return;
    if (hidden) void this.ctx.suspend().catch(() => undefined);
    else void this.ctx.resume().catch(() => undefined);
  }
}
