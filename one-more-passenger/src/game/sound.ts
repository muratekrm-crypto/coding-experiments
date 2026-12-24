import { AudioEngine } from '../audio/engine.ts';
import { ACT_1, ACT_2, ACT_3, ACT_4, Music, type Scene } from '../audio/music/index.ts';
import { Sfx, type GroupKind, type Squeeze } from '../audio/sfx/index.ts';
import type { SpeakerId } from '../audio/sfx/voice.ts';
import type { Game, GameEvent } from '../core/index.ts';
import type { Kind } from '../render/people.ts';
import type { CityEar } from './city/ear.ts';
import { DEFAULTS, type Settings } from './settings.ts';
import type { Ground, Stage } from './stage.ts';

/** A bus, and where it is heard: that of the street, or one further in. */
export interface Ear {
  stage: Stage<Ground>;
  game: Game;
}

type SfxName = { [K in keyof Sfx]: Sfx[K] extends (p: never) => unknown ? K : never }[keyof Sfx];

const VOICE: Partial<Record<Kind, SpeakerId>> = { auntie: 'teyze', wrestler: 'usta', student: 'genc', baker: 'usta', sleeper: 'dede', musician: 'abi', balloons: 'abla' };
const clamp = (x: number, a = 0, b = 1): number => (x < a ? a : x > b ? b : x);

/** Bundles that one hears coming in. */
const GROUPS: Readonly<Record<string, GroupKind>> = { family: 'family', team: 'team', party: 'wedding', brass: 'brass' };

/**
 * Everything that is heard. It listens to the core for what happens and reads its state for what goes on; places come from the stage.
 * Without sound (nobody has clicked yet, or no sound card) every call does nothing.
 */
export class Sound {
  readonly audio: AudioEngine;
  readonly sfx: Sfx;
  readonly music: Music;
  /** What was played last, and how many so far: for tests. */
  last = '';
  count = 0;
  /** The title is still there. */
  title = true;
  private hold: Squeeze | null = null;
  /** By level: who screams there, and who is being folded. */
  private readonly shrieks: ({ stop(fade?: number): void } | null)[] = [null, null, null];
  private readonly folds: ({ stop(fade?: number): void } | null)[] = [null, null, null];
  /** The buses inside, from level 1 on; and how deep the ear is, with everything between two levels. */
  within: (level: number) => Ear | null = () => null;
  depth = 0;
  private landings = 0;
  private lastHit = 0;
  private time = 0;
  private steps = 0;
  private boarded = -9;
  private paused = false;
  /** What the band plays. */
  song = ACT_1;
  /** Act IV has an ear of its own. */
  city: CityEar | null = null;

  constructor(readonly stage: Stage, private game: Game, settings: Settings, seed = 1) {
    this.audio = new AudioEngine({ seed }).listen();
    this.sfx = new Sfx(this.audio);
    this.music = new Music(this.audio);
    this.levels(settings);
  }

  reset(game: Game): void {
    this.game = game;
    this.hold?.release(false);
    this.hold = null;
    this.shrieks.fill(null);
    this.folds.fill(null);
    this.sfx.silence(0.15);
    this.music.streak(0);
    const song = game.city ? ACT_4 : game.inside ? ACT_3 : game.belly ? ACT_2 : ACT_1;
    if (song !== this.song) this.music.play((this.song = song));
  }

  /** Where the knobs stand at first is where it was mixed. Above that there is a little more for quiet loudspeakers. */
  levels(s: Settings): void {
    this.audio.setVolume('music', s.music / DEFAULTS.music);
    for (const id of ['effects', 'crowd', 'ui'] as const) this.audio.setVolume(id, s.effects / DEFAULTS.effects);
  }

  /** The menu is open: the street goes silent, the band plays on next door. */
  pause(on: boolean): void {
    if (this.paused === on) return;
    this.paused = on;
    this.audio.pause(on, 0.35);
  }

  /** One sound by name. Everything goes through here, so that tests can see it. */
  play<K extends SfxName>(name: K, p?: Parameters<Sfx[K]>[0]): ReturnType<Sfx[K]> {
    this.last = name;
    this.count++;
    return (this.sfx[name] as (p?: unknown) => ReturnType<Sfx[K]>).call(this.sfx, p);
  }
  /** For whoever only knows one bus: the same, but all that is played comes from that level. */
  from(level: number): Sound {
    const { play } = this;
    return Object.create(this, { play: { value: (name: SfxName, p?: object) => play.call(this, name, { level, ...p } as never) } }) as Sound;
  }

  private x(hole = 'door', stage: Stage<Ground> = this.stage): number {
    const o = stage.crowd.opening(hole) ?? stage.crowd.opening('door')!;
    return clamp(stage.see(o.cx, o.cy).x, 0, 1920);
  }
  private belly(stage: Stage<Ground> = this.stage): number {
    return clamp(stage.see(-stage.crowd.body.w / 2, 0).x, 0, 1920);
  }
  private hush(list: ({ stop(fade?: number): void } | null)[], level: number, fade: number): void {
    list[level]?.stop(fade);
    list[level] = null;
  }

  /** What happens in between: a load becomes a parcel, a bus out there feels what happens in here. */
  private deep(e: GameEvent): boolean {
    switch (e.type) {
      case 'folding':
        if (e.receipt.people > 0) this.folds[e.level] = this.play('folding', { seconds: e.seconds, tight: clamp((e.receipt.cram - 1) / 2), level: e.level });
        this.hush(this.shrieks, e.level, 0.1);
        if (Math.round(this.depth) === e.level) this.music.payout();
        return true;
      case 'folded': {
        const { level, size } = e;
        this.folds[level] = null;
        this.play('fold', { tight: clamp(1 - e.flat), size, level, coins: e.coins > 0 });
        this.play('relief', { room: e.room, level: level - 1 });
        this.play('stack', { height: this.game.inside?.buses[level - 1]?.pile ?? 0, size, level, delay: 1.222 });
        return true;
      }
      case 'shaken':
        this.play('shaken', { shock: e.shock, level: e.level, chain: this.breaks(e.level) });
        this.music.stumble(e.level + 1);
        return true;
      case 'rescuedParcels':
        this.play('parcels', { saved: e.parcels.length, lost: e.lost, delay: 0.9 });
        return true;
      case 'calls':
        this.play('calling', { first: e.first, level: e.level });
        return true;
      case 'learnt':
        this.play('apprentice', { what: e.skill >= e.can ? 'masters' : 'learnt', skill: e.skill });
        return true;
      case 'tube':
        this.play('tube', { level: e.level });
        return true;
      case 'bell':
        this.play('doorbell', { urgent: this.depth > 0.5 });
        return true;
      default:
        return false;
    }
  }
  /** The bus of this level will not stand it. */
  private breaks(level: number): boolean {
    const { game } = this;
    const bus = level === 0 ? game.state.bus : game.inside?.buses[level - 1]?.bus;
    return !!bus && game.strain(bus) >= 1;
  }

  note(e: GameEvent): void {
    if (this.city?.note(e) || this.deep(e)) return;
    const level = 'level' in e ? e.level : 0;
    const ear = level === 0 ? this : this.within(level);
    if (!ear) return;
    const { game, stage } = ear as Ear;
    const own = Math.round(this.depth) === level;
    const fill = game.live().fill;
    const strain = clamp(game.strain());
    const belly = this.belly(stage);
    switch (e.type) {
      case 'took': {
        this.hold?.release(false);
        const load = clamp(e.party.load, 0.5, 2.4);
        this.hold = this.play('squeeze', { force: 0.1, strain, size: load, x: this.x(e.opening, stage), level });
        if (e.reach > 0.09) this.play(e.party.kind === 'cat' ? 'meow' : 'eh', { x: this.x('door', stage) - 80, gain: -4, who: VOICE[e.party.kind as Kind] });
        break;
      }
      case 'aimed':
        if (e.opening === null) this.play('eh', { x: this.x('door', stage), gain: -3, who: VOICE[e.party.kind as Kind], level });
        break;
      case 'putBack':
        this.hold?.release(false);
        this.hold = null;
        this.play('step', { x: this.x('door', stage) - 60, level });
        break;
      case 'shoved': {
        const { shove } = e;
        const x = this.x(shove.opening, stage);
        const size = clamp(shove.parties.reduce((n, p) => n + p.load, 0), 0.5, 3);
        const you = shove.by === 'you';
        if (you) {
          this.hold?.release(true);
          this.hold = null;
          this.music.streak(shove.streak);
        }
        if (shove.grade === 'dull') {
          const who = VOICE[shove.parties[0]?.kind as Kind];
          this.play('thud', { force: 0.35 + 0.65 * fill, size, x, who, oof: shove.parties[0]?.kind !== 'cat', gain: you ? 0 : -5, level });
          this.play('ripple', { x: x + 80, force: 0.3 + 0.7 * fill, count: 3 + 5 * fill, toX: x + 500 * stage.zoom, level });
          if (strain > 0.5) this.play('stretch', { strain, x: belly, level });
        } else {
          this.play('pop', { grade: shove.grade, streak: shove.streak, size, x, gain: you ? 0 : -5, level });
          this.play('ripple', { x: x + 80, force: 0.1 + 0.4 * fill, count: 2 + 3 * fill, toX: x + 360 * stage.zoom, delay: 0.03, level });
          if (shove.grade === 'perfect' && shove.streak >= 2) this.play('applause', { people: Math.min(30, 2 + shove.streak * 2), time: 0.5 + 0.06 * Math.min(8, shove.streak), x: x + 220, delay: 0.09, gain: -3, level });
          if (shove.applause > 0) this.play('coin', { step: 4 + (shove.streak % 8), value: clamp(shove.applause / 30), x: x + 260, delay: 0.16, gain: -4, level });
        }
        const group = shove.parties.map((p) => GROUPS[p.kind]).find((g) => g);
        if (group && this.steps - this.boarded > 2) {
          this.boarded = this.steps;
          this.play('boards', { group, x, delay: 0.06, gain: you ? 0 : -4, level });
        }
        if (shove.parties.length > 1) this.play('patter', { count: shove.parties.length, time: 0.25, x: x - 200, toX: x, level });
        if (this.steps++ % 3 === 0 && fill > 0.3) this.play('creak', { strain: fill * 0.8, x: belly, delay: 0.08, level });
        break;
      }
      case 'cue': {
        const from = e.from as Kind | string;
        const x = belly;
        const who = VOICE[from as Kind];
        if (e.cue === 'soothe') {
          if (from === 'tea') {
            this.play('glass', { force: 0.2, x: 1700, gain: 2, level });
            this.play('sigh', { x, delay: 0.16, level });
          } else this.play('scold', { x: this.x('door', stage) + 90, who, delay: 0.1, level });
        } else if (e.cue === 'sigh') {
          for (const [i, w] of (['abla', 'dede', 'usta'] as const).entries()) this.play('sigh', { x: x - 200 + 200 * i, who: w, delay: 0.1 + 0.09 * i, gain: -2, level });
        } else if (e.cue === 'slick') {
          if (from !== 'sill') this.play('raspberry', { size: 0.15, x: this.x('door', stage), delay: 0.12, gain: -4, level });
        } else if (e.cue === 'hiccup') {
          this.play('hiccup', { x, level });
          this.play('rivet', { x: x + 120, gain: -10, delay: 0.05, level });
        } else if (e.cue === 'shout') {
          this.play('horn', { mood: 'proud', x: 1500, gain: -4, level });
          this.play('scold', { who: 'usta', x: 1500, gain: 5, delay: 0.05, level });
          for (const [i, w] of (['nine', 'abi', 'teyze'] as const).entries()) this.play('sigh', { x: x - 200 + 200 * i, who: w, delay: 0.34 + 0.05 * i, level });
        } else if (e.cue === 'tip') this.play('coin', { step: 6, value: 0.6, x: from === 'change-tray' ? 1650 : x, delay: 0.12, level });
        break;
      }
      case 'scream':
        this.shrieks[level] = this.play('scream', { people: game.live().people, x: belly, level });
        break;
      case 'rescued':
        this.hush(this.shrieks, level, 0.08);
        this.play('raspberry', { size: 0.9, x: belly, level });
        this.play('fanfare', { tier: 1, delay: 0.25, gain: -3 });
        this.play('glass', { force: 1, x: 1500, level });
        break;
      case 'spilled':
        this.play('raspberry', { size: 0.4, x: this.x('door', stage), level });
        this.play('slideWhistle', { x: this.x('door', stage) - 100, gain: -4, level });
        break;
      case 'burst':
        this.hush(this.shrieks, level, 0.03);
        this.hush(this.folds, level, 0.03);
        this.landings = 0;
        this.play('burst', { people: e.people, strain: 1, landings: false, x: belly, level, chain: e.cause.tip === 'inside', belly: game.belly ? 1 : 0 });
        if (own || level === 0) this.music.streak(0);
        // The big band falls over with the big bus only.
        if (level === 0) this.music.burst();
        break;
      case 'paid': {
        this.hush(this.shrieks, level, 0.1);
        const { cram, saved } = e.receipt;
        this.play('horn', { mood: saved ? 'nervous' : cram > 2.4 ? 'proud' : 'happy', x: 1400, level });
        this.music.payout();
        break;
      }
      case 'phase':
        if (e.phase === 'pull' && fill > 0.2) this.play('creak', { strain: fill, x: belly, level });
        else if (e.phase === 'ride') this.play('driveOff', { load: clamp(fill), x: 1300, toX: 1500, level });
        else if (e.phase === 'arrive') {
          this.play('brake', { load: clamp(fill), x: 1300, level });
          this.play('patter', { count: 12, time: 0.8, x: belly, toX: 1700, delay: 0.1, level });
          const { walkOns } = game.bus.trip;
          if (walkOns > 0) this.play('patter', { count: Math.min(12, walkOns), time: 0.9, x: belly - 150, toX: belly + 150, delay: 0.3, gain: -3, level });
        } else if (e.phase === 'recover') {
          for (let i = 0; i < 4; i++) this.play('rivet', { x: belly - 200 + 130 * i, delay: 0.05 + 0.11 * i, gain: -2, level });
          this.play('purchase', { size: 0.2, x: belly, gain: -7, level });
        }
        break;
      case 'haggled':
        this.play('applause', { people: 10, time: 0.8, x: 1050, gain: -2, level });
        for (let i = 0; i < 4; i++) this.play('press', { down: i % 2 === 0, x: 860 + 110 * i, delay: 0.1 * i, level });
        break;
      case 'bought': {
        const big = ['weld', 'front-door', 'running-board', 'accordion', 'hatch', 'bathtub', 'wide-door', 'wardrobe', 'plunger', 'suspenders', 'funnel', 'dish', 'chandelier', 'piano'].includes(e.part);
        this.play('purchase', { size: big ? 0.95 : 0.45, x: 1000, delay: 0.14, level });
        break;
      }
      case 'milestone':
        this.play('fanfare', { tier: e.at >= 100 ? 3 : e.at >= 43 ? 2 : 1, delay: e.at >= 100 ? 0.25 : 0.1, gain: e.at >= 100 ? 0 : -2 });
        break;
      default:
    }
  }

  /** Somebody has squeezed through at last. */
  in(slow: boolean, hole: string, level = 0): void {
    const stage = this.within(level)?.stage ?? this.stage;
    if (slow) this.play('pop', { grade: 'good', size: 0.8, x: this.x(hole, stage), gain: -7, level });
  }
  hit(x: number, y: number, force: number, level = 0): void {
    // A crowd knocks all the time: only the loud ones, and not all of them.
    if (force < 0.9 || this.time - this.lastHit < 0.12) return;
    this.lastHit = this.time;
    const stage = this.within(level)?.stage ?? this.stage;
    this.play('ripple', { force: clamp(force * 0.4), count: 2, x: stage.see(x, y).x, gain: -8, level });
  }
  land(x: number, force: number, level = 0): void {
    const { stage, game } = this.within(level) ?? (this as unknown as Ear);
    const { phase, since } = game.bus;
    const at = clamp(stage.seeStreet(x, 0).x, 0, 1920);
    if (phase === 'burst' && since > 0.3) {
      if (this.landings++ < 26) this.play('landing', { size: clamp(0.7 + force * 0.4, 0.6, 1.6), grunt: this.landings % 2 === 1, x: at, level });
    } else if (this.time - this.lastHit > 0.05) {
      this.lastHit = this.time;
      this.play('step', { size: 1 + force * 0.4, x: at, level });
    }
  }

  /** `depth`: where the ear is, with everything between two levels. */
  frame(real: number, clock: { time: number; speed: number }, talks: boolean, depth = 0): void {
    this.time += real;
    this.depth = depth;
    const { game, audio, sfx, music, stage } = this;
    const { bus } = game;
    const { phase, period, exhale } = game.breath;
    audio.update({ time: clock.time, speed: clock.speed, breath: { phase, period, exhale } });
    // The end has sounds of its own, and no band.
    if (this.city?.over) return;
    const { people, fill } = game.live();
    const board = bus.phase === 'board';
    const strain = board ? clamp(game.strain()) : 0;
    const scene: Scene = this.title && !game.night && game.state.stats.trips === 0 && game.bus.trip.shoves === 0 ? 'title' : bus.phase === 'ride' || bus.phase === 'pull' ? 'ride' : 'board';
    const decks = (game.inside?.buses ?? []).map((b) => {
      const stands = !b.away && b.bus.phase === 'board';
      return { fill: b.away ? 0 : clamp(game.live(b.bus).fill), strain: stands ? clamp(game.strain(b.bus)) : 0, scream: b.bus.scream !== null, people: b.away || b.folding !== null ? 0 : game.live(b.bus).people };
    });
    music.set({ scene, fill: clamp(fill), strain, scream: bus.scream !== null, inside: game.city && depth < 0.5 ? [] : decks.map(({ fill, strain, scream }) => ({ fill, strain, scream })), ...this.city?.mood() });
    if (!audio.on || this.paused) return;
    const x = this.belly();
    const { hand } = this.hands();
    if (this.hold && hand) {
      const { stage: at, game: of } = this.hands();
      this.hold.set({ force: 0.08 + 0.92 * of.charge, strain: clamp(of.strain()), x: this.x(hand.opening ?? 'door', at) });
    }
    this.city?.frame();
    sfx.dive({ depth });
    if (game.inside) {
      const here = Math.round(depth);
      sfx.hull({ strain: here === 2 ? (decks[0]?.strain ?? 0) : strain, beyond: here === 2 ? strain : 0 });
    }
    const quiet = bus.phase === 'burst' || !talks;
    sfx.crowd({ people: quiet ? 0 : people, mood: Math.max(0, strain * 1.4 - 0.5), x, width: stage.crowd.body.w * stage.scale });
    sfx.kettle({ strain: board ? Math.max(0, (strain - 0.6) / 0.4) : 0, x: 1390 });
    sfx.tremble({ strain: board ? Math.max(0, (strain - 0.7) / 0.3) : 0, x });
    decks.forEach((d, i) => {
      const level = i + 1;
      const at = this.within(level)?.stage;
      sfx.crowd({ people: d.people, mood: Math.max(0, d.strain * 1.4 - 0.5), x: at ? this.belly(at) : 960, level });
      sfx.kettle({ strain: Math.max(0, (d.strain - 0.6) / 0.4), x: 1390, level });
    });
    if (board || bus.phase === 'arrive' || bus.phase === 'recover') sfx.motor({ rev: 0.04 + 0.1 * strain, load: clamp(fill), x: 1500, gain: -5 });
  }
  /** Where the hand is. */
  private hands(): Ear & { hand: Game['bus']['hand'] } {
    const { depth = 0 } = this.game.inside ?? {};
    const { stage, game } = this.within(depth) ?? (this as unknown as Ear);
    return { stage, game, hand: game.bus.hand };
  }

  state(): Record<string, unknown> {
    const s = this.audio.stats();
    return { on: this.audio.on, last: this.last, count: this.count, voices: s.voices, nodes: s.nodes, depth: Math.round(this.depth * 100) / 100 };
  }
}
