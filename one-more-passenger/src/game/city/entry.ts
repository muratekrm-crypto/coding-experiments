import { CITY_SHOUT } from '../../core/data/text4.ts';
import type { Game, GameEvent } from '../../core/index.ts';
import { clamp01, lerp, smooth } from '../../render/ending/camera.ts';
import { printShop } from '../../render/ink.ts';
import { dusk, LANE } from '../../render/scene.ts';
import type { Hud } from '../../ui/index.ts';
import { JOINT, SCALE } from '../camera.ts';
import type { Sound } from '../sound.ts';
import type { Speech } from '../speech.ts';
import type { Stage } from '../stage.ts';
import type { Board } from './board.ts';
import type { Colossus } from './giant.ts';
import type { Own, Shots } from './shots.ts';

/** From so many on the city is painted, a little in every frame: a minute of work, and there are ten to do it in. */
const PAINT_FROM = 30_000;
/** Everybody there is, and those who are not aboard as the act begins. */
const ALL = 1_000_000;
/** Where things tear off: along the belly 0 = cab … 1 = door, up 0 = floor … 1 = roof. */
const TEARS = [[0.1, 0.98], [0.3, 1], [0.52, 1], [0.74, 1], [0.95, 0.85], [0.99, 0.4], [0.7, 0.04], [0.35, 0.04]] as const;
/** Seconds from the bang until the street behind has its size, the camera is at its place, the plate comes, it begins to count, and it hangs in its corner. */
const BEATS = { street: 1.6, home: 3.3, plate: 1.95, counts: 2.55, corner: 3.4, corner2: 4 } as const;

/**
 * From Act III to Act IV. Until now the camera has shown a bus in a street. On the last ride of the act the street has become too small: whatever
 * hung about at the door tears off, the camera falls back and back until the bus is a hill on the horizon, a new sky opens, and what stood behind
 * the houses all the time comes up: a city. Then somebody holds up a plate with the number of all who live in it, and takes away those who are in.
 */
export class Entry {
  /** Seconds since the bang; < 0 = not now. */
  t = -1;
  private from: Own | null = null;
  private due = 0;
  private readonly later: { at: number; fn: () => void }[] = [];
  /** How often it has happened: for tests. */
  done = 0;
  /** Whoever is down there comes up to see it. */
  up: () => void = () => {};

  constructor(private readonly stage: Stage, private readonly hud: Hud, private readonly sound: Sound, private readonly speech: Speech, private readonly shots: Shots, private readonly giant: Colossus, private readonly board: Board, private game: Game) {}

  reset(game: Game): void {
    this.game = game;
    this.t = -1;
    this.due = 0;
    this.later.length = 0;
    this.shots.lead = null;
    this.board.count = null;
    this.board.centre = 0;
  }

  get on(): boolean {
    return this.t >= 0;
  }
  private after(seconds: number, fn: () => void): void {
    this.later.push({ at: seconds, fn });
  }

  /** On the last ride of Act III everything groans. */
  note(e: GameEvent): void {
    if (e.type === 'phase' && e.level === 0 && e.phase === 'ride' && !this.game.city && this.game.inside && this.game.state.best >= 50_000) this.groan();
    else if (e.type === 'phase' && e.level === 0 && e.phase === 'board' && this.t >= 0) this.reset(this.game);
  }
  private groan(): void {
    const { stage, sound } = this;
    this.t = -1;
    this.groans = 0;
    const one = (i: number): void => {
      sound.play('stretch', { strain: 0.5 + 0.1 * i, x: 900 });
      sound.play('rubber', { strain: 0.4 + 0.12 * i, x: 1000, gain: -4 });
      stage.rig.sag.kick(i % 2 ? 130 : -170);
      stage.dough.belly?.bump(120 + 90 * i);
      stage.shake.add(0.06 + 0.05 * i);
    };
    this.groaning = one;
  }
  private groaning: ((i: number) => void) | null = null;
  private groans = 0;

  /** The act has just changed: `City` is on, and nothing has moved yet. */
  begin(): void {
    const { stage, hud, sound, speech } = this;
    const { fx, warp, rig, camera, dough } = stage;
    this.groaning = null;
    this.done++;
    this.t = 0;
    this.due = 2;
    this.later.length = 0;
    // As it is seen now, in the words of the new framing.
    const { x, y, zoom } = camera.now;
    this.from = { street: { x, y, zoom }, z: SCALE * zoom, x: 960 + (JOINT - x) * zoom };
    this.shots.cut(0);
    this.shots.lead = this.framing(0);
    this.board.count = ALL;
    this.board.shown = 0;
    speech.quiet = true;
    hud.bubbles.hush();
    warp.hitStop(0.13);
    this.after(0.01, () => warp.slow(0.36, 0.6, 0.5));
    const mid = dough.lane(dough.spot(0.5, 0.5));
    for (const [i, [u, v]] of TEARS.entries()) {
      const p = dough.lane(dough.spot(u, v));
      const out = Math.atan2(p.y - mid.y, p.x - mid.x);
      fx.pop(p.x, p.y, 'dull', { angle: out, size: 1.1 });
      for (const s of [-0.4, 0.4]) fx.rivet(p.x, p.y, out + s, { ground: LANE + 10 });
      fx.loose.throw((['hubcap', 'seat', 'spring', 'suitcase'] as const)[i % 4]!, p.x, p.y, Math.cos(out) * (700 + 90 * i), Math.sin(out) * 700 - 420, LANE + 14 + 6 * i, 0, 0.9);
    }
    stage.shake.add(0.9);
    dough.belly?.bump(1100);
    rig.sag.kick(-420);
    hud.shake(1.4);
    sound.play('boing', { size: 2, x: 900, gain: 4 });
    sound.play('stretch', { strain: 1, x: 900, gain: 2 });
    sound.play('raspberry', { size: 1, x: 860, delay: 0.12 });
    for (let i = 0; i < 5; i++) sound.play('rivet', { x: 500 + 200 * i, delay: 0.05 + 0.06 * i, gain: -2 });
    this.after(0.2, () => sound.play('wobble', { size: 1, force: 1, x: 900 }));
    this.after(0.72, () => {
      const v = stage.app.visible;
      fx.stamp(CITY_SHOUT.city, v.x + v.width * 0.5, v.y + v.height * 0.3, { grade: 3, size: 0.95, hold: 0.62, tilt: -0.04 });
      sound.play('fanfare', { tier: 3, delay: 0.05, gain: -2 });
      fx.confetti(140);
      dough.wave = 0;
      sound.play('applause', { people: 40, time: 2.4, x: 900 });
    });
    this.after(BEATS.plate, () => sound.play('flap', { x: 960 }));
    this.after(BEATS.counts, () => {
      this.board.count = null;
      sound.play('fanfare', { tier: 1, gain: -6 });
    });
    this.after(BEATS.corner, () => sound.play('horn', { mood: 'happy', x: 1500, gain: 2 }));
  }

  private framing(t: number): Own {
    const from = this.from!;
    const home = this.shots.at0;
    const u = smooth(0, BEATS.home, t) ** 0.8;
    // It falls back further than it has to, and comes in again.
    const dip = Math.sin(Math.PI * clamp01(t / BEATS.home)) ** 2;
    const grow = (a: number, b: number, k: number): number => a * Math.pow(b / a, k);
    // The street is at rest by the time the first houses of the city come into sight: where they stand is measured then.
    const s = smooth(0, BEATS.street, t);
    const zoom = grow(from.street.zoom, home.street.zoom, s);
    const foot = lerp(540 + (LANE - from.street.y) * from.street.zoom, 540 + (LANE - home.street.y) * home.street.zoom, s);
    return { street: { x: lerp(from.street.x, home.street.x, s), y: LANE - (foot - 540) / zoom, zoom }, z: grow(from.z, home.z, u) * (1 - 0.42 * dip), x: lerp(from.x, home.x, u) };
  }

  /** Before the stage: where is the camera? */
  before(): void {
    if (this.t >= 0 && this.from) this.shots.lead = this.t < BEATS.home ? this.framing(this.t) : null;
  }
  /** 0..1: how much of the way the cab has gone from its true size to the one that can be seen from afar. */
  get cab(): number {
    return this.t < 0 ? 1 : smooth(0, BEATS.home, this.t);
  }

  /** `stage.update` has just been. */
  frame(dt: number): void {
    const { stage, game, board } = this;
    if (!game.city && game.inside && game.state.best >= PAINT_FROM) {
      // Painted long before it is needed: the street, the map, and what waits at the first stop.
      stage.street.prepare(dusk);
      if (stage.street.prepared && printShop.jobs.length === 0) {
        board.open(true);
        if (board.ready) this.giant.prepare('ferry', 3);
      }
      board.rest();
    }
    if (this.groaning && game.bus.phase === 'ride') {
      const n = Math.floor((game.bus.since - 0.35) / 0.34);
      if (n >= this.groans && n < 5) this.groaning(this.groans++);
    }
    if (this.t < 0) return;
    if (this.due > 0 && --this.due === 0) {
      this.up();
      stage.street.cross(dusk);
      stage.shift = 1;
      this.sound.play('driveOff', { load: 1, x: 1300, toX: 1500 });
    }
    this.t += dt;
    board.wanted = this.t > BEATS.plate;
    board.centre = 1 - smooth(BEATS.corner, BEATS.corner2, this.t);
    if (this.t > BEATS.corner2) this.speech.quiet = false;
    for (let i = this.later.length - 1; i >= 0; i--) if (this.t >= this.later[i]!.at) this.later.splice(i, 1)[0]!.fn();
  }

  state(): Record<string, unknown> {
    return { t: Math.round(this.t * 100) / 100, done: this.done, prepared: this.stage.street.prepared, map: this.board.ready };
  }
}
