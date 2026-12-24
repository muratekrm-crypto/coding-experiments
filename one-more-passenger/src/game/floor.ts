import { BAND } from '../core/data/text.ts';
import { NEPHEW } from '../core/data/text3.ts';
import type { Command, Game, GameEvent, Refusal } from '../core/index.ts';
import type { GameApp } from '../engine/app.ts';
import type { InteriorView } from '../render/interior/index.ts';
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

  /** Its window to the next level, in the picture of its world: null while there is no bus to have one. */
  window(): (Spot & { size: number }) | null {
    const { bus } = this.game;
    if (this.away || bus.phase === 'burst' || (this.folds && !this.stage.street.folding.empty && this.stage.street.folding.phase !== 'none')) return null;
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
