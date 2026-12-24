import type { AudioEngine } from '../engine.ts';
import type { Recipe } from './bank.ts';
import { Bubble, Knead, type BubbleParams, type KneadParams } from './dough-loops.ts';
import * as dough from './dough.ts';
import { clamp, lerp, VOICE_SR } from './dsp.ts';
import * as groups from './groups.ts';
import { CALLS, CONDUCTORS, type Call } from './groups.ts';
import { CHARACTERS, flowOf, pfft, SIZES, Teller, type Character } from './pfft.ts';
import { Desk, type Where } from './desk.ts';
import { note } from './timing.ts';

export type { Call } from './groups.ts';
export type { Character } from './pfft.ts';
export type { Bubble, BubbleParams, Knead, KneadParams } from './dough-loops.ts';
export type GroupKind = 'family' | 'team' | 'wedding' | 'brass';

/** The takes of Act II, for the bank. */
export const DOUGH = {
  pat: { n: 4, sr: VOICE_SR, make: (r) => dough.pat(r) },
  folds: { n: 1, sr: VOICE_SR, loop: true, make: (r) => dough.folds(r) },
  gulp: { n: 6, sr: VOICE_SR, make: (r, i) => dough.gulp(r, i) },
  chirps: { n: 1, sr: VOICE_SR, loop: true, make: (r) => dough.chirps(r) },
  // Every character in every size: first by size, then by who.
  pfft: { n: SIZES.length * CHARACTERS.length, sr: VOICE_SR, make: (r, i) => pfft(r, SIZES[Math.floor(i / CHARACTERS.length)]!, CHARACTERS[i % CHARACTERS.length]!) },
  psst: { n: 8, make: (r, i) => dough.psst(r, i) },
  wobble: { n: 4, sr: VOICE_SR, make: (r, i) => dough.wobble(r, i / 3) },
  swash: { n: 3, sr: VOICE_SR, make: (r) => dough.swash(r) },
  skin: { n: 5, sr: VOICE_SR, make: (r, i) => dough.skin(r, i / 4) },
  heft: { n: 4, sr: VOICE_SR, make: (r) => dough.heft(r) },
  shout: { n: CALLS.length * CONDUCTORS.length, sr: VOICE_SR, make: (r, i) => groups.shout(r, CALLS[i % CALLS.length]!, CONDUCTORS[Math.floor(i / CALLS.length)]!) },
  pipe: { n: 2, make: (r) => dough.pipe(r) },
  whistle: { n: dough.BLOWN, make: (r, i) => dough.whistle(r, i) },
  valve: { n: 4, make: (r, i) => dough.valve(r, i % 2) },
  patch: { n: 3, make: (r) => dough.patch(r) },
  boom: { n: 2, make: (r) => dough.boom(r) },
  family: { n: 3, sr: VOICE_SR, make: (r, i) => groups.family(r, i) },
  team: { n: 3, sr: VOICE_SR, make: (r, i) => groups.team(r, i) },
  wedding: { n: 3, sr: VOICE_SR, make: (r, i) => groups.wedding(r, i) },
  throng: {
    n: 1, sr: VOICE_SR, loop: true,
    make: (r, _, bank) => {
      const all = (name: 'calm' | 'giggle'): Float32Array[] => Array.from({ length: bank.count(name) }, (__, i) => bank.take(name, i).channels[0]!);
      return groups.throng(r, all('calm'), all('giggle'));
    },
  },
} as const satisfies Record<string, Recipe>;

/** Levels in dB, all in one place. Takes come equally loud. */
const MIX = {
  pat: -4, gulp: -3.5, dab: -9, pfft: 0.5, tink: -12, psst: -10, wobble: -5, swash: -6, skin: -6, heft: -5, shout: -5, whistle: -8, pipe: -9, valve: -5, patch: -4, boom: 4.5,
  family: -6, team: -5, wedding: -6, brass: -6, lid: -10, dum: -4, react: -7,
} as const;

/** How the air goes: for a belly that sinks in step with the sound. */
export interface Leaving {
  /** Seconds until all is out, pauses included. */
  length: number;
  who: Character;
  /** 0..1, how much is going out `t` seconds after the start. Zero in the pauses: hold still there, that is the joke. */
  flow(t: number): number;
  /** 0..1, how much has gone by then. */
  gone(t: number): number;
  stop(fade?: number): void;
}

/** What Act II adds to `Sfx`. */
export class DoughSounds extends Desk {
  private readonly hands = new Set<Knead | Bubble>();
  private readonly teller: Teller;
  private readonly flows = new Map<number, Float32Array>();
  private quiet = 0;
  private seam = 0;

  constructor(audio: AudioEngine) {
    super(audio);
    this.teller = new Teller(audio.rng);
  }

  /** From press to release. `set` it every frame while the hand is in the dough. Null without sound. */
  knead(p: KneadParams & Where): Knead | null {
    const { audio } = this;
    if (!audio.on) return null;
    this.shot('pat', MIX.pat + lerp(-5, 1, clamp(p.pressure)), p, { rate: lerp(1.12, 0.9, clamp(p.pressure)), rank: 5 });
    return this.hold(new Knead(audio, p, p.inside ?? false));
  }

  /** A pocket of air under the hand, for as long as it is being pushed. `release(true)` when it is out. Null without sound. */
  bubble(p: BubbleParams & Where): Bubble | null {
    const { audio } = this;
    if (!audio.on) return null;
    this.shot('dab', MIX.dab, p, { rate: lerp(1.3, 0.75, clamp(p.size ?? 0.4)), rank: 4 });
    return this.hold(new Bubble(audio, p, p.inside ?? false));
  }

  /** Air is caught: gulp. `size` 0..1. */
  pocket({ size = 0.4, ...w }: { size?: number } & Where = {}): void {
    const s = clamp(size);
    this.shot('gulp', MIX.gulp + lerp(-5, 1, s), w, { rate: lerp(1.45, 0.72, s), rank: 4, max: 4 });
  }

  /**
   * Out it goes, long and rude. `size` 0..1 sets length, pitch and flutter. `through` the door it is flabby, through a vent pinched, and the
   * lid falls shut after it. Who tells the joke is chosen so that it stays one; name a `character` only for a scene that needs it. Now and
   * then somebody has an opinion afterwards; `react: false` for none. Returns how long it takes and how the air goes. Null without sound.
   */
  pfft({ size = 0.5, through = 'vent', character, react = true, ...w }: { size?: number; through?: 'vent' | 'door'; character?: Character; react?: boolean } & Where = {}): Leaving | null {
    const { audio } = this, { rng } = audio, s = clamp(size);
    if (!audio.on) return null;
    const who = character ?? this.teller.next(s);
    if (character) this.teller.note(character);
    const near = SIZES.reduce((best, x, k) => (Math.abs(x - s) < Math.abs(SIZES[best]! - s) ? k : best), 0), i = near * CHARACTERS.length + CHARACTERS.indexOf(who);
    // From the size that was made to the size that is wanted; the door hangs lower than a vent.
    const rate = 1.28 ** ((SIZES[near]! - s) * 2.2) * (through === 'door' ? 0.87 : 1.05) * 2 ** (rng.range(-1.2, 1.2) / 12);
    const take = audio.bank.take('pfft', i), length = take.duration / rate, d = w.delay ?? 0;
    const v = this.shot('pfft', MIX.pfft + lerp(-7, 0.5, s ** 0.6), w, { i, rate, rank: 7, max: 3, vary: 0, ...(through === 'door' && { dull: 3400 }) });
    // A good joke makes the room go quiet. The band only a little: people still shove to it.
    if (s > 0.3 && d < 0.2) (audio.duck('crowd', -7 * s, length), audio.duck('music', -4 * s, length * 0.8));
    if (through === 'vent') this.shot('valve', MIX.tink + lerp(-4, 2, s), w, { i: 1 + 2 * rng.int(2), delay: d + length + 0.03, rank: 2 });
    else if (s > 0.3) this.shot('wobble', MIX.wobble - 7, w, { i: 0, delay: d + length * 0.96, rank: 2 });
    // The bigger, the more likely; but an audience that always laughs is a laughing track.
    if (react && s > 0.3 && this.quiet-- <= 0 && rng.chance(0.25 + 0.4 * s)) {
      this.quiet = 1 + rng.int(3);
      const at = { ...w, delay: d + length + rng.range(0.28, 0.5), x: (w.x ?? 960) + rng.range(-260, 260) };
      const say = rng.pick(['giggle', 'giggle', 'eh', 'hmm', 'scold'] as const);
      this.say(say, MIX.react, say === 'giggle' ? rng.pick(['cocuk', 'cocuk', 'abla', 'nine'] as const) : say === 'scold' ? 'teyze' : undefined, at);
    }
    let flow = this.flows.get(i);
    if (!flow) this.flows.set(i, (flow = flowOf(take.channels[0]!, take.sr)));
    const f = flow, all = f.reduce((a, b) => a + b, 0), at = (t: number): number => Math.max(0, (t - d) * rate * 60);
    return {
      length, who, stop: (fade = 0.08) => v?.stop(fade), flow: (t) => (t < d ? 0 : (f[Math.floor(at(t))] ?? 0)),
      gone: (t) => {
        const k = at(t);
        let sum = 0;
        for (let j = 0; j < f.length && j < k; j++) sum += f[j]! * Math.min(1, k - j);
        return sum / all;
      },
    };
  }

  /** A seam that does not quite hold. `size` 0..1. */
  leak({ size = 0.3, ...w }: { size?: number } & Where = {}): void {
    const { rng } = this.audio, gain = MIX.psst + lerp(-3, 3, clamp(size));
    const n = DOUGH.psst.n, same = { i: (this.seam = (this.seam + 1 + rng.int(n - 1)) % n), rate: lerp(1.25, 0.8, clamp(size)) * rng.range(0.93, 1.07) };
    this.shot('psst', gain, w, { ...same, rank: 1, max: 4, vary: 0 });
    this.window('psst', gain, w, same);
  }

  /** The belly quivers after a push. `size` 0..1 is how big the belly is, `force` how hard it was hit. */
  wobble({ size = 0.5, force = 0.6, ...w }: { size?: number; force?: number } & Where = {}): void {
    this.shot('wobble', MIX.wobble + lerp(-7, 1, clamp(force)), w, { i: this.near(clamp(size), 4, false), rate: lerp(1.1, 0.92, clamp(size)), rank: 3, max: 3 });
  }
  /** Everybody slides to one side and back: pulling away, braking, a bend. */
  slosh({ force = 0.6, ...w }: { force?: number } & Where = {}): void {
    this.shot('swash', MIX.swash + lerp(-6, 1, clamp(force)), w, { rate: lerp(1.15, 0.88, clamp(force)), rank: 3, max: 2 });
  }
  /** Rubber near its end. For strain above about 0.5; below it is only a mutter. */
  rubber({ strain = 0.7, ...w }: { strain?: number } & Where = {}): void {
    const s = clamp(strain);
    this.shot('skin', MIX.skin + lerp(-8, 1, s), w, { i: this.near(s, 5), rate: lerp(0.94, 1.08, s), rank: 3, max: 2 });
  }

  /** A vent is opened, or falls shut. */
  vent({ open = true, ...w }: { open?: boolean } & Where = {}): void {
    this.shot('valve', MIX.valve - (open ? 0 : 3), w, { i: (open ? 0 : 1) + 2 * this.audio.rng.int(2), rank: 4, max: 3 });
  }
  /** A patch is stuck on: smack, rub, rub, smack. */
  patch({ size = 0.5, ...w }: { size?: number } & Where = {}): void {
    this.shot('patch', MIX.patch, w, { rate: lerp(1.15, 0.86, clamp(size)), rank: 4, max: 2 });
  }

  /** The organ on the vents: the bigger the pocket, the lower the pipe. Two of them, for they never agree. `size` 0..1 */
  organ({ size = 0.5, ...w }: { size?: number } & Where = {}): void {
    const s = clamp(size), low = Math.round(lerp(7, -12, s ** 0.8)), d = w.delay ?? 0, cut = lerp(0.45, 1.2, s);
    for (const [k, n] of [low, low + 4].entries()) this.shot('pipe', MIX.pipe - 4 * k, w, { i: k, rate: note(this.audio.tuning, n) / 293.66, delay: d + 0.05 * k, cut, rank: 4, vary: 0.2, max: 4 });
  }

  // Conductors

  /** `ready` two notes, `go` one, `stop` three, `tired` runs out of breath. */
  whistle({ mood = 'ready', ...w }: { mood?: 'ready' | 'go' | 'stop' | 'tired' } & Where = {}): void {
    const same = { i: ['ready', 'go', 'stop', 'tired'].indexOf(mood), rate: this.audio.rng.range(0.96, 1.04) };
    this.shot('whistle', MIX.whistle, w, { ...same, rank: 4, max: 4, vary: 0 });
    this.window('whistle', MIX.whistle, w, same);
  }
  /**
   * `hop` push now, `heave` winds up during the inhale (about 1.1 s), `go` pull away, `full` no more room, `pack` move along inside.
   * `who` 0..2 is which conductor. For "heeey - hop!" on the breath: `heave` on the first beat, `hop` with `delay: audio.nextPhase(breath.exhale) - audio.now`.
   */
  shout({ call = 'hop', who, ...w }: { call?: Call; who?: number } & Where = {}): void {
    const n = CONDUCTORS.length, k = who === undefined ? this.audio.rng.int(n) : ((Math.floor(who) % n) + n) % n;
    this.shot('shout', MIX.shout, w, { i: k * CALLS.length + CALLS.indexOf(call), rank: 4, max: 3 });
  }
  /** A conductor's shove. Quieter than yours: they do it all day. */
  heft({ force = 0.6, voice = false, who, ...w }: { force?: number; voice?: boolean; who?: number } & Where = {}): void {
    this.shot('heft', MIX.heft + lerp(-5, 1, clamp(force)), w, { rate: lerp(1.12, 0.92, clamp(force)), rank: 3, max: 4 });
    if (voice) this.shout({ ...w, call: 'hop', who, gain: (w.gain ?? 0) - 4, delay: Math.max(0, (w.delay ?? 0) - 0.02) });
  }

  // Groups

  /** A group climbs in, and one hears which, in under two seconds. */
  boards({ group = 'family', ...w }: { group?: GroupKind } & Where = {}): void {
    if (group !== 'brass') return void this.shot(group, MIX[group], w, { rank: 4, max: 2 });
    // A brass band goes through a narrow door one after another, and nobody stops playing for it.
    const { audio } = this, { rng } = audio, d = w.delay ?? 0;
    const blow = (at: number, n: number, len: number, gain = 0, bend = 1): void => {
      this.shot(len > 0.2 ? 'brassLong' : 'brassShort', MIX.brass + gain, w, { delay: d + at, rate: (note(audio.tuning, n) / 293.66) * bend, cut: len, rank: 4, vary: 0.4, max: 8 });
    };
    for (const [k, n] of [0, 2, 4].entries()) blow(0.13 * k, n, 0.12);
    // The trumpet hits the door frame.
    blow(0.42, 4, 0.34, 0, 2 ** (rng.pick([-0.9, 1.1, 0.8]) / 12));
    for (const at of [0, 0.42, 0.95]) this.shot('dum', MIX.dum, w, { delay: d + at, rank: 3, rate: 0.9 });
    blow(0.8, -7, 0.13, 3);
    blow(0.95, -10, 0.13, 3);
    // The tuba is through. It was not planned to sound like that.
    blow(1.13, -14, 0.42, 5, 0.97);
    this.shot('lid', MIX.lid, w, { delay: d + 1.2, rank: 3, rate: 0.9 });
  }

  // For the burst and the end of a scene

  /** What a belly adds to a burst: the deep "bvooom", and a last long breath that takes its time. `size` 0..1 */
  protected deep(size: number, w: Where): void {
    const s = clamp(size), d = w.delay ?? 0;
    this.shot('boom', MIX.boom + lerp(-5, 0, s), w, { rate: lerp(1.2, 0.88, s), rank: 9 });
    this.pfft({ ...w, size: lerp(0.5, 1, s), through: 'door', character: 'plain', react: false, delay: d + 0.09, gain: (w.gain ?? 0) - 2 });
    this.shot('wobble', MIX.wobble, w, { i: 3, delay: d + 0.35, rank: 4 });
  }
  protected letGo(): void {
    for (const h of this.hands) h.release();
    this.hands.clear();
  }
  private hold<T extends Knead | Bubble>(h: T): T {
    for (const x of this.hands) if (x.dead) this.hands.delete(x);
    // Two hands with a bubble each are enough; the first lets go.
    if (this.hands.size >= 4) [...this.hands][0]!.release();
    this.hands.add(h);
    return h;
  }
}
