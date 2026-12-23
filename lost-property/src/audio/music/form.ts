/** What is played when: the title, the days, the piece while its parts come together, the piece complete, the credits. A programme hands out one bar or one silence at a time and is asked again when that is nearly over. */
import { between, pick, rng, type Inst, type Rng, type Tone, type Voice } from './notation.ts';
import { BAR, BARS, GROUND, IDS, PHRASES, SLOW, clash, fits, ground, makeRoom, together, type Gait, type PhraseId, type Sheet, type Step } from './piece.ts';
import { fit, stretch, type Mood, type Stretch } from './days.ts';

export interface Programme { next(): Step | null }

/** How a cycle of the piece is dressed. */
export interface Plan {
  beat: number; level: number; label: string; with: readonly PhraseId[]; gait: readonly Gait[]; ground?: Inst; vel?: number; low?: boolean;
  /** a second player on the ground, one octave up */ also?: { inst: Inst; gait: Gait; vel: number };
  /** the slow line */ slow?: readonly { inst: Inst; up: number; vel: number }[];
  /** somebody else plays a phrase, perhaps in another octave */ swap?: Partial<Record<PhraseId, readonly [Inst, number]>>;
  /** a phrase is doubled */ double?: Partial<Record<PhraseId, readonly [Inst, number]>>;
  /** how many phrases may also be heard at their second place */ twice: number;
}
interface Running { of: PhraseId; tones: Voice[]; at: number }

/** Walks through the ground group by group and lets the phrases in at their places. */
export class Walk {
  private running: Running[] = []; private abs = 0; private bar: number; private then: number | null = null; private second: { of: PhraseId; at: number }[] = []; private lastGait: Gait | null = null;
  /** phrases that have come but have not been heard */ fresh: PhraseId[] = []; private r: Rng;
  constructor(r: Rng, start = 0) { this.r = r; this.bar = start; }
  get next(): number { return this.bar; }
  /** Bars until this phrase could begin if the ground went on from here as it is, and its place. */
  private placesIn(id: PhraseId, bar: number): number[] { const p = PHRASES[id]; return [p.home, ...p.also].filter(a => Math.floor(a / BAR) === bar); }
  /** After the third bar of a group the ground may go to any other group: every one of the six steps is a good one. It does so only to let in somebody who is waiting. */
  private steer(from: number, have: readonly PhraseId[]): number {
    const own = (from + 1) % 3, can = (id: PhraseId, bar: number): boolean => this.placesIn(id, bar).some(at => at === PHRASES[id].home || this.free(id, at, have)), id = this.fresh.find(f => can(f, this.bar)) ?? this.fresh[0]; if (!id || can(id, this.bar)) return own; // it begins now and hangs over into the next group
    const has = (g: number): boolean => [0, 1, 2].some(q => can(id, g * 3 + q)); return [own, (from + 2) % 3, from].find(has) ?? own;
  }
  /** Which bar is best for the first bar after silence, so that this phrase comes soon but not at once. */
  static doorTo(id: PhraseId): number { const b = Math.floor(PHRASES[id].home / BAR), e = PHRASES[id].home % BAR; return b % 3 === 0 || e >= 3 ? b : b - 1; }

  step(plan: Plan): Sheet {
    const bar = this.bar, q = bar % 3, r = this.r, start = this.abs * BAR, have = plan.with; if (q === 2) this.then = this.steer((bar - q) / 3, have);
    if (bar === 0 || !this.abs) this.second = this.guests(plan);
    const natural = this.then == null || this.then === (Math.floor(bar / 3) + 1) % 3, enter = (id: PhraseId, place: number, up: number): void => {
      const p = PHRASES[id], e = place % BAR; if (p.sec + e > BAR * (3 - q) && !natural) return; // would hang over into the wrong harmony
      const put = (inst: Inst, shift: number, less: number): void => { this.running.push({ of: id, at: start + e, tones: p.tones.map(t => ({ ...t, midi: t.midi + shift, vel: t.vel + up - less + between(r, -.03, .03), inst, of: id })) }); };
      const [inst, shift] = plan.swap?.[id] ?? [p.inst, 0]; put(inst, shift, 0); const d = plan.double?.[id]; if (d) put(d[0], d[1], .16);
    };
    for (const id of have) for (const at of this.placesIn(id, bar)) {
      const home = at === PHRASES[id].home, i = this.fresh.indexOf(id); if (i >= 0) { if (home || this.free(id, at, have)) { const n = this.running.length; enter(id, at, .1); if (this.running.length > n) { this.fresh.splice(i, 1); if (!home) this.second.push({ of: id, at }); } } continue; }
      if (home) enter(id, at, 0); else if (this.second.some(s => s.of === id && s.at === at) && this.free(id, at, have)) enter(id, at, -.1);
    }
    const song: Voice[] = []; for (const x of this.running) for (const t of x.tones) { const at = x.at + t.at - start; if (at > -.001 && at < BAR - .001) song.push({ ...t, at }); }
    const rings: Tone[] = this.running.flatMap(x => x.tones.map(t => ({ ...t, at: x.at + t.at - start }))); this.running = this.running.filter(x => x.at + x.tones.at(-1)!.at >= start + BAR);
    for (const s of plan.slow ?? []) { const m = SLOW[bar]! + s.up, v: Voice = { inst: s.inst, of: 'slow', at: 0, len: 5.6, midi: m, vel: s.vel }; if (!rings.some(t => together(t, v) && clash(t.midi, m))) song.push(v); }
    let gait = plan.gait[Math.floor(r() * plan.gait.length)]!; if (gait === this.lastGait && plan.gait.length > 1 && r() < .5) gait = pick(r, plan.gait); this.lastGait = gait;
    const under = ground(bar, plan.ground ?? 'piano', gait, { vel: plan.vel ?? .4, low: plan.low ?? false }); if (plan.also) under.push(...ground(bar, plan.also.inst, plan.also.gait, { vel: plan.also.vel, up: 12 }).filter(v => v.midi < 74));
    const kept = makeRoom(under, [...rings, ...song.filter(v => v.of === 'slow')]); if (!kept.some(v => v.at === 0)) kept.push(under[0]!);
    this.abs++; if (q === 2) { this.bar = this.then! * 3; this.then = null; } else this.bar = bar + 1;
    return { voices: [...song, ...kept], beat: plan.beat, level: plan.level, bar, label: plan.label };
  }
  /** May this phrase stand at this place, whatever else is there? */
  private free(id: PhraseId, at: number, have: readonly PhraseId[]): boolean { return have.every(o => fits(id, at, o, PHRASES[o].home)) && this.second.every(s => s.of === id || fits(id, at, s.of, s.at)); }
  private guests(plan: Plan): { of: PhraseId; at: number }[] { const all = plan.with.flatMap(of => PHRASES[of].also.map(at => ({ of, at }))), out: { of: PhraseId; at: number }[] = []; while (out.length < plan.twice && all.length) { const [x] = all.splice(Math.floor(this.r() * all.length), 1); if (x && !out.some(o => o.of === x.of) && plan.with.every(o => fits(x.of, x.at, o, PHRASES[o].home)) && out.every(o => fits(x.of, x.at, o.of, o.at))) out.push(x); } return out; }
  /** Bar 1 once more, to come to rest on: what hangs over from bar 9 is let go to its end. */
  close(plan: Plan, extra: Voice[] = []): Sheet { const start = this.abs * BAR, song: Voice[] = [...extra]; for (const x of this.running) for (const t of x.tones) { const at = x.at + t.at - start; if (at > -.001) song.push({ ...t, at }); } this.running = []; this.abs++; return { voices: [...song, ...makeRoom(ground(0, plan.ground ?? 'piano', 'roll', { vel: (plan.vel ?? .4) - .04, low: true }).filter(v => v.midi !== 65), song)], beat: plan.beat * 1.06, level: plan.level, bar: 0, last: true, label: plan.label }; }
}

/** One phrase alone, very softly, at once; under it, every other time, a single low note of the ground where its next heavy beat falls. */
export function alone(id: PhraseId, time: number): Sheet {
  const p = PHRASES[id], first = Math.floor(p.home / BAR), e = p.home % BAR, early = Math.max(0, e - 1), over = e >= 4, end = p.tones.at(-1)!;
  const voices: Voice[] = p.tones.map(t => ({ ...t, inst: p.inst, of: id, at: t.at + e - early, len: t === end ? t.len * 2 : t.len, vel: t.vel - .08 })); if (time % 2 === 0) voices.push({ inst: 'piano', of: 'ground', at: over ? BAR - early : 0, len: p.sec + 6, midi: GROUND[(first + (over ? 1 : 0)) % BARS]!.bass, vel: .21 });
  return { voices, beat: time % 2 ? .46 : .435, level: 0, bar: first, label: 'phrase' };
}

/** The days: a stretch, then one to three minutes of nothing. */
export class Days implements Programme {
  private queue: Step[] = []; private done = new Map<number, number>(); private resting = false; private first: number; last: Stretch | null = null; mood: Mood; private r: Rng;
  constructor(mood: Mood, r: Rng) { this.mood = mood; this.r = r; this.queue = [{ rest: between(r, 2.5, 7) }]; this.first = Math.floor(r() * 3) * 8; }
  next(): Step {
    if (!this.queue.length) { if (!this.resting && this.last) { this.resting = true; return { rest: between(this.r, 66, 172) }; } this.resting = false; const d = this.mood.sunday ? 13 + this.mood.day % 9 : this.mood.day, n = this.done.get(d) ?? 0; this.done.set(d, n + 1); this.last = stretch({ ...this.mood, day: d }, (this.first + n) % 24 + 288 * Math.floor(n / 24)); this.queue = [...this.last.steps]; }
    return this.queue.shift()!;
  }
  get quiet(): boolean { return this.resting; }
  /** Somebody else needs the air. What was begun is not taken up again. */
  interrupt(): void { this.queue = []; this.resting = true; }
}

const NONE: readonly PhraseId[] = [];
/** The title: the ground by itself, and one phrase that asks. Three ways to play it, long pauses between them. */
export class Title implements Programme {
  private queue: Step[] = []; private n = 0; private r: Rng; constructor(r: Rng) { this.r = r; this.queue.push({ rest: .8 }); }
  next(): Step {
    if (!this.queue.length) {
      const way = this.n++ % 3, base: Plan = { beat: [.47, .5, .485][way]!, level: 1, label: 'title', with: NONE, gait: way === 1 ? ['walk', 'sit'] : ['sit', 'walk'], ground: way === 1 ? 'zither' : 'piano', twice: 0, vel: .44 };
      const say: Plan = { ...base, with: ['nameplate'], swap: { nameplate: way === 0 ? ['vibes', 0] : way === 1 ? ['piano', 0] : ['horn', 0] } }, sing: Plan = { ...base, slow: [way === 0 ? { inst: 'reed', up: -12, vel: .46 } : way === 1 ? { inst: 'vibes', up: 0, vel: .4 } : { inst: 'fiddle', up: 0, vel: .42 }] }, w = new Walk(this.r, way === 2 ? 0 : 6), order = way === 2 ? [say, say, say, base, base, base, sing, sing, sing] : [base, base, base, say, say, say, sing, sing, sing, base, base, base];
      for (const p of order) this.queue.push(w.step(p)); const ask: Voice[] = [{ inst: say.swap!.nameplate![0], of: 'nameplate', at: 0, len: 2.4, midi: 62, vel: .5 }, { inst: say.swap!.nameplate![0], of: 'nameplate', at: 2, len: 9, midi: 76, vel: .56 }]; this.queue.push(w.close(base, ask), { rest: between(this.r, 32, 55) });
    }
    return this.queue.shift()!;
  }
}

/** The parts come together. Whoever is new is let in at the next place where they fit, and heard a little above the others; then the piece goes round once or twice more, comes to rest, and returns later. */
export class Gather implements Programme {
  have: PhraseId[] = []; private walk: Walk; private since = 99; private rounds = 0; private asleep = true; private closing = false; private woke = false; private r: Rng;
  constructor(r: Rng) { this.r = r; this.walk = new Walk(r); }
  add(ids: readonly PhraseId[], silently = false): boolean { const come = ids.filter(i => !this.have.includes(i)); this.have.push(...come); if (!come.length) return false; if (!silently) this.walk.fresh.push(...come); this.since = 0; this.rounds = 0; if (this.asleep) { this.asleep = false; this.woke = true; const f = this.walk.fresh; this.walk = new Walk(this.r, come.length > 2 ? 0 : Walk.doorTo(come[0]!)); this.walk.fresh = f; } this.closing = false; return true; }
  /** true once after somebody woke the piece from its silence */
  takeWake(): boolean { const w = this.woke; this.woke = false; return w; }
  get walking(): Walk { return this.walk; }
  plan(): Plan {
    const n = this.have.length, r = this.r, slow = this.have.includes('handle') ? { inst: 'piano' as Inst, up: 0, vel: .34 } : { inst: 'reed' as Inst, up: -12, vel: .36 };
    return { beat: .43 - .0012 * n, level: -1.2 + n * .1, label: `piece ${n}`, with: this.have, vel: .4 + n * .004, twice: n <= 2 ? 3 : n <= 5 ? 3 : n <= 8 ? 2 : n <= 10 ? 1 : 0, low: n > 8,
      gait: n <= 2 ? ['sit', 'walk'] : n <= 6 ? ['rock', 'walk', 'sit'] : ['rock', 'rail', 'rock'], ...(n <= 4 ? { slow: [slow] } : {}), ...(n > 4 ? { also: { inst: 'zither' as Inst, gait: (r() < .5 ? 'bare' : 'walk') as Gait, vel: .24 + n * .008 } } : {}) };
  }
  next(): Step {
    if (this.asleep) { this.asleep = false; this.closing = false; this.since = 0; this.walk = new Walk(this.r, pick(this.r, [0, 3, 6])); }
    if (this.closing) { this.closing = false; this.asleep = true; this.rounds++; return { rest: between(this.r, 45, 85) }; }
    const p = this.plan(); if (this.since >= (this.rounds ? 9 : 14) && this.walk.next === 0 && !this.walk.fresh.length) { this.closing = true; return this.walk.close(p); }
    const waiting = this.walk.fresh.length, s = this.walk.step(p); this.since = this.walk.fresh.length < waiting ? 0 : this.since + 1; return s;
  }
}

/** All of it, for about three minutes and as much longer as it is needed. It grows by three decibels and a little in pace, and never ends by itself. */
export class Run implements Programme {
  private n = 0; private cycle = 0; private r: Rng; private have: readonly PhraseId[]; private walk: Walk;
  constructor(r: Rng, have: readonly PhraseId[], walk: Walk) { this.r = r; this.have = have; this.walk = walk; if (walk.next !== 0) this.n = -((9 - walk.next) % 9); }
  private plan(): Plan {
    const c = this.cycle, low = ['ring', 'handle', 'hand', 'camera', 'fieldbook', 'tram', 'punch', 'spectacles'] as const, all = this.have, only = (l: readonly PhraseId[]): PhraseId[] => l.filter(i => all.includes(i)); const base = { with: all, twice: 0, low: true, vel: .43 };
    const song = { inst: 'fiddle' as Inst, up: 0, vel: .46 }, deep = { inst: 'reed' as Inst, up: -12, vel: .4 };
    const plans: Omit<Plan, 'beat' | 'label'>[] = [
      { ...base, level: 0, gait: ['rock', 'walk'] }, // as they came
      { ...base, level: .4, gait: ['flow', 'rock'], also: { inst: 'zither', gait: 'bare', vel: .34 } }, // under way
      { ...base, level: -.4, with: only(low), gait: ['rail', 'rock'], swap: { ring: ['zither', 0] }, slow: [deep], twice: 1 }, // only what is plucked, over the joints
      { ...base, level: .8, gait: ['rock', 'flow'], slow: [song], also: { inst: 'zither', gait: 'walk', vel: .3 } }, // somebody in the corner joins in
      { ...base, level: 1.2, gait: ['flow', 'rail'], slow: [song], swap: { nameplate: ['reed', -12], handle: ['piano', 0], spectacles: ['vibes', 0], camera: ['bars', 12], case: ['zither', 0], ring: ['vibes', 0] }, also: { inst: 'zither', gait: 'bare', vel: .34 } }, // they lend each other their things
      { ...base, level: 1.8, gait: ['flow', 'rock'], slow: [song, deep], double: { nameplate: ['bars', 12], ring: ['zither', 0] }, also: { inst: 'zither', gait: 'walk', vel: .32 } },
      { ...base, level: 2.2, gait: ['flow'], slow: [song], double: { nameplate: ['bars', 12], case: ['zither', 0], mouthpiece: ['vibes', -12] }, twice: 1, also: { inst: 'zither', gait: 'bare', vel: .4 } }, // the most there is
      { ...base, level: 1.9, gait: ['rock', 'flow'], slow: [song], double: { nameplate: ['bars', 12] }, also: { inst: 'zither', gait: 'walk', vel: .32 } },
    ];
    const p = plans[c < plans.length ? c : 5 + (c - 5) % 3]!, u = Math.min(1, (c * 9 + Math.max(0, this.n)) / 60); return { ...p, beat: .417 - .034 * u, label: `run ${c + 1}` };
  }
  next(): Step { if (this.n === 9) { this.n = 0; this.cycle++; } const s = this.walk.step(this.plan()); this.n++; return s; }
}

/** After everything: the same piece, unhurried, in other hands, and at last with an end. Not quite three minutes. */
export class Credits implements Programme {
  private queue: Step[] = [{ rest: 1.2 }];
  constructor(r: Rng) {
    const w = new Walk(r, 6), one: PhraseId[] = ['ring', 'handle', 'hand', 'spectacles', 'fieldbook', 'camera'], two: PhraseId[] = ['case', 'mouthpiece', 'whistle', 'tram', 'punch', 'camera'], base = { level: 1.4, label: 'credits', twice: 1, vel: .42 };
    const go = (n: number, p: Omit<Plan, 'label' | 'level' | 'twice' | 'vel'> & Partial<Plan>): void => { for (let i = 0; i < n; i++) this.queue.push(w.step({ ...base, ...p })); };
    go(3, { beat: .46, with: NONE, ground: 'zither', gait: ['walk', 'roll'] });
    go(9, { beat: .45, with: one, gait: ['sit', 'walk'], ground: 'zither', slow: [{ inst: 'piano', up: 0, vel: .4 }] });
    go(9, { beat: .44, with: two, gait: ['rock', 'walk'], twice: 2 });
    go(9, { beat: .43, with: IDS.filter(i => i !== 'nameplate'), gait: ['rock', 'flow'], also: { inst: 'zither', gait: 'bare', vel: .3 }, slow: [{ inst: 'fiddle', up: 0, vel: .4 }], twice: 0, low: true });
    go(9, { beat: .43, with: IDS, gait: ['flow', 'rock'], also: { inst: 'zither', gait: 'walk', vel: .28 }, swap: { nameplate: ['horn', 0], mouthpiece: ['vibes', 0], ring: ['zither', 0] }, twice: 0, low: true });
    go(9, { beat: .435, with: IDS, gait: ['rock', 'flow'], also: { inst: 'zither', gait: 'bare', vel: .32 }, slow: [{ inst: 'fiddle', up: 0, vel: .44 }, { inst: 'reed', up: -12, vel: .36 }], double: { nameplate: ['bars', 12] }, twice: 0, low: true, level: 2 });
    go(9, { beat: .46, with: ['nameplate', 'ring', 'mouthpiece', 'handle', 'tram'], gait: ['walk', 'sit'], twice: 1 });
    go(3, { beat: .48, with: ['handle'], gait: ['sit'], slow: [{ inst: 'piano', up: 0, vel: .36 }] }); // bars 7 8 9 are followed by bar 1, and this time it holds
    this.queue.push(w.close({ ...base, beat: .5, with: NONE, gait: ['sit'] }, [{ inst: 'vibes', of: 'nameplate', at: 0, len: 2.4, midi: 62, vel: .52 }, { inst: 'vibes', of: 'nameplate', at: 2, len: 3, midi: 76, vel: .6 }, { inst: 'vibes', of: 'nameplate', at: 5, len: 12, midi: 74, vel: .56 }, { inst: 'piano', of: 'ground', at: 11, len: .5, midi: 50, vel: .3 }, { inst: 'piano', of: 'ground', at: 11.5, len: 8, midi: 50, vel: .34 }]));
  }
  next(): Step | null { return this.queue.shift() ?? null; }
}
export { rng, fit, type Tone };
