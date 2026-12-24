import { AudioEngine } from '../audio/engine.ts';
import { ACT_1, ACT_2, Music, type Scene } from '../audio/music/index.ts';
import { Sfx, type GroupKind, type Squeeze } from '../audio/sfx/index.ts';
import type { SpeakerId } from '../audio/sfx/voice.ts';
import type { Game, GameEvent } from '../core/index.ts';
import type { Kind } from '../render/people.ts';
import { DEFAULTS, type Settings } from './settings.ts';
import type { Stage } from './stage.ts';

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
  private shriek: { stop(fade?: number): void } | null = null;
  private landings = 0;
  private lastHit = 0;
  private time = 0;
  private steps = 0;
  private boarded = -9;
  private paused = false;
  /** What the band plays. */
  song = ACT_1;

  constructor(private readonly stage: Stage, private game: Game, settings: Settings, seed = 1) {
    this.audio = new AudioEngine({ seed }).listen();
    this.sfx = new Sfx(this.audio);
    this.music = new Music(this.audio);
    this.levels(settings);
  }

  reset(game: Game): void {
    this.game = game;
    this.hold?.release(false);
    this.hold = null;
    this.shriek = null;
    this.sfx.silence(0.15);
    this.music.streak(0);
    const song = game.belly ? ACT_2 : ACT_1;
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

  private x(hole = 'door'): number {
    const o = this.stage.crowd.opening(hole) ?? this.stage.crowd.opening('door')!;
    return clamp(this.stage.see(o.cx, o.cy).x, 0, 1920);
  }
  private get belly(): number {
    return clamp(this.stage.see(-this.stage.crowd.body.w / 2, 0).x, 0, 1920);
  }

  note(e: GameEvent): void {
    if ('level' in e && e.level !== 0) return;
    const { game, stage } = this;
    const fill = game.live().fill;
    const strain = clamp(game.strain());
    switch (e.type) {
      case 'took': {
        this.hold?.release(false);
        const load = clamp(e.party.load, 0.5, 2.4);
        this.hold = this.play('squeeze', { force: 0.1, strain, size: load, x: this.x(e.opening) });
        if (e.reach > 0.09) this.play(e.party.kind === 'cat' ? 'meow' : 'eh', { x: this.x() - 80, gain: -4, who: VOICE[e.party.kind as Kind] });
        break;
      }
      case 'aimed':
        if (e.opening === null) this.play('eh', { x: this.x(), gain: -3, who: VOICE[e.party.kind as Kind] });
        break;
      case 'putBack':
        this.hold?.release(false);
        this.hold = null;
        this.play('step', { x: this.x() - 60 });
        break;
      case 'shoved': {
        const { shove } = e;
        const x = this.x(shove.opening);
        const size = clamp(shove.parties.reduce((n, p) => n + p.load, 0), 0.5, 3);
        const you = shove.by === 'you';
        if (you) {
          this.hold?.release(true);
          this.hold = null;
          this.music.streak(shove.streak);
        }
        if (shove.grade === 'dull') {
          const who = VOICE[shove.parties[0]?.kind as Kind];
          this.play('thud', { force: 0.35 + 0.65 * fill, size, x, who, oof: shove.parties[0]?.kind !== 'cat', gain: you ? 0 : -5 });
          this.play('ripple', { x: x + 80, force: 0.3 + 0.7 * fill, count: 3 + 5 * fill, toX: x + 500 * stage.zoom });
          if (strain > 0.5) this.play('stretch', { strain, x: this.belly });
        } else {
          this.play('pop', { grade: shove.grade, streak: shove.streak, size, x, gain: you ? 0 : -5 });
          this.play('ripple', { x: x + 80, force: 0.1 + 0.4 * fill, count: 2 + 3 * fill, toX: x + 360 * stage.zoom, delay: 0.03 });
          if (shove.grade === 'perfect' && shove.streak >= 2) this.play('applause', { people: Math.min(30, 2 + shove.streak * 2), time: 0.5 + 0.06 * Math.min(8, shove.streak), x: x + 220, delay: 0.09, gain: -3 });
          if (shove.applause > 0) this.play('coin', { step: 4 + (shove.streak % 8), value: clamp(shove.applause / 30), x: x + 260, delay: 0.16, gain: -4 });
        }
        const group = shove.parties.map((p) => GROUPS[p.kind]).find((g) => g);
        if (group && this.steps - this.boarded > 2) {
          this.boarded = this.steps;
          this.play('boards', { group, x, delay: 0.06, gain: you ? 0 : -4 });
        }
        if (shove.parties.length > 1) this.play('patter', { count: shove.parties.length, time: 0.25, x: x - 200, toX: x });
        if (this.steps++ % 3 === 0 && fill > 0.3) this.play('creak', { strain: fill * 0.8, x: this.belly, delay: 0.08 });
        break;
      }
      case 'cue': {
        const from = e.from as Kind | string;
        const x = this.belly;
        const who = VOICE[from as Kind];
        if (e.cue === 'soothe') {
          if (from === 'tea') {
            this.play('glass', { force: 0.2, x: 1700, gain: 2 });
            this.play('sigh', { x, delay: 0.16 });
          } else this.play('scold', { x: this.x() + 90, who, delay: 0.1 });
        } else if (e.cue === 'sigh') {
          for (const [i, w] of (['abla', 'dede', 'usta'] as const).entries()) this.play('sigh', { x: x - 200 + 200 * i, who: w, delay: 0.1 + 0.09 * i, gain: -2 });
        } else if (e.cue === 'slick') {
          if (from !== 'sill') this.play('raspberry', { size: 0.15, x: this.x(), delay: 0.12, gain: -4 });
        } else if (e.cue === 'hiccup') {
          this.play('hiccup', { x });
          this.play('rivet', { x: x + 120, gain: -10, delay: 0.05 });
        } else if (e.cue === 'shout') {
          this.play('horn', { mood: 'proud', x: 1500, gain: -4 });
          this.play('scold', { who: 'usta', x: 1500, gain: 5, delay: 0.05 });
          for (const [i, w] of (['nine', 'abi', 'teyze'] as const).entries()) this.play('sigh', { x: x - 200 + 200 * i, who: w, delay: 0.34 + 0.05 * i });
        } else if (e.cue === 'tip') this.play('coin', { step: 6, value: 0.6, x: from === 'change-tray' ? 1650 : x, delay: 0.12 });
        break;
      }
      case 'scream':
        this.shriek = this.play('scream', { people: game.live().people, x: this.belly });
        break;
      case 'rescued':
        this.shriek?.stop(0.08);
        this.shriek = null;
        this.play('raspberry', { size: 0.9, x: this.belly });
        this.play('fanfare', { tier: 1, delay: 0.25, gain: -3 });
        this.play('glass', { force: 1, x: 1500 });
        break;
      case 'spilled':
        this.play('raspberry', { size: 0.4, x: this.x() });
        this.play('slideWhistle', { x: this.x() - 100, gain: -4 });
        break;
      case 'burst':
        this.shriek?.stop(0.03);
        this.shriek = null;
        this.landings = 0;
        this.play('burst', { people: e.people, strain: 1, landings: false, x: this.belly });
        this.music.streak(0);
        this.music.burst();
        break;
      case 'paid': {
        this.shriek?.stop(0.1);
        this.shriek = null;
        const { cram, saved } = e.receipt;
        this.play('horn', { mood: saved ? 'nervous' : cram > 2.4 ? 'proud' : 'happy', x: 1400 });
        this.music.payout();
        break;
      }
      case 'phase':
        if (e.phase === 'pull' && fill > 0.2) this.play('creak', { strain: fill, x: this.belly });
        else if (e.phase === 'ride') this.play('driveOff', { load: clamp(fill), x: 1300, toX: 1500 });
        else if (e.phase === 'arrive') {
          this.play('brake', { load: clamp(fill), x: 1300 });
          this.play('patter', { count: 12, time: 0.8, x: this.belly, toX: 1700, delay: 0.1 });
          const { walkOns } = game.bus.trip;
          if (walkOns > 0) this.play('patter', { count: Math.min(12, walkOns), time: 0.9, x: this.belly - 150, toX: this.belly + 150, delay: 0.3, gain: -3 });
        } else if (e.phase === 'recover') {
          for (let i = 0; i < 4; i++) this.play('rivet', { x: this.belly - 200 + 130 * i, delay: 0.05 + 0.11 * i, gain: -2 });
          this.play('purchase', { size: 0.2, x: this.belly, gain: -7 });
        }
        break;
      case 'haggled':
        this.play('applause', { people: 10, time: 0.8, x: 1050, gain: -2 });
        for (let i = 0; i < 4; i++) this.play('press', { down: i % 2 === 0, x: 860 + 110 * i, delay: 0.1 * i });
        break;
      case 'bought': {
        const big = ['weld', 'front-door', 'running-board', 'accordion', 'hatch', 'bathtub', 'wide-door', 'wardrobe', 'plunger', 'suspenders', 'funnel', 'dish', 'chandelier', 'piano'].includes(e.part);
        this.play('purchase', { size: big ? 0.95 : 0.45, x: 1000, delay: 0.14 });
        break;
      }
      case 'milestone':
        this.play('fanfare', { tier: e.at >= 100 ? 3 : e.at >= 43 ? 2 : 1, delay: e.at >= 100 ? 0.25 : 0.1, gain: e.at >= 100 ? 0 : -2 });
        break;
      default:
    }
  }

  /** Somebody has squeezed through at last. */
  in(slow: boolean, hole: string): void {
    if (slow) this.play('pop', { grade: 'good', size: 0.8, x: this.x(hole), gain: -7 });
  }
  hit(x: number, y: number, force: number): void {
    // A crowd knocks all the time: only the loud ones, and not all of them.
    if (force < 0.9 || this.time - this.lastHit < 0.12) return;
    this.lastHit = this.time;
    this.play('ripple', { force: clamp(force * 0.4), count: 2, x: this.stage.see(x, y).x, gain: -8 });
  }
  land(x: number, force: number): void {
    const { phase, since } = this.game.bus;
    const at = clamp(this.stage.seeStreet(x, 0).x, 0, 1920);
    if (phase === 'burst' && since > 0.3) {
      if (this.landings++ < 26) this.play('landing', { size: clamp(0.7 + force * 0.4, 0.6, 1.6), grunt: this.landings % 2 === 1, x: at });
    } else if (this.time - this.lastHit > 0.05) {
      this.lastHit = this.time;
      this.play('step', { size: 1 + force * 0.4, x: at });
    }
  }

  frame(real: number, clock: { time: number; speed: number }, talks: boolean): void {
    this.time += real;
    const { game, audio, sfx, music, stage } = this;
    const { bus } = game;
    const { phase, period, exhale } = game.breath;
    audio.update({ time: clock.time, speed: clock.speed, breath: { phase, period, exhale } });
    const { people, fill } = game.live();
    const board = bus.phase === 'board';
    const strain = board ? clamp(game.strain()) : 0;
    const scene: Scene = this.title && game.state.stats.trips === 0 && game.bus.trip.shoves === 0 ? 'title' : bus.phase === 'ride' || bus.phase === 'pull' ? 'ride' : 'board';
    music.set({ scene, fill: clamp(fill), strain, scream: bus.scream !== null });
    if (!audio.on || this.paused) return;
    const x = this.belly;
    if (this.hold && bus.hand) this.hold.set({ force: 0.08 + 0.92 * game.charge, strain, x: this.x(bus.hand.opening ?? 'door') });
    const quiet = bus.phase === 'burst' || !talks;
    sfx.crowd({ people: quiet ? 0 : people, mood: Math.max(0, strain * 1.4 - 0.5), x, width: stage.crowd.body.w * stage.scale });
    sfx.kettle({ strain: board ? Math.max(0, (strain - 0.6) / 0.4) : 0, x: 1390 });
    sfx.tremble({ strain: board ? Math.max(0, (strain - 0.7) / 0.3) : 0, x });
    if (board || bus.phase === 'arrive' || bus.phase === 'recover') sfx.motor({ rev: 0.04 + 0.1 * strain, load: clamp(fill), x: 1500, gain: -5 });
  }

  state(): Record<string, unknown> {
    const s = this.audio.stats();
    return { on: this.audio.on, last: this.last, count: this.count, voices: s.voices, nodes: s.nodes };
  }
}
