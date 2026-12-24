import { hash, Rng } from '../../engine/rng.ts';
import type { AudioEngine, AudioFrame } from '../engine.ts';
import { clamp, dB, num } from '../sfx/dsp.ts';
import { ACT_1 } from './act1.ts';
import { CREDITS } from './credits.ts';
import { arrange, cadence, ruleOf, seats, type Inner, type Mood, type Place, type Play } from './arrange.ts';
import { Band } from './band.ts';
import { AHEAD, Conductor, phaseAt, Timeline } from './conductor.ts';
import { Kit } from './kit.ts';
import { EIGHTHS, LONG, tuningOf } from './score.ts';
import { compile, levelOf, type Chair, type Scene, type Song, type SongText } from './song.ts';

export { ACT_1 } from './act1.ts';
export { ACT_2 } from './act2.ts';
export { ACT_3 } from './act3.ts';
export { ACT_4 } from './act4.ts';
export { CREDITS } from './credits.ts';
export { CHAIRS, compile, type Chair, type Scene, type SongText } from './song.ts';
export type { Inner, Mood, Place, Play } from './arrange.ts';

/** Seconds from a burst until somebody dares to play again. */
const SHOCK = 2.3;
/** The same for the toys in the belly (Act III): they only have to be wound up again. */
const UNWOUND = 2.2;
/** dB more for the music box in the bars that lead into Act III. */
const CURTAIN = 7;
/** dB more for the fall. */
const UNDER = 6;
/** Those who play on between the ending and the next tune. */
const ROLLING: ReadonlySet<Chair> = new Set<Chair>(['drum', 'jingle']);

export interface MusicState extends Partial<Mood> {
  scene?: Scene | undefined;
}

/**
 * The band. Follows `audio.breath`: a bar is a breath, and the long beat, where the tune arrives and the big drum speaks, is the exhale.
 *
 *   const music = new Music(audio);
 *   music.set({ scene: 'title' });                         // from the first click on
 *   music.set({ scene: 'board', fill, strain, scream });   // every frame, or when something changes
 *   music.streak(3);                                       // after every shove: perfect ones in a row, 0 when it breaks
 *   music.payout();                                        // the bus pulls away: ending, a drum that rolls on, then the ride
 *   music.burst();                                         // everybody falls over; begins again by itself
 *   music.play(ACT_2);                                     // from the next bar on: out of the old tune into the new one, with a flourish
 *
 * Act III has a band on every level. The big one follows `fill` and `strain` as ever, the music box in the belly and the one in the matchbox their own:
 *
 *   music.play(ACT_3);
 *   music.set({ scene: 'board', fill, strain, scream, inside: [{ fill, strain, scream }, { fill, strain }] });   // [level 1, level 2]; [] when there is no bus in there
 *   music.stumble(1);                                      // a bus on level 1 has burst: its toys run down and are wound up again, the big band never notices
 *
 * How near each of them is follows from `Sfx.dive`.
 *
 * Act IV: a district is a colour of the one song, and the band gets in like everybody else. When the city is empty there is one lute.
 *
 *   music.play(ACT_4);
 *   music.set({ scene: 'board', fill, strain, scream, district: city.district, gone: 1 - city.outside / 950_000 });
 *   music.end(1.2);                                        // `ending` with stage `empty`: the music stops
 *   music.credits();                                       // a song of all four acts, once through, by its own clock; then `music.over` is true
 *
 * Needs nothing else: it runs inside `audio.update`. The breath may change its pace at any time. If it stands still, as in a menu,
 * the band goes on at the last pace; `audio.pause(true, 1)` keeps it audible there.
 */
export class Music {
  readonly kit: Kit;
  readonly conductor = new Conductor();
  readonly mood: Mood = { scene: 'title', fill: 0, strain: 0, streak: 0, scream: false };
  private song: Song;
  private coming: Song | null = null;
  /** Sections still to be played before the form begins. */
  private intro: string[] = [];
  private band: Band | null = null;
  private readonly timeline = new Timeline((t) => this.band?.retract(t));
  private readonly rng: Rng;
  private on = false;
  private seated = new Set<Chair>();
  /** Next half bar to be arranged, counted from the start: bar * 2 + half. */
  private next = 0;
  /** Nothing is arranged before this position. */
  private from = 0;
  private readonly places = new Map<number, Place>();
  private readonly turn: Record<Scene, { part: number; pass: number }> = { title: { part: -1, pass: 0 }, board: { part: -1, pass: 0 }, ride: { part: -1, pass: 0 }, shop: { part: -1, pass: 0 } };
  private playing: Scene | null = null;
  private restart = false;
  /** Audio time until which the band lies on the floor. */
  private down = -1;
  /** The last bar of a song that ends has been written. */
  private finished = false;
  private lastHey = -10;
  /** Strain as the band feels it: quick to worry, slow to calm down, or every shove would make it change its mind. */
  private felt = 0;
  private lastNow = 0;
  /** The same for the levels inside. */
  private feltIn: number[] = [];
  /** Audio time until which the toys of level 1 and 2 are silent. */
  private readonly quiet = [-1, -1];
  /** First bar of the present rush, or -1. */
  private rushed = -1;
  /** Told of every half bar as it is written, for pictures and tests. */
  onWrite: ((bar: number, place: Place, plays: readonly Play[], mood: Mood) => void) | null = null;

  constructor(private readonly audio: AudioEngine, song: SongText = ACT_1, seed = 1, kit?: Kit) {
    this.song = compile(song);
    this.kit = kit ?? new Kit(seed);
    this.rng = new Rng(hash(`music ${seed}`));
    this.kit.prefer(song.needs);
    audio.alsoMake((ms) => this.kit.prepare(ms));
    audio.onUpdate((f) => this.update(f));
  }

  // What the game says

  /** The mood in the bus. The first call starts the band. */
  set(s: MusicState): void {
    const m = this.mood, scene = s.scene ?? m.scene, scream = s.scream ?? m.scream;
    const other = scene !== m.scene, cry = scream !== m.scream;
    if (s.fill !== undefined) m.fill = clamp(s.fill);
    if (s.strain !== undefined) m.strain = clamp(s.strain);
    if (s.streak !== undefined) m.streak = s.streak;
    const cries = (): string => (m.inside ?? []).map((i) => (i.scream ? 1 : 0)).join(''), was = cries();
    if (s.inside !== undefined) m.inside = s.inside.slice(0, 2).map((i) => ({ fill: clamp(i.fill), strain: clamp(i.strain), scream: i.scream ?? false }));
    if (s.district !== undefined) m.district = s.district;
    if (s.gone !== undefined) m.gone = clamp(s.gone);
    m.scene = scene;
    m.scream = scream && scene === 'board';
    if (!this.on) this.on = true;
    else if ((other || cry) && this.down < 0) this.rethink(m.scream ? 0.025 : 0.06);
    else if (this.on && this.down < 0 && cries() !== was) this.rethinkToys();
  }

  /** Perfect shoves in a row; 0 when the row ends. Claps from two on, and shouts. */
  streak(n: number): void {
    const more = n > this.mood.streak;
    this.mood.streak = n;
    if (!more || n < 3 || !this.ready || this.mood.scream || this.audio.now - this.lastHey < 1.2) return;
    this.lastHey = this.audio.now;
    // On the next eighth, and not on the shove itself.
    this.cueIn({ chair: 'voices', at: 0, len: 2, late: 0, vel: clamp(0.62 + 0.06 * n, 0, 1), pitch: [], what: 'hey' }, this.nextEighth(0.12));
  }

  /** The ending, a second long, on the next eighth; the drum rolls on, and the next tune begins with the next bar. */
  payout(): void {
    const { song, mood } = this;
    mood.scene = 'ride';
    mood.scream = false;
    mood.streak = 0;
    if (!this.ready) return;
    const start = this.nextEighth(0.03), mode = this.place(Math.floor(this.conductor.pos)).section.mode;
    this.stop(0.05);
    const plays = cadence(song, mode, this.seated);
    for (const p of plays) this.cueIn(p, start, plays);
    this.felt = 0;
    this.playing = null;
    this.next = Math.ceil(start + Math.max(...plays.map((p) => p.at + p.len)) / EIGHTHS - 1e-6) * 2;
    this.roll(start + (Math.max(...plays.map((p) => p.at)) + 2) / EIGHTHS);
  }

  /** The wheels keep turning: from `from` on, drum and tambourine go on alone, up to the bar line where the next tune begins. */
  private roll(from: number): void {
    const { song, conductor: c } = this, name = ruleOf(song, 'ride').form[0]!;
    this.from = from;
    for (let bar = Math.floor(from); bar < this.next / 2; bar++) {
      const p: Place = { section: song.sections[name]!, bar: 0, pass: 0, count: bar };
      for (const half of [0, 1] as const) {
        const eighth = c.eighth(half ? LONG : 0);
        this.send(arrange(song, p, half, { scene: 'ride', fill: 0, strain: 0, streak: 0, scream: false }, ROLLING, eighth), (e) => bar + phaseAt(e, c.exhale), eighth);
      }
    }
  }

  /** The band collapses, lies there, and picks itself up, one after another. */
  burst(): void {
    this.mood.scream = false;
    this.mood.streak = 0;
    if (!this.ready) return;
    const now = this.audio.now;
    this.timeline.clear(now);
    this.band!.collapse(now + 0.004);
    // `sfx.burst` pushes all music far down for its own sake; the fall should still be heard under it.
    this.band!.volume(dB(UNDER), now, 0.01);
    this.down = now + SHOCK;
    this.felt = 0;
    this.restart = true;
  }

  /** A bus on `level` has burst (Act III): the toys in it, and in what was in it, run down and are wound up again, about two seconds. Everybody else plays on. */
  stumble(level = 1): void {
    if (!this.ready || !this.song.text.toys || this.down >= 0) return;
    const { now } = this.audio, from = clamp(Math.round(level), 1, 2);
    this.timeline.clearLevel(now, from);
    for (let l = from; l <= 2; l++) (this.quiet[l - 1] = now + UNWOUND), (this.feltIn[l - 1] = 0);
    this.band!.runDown(now + 0.004, from, UNWOUND);
    this.rethinkToys(from);
  }

  /**
   * Another song, from the next bar on. `intro`: sections of it to be played first, by everybody and once, whatever the scene.
   * Default is the song's own way in, `arrive`; [] goes straight into the form.
   */
  play(song: SongText, intro: readonly string[] = song.arrive ?? []): void {
    this.coming = compile(song);
    this.intro = [...intro];
    this.kit.prefer(song.needs);
    if (!this.on || this.finished) this.change();
  }

  /** The song under the names: everybody who has ever played, one act after the other, and a proper end. Whatever was going on stops. About two minutes; see `over`. */
  credits(): void {
    this.end(0.1);
    this.play(CREDITS, []);
    this.set({ scene: 'ride', fill: 1, strain: 0, streak: 0, scream: false, inside: [], district: null, gone: 0 });
  }

  /** A song that `ends` has done so, and its last note is gone. Until the next `set`. */
  get over(): boolean {
    return this.finished && this.band !== null && this.timeline.size === 0 && this.band.notes === 0;
  }

  /** For listening to single players; null = all. */
  solo(chairs: readonly Chair[] | null): void {
    this.audio.onStart(() => this.open().solo(chairs));
  }

  /** Silence, until the next `set`. */
  end(fade = 0.3): void {
    this.on = false;
    if (!this.band) return;
    this.stop(Math.max(0.003, num(fade, 0.3)) / 3);
    this.playing = null;
    this.places.clear();
  }

  stats(): { bar: number; eighth: number; section: string; at: number; notes: number; cues: number; made: number; cost: number; free: boolean; resent: number; dropped: number } {
    const c = this.conductor, bar = Math.floor(c.pos), p = this.places.get(bar);
    return {
      bar, eighth: ((c.pos - bar) <= c.exhale ? ((c.pos - bar) / c.exhale) * LONG : LONG + ((c.pos - bar - c.exhale) / (1 - c.exhale)) * (EIGHTHS - LONG)),
      section: p?.section.name ?? '', at: p?.bar ?? 0, notes: this.band?.notes ?? 0, cues: this.timeline.size, made: this.kit.progress, cost: Math.round(this.kit.cost),
      free: c.free, resent: this.timeline.resent, dropped: this.timeline.dropped,
    };
  }

  // The machinery

  private get ready(): boolean {
    return this.on && this.band !== null && this.audio.on && this.playing !== null;
  }

  private open(): Band {
    if (!this.band) {
      this.band = new Band(this.audio, this.kit, this.rng.fork('band'));
      this.band.dress(this.song.text.tonic, this.song.text.tone, this.song.text.toys !== undefined, this.song.text.colours !== undefined);
    }
    return this.band;
  }

  private change(): void {
    if (!this.coming) return;
    this.song = this.coming;
    this.coming = null;
    this.places.clear();
    for (const t of Object.values(this.turn)) Object.assign(t, { part: -1, pass: 0 });
    this.playing = null;
    this.finished = false;
    this.band?.dress(this.song.text.tonic, this.song.text.tone, this.song.text.toys !== undefined, this.song.text.colours !== undefined);
  }

  private update(f: AudioFrame): void {
    const { audio, conductor: c, timeline } = this, now = audio.now;
    this.band?.sweep(now);
    // What the song needs first is made first, and is enough to begin.
    if (!this.on || !this.kit.has(this.song.text.needs)) return;
    this.open();
    const dt = clamp(now - this.lastNow, 0, 0.1), { strain } = this.mood;
    this.lastNow = now;
    this.felt += (strain - this.felt) * (1 - Math.exp(-dt / (strain > this.felt ? 0.3 : 1.6)));
    this.feltIn = (this.mood.inside ?? []).map((i, k) => {
      const f = this.feltIn[k] ?? 0;
      return f + (i.strain - f) * (1 - Math.exp(-dt / (i.strain > f ? 0.3 : 1.6)));
    });
    // The credits breathe by themselves: a breath that stands still is a band that goes on without it.
    const { ends, bar } = this.song.text;
    if (ends) c.alone();
    let smooth = c.follow(ends ? { phase: 0, period: bar, exhale: LONG / EIGHTHS } : audio.breath, f.time, now, audio.time, audio.latency);
    // Somebody counts in, and they begin at the beginning.
    const begins = ends === true && this.playing === null && !this.finished;
    if (begins) (c.pos = Math.ceil(c.pos) + 1 - 0.1 / c.bar), (smooth = false);
    if (!smooth && this.down < 0) this.jumped();
    if (begins) (this.from = Math.ceil(c.pos)), (this.next = this.from * 2);
    this.hurry();
    if (this.down >= 0) {
      // On the floor. The first bar line after the shock is the count-in.
      if (now < this.down) return;
      const bar = Math.ceil(c.pos + 0.02);
      this.down = -1;
      this.places.clear();
      this.playing = null;
      this.from = bar;
      this.next = bar * 2;
    }
    for (;;) {
      const bar = Math.floor(this.next / 2), half = (this.next % 2) as 0 | 1;
      const start = c.at(bar, half ? LONG : 0);
      if (!(c.when(start, audio.time) <= now + AHEAD + 0.1)) break;
      // In a rush the next bar only seems near.
      if (this.rushed >= 0 && bar > c.pos) break;
      if (this.song.text.ends && half === 0 && this.last(bar)) this.finished = true;
      if (this.finished) break;
      this.write(bar, half);
      this.next++;
    }
    timeline.pump(now, (pos) => c.when(pos, audio.time));
    for (const bar of this.places.keys()) if (bar < c.pos - 2) this.places.delete(bar);
  }

  /** Somebody shouts "breathe out!", and the rest of the inhale is over in a moment: hands off, and straight to the long beat. */
  private hurry(): void {
    const { conductor: c } = this;
    if (!c.rush) this.rushed = -1;
    else if (this.rushed < 0) {
      this.rushed = Math.floor(c.pos);
      if (this.halfNow() % 2 || this.down >= 0 || !this.playing) return;
      this.stop(0.03);
      this.next = this.rushed * 2 + 1;
    }
  }

  /** The breath is somewhere else: a new trip, or a long hitch. Drop everything and come in where it is now. */
  private jumped(): void {
    this.timeline.clear(this.audio.now);
    this.band!.damp(this.audio.now, 0.03);
    this.places.clear();
    this.from = this.conductor.pos;
    this.next = this.halfNow();
  }

  /** Something changed at once: what is planned is wrong. */
  private rethink(fade: number): void {
    if (!this.band || !this.playing) return;
    const now = this.audio.now;
    this.timeline.clear(now + 0.004);
    this.band.damp(now + 0.004, fade);
    this.from = this.conductor.pos + 0.03 / this.conductor.bar;
    this.next = this.halfNow();
  }

  /** Something changed at once in there: what the toys were to play until the next bar line is written again; the big band plays on. */
  private rethinkToys(level = 1): void {
    if (!this.band || !this.playing || !this.song.text.toys) return;
    const { conductor: c, song, mood } = this, now = this.audio.now, soon = c.pos + 0.03 / c.bar;
    this.timeline.clearLevel(now + 0.004, level);
    for (let n = this.halfNow(); n < this.next; n++) {
      const bar = n >> 1, half = (n % 2) as 0 | 1, p = this.places.get(bar), eighth = c.eighth(half ? LONG : 0);
      if (!p || p.intro) continue;
      const plays = arrange(song, p, half, this.feeling(), seats(song, mood, this.seated), eighth).filter((x) => levelOf(x.chair) >= level && bar + phaseAt(x.at, c.exhale) >= soon);
      this.send(plays, (e) => bar + phaseAt(e, c.exhale), eighth);
    }
  }

  /** The mood as the bands feel it. */
  private feeling(): Mood {
    const { mood } = this;
    return { ...mood, strain: this.felt, ...(mood.inside && { inside: mood.inside.map((i, k) => ({ ...i, strain: this.feltIn[k] ?? 0 })) }) };
  }

  private stop(fade: number): void {
    const now = this.audio.now;
    this.timeline.clear(now);
    this.band!.damp(now, fade);
  }

  private halfNow(): number {
    const { pos, exhale } = this.conductor, bar = Math.floor(pos);
    return bar * 2 + (pos - bar >= exhale ? 1 : 0);
  }

  /** Position of the next eighth that is at least `wait` seconds away. */
  private nextEighth(wait: number): number {
    const c = this.conductor, bar = Math.floor(c.pos);
    for (let e = 0; e < 3 * EIGHTHS; e++) {
      const pos = c.at(bar + Math.floor(e / EIGHTHS), e % EIGHTHS);
      if ((pos - c.pos) * c.bar >= wait) return pos;
    }
    return c.pos;
  }

  /** Which page this bar is on. */
  private place(bar: number): Place {
    const have = this.places.get(bar);
    if (have) return have;
    const { song, mood } = this, before = this.places.get(bar - 1);
    let p: Place;
    if (this.restart) {
      this.restart = false;
      this.intro = [];
      p = { section: song.sections[song.text.restart]!, bar: 0, pass: 0, count: bar, all: true };
    } else if (before?.intro && before.bar + 1 < before.section.bars) p = { ...before, bar: before.bar + 1, count: bar };
    // The way in belongs to the song that is to come; until the bar line this is still the old one.
    else if (this.intro.length > 0 && !this.coming) p = { section: song.sections[this.intro.shift()!]!, bar: 0, pass: 0, count: bar, all: true, intro: true };
    else if (before && this.playing === mood.scene && before.bar + 1 < before.section.bars) p = { ...before, bar: before.bar + 1, count: bar };
    else {
      const t = this.turn[mood.scene], { lone } = song.text, form = lone && mood.scene === 'board' && (mood.gone ?? 0) >= lone.from ? lone.form : ruleOf(song, mood.scene).form;
      t.part++;
      if (t.part >= form.length) (t.part = 0), t.pass++;
      p = { section: song.sections[form[t.part]!]!, bar: 0, pass: t.pass, count: bar };
    }
    this.playing = mood.scene;
    this.places.set(bar, p);
    return p;
  }

  /** Is there nothing on the page before `bar`? */
  private last(bar: number): boolean {
    const before = this.places.get(bar - 1), { scene } = this.mood;
    return before !== undefined && before.bar + 1 >= before.section.bars && this.turn[scene].part + 1 >= ruleOf(this.song, scene).form.length;
  }

  private write(bar: number, half: 0 | 1): void {
    if (half === 0 && this.coming) this.change();
    const { audio, song, mood, conductor: c } = this, p = this.place(bar);
    this.seated = seats(song, mood, this.seated);
    if (half === 0 || audio.tuning.tonic !== song.text.tonic) audio.tuning = tuningOf(song.text.tonic, p.section.mode);
    let plays = arrange(song, p, half, this.feeling(), this.seated, c.eighth(half ? LONG : 0));
    // Time runs ten times as fast (a test, mostly): only the long beat is left.
    if (this.rushed >= 0) plays = half === 0 ? [] : bar > this.rushed ? plays.filter((x) => x.at === LONG && x.chair === 'drum') : plays;
    this.onWrite?.(bar, p, plays, mood);
    const gain = ruleOf(song, mood.scene).gain ?? 0;
    this.band!.volume(dB(gain), audio.now, 0.1);
    // On the way in the box has two bars to itself, with the crowd of the whole street in front of the wall.
    if (p.intro) this.band!.volume(dB(gain + CURTAIN), audio.now, 0.1, 1);
    this.send(plays, (e) => bar + phaseAt(e, c.exhale), c.eighth(half ? LONG : 0));
  }

  /** Plays something at a place of its own, whatever else is written there. */
  private cueIn(p: Play, start: number, among: Play[] = [p]): void {
    this.send([p], (e) => start + e / EIGHTHS, this.conductor.bar / EIGHTHS, true, among);
  }

  private send(plays: Play[], at: (eighth: number) => number, eighth: number, always = false, among = plays): void {
    const reed = among.filter((p) => p.chair === 'reed').sort((a, b) => a.at - b.at);
    const nervous = clamp((this.felt - 0.5) * 2);
    for (const p of plays) {
      if (!always && at(p.at) < this.from - 1e-6) continue;
      const level = levelOf(p.chair);
      if (level > 0 && this.quiet[level - 1]! > 0 && this.conductor.when(at(p.at), this.audio.time) < this.quiet[level - 1]!) continue;
      const after = p.chair === 'reed' ? (reed[reed.indexOf(p) + 1]?.at ?? Infinity) : Infinity;
      for (const cue of this.band!.cues(p, { eighth, at }, after, nervous)) this.timeline.add(cue);
    }
  }
}
