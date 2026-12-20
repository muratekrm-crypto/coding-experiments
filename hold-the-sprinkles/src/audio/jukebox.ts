// The jukebox at the Pass: plays the band (src/audio/band.ts) on the music bus.
//
// - The kit is built from the moment a mood is first chosen (at load, unless
//   the music is Off), in a worker (src/audio/kitWorker.ts), so neither the
//   frames nor the kit wait for each other; the band starts once it is
//   complete. Where there is no worker, the page builds it a sample at a time
//   between frames (src/audio/kit.ts), a few milliseconds a task.
// - Bars are composed and mixed a slice at a time on a timer (every PUMP_MS),
//   up to AHEAD seconds ahead of the audio clock, and scheduled on that clock
//   as one buffer each, laid end to end. A pump does at most SLICE frames of
//   mixing; nothing is done in a display frame. The buffers are reused once
//   played, so what the band holds does not grow however long it plays.
// - The band counts as one voice under the engine's cap while it plays (two
//   while one mood fades out under the next).
// - The choice (Off, or a mood) comes from the settings; a stored mood with no
//   row plays the first mood (src/content/music.ts). A new choice fades the
//   band out, and the new mood in.
// - Progress comes from the simulation, read and never written: the zones
//   certified, and whether the Staff Party Fund's new records are up.
// - Under the silence after the last sprinkle the band ducks with everything
//   else; once the bell has rung it comes back slowly.

import { moodFor, type MoodRow, type LayerId } from '../content/music.ts';
import { PARTY } from '../content/party.ts';
import { ZONES } from '../content/zones.ts';
import type { Sim } from '../sim/state.ts';
import { Composer, OVERLAP, Tape, type BandProgress, type Note } from './band.ts';
import type { AudioEngine } from './engine.ts';
import { KitBuilder, type Kit } from './kit.ts';
import type { KitMessage } from './kitWorker.ts';

/** How often the jukebox works, milliseconds. */
export const PUMP_MS = 100;
/** Seconds of music kept scheduled ahead of the audio clock: rides out a page that stalls for a few seconds. */
export const AHEAD = 6;
/** Frames of mixing a pump may do (a bar needs about 0.6 to 1.2 million at 48 kHz, 30 pumps' time). */
export const SLICE = 80_000;
/** Fades, seconds: a band coming in, a band going out; the duck under the hush, and the way back after the bell. */
const FADE_IN = 2.5;
const FADE_OUT = 1.2;
const DUCK_AFTER = 0.14;
const BACK_AFTER = 1.6;
const BACK_TIME = 1.5;
/** Milliseconds of kit-building a task may take on the page (where there is no worker): a step or more, never a long task. */
const KIT_TASK_MS = 8;

/** The party decoration that is the jukebox's new records. */
const RECORDS = PARTY.findIndex((p) => p.id === 'jukebox');

/** What the band hears of the game: zones certified, and whether the new records are up. Reads only. */
export function bandProgress(sim: Sim): BandProgress {
  let zones = 0;
  for (let z = 1; z <= ZONES.length; z++) if (sim.s.zoneCert[z]) zones++;
  return { zones, records: RECORDS >= 0 && sim.s.party > RECORDS };
}

interface Slot {
  buf: AudioBuffer;
  /** Audio-clock time at which the bar in it has finished playing. */
  until: number;
}

/** One mood playing: its composer, its tape, its sources and its fader. */
class Band {
  readonly row: MoodRow;
  private readonly composer: Composer;
  readonly tape: Tape;
  private readonly ctx: AudioContext;
  readonly out: GainNode;
  private readonly slots: Slot[] = [];
  private readonly sources: { src: AudioBufferSourceNode; end: number }[] = [];
  private readonly scratch: Float32Array;
  /** Bars composed (and queued for mixing), bars handed out; the notes of the bar being mixed. */
  composed = 0;
  emitted = 0;
  private queue: Note[] = [];
  private queueAt = 0;
  private queueBar = 0;
  /** Audio-clock time of tape frame 0 (null until the first bar is scheduled). */
  private t0: number | null = null;
  /** Each part's level in the last bar composed. */
  parts: Partial<Record<LayerId, number>> = {};

  constructor(row: MoodRow, tape: Tape, ctx: AudioContext, dest: AudioNode, seed: number) {
    this.row = row;
    this.tape = tape;
    this.ctx = ctx;
    this.composer = new Composer(row, seed);
    this.out = ctx.createGain();
    this.out.gain.value = 0;
    this.out.connect(dest);
    this.scratch = new Float32Array(tape.barFrames + OVERLAP);
  }

  /** Audio-clock time the next bar to hand out starts at (null before the first). */
  get nextAt(): number | null {
    return this.t0 === null ? null : this.t0 + this.tape.barStart(this.emitted) / this.tape.sr;
  }

  /** Bytes held by this band's buffers and tape. */
  get bytes(): number {
    let b = this.tape.bytes + this.scratch.byteLength;
    for (const s of this.slots) b += s.buf.length * 4;
    return b;
  }

  /** A pump's work: compose, mix and schedule while less than AHEAD seconds are scheduled; at most `budget` frames mixed. */
  pump(now: number, progress: BandProgress, budget: number): void {
    // the page stalled for longer than was scheduled: carry on from the next bar, a moment from now
    if (this.t0 !== null && this.nextAt! < now + 0.02) this.t0 = null;
    for (;;) {
      const at = this.nextAt;
      if (at !== null && at - now >= AHEAD) return;
      if (this.queueAt >= this.queue.length && this.composed <= this.emitted + 1) {
        const score = this.composer.next(progress);
        this.queue = score.notes;
        this.queueAt = 0;
        this.queueBar = this.composed;
        this.parts = score.parts;
        this.composed++;
      }
      const start = this.tape.barStart(this.queueBar);
      while (this.queueAt < this.queue.length && budget > 0) budget -= this.tape.mix(this.queue[this.queueAt++], start) + 64;
      if (this.queueAt < this.queue.length) return;
      // a bar can be handed out once the bar after it is mixed (notes lean across the bar line)
      if (this.composed <= this.emitted + 1) {
        if (budget <= 0) return;
        continue;
      }
      this.schedule(now);
      if (budget <= 0) return;
    }
  }

  private schedule(now: number): void {
    const tape = this.tape;
    const i = this.emitted;
    tape.emit(tape.barStart(i), this.scratch);
    this.emitted++;
    if (this.t0 === null) {
      this.t0 = now + 0.12 - tape.barStart(i) / tape.sr;
      if (i === 0) this.out.gain.setTargetAtTime(1, now, FADE_IN / 3);
    }
    const when = this.t0 + tape.barStart(i) / tape.sr;
    const len = tape.barFrames + OVERLAP;
    let slot = this.slots.find((s) => s.until < now);
    if (!slot) {
      slot = { buf: this.ctx.createBuffer(1, len, tape.sr), until: 0 };
      this.slots.push(slot);
    }
    slot.buf.copyToChannel(this.scratch as Float32Array<ArrayBuffer>, 0);
    slot.until = when + len / tape.sr + 0.05;
    const src = this.ctx.createBufferSource();
    src.buffer = slot.buf;
    src.connect(this.out);
    src.start(when);
    const end = slot.until;
    this.sources.push({ src, end });
    src.onended = () => {
      src.disconnect();
      const k = this.sources.findIndex((x) => x.src === src);
      if (k >= 0) this.sources.splice(k, 1);
    };
  }

  /** A source is sounding now. */
  sounding(now: number): boolean {
    return this.t0 !== null && this.t0 <= now && this.nextAt! > now;
  }

  /** Fade out and stop everything scheduled; returns when it is silent. */
  stop(now: number): number {
    this.out.gain.cancelScheduledValues(now);
    this.out.gain.setTargetAtTime(0, now, FADE_OUT / 4);
    const end = now + FADE_OUT;
    for (const s of this.sources) {
      try {
        s.src.stop(end);
      } catch {
        // already stopped
      }
    }
    return end;
  }

  disconnect(): void {
    for (const s of this.sources) s.src.disconnect();
    this.sources.length = 0;
    this.out.disconnect();
  }
}

/** What the test hooks read. */
export interface JukeboxProbe {
  choice: string;
  /** The mood playing (or fading in), or null. */
  mood: string | null;
  /** The kit is built; where (in a worker, or on the page); the milliseconds its steps took (all, and the longest), from start to finish on the clock, and bytes it holds. */
  ready: boolean;
  kitWhere: 'worker' | 'page' | null;
  kitMs: number;
  kitStepMs: number;
  /** Built on the page: the longest task it took (its steps in one go), milliseconds; 0 in a worker. */
  kitTaskMs: number;
  kitWallMs: number;
  kitBytes: number;
  /** Bytes held by the band playing (tape and buffers). */
  bandBytes: number;
  /** A bar is sounding now (scheduled and under way), and seconds scheduled ahead. */
  playing: boolean;
  ahead: number;
  /** Bars handed out by the band playing. */
  bars: number;
  /** Each part's level in the last bar composed. */
  parts: Partial<Record<LayerId, number>>;
  zones: number;
  records: boolean;
  ducked: boolean;
  /** Level on the music bus (RMS of the last 2,048 samples; test builds only, else -1). */
  level: number;
  /** Voices the engine counts now (effects and the band). */
  voices: number;
  /** Main-thread time spent by the jukebox per bar handed out, milliseconds (average); its longest pump, and the longest once under way. */
  msPerBar: number;
  maxPumpMs: number;
  warmPumpMs: number;
}

export class Jukebox {
  private readonly engine: AudioEngine;
  private kit: Kit | null = null;
  private kitWhere: 'worker' | 'page' | null = null;
  private kitMs = 0;
  private kitLongest = 0;
  private kitTask = 0;
  private choice = 'off';
  private progress: BandProgress = { zones: 1, records: false };
  private band: Band | null = null;
  private readonly going: { band: Band; at: number }[] = [];
  private duck: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private probeBuf: Float32Array | null = null;
  private hushed = false;
  private seed: number;
  private busyMs = 0;
  private barsMade = 0;
  private maxPump = 0;
  private warmPump = 0;
  private lastPump = 0;
  private holding = 0;
  /** The engine's context the band's nodes are on. */
  private gen = -1;
  private building = false;
  /** When the kit was started and when it was done (performance.now()). */
  private builtFrom = 0;
  private builtAt = 0;

  constructor(engine: AudioEngine, seed: number) {
    this.engine = engine;
    this.seed = seed >>> 0;
    setInterval(() => this.pump(), PUMP_MS);
  }

  /** The settings' choice: Off, or a mood. The first mood chosen starts the kit. */
  setChoice(choice: string): void {
    this.choice = choice;
    if (this.building || !moodFor(choice)) return;
    this.building = true;
    this.builtFrom = performance.now();
    if (!this.buildInWorker()) this.buildHere();
  }

  /** The kit built in a worker, off the page's thread; false where the browser has no workers. */
  private buildInWorker(): boolean {
    if (typeof Worker === 'undefined') return false;
    let w: Worker;
    try {
      w = new Worker(new URL('./kitWorker.ts', import.meta.url), { type: 'module' });
    } catch {
      return false;
    }
    w.onmessage = (e: MessageEvent<KitMessage>) => {
      w.terminate();
      this.built(e.data.kit, e.data.ms, e.data.longest, 'worker');
    };
    w.onerror = (e) => {
      // a worker that will not run (its script refused): the page builds the kit itself
      e.preventDefault();
      w.terminate();
      this.buildHere();
    };
    return true;
  }

  /**
   * The kit built on the page, between frames: in idle time where the browser offers some, else on a timeout,
   * and in either case as many samples as fit in about KIT_TASK_MS (a step takes a few milliseconds, the first
   * of each instrument longer while the code warms up), so that where frames are slow and idle time never comes
   * the kit still takes a few frames, not one frame a sample.
   */
  private buildHere(): void {
    const builder = new KitBuilder();
    type Deadline = { timeRemaining(): number; didTimeout: boolean };
    const idle = (globalThis as { requestIdleCallback?: (cb: (d: Deadline) => void, o?: { timeout: number }) => number }).requestIdleCallback;
    const again = (): void => {
      if (idle) idle(next, { timeout: 500 });
      else setTimeout(next, 0);
    };
    const next = (d?: Deadline): void => {
      if (d && !d.didTimeout && d.timeRemaining() < KIT_TASK_MS) {
        again();
        return;
      }
      const t0 = performance.now();
      let more = true;
      while (more && performance.now() - t0 < KIT_TASK_MS) more = builder.step();
      this.kitTask = Math.max(this.kitTask, performance.now() - t0);
      if (more) again();
      else this.built(builder.kit!, builder.ms, builder.longest, 'page');
    };
    setTimeout(next, 0);
  }

  private built(kit: Kit, ms: number, longest: number, where: 'worker' | 'page'): void {
    this.kit = kit;
    this.kitMs = ms;
    this.kitLongest = longest;
    this.kitWhere = where;
    this.builtAt = performance.now();
  }

  /** Every display frame: the game's progress (read only) and whether the world has fallen silent for the last sprinkle. */
  update(sim: Sim, hush: boolean): void {
    this.progress = bandProgress(sim);
    if (hush !== this.hushed) {
      this.hushed = hush;
      const d = this.duck;
      const out = this.engine.musicOut();
      if (d && out) {
        const t = out.ctx.currentTime;
        d.gain.cancelScheduledValues(t);
        if (hush) d.gain.setTargetAtTime(0, t + DUCK_AFTER, 0.05);
        else d.gain.setTargetAtTime(1, t + BACK_AFTER, BACK_TIME / 3);
      }
    }
  }

  /** Compose, mix and schedule a little; start and stop bands as the choice says. */
  pump(): void {
    const out = this.engine.musicOut();
    if (!out || out.ctx.state !== 'running') return;
    const kit = this.kit;
    if (!kit) return;
    const t0 = performance.now();
    const ctx = out.ctx;
    const now = ctx.currentTime;
    if (out.gen !== this.gen) {
      // a new context (the browser closed the last one): what was made on the old one is gone with it
      this.gen = out.gen;
      this.band = null;
      this.going.length = 0;
      this.duck = null;
      this.analyser = null;
      this.holding = 0;
    }
    if (!this.duck) {
      this.duck = ctx.createGain();
      this.duck.gain.value = this.hushed ? 0 : 1;
      this.duck.connect(out.bus);
      if (__TEST_HOOKS__) {
        // what the music bus puts out, for the browser tests
        this.analyser = ctx.createAnalyser();
        this.analyser.fftSize = 2048;
        out.bus.connect(this.analyser);
      }
    }
    const mood = moodFor(this.choice);
    if (this.band && this.band.row !== mood) {
      this.going.push({ band: this.band, at: this.band.stop(now) });
      this.band = null;
    }
    if (!this.band && mood) {
      this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
      this.band = new Band(mood, new Tape(mood, kit, ctx.sampleRate), ctx, this.duck, this.seed);
      this.barsMade = 0;
      this.busyMs = 0;
    }
    for (let i = this.going.length - 1; i >= 0; i--) {
      if (this.going[i].at < now) {
        this.going[i].band.disconnect();
        this.going.splice(i, 1);
      }
    }
    // the voices the band holds under the cap: one per band sounding or fading
    const hold = (this.band ? 1 : 0) + this.going.length;
    if (hold !== this.holding) {
      this.engine.holdVoice(hold - this.holding);
      this.holding = hold;
    }
    if (this.band) {
      // a pump that came late may do proportionally more, so the music keeps up
      const late = this.lastPump > 0 ? Math.min(4, Math.max(1, (t0 - this.lastPump) / PUMP_MS)) : 1;
      const before = this.band.emitted;
      this.band.pump(now, this.progress, SLICE * late);
      this.barsMade += this.band.emitted - before;
    }
    this.lastPump = t0;
    const ms = performance.now() - t0;
    this.busyMs += ms;
    if (ms > this.maxPump) this.maxPump = ms;
    // after its first bars (the code warmed up, the buffers made), what a pump costs as it goes on
    if (this.band && this.band.emitted > 4 && ms > this.warmPump) this.warmPump = ms;
  }

  probe(): JukeboxProbe {
    const out = this.engine.musicOut();
    const now = out ? out.ctx.currentTime : 0;
    const b = this.band;
    let level = -1;
    if (this.analyser) {
      if (!this.probeBuf) this.probeBuf = new Float32Array(this.analyser.fftSize);
      this.analyser.getFloatTimeDomainData(this.probeBuf as Float32Array<ArrayBuffer>);
      let sq = 0;
      for (const x of this.probeBuf) sq += x * x;
      level = Math.sqrt(sq / this.probeBuf.length);
    }
    const kit = this.kit;
    return {
      choice: this.choice,
      mood: b ? b.row.id : null,
      ready: kit !== null,
      kitWhere: this.kitWhere,
      kitMs: this.kitMs,
      kitStepMs: this.kitLongest,
      kitTaskMs: this.kitTask,
      kitWallMs: this.builtAt > 0 ? this.builtAt - this.builtFrom : 0,
      kitBytes: kit ? kit.bytes : 0,
      bandBytes: b ? b.bytes : 0,
      playing: b !== null && b.sounding(now),
      ahead: b && b.nextAt !== null ? Math.max(0, b.nextAt - now) : 0,
      bars: b ? b.emitted : 0,
      parts: b ? { ...b.parts } : {},
      zones: this.progress.zones,
      records: this.progress.records,
      ducked: this.hushed,
      level,
      voices: this.engine.voicesNow,
      msPerBar: this.barsMade > 0 ? this.busyMs / this.barsMade : 0,
      maxPumpMs: this.maxPump,
      warmPumpMs: this.warmPump,
    };
  }
}
