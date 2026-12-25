import type { Game } from '../core/index.ts';
import { InkBatch } from '../render/ink.ts';
import type { TrickSound } from '../audio/sfx/act3.ts';
import type { Below } from './below.ts';
import { JOINT, SCALE } from './camera.ts';
import type { House } from './floor.ts';
import type { Spot } from './stage.ts';

/** Something as wide as `w`, standing with the middle of its foot at x, y. */
export interface Placed extends Spot {
  w: number;
  rot: number;
}

/** What the three tricks share: two sheets to draw on, the ways from one measure to the other, and a mouth. */
export class TrickSet {
  game!: Game;
  time = 0;
  /** On the lane of the street, before the bus and behind the splashes. */
  far: InkBatch | null = null;
  /** On the glass: over the signs and under the hand. */
  near: InkBatch | null = null;
  /** Over the signs too, but under whatever is said and written. */
  mid: InkBatch | null = null;
  private readonly later: { at: number; fn: () => void }[] = [];
  private readonly given = new Map<string, number>();

  constructor(readonly house: House, readonly below: Below) {}

  reset(game: Game): void {
    this.game = game;
    this.later.length = 0;
  }
  /** The pictures of the parcels are there, and with them the sheets. */
  get ready(): boolean {
    if (this.far) return true;
    const { home } = this.house;
    const { prints } = home.dough;
    if (!prints || !home.dough.parcels || !prints.work()) return false;
    this.far = new InkBatch(prints.texture.source, 'tricks');
    this.near = new InkBatch(prints.texture.source, 'tricks before');
    this.mid = new InkBatch(null, 'tricks between');
    this.far.boil = this.near.boil = this.mid.boil = 0.4;
    home.room.addChildAt(this.far.view, home.room.getChildIndex(home.fx.scene));
    home.front.addChildAt(this.near.view, 0);
    const { view } = this.house.hud;
    const words = view.getChildByLabel('hud front');
    view.addChildAt(this.mid.view, words ? view.getChildIndex(words) : view.children.length);
    return true;
  }
  after(seconds: number, fn: () => void): void {
    this.later.push({ at: this.time + seconds, fn });
  }
  step(dt: number): void {
    this.time += dt;
    for (let i = this.later.length - 1; i >= 0; i--) if (this.time >= this.later[i]!.at) this.later.splice(i, 1)[0]!.fn();
  }

  // Measures

  /** Units of the lane for each of the belly, and units of the screen. */
  get unit(): number {
    return SCALE / this.house.home.dough.k;
  }
  get glass(): number {
    return this.unit * this.house.home.zoom;
  }
  /** From the belly to the lane. */
  toLane(p: Placed): Placed {
    const { home } = this.house;
    return { ...home.dough.lane(p), w: p.w * this.unit, rot: p.rot + home.rig.tilt.value };
  }
  toScreen(p: Placed): Placed {
    const { home } = this.house;
    return { ...home.toScreen(p.x, p.y), w: p.w * home.zoom, rot: p.rot };
  }
  fromScreen(p: Placed): Placed {
    const { home } = this.house;
    const [x, y] = home.laneOf(p.x, p.y);
    return { x, y, w: p.w / home.zoom, rot: p.rot };
  }
  /** A place of the screen in units of the belly. */
  inBelly(x: number, y: number): Spot {
    const { home } = this.house;
    const r = home.toRoom(x, y);
    const p = home.rig.toRoom(r.x - home.rig.x, r.y);
    const { k } = home.dough;
    return { x: p.x * k, y: p.y * k };
  }
  /** From the lane to the room of the street: for people. */
  toStreet(x: number): number {
    return (x - JOINT) / SCALE;
  }

  // Words and sounds

  line(id: string, lines: readonly string[]): string {
    const n = this.given.get(id) ?? 0;
    this.given.set(id, n + 1);
    return lines[n % lines.length]!;
  }
  say(who: string, text: string, at: Spot, hold = 1.9, head = 60): void {
    this.house.hud.say(text, at.x, at.y, { who, hold, head });
  }
  /** The driver of the bus where the hand is. */
  driver(text: string, hold = 1.9): void {
    const { hud, home } = this.house;
    const { x, y } = hud.places.driver;
    hud.say(text, x - 34, y - 4, { who: 'driver', hold, head: 66 * (this.below.focus?.stage ?? home).scale });
  }
  play(what: TrickSound, o: { n?: number; force?: number; x?: number; level?: number; delay?: number } = {}): void {
    this.house.sound.play('trick', { what, level: 0, ...o });
  }
}
