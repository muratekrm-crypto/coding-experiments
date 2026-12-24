import { clamp } from '../sfx/dsp.ts';
import type { Breath, TimeLock } from '../sfx/timing.ts';
import { EIGHTHS, LONG } from './score.ts';

/** Phase of the breath at an eighth of the bar. The long beat starts where the exhale starts, wherever the game puts that. */
export function phaseAt(eighth: number, exhale: number): number {
  return eighth <= LONG ? (eighth / LONG) * exhale : exhale + ((eighth - LONG) / (EIGHTHS - LONG)) * (1 - exhale);
}
export function eighthAt(phase: number, exhale: number): number {
  return phase <= exhale ? (phase / exhale) * LONG : LONG + ((phase - exhale) / (1 - exhale)) * (EIGHTHS - LONG);
}

/** Largest jump of the breath, in bars, that still counts as moving on. */
const STRIDE = 0.05;
/** A bar shorter than this many seconds is not a tempo any more. */
const RUSH = 1;
/** Audio seconds for which the breath must stand still before the band plays on without it. */
const PATIENCE = 0.25;

/**
 * Knows where in the music we are and when anything in it will sound. Follows the breath of the game, frame by frame; if the breath
 * stands still (a menu, the title), goes on at the last pace by the sound card's own clock.
 */
export class Conductor {
  /** Bars since the start, and the breath's phase after the point. */
  pos = 0;
  /** Seconds of sound that one bar takes now. */
  bar = 2.4;
  /** The same, but not when somebody shouts "breathe out!" and the rest of a bar is over in an instant. */
  calm = 2.4;
  exhale = 6 / 9;
  free = false;
  private lastPhase = Number.NaN;
  private lastTime = 0;
  private lastNow = 0;
  private still = 0;
  /** Sounds leave this much earlier, so that they are heard on the beat and not sent on it. */
  private lead = Number.NaN;
  private anchor = 0;

  /** Once per frame. Returns true if the breath went on; false if it jumped, and whatever was planned is worthless. */
  follow(breath: Breath, time: number, now: number, lock: TimeLock, latency: number): boolean {
    const l = clamp(latency, 0, 0.3), phase = breath.phase - Math.floor(breath.phase), speed = Math.max(0.05, lock.speed);
    // What the system says about its latency flickers; nobody hears a drift of 0.2 ms a frame.
    this.lead = Number.isNaN(this.lead) ? l : this.lead + clamp(l - this.lead, -0.0002, 0.0002);
    const first = Number.isNaN(this.lastPhase), dt = first ? 0 : Math.max(0, now - this.lastNow), gone = first ? 0 : time - this.lastTime;
    const moved = phase !== this.lastPhase;
    this.lastPhase = phase;
    this.lastNow = now;
    this.lastTime = time;
    this.bar = clamp(breath.period / speed, 0.4, 20);
    if (this.bar >= RUSH) this.calm = this.bar;
    this.exhale = clamp(breath.exhale, 0.2, 0.9);
    this.anchor = now;
    const before = this.pos;
    if (first) {
      this.pos = phase;
      return false;
    }
    this.still = moved ? 0 : this.still + dt;
    const was = this.free;
    this.free = !moved && (was || this.still > PATIENCE);
    if (this.free) {
      this.pos += dt / this.bar;
      return true;
    }
    const expected = this.pos + (was ? dt / this.bar : Math.max(0, gone) / Math.max(0.1, breath.period));
    let step = (phase - (expected - Math.floor(expected)) + 1) % 1;
    if (step > 0.5) step -= 1;
    this.pos = Math.max(0, expected + step);
    // Asleep for longer than a slow frame, or a breath that starts somewhere else.
    if (dt > 0.6 || this.pos - before > 0.5) return false;
    // A pause of the game holds the breath still for a while; that is not a jump until it has gone on by itself.
    return Math.abs(step) < STRIDE + (moved ? 0 : 1);
  }

  /** No breath to follow: goes on by the sound card's clock at once. Before every `follow` with a phase of 0. */
  alone(): void {
    this.lastPhase = 0;
    this.still = 2 * PATIENCE;
  }

  /** Too fast to play in. */
  get rush(): boolean {
    return this.bar < RUSH;
  }

  /** Audio time at which position `pos` has to be sent off. */
  when(pos: number, lock: TimeLock): number {
    const t = this.free ? this.anchor : lock.toAudio(lock.game);
    return t + (pos - this.pos) * this.bar - this.lead;
  }

  at(bar: number, eighth: number): number {
    return bar + phaseAt(eighth, this.exhale);
  }

  /** Seconds of one eighth in the half that `eighth` lies in. */
  eighth(eighth = 0): number {
    return eighth < LONG ? (this.exhale * this.calm) / LONG : ((1 - this.exhale) * this.calm) / (EIGHTHS - LONG);
  }
}

/** Something to do at a place in the music. */
export interface Cue {
  pos: number;
  /** Seconds after (or before) `pos`. */
  late: number;
  /** Hands it to the sound card, for time `t`. */
  run(t: number): void;
  /** Takes it back; called only before `t`. Without it, the cue is simply run again after `retract`. */
  undo?(): void;
  /** On which level it is heard (Act III), if not in the street. */
  level?: number;
}
interface Sent {
  cue: Cue;
  t: number;
}

/** Seconds of sound that are handed over in advance: enough to ride out a slow frame. */
export const AHEAD = 0.2;
/** What is closer than this is left alone. */
const TOUCH = 0.012;
/** Off by more than this, and it is worth sending again. */
const SLACK = 0.002;
/** A note that comes later than this is left out. */
const LATE = 0.03;

/** Cues wait here until their time is near. If the tempo changes, those already handed over are taken back and sent again. */
export class Timeline {
  private waiting: Cue[] = [];
  private sent: Sent[] = [];
  resent = 0;
  dropped = 0;

  /** `retract(t)`: forget every knob movement planned for `t` or later. */
  constructor(private readonly retract: (t: number) => void) {}

  get size(): number {
    return this.waiting.length + this.sent.length;
  }

  add(cue: Cue): void {
    let i = this.waiting.length;
    while (i > 0 && this.waiting[i - 1]!.pos > cue.pos) i--;
    this.waiting.splice(i, 0, cue);
  }

  pump(now: number, when: (pos: number) => number): void {
    this.sent = this.sent.filter((s) => s.t > now);
    if (this.sent.some((s) => s.t > now + TOUCH && Math.abs(when(s.cue.pos) + s.cue.late - s.t) > SLACK)) {
      this.resent++;
      const again = this.take(now + TOUCH);
      for (const s of again) this.send(s.cue, Math.max(now + TOUCH, when(s.cue.pos) + s.cue.late));
    }
    // `late` may be negative: look a little further than the first cue that is too far away.
    let kept = 0;
    for (let i = 0; i < this.waiting.length; i++) {
      const cue = this.waiting[i]!, at = when(cue.pos), t = at + cue.late;
      if (at > now + AHEAD + 0.1) {
        while (i < this.waiting.length) this.waiting[kept++] = this.waiting[i++]!;
        break;
      }
      if (t > now + AHEAD) this.waiting[kept++] = cue;
      else if (t < now - LATE) this.dropped++;
      else this.send(cue, Math.max(now, t));
    }
    this.waiting.length = kept;
  }

  /** Forgets everything from `now` on. What already sounds goes on. */
  clear(now: number): void {
    this.waiting = [];
    this.take(now);
    // What is left has been struck since the last frame; there is nothing to take back, and after an `end` nobody would sweep it up.
    this.sent = [];
  }

  /** The same for the bands on `level` and deeper alone. None of them has knobs that would have to be turned back. */
  clearLevel(now: number, level: number): void {
    const theirs = (c: Cue): boolean => (c.level ?? 0) >= level;
    this.waiting = this.waiting.filter((c) => !theirs(c));
    for (const s of this.sent) if (theirs(s.cue) && s.t >= now) s.cue.undo?.();
    this.sent = this.sent.filter((s) => !theirs(s.cue));
  }

  private send(cue: Cue, t: number): void {
    if (!Number.isFinite(t)) return;
    cue.run(t);
    this.sent.push({ cue, t });
  }

  /** Takes back all that was sent for `from` or later. */
  private take(from: number): Sent[] {
    const back = this.sent.filter((s) => s.t >= from);
    this.sent = this.sent.filter((s) => s.t < from);
    this.retract(from);
    for (const s of back) s.cue.undo?.();
    return back;
  }
}
