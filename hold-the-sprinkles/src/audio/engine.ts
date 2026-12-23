// Playback: a thin layer over Web Audio, following the mix's rules (mix.ts)
// and the table of cues (cues.ts).
//
// - Buses for music, effects, ambience and interface feed a master gain, the
//   limiter, a trim and the ceiling, so nothing reaches the speakers above
//   -1 dBFS. The same graph is built on an offline context for the renders
//   that measure it (src/audio/offline.ts).
// - Voices are capped at MAX_VOICES, the band's held voice included (D291).
//   Nothing is dropped: a play of a sound that started within MERGE_GAP of
//   another play of it (or within the window an event asks for) is folded
//   into that voice, a little louder; at the cap a new play is folded into
//   the newest voice of the same sound still ringing, or else the oldest
//   one-shot that has been heard (decoration first) gives way to it, faded
//   out in 15 ms as the new one starts; and if every voice is too fresh to
//   give way, into the newest voice there is.
// - Frequent sounds wander a little in pitch and time, as the table says,
//   from the engine's own seeded source.
// - The podcast preset: music off, effects and ambience at half level, and
//   only the cues that carry information sound (the rest are counted, not
//   played; their loops wait, and come in when the preset is turned off).
// - The context is made on the first user gesture and resumed on each later
//   one while it is not running; it is suspended while the page is hidden and
//   resumed when it is shown; if the browser stops it while the page is in
//   view, it is asked back at once (and again at the next gesture). Loops
//   asked for while it could not sound start as soon as it can.

import { RECIPES, SAMPLE_RATE, type SoundName } from './synth.ts';
import { cueOf, vary } from './cues.ts';
import { BUSES, FOLD_MAX, FOLD_SHARE, GIVE_WAY, LIMITER, MAX_VOICES, MERGE_GAP, MIN_HEARD, TRIM, busLevels, ceilingCurve, type Bus, type Volumes } from './mix.ts';

export type { Bus, Volumes } from './mix.ts';

/** A hush lets the sound that set it off ring this long before everything fades out, seconds. */
const HUSH_AFTER = 0.14;

export interface LoopHandle {
  setGain(g: number): void;
  /** Playback rate: denser and brighter above 1. */
  setRate(r: number): void;
  stop(): void;
}

export interface PlayOptions {
  /** The bus, when not the one the table gives the sound. */
  bus?: Bus;
  gain?: number;
  /** Playback rate (the table's wander is applied on top). */
  rate?: number;
  /** Seconds from now (the table's wander is added). */
  delay?: number;
  /** Fold into a play of the same sound starting within this many seconds (default MERGE_GAP). */
  merge?: number;
  /** Whether this play carries information, when not what the table says of the sound. */
  info?: boolean;
}

/** The graph every sound goes through. */
export interface MixGraph {
  master: GainNode;
  buses: Map<Bus, GainNode>;
  limiter: DynamicsCompressorNode;
  ceiling: WaveShaperNode;
}

/**
 * Build the mix's graph on a context: buses into the master, the limiter, the
 * trim and the ceiling into `out`; with `tap`, the master before the limiter
 * goes there too (the offline renders measure how hard the limiter works).
 */
export function buildGraph(ctx: BaseAudioContext, out: AudioNode, tap?: AudioNode): MixGraph {
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = LIMITER.threshold;
  limiter.knee.value = LIMITER.knee;
  limiter.ratio.value = LIMITER.ratio;
  limiter.attack.value = LIMITER.attack;
  limiter.release.value = LIMITER.release;
  const trim = ctx.createGain();
  trim.gain.value = TRIM;
  const ceiling = ctx.createWaveShaper();
  ceiling.curve = ceilingCurve() as Float32Array<ArrayBuffer>;
  ceiling.oversample = 'none';
  const master = ctx.createGain();
  master.connect(limiter);
  limiter.connect(trim);
  trim.connect(ceiling);
  ceiling.connect(out);
  if (tap) master.connect(tap);
  const buses = new Map<Bus, GainNode>();
  for (const b of BUSES) {
    const g = ctx.createGain();
    g.connect(master);
    buses.set(b, g);
  }
  return { master, buses, limiter, ceiling };
}

interface Voice {
  name: string;
  src: AudioBufferSourceNode;
  g: GainNode;
  /** Audio-clock start; when a one-shot ends (Infinity for a loop). */
  at: number;
  end: number;
  /** Its gain as asked, and as raised by plays folded into it. */
  base: number;
  level: number;
  loop: boolean;
  info: boolean;
  /** Still counted under the cap (a voice giving way stops counting at once). */
  counted: boolean;
}

interface Loop {
  name: SoundName;
  bus: Bus;
  info: boolean;
  gain: number;
  rate: number;
  voice: Voice | null;
  stopped: boolean;
}

/** What the test hooks read of the engine. */
export interface AudioProbe {
  /** The context's state ('none' before the first gesture). */
  state: string;
  /** Contexts made (one, unless the browser closed one). */
  contexts: number;
  /** Times the context came back to running after it had stopped. */
  recovered: number;
  voices: number;
  held: number;
  cap: number;
  /** The most voices counted at once since the last reset. */
  peakVoices: number;
  /** Plays folded into another voice; one-shots that gave way to a new sound; plays that found no room at all. */
  merged: number;
  gaveWay: number;
  dropped: number;
  /** Plays of decoration the podcast preset kept silent. */
  quieted: number;
  podcast: boolean;
  /** The gain of the master and of each bus now (the nodes' own values). */
  gains: Volumes;
  /** Loops running now, by name (0 for one waiting to start). */
  loops: Record<string, number>;
}

/** Building the sounds beside the page's other work: a stretch of it ends once it has taken this long (milliseconds). */
const PREPARE_MS = 6;

export class AudioEngine {
  /** The live context (null before the first gesture), and the context the graph is on (the live one or an offline one). */
  private live: AudioContext | null = null;
  private ctx: BaseAudioContext | null = null;
  private offline = false;
  private graph: MixGraph | null = null;
  private readonly samples = new Map<SoundName, Float32Array>();
  private readonly buffers = new Map<SoundName, AudioBuffer>();
  private voices: Voice[] = [];
  private sounding = 0;
  /** Voices held by the jukebox's band (one while a band plays; two while one mood gives way to another). */
  private held = 0;
  private readonly loops = new Set<Loop>();
  /** When each sound's newest voice was set to start (audio clock), for merging a burst after the voice has ended. */
  private readonly lastStart = new Map<string, number>();
  private vol: Volumes = { master: 0.8, music: 0.6, sfx: 0.8, ambience: 0.6, ui: 0.7 };
  private podcast = false;
  private hushed = false;
  /** The page is hidden: the context stays suspended until it is shown. */
  private hidden = false;
  private seed = 0x2545f491;
  /** Plays requested so far, by name (the feedback tests read this; it counts even while muted). */
  readonly played = new Map<string, number>();
  merged = 0;
  gaveWay = 0;
  dropped = 0;
  quieted = 0;
  peakVoices = 0;
  contexts = 0;
  recovered = 0;
  /** Counts the contexts the graph has been built on: the jukebox starts again when it changes. */
  generation = 0;

  /**
   * Build the sounds that are not built yet, a few milliseconds at a time with the page's other work let in between: most of a
   * second in all on a slow machine. Asked for once the title answers (main.ts), so that opening the page does not wait
   * for it (job M7-12) and the first pluck does not either.
   */
  async prepare(): Promise<void> {
    let from = performance.now();
    for (const [name, make] of RECIPES) {
      if (this.samples.has(name)) continue;
      if (performance.now() - from >= PREPARE_MS) {
        await new Promise((resolve) => setTimeout(resolve, 0));
        from = performance.now();
        // (the first click may have come meanwhile and built them all)
        if (this.samples.has(name)) continue;
      }
      this.samples.set(name, make());
    }
  }

  get running(): boolean {
    return this.live !== null && this.live.state === 'running';
  }

  /** The audio clock and the music bus of the live context, once it has started: the jukebox schedules its band there. */
  musicOut(): { ctx: AudioContext; bus: GainNode; gen: number } | null {
    const bus = this.graph?.buses.get('music');
    return this.live && bus ? { ctx: this.live, bus, gen: this.generation } : null;
  }

  /** A bus of the graph (the offline renders put the band's bars on the music bus). */
  busNode(b: Bus): GainNode | null {
    return this.graph?.buses.get(b) ?? null;
  }

  /** The band takes (1) or gives back (-1) a voice under the cap. */
  holdVoice(n: number): void {
    this.held = Math.max(0, this.held + n);
    this.peakVoices = Math.max(this.peakVoices, this.sounding + this.held);
  }

  /** Voices sounding now: the effects' and the band's. */
  get voicesNow(): number {
    return this.sounding + this.held;
  }

  /**
   * Start or resume the context: called on every user gesture (a click, a key, a gamepad button). The first
   * one makes it; later ones resume it while it is not running. Before the page has had a gesture at all
   * nothing is made (the browser would only refuse it).
   */
  start(): void {
    if (typeof AudioContext === 'undefined') return;
    if (this.live && this.live.state === 'closed') this.dropContext();
    if (!this.live) {
      const ua = typeof navigator === 'undefined' ? undefined : (navigator as { userActivation?: { hasBeenActive: boolean } }).userActivation;
      if (ua && !ua.hasBeenActive) return;
      let ctx: AudioContext;
      try {
        ctx = new AudioContext({ latencyHint: 'interactive' });
      } catch {
        return;
      }
      this.live = ctx;
      this.contexts++;
      this.attach(ctx, ctx.destination);
      ctx.addEventListener('statechange', () => this.stateChanged(ctx));
    }
    if (this.live.state !== 'running' && !this.hidden) void this.live.resume().catch(() => undefined);
  }

  /** Build the graph and the buffers on a context. */
  private attach(ctx: BaseAudioContext, out: AudioNode, tap?: AudioNode): void {
    this.ctx = ctx;
    this.generation++;
    this.graph = buildGraph(ctx, out, tap);
    this.buffers.clear();
    // (what prepare() has not come to yet is built now)
    for (const [name, make] of RECIPES) {
      let data = this.samples.get(name);
      if (!data) this.samples.set(name, (data = make()));
      const buf = ctx.createBuffer(1, data.length, SAMPLE_RATE);
      buf.copyToChannel(data as Float32Array<ArrayBuffer>, 0);
      this.buffers.set(name, buf);
    }
    this.applyVolumes(true);
  }

  /** Play through an offline context (the renders that measure the mix): the same graph and the same rules. */
  attachOffline(ctx: OfflineAudioContext, out: AudioNode, tap?: AudioNode): void {
    this.offline = true;
    this.attach(ctx, out, tap);
  }

  /** The browser closed the context: forget it and everything on it; the next gesture makes another. */
  private dropContext(): void {
    this.live = null;
    this.ctx = null;
    this.graph = null;
    this.buffers.clear();
    this.voices = [];
    this.sounding = 0;
    this.held = 0;
    for (const l of this.loops) l.voice = null;
  }

  private stateChanged(ctx: AudioContext): void {
    if (ctx !== this.live) return;
    const st = ctx.state as string;
    if (st === 'running') {
      this.recovered++;
      for (const l of this.loops) this.bind(l);
    } else if (st !== 'closed' && !this.hidden) {
      // stopped by the browser while the page is in view (another app took the device, an interruption):
      // asked back now; if that is refused, the next gesture asks again
      void ctx.resume().catch(() => undefined);
    }
  }

  /** The page was hidden or shown again. */
  suspend(hidden: boolean): void {
    this.hidden = hidden;
    const ctx = this.live;
    if (!ctx || ctx.state === 'closed') return;
    if (hidden) void ctx.suspend().catch(() => undefined);
    else void ctx.resume().catch(() => undefined);
  }

  /** Volumes are 0..1. */
  setVolumes(v: Volumes): void {
    this.vol = { ...v };
    this.applyVolumes();
  }

  /** The podcast preset on or off: the bus levels, and which loops may sound. */
  setPodcast(on: boolean): void {
    if (on === this.podcast) return;
    this.podcast = on;
    this.applyVolumes();
    for (const l of this.loops) {
      if (on && !l.info) this.unbind(l);
      else this.bind(l);
    }
  }

  /** Everything silent (the pause after the last pluck), or back: the sound just started is let ring a moment first. */
  setHush(on: boolean): void {
    if (on === this.hushed) return;
    this.hushed = on;
    if (!this.ctx || !this.graph) return;
    const t = this.ctx.currentTime;
    const g = this.graph.master.gain;
    g.cancelScheduledValues(t);
    if (on) g.setTargetAtTime(0, t + HUSH_AFTER, 0.05);
    else this.applyVolumes();
  }

  private applyVolumes(now = false): void {
    if (!this.ctx || !this.graph) return;
    const t = this.ctx.currentTime;
    const lv = busLevels(this.vol, this.podcast);
    const set = (p: AudioParam, v: number): void => {
      if (now) p.value = v;
      else p.setTargetAtTime(v, t, 0.02);
    };
    set(this.graph.master.gain, this.hushed ? 0 : lv.master);
    for (const [b, g] of this.graph.buses) set(g.gain, lv[b]);
  }

  private canSound(): boolean {
    return this.ctx !== null && (this.offline || this.ctx.state === 'running');
  }

  private rnd(): number {
    let x = this.seed;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    this.seed = x >>> 0;
    return this.seed / 4294967296;
  }

  play(name: SoundName, opts: PlayOptions = {}): void {
    this.played.set(name, (this.played.get(name) ?? 0) + 1);
    const cue = cueOf(name);
    const info = opts.info ?? cue.info;
    if (this.podcast && !info) {
      this.quieted++;
      return;
    }
    const ctx = this.ctx;
    if (!ctx || !this.graph || !this.canSound()) return;
    const buf = this.buffers.get(name);
    if (!buf) return;
    const w = vary(cue, this.rnd(), this.rnd(), this.rnd());
    const now = ctx.currentTime;
    let at = now + (opts.delay ?? 0) + w.delay;
    const gain = opts.gain ?? 1;
    // the same sound starting at almost the same moment (or within the event's own window): one voice, a
    // little louder; if that voice has already finished, the burst was heard in it
    const gap = opts.merge ?? MERGE_GAP;
    for (let i = this.voices.length - 1; i >= 0; i--) {
      const v = this.voices[i];
      if (v.counted && !v.loop && v.name === name && Math.abs(v.at - at) <= gap) {
        this.fold(v, gain, now);
        return;
      }
    }
    const last = this.lastStart.get(name);
    if (last !== undefined && Math.abs(last - at) <= gap) {
      this.merged++;
      return;
    }
    if (this.sounding + this.held >= MAX_VOICES) {
      // at the cap: into the newest voice of the same sound still ringing; or the oldest one-shot that has
      // been heard gives way, and this one starts as it stops; or into the newest voice there is
      let into: Voice | null = null;
      for (let i = this.voices.length - 1; i >= 0 && !into; i--) {
        const v = this.voices[i];
        if (v.counted && !v.loop && v.name === name && v.end > now) into = v;
      }
      if (!into) {
        if (this.giveWay(now)) at = Math.max(at, now + GIVE_WAY);
        else {
          for (let i = this.voices.length - 1; i >= 0 && !into; i--) if (this.voices[i].counted && !this.voices[i].loop) into = this.voices[i];
          if (!into) {
            this.dropped++;
            return;
          }
        }
      }
      if (into) {
        this.fold(into, gain, now);
        return;
      }
    }
    const rate = (opts.rate ?? 1) * w.rate;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = rate;
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(g);
    g.connect(this.graph.buses.get(opts.bus ?? cue.bus)!);
    const v: Voice = { name, src, g, at, end: at + buf.duration / rate, base: gain, level: gain, loop: false, info, counted: true };
    this.count(v);
    this.lastStart.set(name, at);
    src.onended = () => this.ended(v);
    src.start(at);
  }

  private count(v: Voice): void {
    this.voices.push(v);
    this.sounding++;
    this.peakVoices = Math.max(this.peakVoices, this.sounding + this.held);
  }

  private ended(v: Voice): void {
    if (v.counted) {
      v.counted = false;
      this.sounding--;
    }
    const i = this.voices.indexOf(v);
    if (i >= 0) this.voices.splice(i, 1);
    v.g.disconnect();
  }

  private fold(v: Voice, gain: number, now: number): void {
    v.level = Math.min(v.base * FOLD_MAX, v.level + gain * FOLD_SHARE);
    v.g.gain.setTargetAtTime(v.level, now, 0.01);
    this.merged++;
  }

  /** The oldest one-shot heard for MIN_HEARD (decoration before information) gives way: faded out at once and no longer counted. */
  private giveWay(now: number): boolean {
    let pick: Voice | null = null;
    for (const v of this.voices) {
      if (!v.counted || v.loop || v.at + MIN_HEARD > now) continue;
      if (!pick || (pick.info && !v.info)) pick = v;
      if (!pick.info) break;
    }
    if (!pick) return false;
    pick.counted = false;
    this.sounding--;
    this.gaveWay++;
    pick.g.gain.cancelScheduledValues(now);
    pick.g.gain.setTargetAtTime(0, now, GIVE_WAY / 3);
    try {
      pick.src.stop(now + GIVE_WAY);
    } catch {
      // already stopped
    }
    return true;
  }

  loop(name: SoundName, bus?: Bus): LoopHandle {
    this.played.set(name, (this.played.get(name) ?? 0) + 1);
    const cue = cueOf(name);
    const l: Loop = { name, bus: bus ?? cue.bus, info: cue.info, gain: 0, rate: 1, voice: null, stopped: false };
    this.loops.add(l);
    this.bind(l);
    return {
      setGain: (x: number) => {
        if (l.stopped) return;
        l.gain = x;
        if (!l.voice) this.bind(l);
        else if (this.ctx) l.voice.g.gain.setTargetAtTime(x, this.ctx.currentTime, 0.05);
      },
      setRate: (r: number) => {
        if (l.stopped) return;
        l.rate = r;
        if (l.voice && this.ctx) l.voice.src.playbackRate.setTargetAtTime(r, this.ctx.currentTime, 0.08);
      },
      stop: () => {
        if (l.stopped) return;
        l.stopped = true;
        this.loops.delete(l);
        this.unbind(l);
      },
    };
  }

  /** Start a loop's source, if it may sound now. */
  private bind(l: Loop): void {
    if (l.voice || l.stopped || !this.ctx || !this.graph || !this.canSound()) return;
    if (this.podcast && !l.info) return;
    const buf = this.buffers.get(l.name);
    if (!buf) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    let at = now;
    if (this.sounding + this.held >= MAX_VOICES) {
      // at the cap a loop waits (it is asked again next frame) until a one-shot can give way
      if (!this.giveWay(now)) return;
      at = now + GIVE_WAY;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.playbackRate.value = l.rate;
    const g = ctx.createGain();
    g.gain.value = 0;
    g.gain.setTargetAtTime(l.gain, at, 0.05);
    src.connect(g);
    g.connect(this.graph.buses.get(l.bus)!);
    src.start(at);
    const v: Voice = { name: l.name, src, g, at, end: Infinity, base: 1, level: 1, loop: true, info: l.info, counted: true };
    this.count(v);
    src.onended = () => this.ended(v);
    l.voice = v;
  }

  /** Fade a loop's source out and stop it (it counts until it has stopped); the loop itself goes on being asked for. */
  private unbind(l: Loop): void {
    const v = l.voice;
    l.voice = null;
    if (!v || !this.ctx) return;
    const now = this.ctx.currentTime;
    v.g.gain.cancelScheduledValues(now);
    v.g.gain.setTargetAtTime(0, now, 0.04);
    try {
      v.src.stop(now + 0.25);
    } catch {
      // already stopped
    }
  }

  /** Forget the most voices seen at once (the tests measure a burst from here). */
  resetPeak(): void {
    this.peakVoices = this.sounding + this.held;
  }

  probe(): AudioProbe {
    const gains: Volumes = { master: 0, music: 0, sfx: 0, ambience: 0, ui: 0 };
    if (this.graph) {
      gains.master = this.graph.master.gain.value;
      for (const [b, g] of this.graph.buses) gains[b] = g.gain.value;
    }
    const loops: Record<string, number> = {};
    for (const l of this.loops) loops[l.name] = (loops[l.name] ?? 0) + (l.voice ? 1 : 0);
    return {
      state: this.live ? (this.live.state as string) : this.ctx ? 'offline' : 'none',
      contexts: this.contexts,
      recovered: this.recovered,
      voices: this.sounding + this.held,
      held: this.held,
      cap: MAX_VOICES,
      peakVoices: this.peakVoices,
      merged: this.merged,
      gaveWay: this.gaveWay,
      dropped: this.dropped,
      quieted: this.quieted,
      podcast: this.podcast,
      gains,
      loops,
    };
  }
}
