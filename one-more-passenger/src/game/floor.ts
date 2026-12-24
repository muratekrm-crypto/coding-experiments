import { BAND } from '../core/data/text.ts';
import { NEPHEW } from '../core/data/text3.ts';
import type { Command, Game, GameEvent, Refusal } from '../core/index.ts';
import type { GameApp } from '../engine/app.ts';
import { approach } from '../engine/spring.ts';
import { InkBatch } from '../render/ink.ts';
import type { InteriorView } from '../render/interior/index.ts';
import { mix, PAPER, SUNFLOWER } from '../render/palette.ts';
import { LANE } from '../render/scene.ts';
import type { MoodView } from '../render/street/moods/view.ts';
import { type Hud, PartsOnBus } from '../ui/index.ts';
import { Apprentice } from './apprentice.ts';
import { JOINT, SCALE } from './camera.ts';
import { Crates } from './crates.ts';
import { Crowd } from './crowd.ts';
import { Furnish } from './furnish.ts';
import { FLOOR } from './shape.ts';
import { Show } from './show.ts';
import type { Sound } from './sound.ts';
import { Odd } from './odd.ts';
import { Speech } from './speech.ts';
import { type Spot, Stage } from './stage.ts';
import { viewOf } from './view.ts';

/** Down the road and out of the picture, in units of the room. */
const GONE = 2300;
const GLOW = mix(SUNFLOWER, PAPER, 0.4);
/** Where the window is in the small bus, in units of the room, and how large: a head and its hat. */
const PANE = { x: -142, y: FLOOR - 268, size: 0.21 } as const;

/** What a floor needs of the house. */
export interface House {
  app: GameApp;
  game: Game;
  home: Stage;
  hud: Hud;
  sound: Sound;
  /** The pictures of the stops where something is going on. */
  sheet: MoodView;
  give(c: Command): Refusal | null;
}

/**
 * One level further in: the bus of Act I at a stop in the belly of another one, with the same crowd, the same metal and the same show as in
 * the street. What is different is told by the view of the game (`view.ts`) and by the room that it stands in (`render/interior`).
 */
export class Floor {
  game: Game;
  readonly crowd: Crowd;
  readonly stage: Stage<InteriorView>;
  readonly show: Show;
  /** What was folded further in. */
  private crates: Crates | null = null;
  readonly speech: Speech;
  readonly odd: Odd;
  readonly apprentice: Apprentice;
  /** What was bought for this street. */
  private readonly furnish: Furnish | null;
  /** Its own bolts, and otherwise the signs of the street. */
  readonly hud: Hud;
  /** The hand is here. */
  own = false;
  /** Its bus: 0 = far down the road … and how it moves. */
  private gone = -GONE;
  private away = true;
  private place = 0;
  private folds = false;
  /** It is only passing through, to be seen: seconds left. */
  private passes = 0;
  /** Light that falls out of its window as long as nobody has been behind it. */
  private readonly rays = new InkBatch(null, 'rays inside');
  private light = 0;
  private time = 0;

  constructor(readonly level: 1 | 2, room: InteriorView, private readonly house: House) {
    const { app, home, hud, sound } = house;
    this.game = viewOf(house.game, level);
    this.crowd = new Crowd(this.game, 5 + level, level);
    this.stage = new Stage(app, this.crowd, BAND[0]!, room, { level, seed: 7 + level, home });
    this.hud = Object.create(hud, { bolted: { value: new PartsOnBus(hud.art) } }) as Hud;
    this.speech = new Speech(this.stage, this.hud, this.game, 11 + level);
    this.show = new Show(this.stage, this.hud, sound.from(level), this.speech, this.game, 21 + level);
    this.apprentice = new Apprentice(this.stage, level);
    this.furnish = level === 1 ? new Furnish(this.stage, hud, house.game) : null;
    this.odd = new Odd(this.stage, this.hud, sound.from(level), house.sheet, house.give, this.game);
    this.rays.boil = 0.4;
    this.rays.view.blendMode = 'add';
    this.stage.rig.beforeCrowd(this.rays.view);
    // What is written over everything belongs to whoever is there.
    home.fx.over.addChild(this.stage.fx.over);
    this.crowd.hooks = {
      in: (_who, hole, slow) => this.own && sound.in(slow, hole, level),
      hit: (x, y, f) => this.own && sound.hit(x, y, f, level),
      land: (x, f) => this.own && sound.land(x, f, level),
    };
  }

  reset(game: Game): void {
    const { crowd, stage } = this;
    this.game = viewOf(game, this.level);
    stage.shift = 0;
    crowd.reset(this.game);
    this.crates?.reset();
    this.stage.begin(this.game);
    this.show.reset(this.game);
    this.speech.reset(this.game);
    this.odd.reset(this.game);
    this.apprentice.reset();
    this.furnish?.reset(game);
    const there = this.glimpse;
    this.away = !there || there.away;
    this.gone = this.away ? -GONE : 0;
    this.place = this.game.bus.place;
    this.folds = false;
  }

  /** The room is gone, and all that stood in it. */
  leave(): void {
    this.rays.destroy();
    this.stage.fx.over.destroy({ children: true });
  }

  private get glimpse(): NonNullable<Game['inside']>['buses'][number] | null {
    return this.game.inside?.buses[this.level - 1] ?? null;
  }
  /** Its bus stands at the stop, or is on its way with people in it. */
  get there(): boolean {
    return !this.away;
  }
  /** Somebody will soon stand here with a hand: nobody else speaks. */
  quiet(on: boolean): void {
    this.own = !on;
    this.speech.far = on;
    this.stage.fx.over.visible = !on;
  }

  note(e: GameEvent): void {
    this.crates?.note(e);
    this.apprentice.note(e);
    this.furnish?.note(e);
    if (e.type === 'calls' && e.level === this.level + 1 && e.first) this.cutIn();
    if (!('level' in e) || e.level !== this.level) return;
    if (e.type === 'folding') this.fold(e);
    this.crowd.note(e);
    this.show.note(e);
    this.speech.note(e);
    this.odd.note(e);
  }

  /** Drive up to the stop, stand there for a moment, and go: nobody has asked for it yet. */
  visit(seconds: number): void {
    this.passes = seconds;
    this.house.sound.play('arrives', { level: this.level });
  }

  private fold(e: Extract<GameEvent, { type: 'folding' }>): void {
    const { stage, crowd } = this;
    const { w, roof } = crowd.body;
    this.folds = e.receipt.people > 0;
    if (!this.folds) return;
    const [x0, x1] = [JOINT - w * SCALE, JOINT];
    stage.street.fold({ x0, x1, y0: LANE + (roof - 46) * SCALE, y1: LANE - 110, pivot: (x0 + x1) / 2 });
    if (e.by === 'you') this.show.after(0.35, () => this.speech.driver(this.speech.line('fold', NEPHEW.away), { hold: 1.5 }));
  }

  /** One can go further in from here: somebody has called. Before that there is no window, for it would only be a picture of one. */
  private get opens(): boolean {
    if (this.level === 2) return true;
    // In the city the smaller ones have their own drivers, and nobody goes to them.
    return !this.game.city && (this.game.inside?.deepest ?? 0) > this.level;
  }
  /** Out of nowhere there is a window in the side of the small bus. */
  private cutIn(): void {
    const { stage } = this;
    const { fx, rig } = stage;
    const { x, y } = stage.onBus(PANE.x, PANE.y);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.2;
      const [px, py] = [x + Math.cos(a) * 74, y + Math.sin(a) * 50];
      fx.rivet(px, py, a, { ground: LANE + 10 });
      if (i % 3 === 0) fx.pop(px, py, 'dull', { angle: a, size: 0.7 });
    }
    rig.sag.kick(-260);
    stage.shake.add(0.3);
    const at = stage.toScreen(x, y);
    this.house.sound.play('pop', { grade: 'perfect', streak: 0, size: 1.4, x: at.x, level: this.level });
    this.house.sound.play('stretch', { strain: 0.8, x: at.x, level: this.level });
  }
  /** Two wheels of rays that turn against each other: go in there! Until somebody has. */
  private shine(dt: number): void {
    const { rays: b, game } = this;
    this.time += dt;
    const next = game.inside?.buses[this.level];
    const calls = this.own && !!next && next.bus.place === 0 && game.bus.phase === 'board' && this.window() !== null;
    this.light = approach(this.light, calls ? 1 : 0, 0.15, dt);
    b.view.visible = this.light > 0.02;
    if (!b.view.visible) return;
    const t = this.time;
    const pulse = 0.5 + 0.5 * Math.sin(t * 5.2);
    const { x, y } = PANE;
    b.begin(x, y);
    for (const [n, turn, far, color, alpha] of [[9, 0.22, 330, SUNFLOWER, 0.42], [7, -0.3, 260, GLOW, 0.34]] as const) for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + t * turn;
      const long = far * (0.86 + 0.14 * Math.sin(i * 2.3 + t * 1.7) + 0.1 * pulse) * this.light;
      const at = (r: number, w: number): [number, number] => [x + Math.cos(a + w) * r, y + Math.sin(a + w) * r * 0.76];
      b.area([...at(50, -0.05), ...at(long, -0.11), ...at(long * 1.05, 0), ...at(long, 0.11), ...at(50, 0.05)], color, undefined, (alpha + 0.14 * pulse) * this.light);
    }
    b.end(t);
  }

  /** Its window to the next level, in the picture of its world: null while there is no bus to have one. */
  window(): (Spot & { size: number }) | null {
    const { bus } = this.game;
    if (this.away || !this.opens || bus.phase === 'burst' || (this.folds && !this.stage.street.folding.empty && this.stage.street.folding.phase !== 'none')) return null;
    const l = this.stage.onBus(PANE.x, PANE.y);
    return { ...this.stage.toPicture(l.x, l.y), size: PANE.size * this.stage.camera.now.zoom };
  }

  step(dt: number, bodies: boolean): void {
    this.crowd.step(dt);
    const { prints } = this.house.home.dough;
    if (this.level === 1 && !this.crates && prints && (this.game.inside?.deepest ?? 0) > 1) this.crates = new Crates(this.crowd, prints, PANE);
    this.crates?.step(dt, this.game);
    if (bodies) this.crowd.stepBodies(dt);
  }

  /** The world and the bus in it. `lean`: how far the hand leans on it. */
  frame(dt: number, lean: number, pointer: Spot | null): void {
    const { stage, crowd, game } = this;
    const { state, bus } = game;
    const glimpse = this.glimpse;
    const between = this.level > 1 ? game.inside?.buses[this.level - 2] : null;
    // A new game has begun, and nobody has gone in yet: this frame is the last of the old picture.
    if (between === undefined) return;
    this.travel(dt, bus.place);
    if (pointer) stage.pointer = stage.toRoom(pointer.x, pointer.y);
    else stage.pointer = { x: -500, y: -300 };
    // The bus around: how tight it is, how it breathes, and whether it is on its way.
    const outer = between?.bus ?? state.bus;
    const riding = outer.phase === 'ride' && !between?.away;
    Object.assign(stage.around, {
      outerStrain: outer.phase === 'board' ? Math.min(1, game.strain(outer)) : 0.2, outerBreath: Math.acos(-game.breath.air) / (2 * Math.PI),
      outerPlace: outer.place, outerDrive: riding ? Math.min(1, outer.since / 2.2) : 0, stack: (glimpse?.parcels ?? 0) + (glimpse?.folding != null ? 1 : 0),
    });
    const { folding } = stage.street;
    const { fold } = stage.rig;
    const mid = -crowd.body.w / 2;
    stage.rig.fold = folding.phase === 'none' ? null : Object.assign(fold ?? { pivot: mid, sx: 1, sy: 1, rot: 0, hop: 0 }, { pivot: mid, sx: folding.sx, sy: folding.sy, rot: folding.rot, hop: folding.hop / SCALE });
    if (folding.phase === 'none') this.folds = false;
    this.crates?.draw(dt);
    this.shine(dt);
    this.furnish?.frame(dt);
    this.apprentice.frame(dt, game, { helps: !!glimpse?.helper, yours: glimpse?.driver === 'you', away: this.away });
    stage.update(dt, game, { rough: lean, attention: null, plate: String(Math.max(game.live().people, 0)) });
    this.hud.bolted.unit = stage.rig.bus.unit;
    this.hud.bolted.update(dt);
  }

  /** Round the corner and back. The rules only say whether it is there. */
  private travel(dt: number, place: number): void {
    const { stage } = this;
    this.passes -= dt;
    const away = (this.glimpse?.away ?? true) && this.passes <= 0;
    if (away !== this.away) {
      this.away = away;
      // It comes to the stop that is in the picture, whatever the rules count.
      if (!away) {
        stage.shift += this.place - place;
        this.gone = -GONE;
      } else this.gone = Math.max(1, stage.absent ?? 0);
    }
    this.place = place;
    if (away) {
      // Off it goes, faster and faster.
      if (this.gone > 0) this.gone = Math.min(GONE * 1.4, this.gone + dt * (500 + this.gone * 2.6));
      stage.absent = this.gone;
      return;
    }
    if (this.gone < 0) {
      const k = Math.pow(2, -dt / 0.11);
      this.gone = this.gone * k + 60 * dt;
      if (this.gone > -2) this.gone = 0;
    }
    stage.absent = this.gone < 0 || this.passes > 0 ? this.gone : null;
  }

  /** After everything has said what flies where. */
  finish(dt: number, real: number): void {
    this.odd.frame(dt, this.own);
    this.show.frame(dt);
    this.speech.frame(dt);
    this.stage.finish(dt, real);
  }

  state(): Record<string, unknown> {
    const { stage } = this;
    return { away: this.away, gone: Math.round(this.gone), people: this.game.live().people, phase: this.game.bus.phase, crowd: this.crowd.state(), crates: this.crates?.state() ?? null, room: stage.street.state(), shown: Math.round(stage.shown * 100) / 100, place: this.game.bus.place, shift: stage.shift, odd: this.odd.state() };
  }
}
