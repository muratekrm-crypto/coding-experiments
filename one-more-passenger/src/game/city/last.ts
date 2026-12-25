import type { Command, Game, GameEvent, Refusal } from '../../core/index.ts';
import { LANE } from '../../render/scene.ts';
import type { Hud } from '../../ui/index.ts';
import { EMPTY, Ending } from '../ending.ts';
import type { Sound } from '../sound.ts';
import type { Stage } from '../stage.ts';
import type { Board } from './board.ts';
import type { CityEar } from './ear.ts';
import type { Shots } from './shots.ts';

export interface LastHouse {
  stage: Stage;
  hud: Hud;
  sound: Sound;
  shots: Shots;
  board: Board;
  ear: CityEar;
  give: (c: Command) => Refusal | null;
}

/** Milliseconds of painting in every frame, from the last district on. */
const PAINT = 2;
/** Seconds in which the signs go. */
const FADE = 0.45;

/**
 * The end of the game in the game: it lends the bus, the street and the crowd to `Ending`, which has the whole picture to itself from the empty
 * stop on until the last picture. The game stands still behind it: no signs, no hand, no band.
 *
 * `onDone` is called when somebody has looked at the last picture and wants one more: Night Shift (../night.ts); `leave` gives everything back.
 */
export class LastStop {
  private ending: Ending | null = null;
  private game!: Game;
  onDone: () => void = () => {};
  /** The album: over the last picture it may be opened, there are new stamps in it. See `Stamps`. */
  book: { key(code: string): boolean; down(x: number, y: number): boolean; move(x: number, y: number): boolean; up(): boolean } | null = null;

  constructor(private readonly o: LastHouse) {}

  /** The picture belongs to the ending. */
  get active(): boolean {
    return this.ending?.active ?? false;
  }
  /** Nothing moves any more: the last picture hangs there, and has been looked at for a moment. */
  get still(): boolean {
    const { ending } = this;
    return this.active && ending!.now.part === 'last' && ending!.now.t > 3;
  }
  private get near(): boolean {
    // (The very first frame of all comes before there is a game.)
    const city = this.game?.city;
    return !!city && !this.game.night && (city.stage !== 'work' || city.district === 'high-rise' || city.next === 'high-rise');
  }

  /** Everything goes back to its place. Before another game takes the stage. */
  leave(): void {
    this.ending?.stop();
    this.show(true);
  }
  /** And after that. A game that was saved at the end goes on there. */
  reset(game: Game): void {
    this.game = game;
    this.loaded = true;
    this.fade = 0;
    this.ending?.reset(game);
    // A night ends in another way.
    if ((game.city?.stage ?? 'work') !== 'work' && !game.night) {
      if (!this.ending) this.make().reset(game);
      this.show(!this.active);
    }
  }
  /** Shown once more. */
  replay(part?: Parameters<Ending['replay']>[0], t?: number): void {
    this.make().replay(part, t);
    this.show(false);
  }

  private make(): Ending {
    if (this.ending) return this.ending;
    const { stage, sound, shots, ear, give } = this.o;
    const now = (): Game => this.game;
    const { dough } = stage;
    const ending = (this.ending = new Ending({
      app: stage.app, street: stage.street, bus: stage.rig.bus, belly: dough.belly!, crowd: dough.cells!,
      get plate() {
        return String(now().live().people);
      },
      get place() {
        return stage.stop(now().bus.place);
      },
      music: {
        end: (fade) => {
          ear.over = true;
          sound.music.end(fade);
        },
        credits: () => {
          ear.over = true;
          sound.music.credits();
        },
      },
      play: (name, p) => sound.play(name, p as never),
      give: (c) => give(c),
      shot: () => {
        const { street, z, x } = shots.at0;
        return this.loaded ? null : { z, x, y: LANE, street };
      },
      onDone: () => this.onDone(),
    }));
    ending.reset(this.game);
    return ending;
  }
  /** It goes on where it was saved: nothing has been in the picture before. */
  private loaded = false;
  private fade = 1;

  note(e: GameEvent): void {
    if (this.game.night || ((this.game.city?.stage ?? 'work') === 'work' && !this.active)) return;
    if (!this.active) [this.loaded, this.fade] = [false, 1];
    this.make().note(e);
    if (this.active) this.show(false);
  }

  /** The signs, the hand and what else stands in the lane of the game. The signs take a moment to go. */
  private show(on: boolean): void {
    const { stage, hud } = this.o;
    if (on) this.fade = 1;
    hud.view.alpha = this.fade;
    hud.view.visible = this.fade > 0;
    stage.front.visible = on;
    stage.fx.over.visible = on;
    stage.room.visible = on;
  }

  /** In every frame. True: the picture is made, and nobody else is to touch it. */
  frame(dt: number): boolean {
    if (!this.active) {
      if (this.near) {
        const ending = this.make();
        ending.prepare(PAINT);
      }
      return false;
    }
    const { stage, board } = this.o;
    const { ending } = this;
    const { part, t, z } = ending!.now;
    this.fade = Math.max(0, this.fade - dt / FADE);
    this.show(false);
    // One is still outside. Who?
    board.wanted = part === 'empty' && t < EMPTY.near[0] + 0.3;
    board.frame(dt, this.game);
    // Small as it is, the cab was drawn larger, so that one saw it. As the camera comes closer it gets its own size.
    stage.dough.belly!.cabSize = part === 'empty' && t < EMPTY.near[1] ? this.o.shots.cabAt(z) : 1;
    ending!.frame(dt);
    return true;
  }

  down(x: number, y: number): void {
    if (this.still && this.book?.down(x, y)) return;
    this.ending!.down(x, y);
  }
  move(x: number, y: number): void {
    if (this.still && this.book?.move(x, y)) return;
    this.ending!.move(x, y);
  }
  up(): void {
    if (this.still && this.book?.up()) return;
    this.ending!.up();
  }
  key(code: string, down: boolean): boolean {
    if (down && this.still && this.book?.key(code)) return true;
    return this.active && code !== 'Escape' && this.ending!.key(code, down);
  }

  state(): Record<string, unknown> | null {
    return this.ending && this.ending.state();
  }
}
