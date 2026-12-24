import { Container, Texture } from 'pixi.js';
import type { Antic, DoughMoodId, Glance, MoodId } from '../../../core/index.ts';
import { InkBatch, PicAtlas, type Pic } from '../../ink.ts';
import { PeopleView, restRing, type Arms, type Look, type Mood, type PersonDraw } from '../../people.ts';
import { FIGURE_WIDTH, paintMoods } from './art.ts';
import { scenes } from './scenes.ts';

/** Every stop where something goes on, of both acts. */
export type StopId = MoodId | DoughMoodId;

export interface Point {
  x: number;
  y: number;
}
/** Somebody of the crowd, in lane units: the middle and half the width. */
export interface Body extends Point {
  a: number;
  id: number;
  kind: string;
}

/** What the picture of a stop needs, each frame. All places are in lane units. */
export interface MoodFrame {
  id: StopId;
  /** Null once it is over. */
  glance: Glance | null;
  /** Where that stop is now, seen from where it is at rest. */
  slide: number;
  /** On the way there, at the door, and afterwards. */
  stage: 'comes' | 'here' | 'over';
  /** Seconds in this stage. */
  since: number;
  won: number;
  bar: number;
  phase: number;
  /** Load against room, and heads. */
  fill: number;
  people: number;
  /** Lane units for one unit of the screen, and what the screen shows while the camera is quiet. */
  u: number;
  left: number;
  right: number;
  top: number;
  bottom: number;
  ground: number;
  door: Point;
  line: readonly Body[];
  hand: (Body & { held: number }) | null;
  asks: Body | null;
  eye: Point;
  /** Act II: a place in the belly, as the core names it (0 = cab … 1 = door, 0 = floor … 1 = roof); null = there is no belly. */
  belly: ((x: number, y: number) => Point) | null;
  /** Lane to screen, for what is painted over everything, and the size of a unit there. */
  see(x: number, y: number): Point;
  zoom: number;
}

/** One actor on his own feet. */
export class Actor {
  private readonly draw: PersonDraw;
  private readonly pose;
  private readonly foot: number;
  private readonly size: number;

  constructor(id: number, look: Look, size = 60) {
    const ray = restRing(look, size);
    this.size = size;
    this.foot = ray[ray.length / 4]!;
    this.pose = { id: -100 - id, x: 0, y: 0, vx: 0, vy: 0, tilt: 0, rest: size, ray, squeeze: 0, wall: 0 };
    this.draw = { pose: this.pose, look, mood: 'calm', crowd: false, arms: 'auto' };
  }

  /** Feet at (x, y); without legs it is the seat. Place it in every frame. */
  at(x: number, y: number, o: { mood?: Mood; arms?: Arms; lookAt?: Point | null; tilt?: number; legs?: number } = {}): PersonDraw {
    const { pose, draw } = this;
    const legs = o.legs ?? 1;
    pose.x = x;
    pose.y = y - this.foot - this.size * 0.68 * legs;
    pose.tilt = o.tilt ?? 0;
    draw.mood = o.mood ?? 'calm';
    draw.arms = o.arms ?? 'auto';
    draw.lookAt = o.lookAt ?? null;
    draw.legs = legs;
    return draw;
  }
  get x(): number {
    return this.pose.x;
  }
  /** Middle of the body. */
  get y(): number {
    return this.pose.y;
  }
}

/**
 * The brushes of a scene, from back to front: `under`, the first people, `mid`, other people, `top`; and `front` is before the whole crowd.
 * `over` lies over the hand and the signs too, and is in units of the screen.
 */
export interface Brushes {
  under: InkBatch;
  first: PersonDraw[];
  mid: InkBatch;
  second: PersonDraw[];
  top: InkBatch;
  front: InkBatch;
  over: InkBatch;
  pic: Readonly<Record<string, Pic>>;
  time: number;
  dt: number;
}

export interface Scene {
  /** Behind the queue, or between us and the bus. */
  readonly plane: 'back' | 'fore';
  /** 0..1: how dark it makes the sky. */
  readonly gloom?: number;
  note?(what: Antic, n: number, who: number | undefined, f: MoodFrame): void;
  draw(f: MoodFrame, b: Brushes): void;
  /** Where the pot of gold hangs, in lane units. */
  pot(f: MoodFrame): Point;
  /** The middle of a board with a number, if there is one: nothing may be said across it. */
  board?(f: MoodFrame): Point;
}

/** Writes a number with the figures of this sheet, its middle at x. */
export function figures(b: InkBatch, pic: Readonly<Record<string, Pic>>, text: string, x: number, y: number, size: number, rot = 0): void {
  const k = size / 72;
  const wide = [...text].reduce((n, c) => n + (FIGURE_WIDTH[c] ?? 50), 0) * k;
  for (const layer of ['e', 'd']) {
    let at = -wide / 2;
    for (const c of text) {
      const p = pic[layer + c];
      const w = (FIGURE_WIDTH[c] ?? 50) * k;
      // Every figure stands in the middle of its place.
      const dx = at + w / 2 - 32 * k;
      if (p) b.pic(p, { x: x + Math.cos(rot) * dx, y: y + Math.sin(rot) * dx, rot, sx: k });
      at += w;
    }
  }
}

/**
 * What goes on at a stop: actors and things that belong to one mood, on a sheet of their own. Put `back` behind the bus and its queue and
 * `fore` before them, both in the lane; `over` is for the screen. Without a mood nothing is drawn.
 */
export class MoodView {
  readonly back = new Container({ label: 'mood behind' });
  readonly fore = new Container({ label: 'mood before' });
  readonly over: InkBatch;
  readonly pic: Record<string, Pic>;
  private readonly set = new Container({ label: 'mood' });
  private readonly texture: Texture;
  private readonly ink: InkBatch[];
  private readonly crowds = [new PeopleView({ max: 10, boil: 0.8 }), new PeopleView({ max: 10, boil: 0.8 })] as const;
  private readonly brushes: Brushes;
  private scene: { id: StopId; act: Scene } | null = null;
  private time = 0;

  constructor(detail = 1) {
    const at = new PicAtlas<string>();
    paintMoods(at);
    this.texture = Texture.from(at.print(Math.ceil((2048 * detail) / 64) * 64, 0.95 * detail));
    this.texture.source.autoGenerateMipmaps = true;
    this.pic = at.pics;
    const [under, mid, top, front] = [this.batch('mood under'), this.batch('mood mid'), this.batch('mood top'), this.batch('mood front', 0.8)];
    this.over = this.batch('mood over', 0.4);
    this.ink = [under, mid, top, front];
    this.brushes = { under, mid, top, front, over: this.over, first: [], second: [], pic: this.pic, time: 0, dt: 0 };
    this.set.addChild(under.view, this.crowds[0].view, mid.view, this.crowds[1].view, top.view);
    this.back.addChild(this.set);
    this.fore.addChild(front.view);
  }

  /** Another batch with the pictures of this sheet, for whoever needs one of them elsewhere. */
  batch(label: string, boil = 0.7): InkBatch {
    const b = new InkBatch(this.texture.source, label);
    b.boil = boil;
    return b;
  }

  note(what: Antic, n: number, who: number | undefined, f: MoodFrame): void {
    this.open(f.id).note?.(what, n, who, f);
  }
  pot(f: MoodFrame): Point {
    const act = this.open(f.id);
    const p = act.pot(f);
    // Beside the bus, however long it is.
    return act.plane === 'back' ? { x: Math.min(p.x, f.door.x - 132 * f.u), y: p.y } : p;
  }
  board(f: MoodFrame): Point | null {
    return this.open(f.id).board?.(f) ?? null;
  }
  /** 0..1: rain clouds. */
  get gloom(): number {
    return this.scene?.act.gloom ?? 0;
  }
  /** Begin anew: another game. */
  clear(): void {
    this.scene = null;
  }

  private open(id: StopId): Scene {
    if (this.scene?.id !== id) {
      const act = scenes[id]();
      this.scene = { id, act };
      if (act.plane === 'back') this.back.addChild(this.set);
      else this.fore.addChildAt(this.set, 0);
    }
    return this.scene.act;
  }

  /** `over` has to be open: its owner has more to paint on it. */
  update(f: MoodFrame | null, dt: number): void {
    const { brushes: b, ink, crowds } = this;
    this.back.visible = this.fore.visible = f !== null;
    if (!f) {
      this.scene = null;
      return;
    }
    b.time = this.time += dt;
    b.dt = dt;
    b.first.length = b.second.length = 0;
    for (const i of ink) i.begin(f.slide, 0);
    this.open(f.id).draw(f, b);
    for (const i of ink) i.end(this.time);
    crowds[0].update(b.first, dt);
    crowds[1].update(b.second, dt);
  }

  destroy(): void {
    for (const i of [...this.ink, this.over]) i.destroy();
    for (const c of this.crowds) c.destroy();
    this.back.destroy({ children: true });
    this.fore.destroy({ children: true });
    this.texture.destroy(true);
  }
}
