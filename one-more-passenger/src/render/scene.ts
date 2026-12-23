import { Container, Texture } from 'pixi.js';
import type { GameApp } from '../engine/app.ts';
import { Rng } from '../engine/rng.ts';
import type { BeanPose } from '../squeeze/types.ts';
import { InkBatch, PicAtlas } from './ink.ts';
import { PeopleView, restRing, type Mood, type PersonDraw } from './people.ts';
import { GroundPlane, ROW_Y, SkyPlane, wrap, wrapPin } from './street/backdrop.ts';
import { Cat, drawLaundry, drawSteam, Pigeons, type Pics } from './street/life.ts';
import { noon } from './street/noon/index.ts';
import { dressOf, LEG, trip, type Trip } from './street/trip.ts';
import type { AtlasPlan, GarageSpec, Item, Rect, Setting, Stop } from './street/types.ts';

export { KERB, LANE, WALK_TOP } from './street/backdrop.ts';
export { LEG, trip, TRIP_SECONDS, type Trip, type TripPhase } from './street/trip.ts';
export type { GarageSpec, Setting, Stop } from './street/types.ts';
export { noon };

/** What the street needs to know, every frame. */
export interface SceneState {
  /** How many stops the bus has reached so far. When a ride is over: place + 1 and drive = 0 in the same frame. */
  place: number;
  /** 0 = standing at the stop … 1 = standing at the next. Move it evenly over TRIP_SECONDS; the easing is in here. */
  drive: number;
  /** Phase of the crowd's breath, 0..1. 0 = lungs empty, 0.5 = full. */
  breath: number;
  strain: number;
  /** 0..1: rain clouds. */
  gloom?: number;
  /** Nothing passes by close to the eye: something else is there. */
  clear?: boolean;
  /** What the cat and the shopkeeper watch, in lane units: the hand, or the door. */
  lookAt?: { x: number; y: number } | null;
  /** Shadows on the ground under whatever others put there: middle and half sizes. At most 8; the street adds its own. */
  shadows?: readonly { x: number; y: number; rx: number; ry: number }[];
}

export interface SceneLayer {
  name: 'sky' | 'far' | 'town' | 'row' | 'lane' | 'passing';
  view: Container;
  /** 1 moves with the bus's lane; less is further away. */
  depth: number;
}

export interface SceneOpts {
  setting?: Setting;
  seed?: number;
  /** Scale of all textures. 1 is made for 1080p; 0.7 halves the memory. */
  detail?: number;
}

const HOME = { x: 960, y: 540 };

/**
 * The street of one act. Fonts must be loaded first.
 *
 *   const street = new SceneView(app);
 *   app.scene.addChild(street.view);
 *   street.actors.addChild(queue.view, bus.back, …);   // lane units; people and wheels stand on LANE
 *   street.update(dt, { place, drive, breath, strain });   // once a frame
 *   street.burst(x); street.pop(); street.honk(); street.pay();
 *
 * People who wait stand at their x + `stopX(place)`. On a ride (`trip.speed` > 0) draw them behind the bus: the next stop
 * comes in from the right, under its nose.
 *
 * The camera belongs to others: write `camera` (what the middle of the window looks at, and the zoom) before `update`, and all
 * layers follow by their depth; or move `layers` yourself.
 */
export class SceneView {
  readonly view = new Container({ label: 'street' });
  readonly layers: readonly SceneLayer[];
  /** Put bus, queue, hand and effects here. Units are those of the lane, at rest = the design space. */
  readonly actors = new Container({ label: 'actors' });
  /** Moves with the garage; its origin is that of the lane at rest, so use `garage.hooks` as they are. */
  readonly garageMount = new Container({ label: 'garage parts' });
  readonly garage: GarageSpec;
  readonly camera = { x: HOME.x, y: HOME.y, zoom: 1 };
  /** The ride at this moment: phase, speed, and suggestions for the bus. Live. */
  trip: Trip = trip(0);

  private readonly setting: Setting;
  private readonly sky: SkyPlane;
  private readonly ground: GroundPlane;
  private readonly far: InkBatch;
  private readonly town: InkBatch;
  private readonly row: InkBatch;
  private readonly things: InkBatch;
  private readonly near: InkBatch;
  private readonly passing: InkBatch;
  private readonly rails: InkBatch;
  private readonly keepers = new PeopleView({ max: 3, boil: 0.6 });
  private readonly cityPics: Pics;
  private readonly pics: Pics;
  private readonly textures: Texture[] = [];
  private readonly cat: Cat;
  private readonly pigeons: Pigeons;
  private readonly faces = new Map<number, { pose: BeanPose & { ray: Float32Array }; draw: PersonDraw }>();
  private lifeAt = -1;
  private time = 0;
  private place = 0;
  private flash = 0;
  private quake = 0;
  private gust = 0;
  private mood: Mood = 'calm';
  private moodFor = 0;
  private laugh = false;
  private left = false;

  constructor(
    private readonly app: GameApp,
    opts: SceneOpts = {},
  ) {
    const set = (this.setting = opts.setting ?? noon);
    const rng = new Rng(opts.seed ?? 5);
    this.cat = new Cat(rng.fork('cat'), set.life.coat);
    this.pigeons = new Pigeons(rng.fork('pigeons'));
    this.garage = set.garage;
    const city = this.print(set.city, opts.detail ?? 1);
    const street = this.print(set.street, opts.detail ?? 1);
    this.cityPics = city.pics;
    this.pics = street.pics;
    this.sky = new SkyPlane(set.sky);
    this.ground = new GroundPlane(set.ground);
    this.far = batch(city.texture, 'far', 0);
    this.town = batch(city.texture, 'town', 0);
    this.row = batch(street.texture, 'row', 0.35);
    this.rails = batch(street.texture, 'rails', 0.35);
    this.things = batch(street.texture, 'things', 0.8);
    this.near = batch(street.texture, 'animals', 1);
    this.passing = batch(street.texture, 'passing', 0);
    const layer = (name: SceneLayer['name'], depth: number, ...children: Container[]): SceneLayer => {
      const view = new Container({ label: name, children });
      this.view.addChild(view);
      return { name, view, depth };
    };
    this.layers = [
      layer('sky', 0, this.sky.view),
      layer('far', set.far.depth, this.far.view),
      layer('town', set.town.depth, this.town.view),
      layer('row', set.rowDepth, this.row.view, this.keepers.view, this.rails.view),
      layer('lane', 1, this.ground.view, this.things.view, this.garageMount, this.actors, this.near.view),
      layer('passing', set.passing.depth, this.passing.view),
    ];
  }

  // ------------------------------------------------------------------------------------------------------------- events

  /** The bus has burst at x. */
  burst(x: number): void {
    this.flash = 1;
    this.quake = 1;
    this.gust += 1.5;
    this.cat.flee();
    this.pigeons.scatter(x);
    this.feel('shocked', 1.1);
    this.laugh = true;
  }
  /** Somebody went in. */
  pop(): void {
    this.quake = Math.max(this.quake, 0.14);
    this.gust += 0.12;
    this.cat.notice(0.5);
    this.pigeons.startle(0.35);
  }
  honk(): void {
    this.quake = Math.max(this.quake, 0.2);
    this.gust += 0.3;
    this.cat.notice(1);
    this.pigeons.scatter(960);
    this.feel('annoyed', 1.6);
  }
  /** Fares come forward. */
  pay(): void {
    this.cat.notice(0.4);
    this.pigeons.startle(0.2);
    this.feel('paying', 1.6);
  }
  private feel(mood: Mood, seconds: number): void {
    this.mood = mood;
    this.moodFor = seconds;
    this.laugh = false;
  }

  // ------------------------------------------------------------------------------------------------------------- places

  /** Where the lane of stop number `place` is now, seen from where it is at rest. Add it to the x of people who wait there. */
  stopX(place: number): number {
    return (place - this.place - this.trip.way) * LEG;
  }
  /** The dress of a stop: its name and where things are. */
  stop(place: number): Stop {
    return this.setting.stops[dressOf(place, this.setting.stops.length)]!;
  }
  /** Lane units driven since the start: turns the wheels. */
  get distance(): number {
    return (this.place + this.trip.way) * LEG;
  }
  /** Draw calls now, without what others added, and memory of the textures with their mipmaps. */
  cost(): { draws: number; textureMB: number; textures: string[] } {
    const own = [this.sky, this.ground, this.far, this.town, this.row, this.things, this.near, this.passing, this.rails, this.keepers].filter((v) => v.view.visible).length;
    const px = this.textures.reduce((n, t) => n + t.source.pixelWidth * t.source.pixelHeight, 0);
    return { draws: own, textureMB: Math.round((px * 4 * 4) / 3 / 1048576), textures: this.textures.map((t) => `${t.source.pixelWidth}x${t.source.pixelHeight}`) };
  }
  state(): Record<string, unknown> {
    return { place: this.place, stop: this.stop(this.place).name, phase: this.trip.phase, speed: this.trip.speed, cat: this.cat.mode, pigeons: this.pigeons.resting, ...this.cost() };
  }

  // ------------------------------------------------------------------------------------------------------------- update

  update(dt: number, state: SceneState): void {
    this.time += dt;
    const t = this.time;
    const { setting: set } = this;
    this.place = state.place;
    this.trip = trip(state.drive);
    const { speed, way } = this.trip;
    const fade = (half: number): number => Math.pow(2, -dt / half);
    this.flash *= fade(0.12);
    this.quake *= fade(0.16);
    this.gust = Math.min(2, this.gust) * fade(0.5);
    const wind = this.gust * 0.35 - speed * 0.5;
    const lungs = 0.5 - 0.5 * Math.cos(state.breath * Math.PI * 2);
    const run = this.distance;

    this.aim();
    const box = this.app.visible;
    this.sky.update(box, t, lungs, state.strain, this.flash, state.gloom ?? 0);
    this.belt(this.far, set.far, run);
    this.belt(this.town, set.town, run);

    // -- who lives where. Cat, pigeons and shopkeeper change stops while both are out of sight.
    const nearest = state.place + (way > 0.42 ? 1 : 0);
    if (nearest !== this.lifeAt) {
      this.lifeAt = nearest;
      this.cat.settle(this.stop(nearest).cat);
      this.pigeons.settle(this.stop(nearest).pigeons);
      this.left = false;
    }
    if (nearest === state.place && speed > 0.12 && !this.left) {
      this.left = true;
      this.pigeons.scatter(960);
    }
    const lane = this.span(1);
    const lifeX = this.stopX(nearest);
    const eye = state.lookAt ?? { x: 620, y: 560 };
    const own = { x: lane.x - lifeX, y: lane.y, width: lane.width, height: lane.height };
    this.cat.update(dt, own, { x: eye.x - lifeX, y: eye.y });
    this.pigeons.update(dt, own);

    // -- the row of houses, with washing and steam
    {
      const d = set.rowDepth;
      const b = this.row;
      const seen = this.span(d);
      b.begin(...wrapPin(-run * d, 0));
      for (const back of [true, false]) for (let k = -1; k <= 2; k++) {
        const ox = (k - way) * LEG * d;
        const stop = this.stop(state.place + k);
        for (const i of stop.row) if (!!i.back === back) this.item(b, this.pics, i, ox, seen, back ? 0 : 0.012);
      }
      for (let k = -1; k <= 2; k++) {
        const ox = (k - way) * LEG * d;
        if (state.place + k < 0) continue;
        const stop = this.stop(state.place + k);
        if (stop.keeper) this.item(b, this.pics, { pic: 'perch', x: stop.keeper.x, y: stop.keeper.y }, ox, seen, 0.012);
        for (const s of stop.steam ?? []) if (inside(s.x + ox, 90, seen)) drawSteam(b, this.pics, s, ox, t, wind);
        for (const l of stop.laundry ?? []) if (l.to[0] + ox > seen.x - 80 && l.from[0] + ox < seen.x + seen.width + 80) drawLaundry(b, this.pics, l, ox, t, wind, set.life.rope);
      }
      b.end(t);
      this.keep(dt, state, d, seen);
    }

    // -- the lane
    const shadows = (state.shadows ?? []).slice(0, 8);
    for (let k = -1; k <= 1; k++) {
      const ox = (k - way) * LEG;
      for (const i of this.stop(state.place + k).things) if (i.shade && inside(i.x + ox, i.shade, lane)) shadows.push({ x: i.x + ox + 14, y: i.y + 5, rx: i.shade, ry: 13 });
    }
    this.ground.update(lane, run, speed, shadows);
    this.things.begin(...wrapPin(-run, 0));
    this.near.begin();
    for (let k = -1; k <= 1; k++) {
      const ox = (k - way) * LEG;
      this.item(this.things, this.pics, set.garage, ox, lane, 0.004);
      for (const i of this.stop(state.place + k).things) this.item(this.things, this.pics, i, ox, lane, 0.03);
      if (inside(set.garage.x - 340 + ox, 200, lane)) {
        // The mechanic's foot keeps time with whoever is breathing.
        this.things.pic(this.pics.boots!, { x: set.garage.x - 410 + ox, y: set.garage.y + 2, rot: -0.16 * Math.max(0, Math.sin(state.breath * Math.PI * 4)) });
      }
    }
    this.garageMount.x = this.stopX(nearest);
    this.cat.draw(this.cat.running ? this.near : this.things, this.pics, lifeX, t);
    this.pigeons.draw(this.near, this.pics, lifeX);
    this.things.end(t);
    this.near.end(t);

    // -- in front of everything, half way only
    {
      const d = set.passing.depth;
      const ox = 960 + (0.5 - way) * LEG * d;
      const seen = this.span(d);
      this.passing.begin(...wrapPin(-run * d, 0));
      if (speed > 0 && !state.clear) for (const i of set.passing.items) this.item(this.passing, this.pics, i, ox, seen, 0);
      this.passing.end(t);
    }
  }

  /** Give the layers their places for the camera. Every layer keeps its foot on the line where the houses meet the street. */
  private aim(): void {
    const { x, y, zoom } = this.camera;
    const foot = HOME.y + (ROW_Y - y) * zoom;
    for (const l of this.layers) {
      if (l.depth === 0) continue;
      const z = 1 + (zoom - 1) * Math.min(1.2, 0.3 + 0.7 * l.depth);
      l.view.scale.set(z);
      l.view.position.set(HOME.x - (HOME.x + (x - HOME.x) * l.depth) * z, foot - ROW_Y * z);
    }
  }
  /** What the window shows of a layer, in the layer's units. */
  private span(depth: number): Rect {
    const l = this.layers.find((k) => k.depth === depth)!.view;
    const v = this.app.visible;
    const z = l.scale.x;
    return { x: (v.x - l.x) / z, y: (v.y - l.y) / z, width: v.width / z, height: v.height / z };
  }

  private item(b: InkBatch, pics: Pics, i: Item | GarageSpec, ox: number, seen: Rect, shake: number): void {
    const pic = pics[i.pic];
    if (!pic) throw new Error(`Street: no picture '${i.pic}'`);
    const s = ('s' in i && i.s) || 1;
    const x = i.x + ox;
    const reach = Math.max(-pic.box[0], pic.box[2]) * s;
    if (x + reach < seen.x || x - reach > seen.x + seen.width) return;
    const q = this.quake * shake;
    const rot = q * Math.sin(this.time * 34 + i.x) + (('sway' in i && i.sway) || 0) * Math.sin(this.time * 1.3 + i.x);
    b.pic(pic, { x, y: i.y, rot, sx: 'flip' in i && i.flip ? -s : s, sy: s * (1 + q * 2 * Math.sin(this.time * 41 + i.x * 2)) });
  }

  private belt(b: InkBatch, belt: Setting['far'], run: number): void {
    const seen = this.span(belt.depth);
    const { period } = belt;
    const shift = wrap(run * belt.depth, period);
    b.begin(...wrapPin(-run * belt.depth, 0));
    const each = (i: Item, dx: number): void => {
      const reach = Math.max(-this.cityPics[i.pic]!.box[0], this.cityPics[i.pic]!.box[2]) * (i.s ?? 1);
      // The first copy that can be seen from the left, and on to the right edge.
      let x = i.x - wrap(shift + dx, period);
      x += Math.ceil((seen.x - reach - x) / period) * period;
      for (; x - reach < seen.x + seen.width; x += period) this.item(b, this.cityPics, i, x - i.x, seen, 0.004);
    };
    for (const i of belt.drift ?? []) each(i, this.time * i.speed);
    for (const i of belt.items) each(i, 0);
    b.end(this.time);
  }

  private keep(dt: number, state: SceneState, depth: number, seen: Rect): void {
    if (this.moodFor > 0) {
      this.moodFor -= dt;
      if (this.moodFor <= 0) {
        // First the shock, then the best thing that has happened in this street all week.
        if (this.laugh) this.feel('paying', 2.4);
        else this.mood = 'calm';
      }
    }
    const list: PersonDraw[] = [];
    this.rails.begin(...wrapPin(-this.distance * depth, 0));
    for (let k = 0; k <= 1; k++) {
      const place = state.place + k;
      const who = this.stop(place).keeper;
      if (!who) continue;
      const x = who.x + (k - this.trip.way) * LEG * depth;
      if (!inside(x, 120, seen)) continue;
      const id = dressOf(place, this.setting.stops.length) + 1;
      let f = this.faces.get(id);
      if (!f) {
        const ray = restRing(who.look, who.size);
        const pose = { id, x: 0, y: who.y - ray[ray.length / 4]! - who.size * 0.68, vx: 0, vy: 0, tilt: 0, rest: who.size, ray, squeeze: 0, wall: 0 };
        this.faces.set(id, (f = { pose, draw: { pose, look: who.look, mood: 'calm', crowd: false, arms: 'hips' } }));
      }
      f.pose.x = x;
      f.pose.tilt = 0.03 * Math.sin(this.time * 0.8 + id);
      f.draw.mood = this.mood !== 'calm' ? this.mood : state.strain > 0.82 ? 'shocked' : 'calm';
      f.draw.arms = this.mood === 'shocked' ? 'flail' : 'hips';
      f.draw.lookAt = state.lookAt ?? { x: 700, y: 600 };
      list.push(f.draw);
      this.item(this.rails, this.pics, { pic: 'rail', x: who.x, y: who.y }, x - who.x, seen, 0.012);
    }
    this.rails.end(this.time);
    this.keepers.update(list, dt);
  }

  private print(plan: AtlasPlan, detail: number): { texture: Texture; pics: Pics } {
    const at = new PicAtlas<string>();
    plan.paint(at);
    const canvas = at.print(Math.ceil((plan.width * detail) / 64) * 64, plan.scale * detail);
    const texture = Texture.from(canvas);
    texture.source.autoGenerateMipmaps = true;
    this.textures.push(texture);
    return { texture, pics: at.pics };
  }

  destroy(): void {
    for (const b of [this.far, this.town, this.row, this.things, this.near, this.passing, this.rails]) b.destroy();
    this.sky.destroy();
    this.ground.destroy();
    this.keepers.destroy();
    this.view.destroy({ children: true });
    for (const t of this.textures) t.destroy(true);
  }
}

const batch = (texture: Texture, label: string, boil: number): InkBatch => {
  const b = new InkBatch(texture.source, label);
  b.boil = boil;
  return b;
};
const inside = (x: number, reach: number, r: Rect): boolean => x + reach > r.x && x - reach < r.x + r.width;
