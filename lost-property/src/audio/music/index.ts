/**
 * The music. createMusic(ctx, out, load) → an object that does nothing by itself: the host calls tick() a few times a second.
 * Everything is described in docs/engine/music.md.
 */
import { near, rng, type Rng } from './notation.ts';
import { BAR, IDS, PHRASES, type PhraseId, type Sheet, type Step } from './piece.ts';
import { Days, Gather, Run, Credits, Title, Walk, alone, type Programme } from './form.ts';
import { Hall, Notes, Take, type Load, type Played } from './band.ts';
import { kindOf, type Mood } from './days.ts';
export { IDS, type PhraseId, type Mood, type Load, type Played };

export interface Music {
  /** Resolves when the notes are there. Calls made before are kept and begin then. */
  readonly ready: Promise<void>;
  /** Morning, day, evening, rain, fog, an empty day, Sunday. May be called as often as something changes: what sounds is played to its end, the next stretch follows the new state. */
  mood(state: Mood): void;
  title(): void; credits(): void;
  /** The phrase that belongs to a thing, once, very softly. */
  phrase(id: PhraseId): void;
  /** The parts that are together so far. Give all of them or only the new ones. New ones come in at the next place where they fit. `silently`: they have been there before (a loaded save). */
  gather(ids: readonly PhraseId[], silently?: boolean): void;
  /** The whole piece without a pause, until cut() or fade(). */
  run(): void;
  /** Everything is gone within 10 ms, also the echo. */
  cut(): void;
  /** Seconds until the next place in the middle of a bar, for whoever wants to cut there. 0 when nothing is running. */
  toMiddle(): number;
  fade(seconds: number): void;
  /** Nobody begins anything new; what sounds may end. */
  quiet(): void;
  /** Plays what is due in the next `ahead` seconds. */
  tick(ahead?: number): void;
  /** For tests and captions. */
  readonly now: { programme: string; playing: boolean; bar: number; label: string };
}
export interface MusicOptions { /** another number, another performance */ seed?: number; /** every note as it is handed to the players; return false and it is not played */ onNote?: (n: Played) => void | false; /** dB on everything */ level?: number }

/** Loudness of the programmes in dB, set by measuring: see docs/engine/music.md. */
const LEVEL = { days: -.5, title: 1.5, piece: -3.4, credits: -3, phrase: -2.5 };

export function createMusic(ctx: BaseAudioContext, out: AudioNode, load: Load, options: MusicOptions = {}): Music {
  const r: Rng = rng(options.seed ?? 1), notes = new Notes(), extra = options.level ?? 0, heard = new Map<PhraseId, number>(); let loaded = false; const waiting: (() => void)[] = [], dead: (() => void)[] = [];
  let hall = new Hall(ctx, out), takes: Take[] = [], name = 'quiet', prog: Programme | null = null, take: Take | null = null, time = 0, hush = 0, bars: { t: number; beat: number; bar: number; label: string }[] = [];
  const ready = notes.fetch(ctx, load).then(() => { loaded = true; if (notes.missing.length) console.warn(`music: no notes for ${notes.missing.join(', ')}`); for (const f of waiting.splice(0)) f(); });
  const when = (f: () => void): void => { if (loaded) f(); else waiting.push(f); };
  const open = (level: number): Take => { const t = new Take(hall, notes, r, level + extra, options.onNote); takes.push(t); return t; };
  /** Begins a programme; what was there fades out under it. */
  const begin = (n: string, p: Programme, level: number, away: number, delay = .15): void => { take?.fade(away); name = n; prog = p; take = open(level); time = ctx.currentTime + delay; bars = []; };

  /** Turns a bar into strokes: nobody plays like a clock, chords are rolled by the hand, the third bar of a group breathes. */
  function perform(s: Sheet, t: number, into: Take): number {
    const breath = s.bar % 3 === 2 ? 1.028 : s.bar % 3 === 1 ? .988 : 1, beat = s.beat * breath * (1 + near(r) * .008) * (s.last ? 1.08 : 1), lean = .05 + near(r) * .02, at = (e: number): number => t + beat * (e + (e % 3 > 0 && e % 3 < 2.99 ? lean * (e % 3 < 1.5 ? 1 : .8) : 0));
    const rolls = new Map<string, number>(); for (const v of [...s.voices].sort((a, b) => a.at - b.at || a.midi - b.midi)) {
      const key = `${v.inst}${v.of}${v.at}`, k = rolls.get(key) ?? 0; rolls.set(key, k + 1); const step = v.inst === 'zither' ? .034 : v.inst === 'vibes' ? .012 : .017, accent = v.at === 0 ? .03 : v.at === 3 ? .012 : 0;
      const ring = v.inst === 'vibes' || v.inst === 'bars' || v.inst === 'tin' || (v.inst === 'zither' && v.len >= 1) ? .5 : v.of === 'ground' ? .25 : v.len < .6 ? 0 : .08; // seconds that a note is left to ring into the next
      into.play({ inst: v.inst, midi: v.midi, time: at(v.at) + k * step * (1 + near(r) * .25), len: v.len * beat * (s.last ? 1.8 : 1) + ring, vel: v.vel + accent + near(r) * .035, gain: s.level + (v.of in PHRASES && PHRASES[v.of as PhraseId].inst === v.inst ? PHRASES[v.of as PhraseId].trim : 0), of: v.of });
    }
    return t + beat * BAR + (s.last ? beat * 3 : 0);
  }

  const api: Music = {
    ready,
    // another part of the day may come a little sooner, but a silence is a silence
    mood: (state) => when(() => { if (prog instanceof Days) { const was = prog.mood, dawn = was.day !== state.day || was.sunday !== state.sunday; prog.mood = { ...state }; if (prog.quiet && (dawn || kindOf(was) !== kindOf(state))) time = Math.min(time, Math.max(ctx.currentTime + 6 + r() * 12, dawn ? 0 : hush + 62)); return; } begin('days', new Days({ ...state }, r), LEVEL.days, 2.5); }),
    title: () => when(() => { if (name !== 'title') begin('title', new Title(r), LEVEL.title, 2.5); }),
    credits: () => when(() => begin('credits', new Credits(r), LEVEL.credits, 3)),
    phrase: (id) => when(() => {
      const n = heard.get(id) ?? 0; heard.set(id, n + 1); let t = ctx.currentTime + .12; if (prog instanceof Days) { if (!prog.quiet && take && !take.silent) { take.fade(1.4); take = open(LEVEL.days); t += .7; } prog.interrupt(); hush = t; time = t + 65 + r() * 60; } // the day makes room and comes back much later
      perform(alone(id, n), t, open(LEVEL.phrase));
    }),
    gather: (ids, silently = false) => when(() => { if (!(prog instanceof Gather)) { if (prog instanceof Run) return; const g = new Gather(r); begin('piece', g, LEVEL.piece, 1.8, .5); } const g = prog as Gather; if (g.add(ids, silently) && g.takeWake()) time = Math.min(Math.max(time, ctx.currentTime + .1), ctx.currentTime + .5); }),
    run: () => when(() => {
      if (prog instanceof Run) return; const g = prog instanceof Gather ? prog : null, have = g && g.have.length ? g.have : IDS, on = g && take && time > ctx.currentTime && bars.length && time - bars.at(-1)!.t < 8 && g.walking ? g.walking : null; const w = on ?? new Walk(r); w.fresh = [];
      if (on) { name = 'run'; prog = new Run(r, have, w); } else begin('run', new Run(r, have, w), LEVEL.piece, 1.5, .2);
    }),
    cut: () => { waiting.length = 0; const t = ctx.currentTime, g = hall.gate.gain; g.cancelScheduledValues(t); g.setValueAtTime(1, t); g.linearRampToValueAtTime(0, t + .006); for (const k of takes) k.stop(.012); const old = hall, gone = takes; hall = new Hall(ctx, out); takes = []; take = null; prog = null; name = 'quiet'; bars = []; dead.push(() => { for (const k of gone) k.drop(); old.gate.disconnect(); }); },
    toMiddle: () => { const t = ctx.currentTime; for (const b of bars) { const m = b.t + b.beat * 3; if (m > t) return m - t; } return 0; },
    fade: (seconds) => when(() => { for (const k of takes) k.fade(seconds); take = null; prog = null; name = 'quiet'; bars = []; }),
    quiet: () => when(() => { take = null; prog = null; name = 'quiet'; }),
    tick: (ahead = 1) => {
      if (!loaded) return; const t = ctx.currentTime; for (const f of dead.splice(0)) f(); takes = takes.filter(k => { if (k === take || !(k.silent || k.ending < t - .2)) return true; k.drop(); return false; }); while (bars.length > 1 && bars[1]!.t <= t) bars.shift();
      if (!prog || !take) return; if (time < t - .05) time = t + .1; // the page was asleep: go on from here, do not run after the lost bars
      while (prog && time < t + ahead) { const s: Step | null = prog.next(); if (!s) { prog = null; take = null; name = 'quiet'; break; } if ('rest' in s) { hush = time; time += s.rest; continue; } bars.push({ t: time, beat: s.beat, bar: s.bar, label: s.label }); time = perform(s, time, take); }
    },
    get now() { const t = ctx.currentTime, b = [...bars].reverse().find(x => x.t <= t); return { programme: name, playing: !!b && t < b.t + b.beat * 9, bar: b ? b.bar + 1 : 0, label: b?.label ?? '' }; },
  };
  return api;
}

/** For audio.addMusic(): all of the music as one cue. The sound engine lends the clock and the way out, `got` receives the music as soon as the cue starts. */
export const asCue = (load: Load, got: (m: Music) => void, options?: MusicOptions): { start(ctx: BaseAudioContext, out: AudioNode, at: number): { stop(at: number): void } } => ({ start(ctx, out) { const m = createMusic(ctx, out, load, options); got(m); return { stop: at => m.fade(Math.max(.05, at - ctx.currentTime)) }; } });
