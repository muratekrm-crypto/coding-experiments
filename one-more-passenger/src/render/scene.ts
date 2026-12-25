import { Container } from 'pixi.js';
import type { GameApp } from '../engine/app.ts';
import { strips } from '../engine/strips.ts';
import { printShop } from './ink.ts';
import { dusk } from './street/dusk/index.ts';
import type { CityLight } from './street/dusk/light.ts';
import { noon } from './street/noon/index.ts';
import { seaside } from './street/seaside/index.ts';
import { LEG, TOP_SPEED, trip, TRIP_SECONDS, type Trip } from './street/trip.ts';
import type { GarageSpec, Setting, Stop } from './street/types.ts';
import { LAYERS, World, type LayerName, type Moment, type Part } from './street/world.ts';

export { KERB, LANE, WALK_TOP } from './street/backdrop.ts';
export { LEG, trip, TRIP_SECONDS, type Trip, type TripPhase } from './street/trip.ts';
export type { GarageSpec, Setting, Stop } from './street/types.ts';
export { cityLight, CityRide, DISTRICT_IDS, nightLight, type CityLight, type DistrictId, type PlaceId } from './street/dusk/light.ts';
export { dusk, noon, seaside };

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
  /** How much further left the queue stands than at rest: what the bus has grown at the back. Sign and shelter go with it. */
  tail?: number;
  /** Shadows on the ground under whatever others put there: middle and half sizes. At most 8; the street adds its own. */
  shadows?: readonly { x: number; y: number; rx: number; ry: number }[];
  /** Act IV only: which district is where, and which windows are still lit. `cityLight(game.city, …)` makes it. */
  city?: CityLight | null;
  /** The bus is on its way and does not know yet where to: hold `drive` at 0.5. What is behind goes on falling behind, the next stop comes no nearer. `CityRide` does both. */
  cruise?: boolean;
  /** By so much further away is the next stop than `drive` says, in parts of a ride at top speed. While nobody has said where to go it must be out of sight, and then it has to come from there. */
  lead?: number;
}

export interface SceneLayer {
  name: LayerName;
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

/** How long the ride from one act into the next takes, and how far it goes, in lane units. */
export const CROSSING_SECONDS = 4;
const CROSSING = 14000;
/** Milliseconds of painting per frame, for a setting that is ordered ahead. */
const PAINT_MS = 3;
/** On the road to a district that is still to be painted. */
const HURRY_MS = 6;

/**
 * The street, in the setting of an act. Fonts must be loaded first.
 *
 *   const street = new SceneView(app);                      // { setting: seaside } for a game that is there already
 *   app.scene.addChild(street.view);
 *   street.actors.addChild(queue.view, bus.back, …);   // lane units; people and wheels stand on LANE
 *   street.update(dt, { place, drive, breath, strain });   // once a frame
 *   street.burst(x); street.pop(); street.honk(); street.pay();
 *
 * People who wait stand at their x + `stopX(place)`. On a ride (`trip.speed` > 0) draw them behind the bus: the next stop
 * comes in from the right, under its nose.
 *
 * From act to act: `prepare(seaside)` some time before, then `cross(seaside)` in place of a ride.
 *
 * The camera belongs to others: write `camera` (what the middle of the window looks at, and the zoom, 1.1 to 0.35) before `update`,
 * and all layers follow by their depth.
 */
export class SceneView {
  readonly view = new Container({ label: 'street' });
  /** Put bus, queue, hand and effects here. Units are those of the lane, at rest = the design space. */
  readonly actors = new Container({ label: 'actors' });
  /** Moves with the garage; its origin is that of the lane at rest, so use `garage.hooks` as they are. */
  readonly garageMount = new Container({ label: 'garage parts' });
  readonly camera = { x: 960, y: 540, zoom: 1 };
  /** The ride at this moment: phase, speed, and suggestions for the bus. Live. */
  trip: Trip = trip(0);
  /** 0..1 while the road leads from one act into the next, or null. The scene then drives by itself and does not listen to `place` and `drive`. */
  crossing: number | null = null;

  private readonly seed: number;
  private readonly detail: number;
  /** One container for each layer, far to near; every setting puts its own in. */
  private readonly racks = Object.fromEntries(LAYERS.map((n) => [n, new Container({ label: n })])) as Record<LayerName, Container>;
  private readonly ground = new Container({ label: 'on the lane' });
  private readonly front = new Container({ label: 'before the actors' });
  private world: World;
  private next: World | null = null;
  /** The next setting on its way to the GPU, strip by strip, once it is painted. */
  private readonly uploads: (() => void)[] = [];
  /** The world has ordered something for later from the shop, and it brings that to the GPU itself. */
  private ordered = false;
  private time = 0;
  private place = 0;
  /** `distance` when the setting's stop number `since` was reached. */
  private origin = 0;
  private since = 0;
  private arrival = 0;
  /** Lane units of this ride that lead nowhere. */
  private roam = 0;
  /** And those by which the next stop is further away. */
  private lead = 0;
  /** After a crossing: the place the caller still names. */
  private stale: number | null = null;

  constructor(
    private readonly app: GameApp,
    opts: SceneOpts = {},
  ) {
    this.seed = opts.seed ?? 5;
    this.detail = opts.detail ?? 1;
    this.racks.lane.addChild(this.ground, this.garageMount, this.actors, this.front);
    this.view.addChild(...LAYERS.map((n) => this.racks[n]));
    this.world = this.build(opts.setting ?? noon);
  }

  private build(setting: Setting): World {
    const w = new World(setting, this.seed, this.detail, { all: this.racks.lane, below: new Container(), above: new Container() });
    // A new setting is behind the old one, except for its sky.
    for (const n of LAYERS) if (n !== 'lane') this.racks[n].addChildAt(w.views[n], n === 'sky' ? this.racks[n].children.length : 0);
    this.ground.addChildAt(w.lane.below, 0);
    this.front.addChildAt(w.lane.above, 0);
    return w;
  }
  private static reveal(w: World, visible: boolean): void {
    for (const v of w.own) v.visible = visible;
  }

  // ------------------------------------------------------------------------------------------------------- from act to act

  /** Which setting it is. */
  get setting(): Setting {
    return this.world.setting;
  }
  /** Have a setting painted, a few milliseconds in every frame, while everything else goes on. */
  prepare(to: Setting): void {
    if (this.next || this.world.setting === to) return;
    const { patient } = printShop;
    printShop.patient = true;
    try {
      this.next = this.build(to);
    } finally {
      printShop.patient = patient;
    }
    SceneView.reveal(this.next, false);
    this.uploads.push(...this.next.sources.flatMap(strips));
  }
  /** `cross` would start without a pause. */
  get prepared(): boolean {
    return this.next !== null && this.uploads.length === 0;
  }
  /**
   * Leave the stop and drive into another setting: 4 s, by itself. The bus follows `trip` and `distance` as on every ride; those who
   * wait at the next stop stand at `stopX(place + 1)`. Ends at that stop, with `crossing` = null; then tell `update` the new place.
   */
  cross(to: Setting): void {
    if (this.crossing !== null || this.world.setting === to) return;
    if (this.next && this.next.setting !== to) this.drop();
    this.prepare(to);
    this.finish();
    this.crossing = 0;
    this.arrival = this.place + 1;
    SceneView.reveal(this.next!, true);
  }
  /** Be in another setting at once: a game was loaded, or a test wants it. */
  show(to: Setting): void {
    this.crossing = this.stale = null;
    if (this.next && this.next.setting !== to) this.drop();
    if (this.world.setting === to) return;
    this.prepare(to);
    this.finish();
    this.settle();
  }
  /** Now, whatever it takes. */
  private finish(): void {
    while (!printShop.work(1000));
    while (this.uploads.length > 0) this.uploads.shift()!();
  }
  private drop(): void {
    // Orders that are still in the shop paint on a canvas that nobody will see.
    this.next?.destroy();
    this.next = null;
    this.uploads.length = 0;
  }
  private settle(): void {
    this.world.destroy();
    this.world = this.next!;
    this.next = null;
    this.uploads.length = 0;
    SceneView.reveal(this.world, true);
  }

  // ------------------------------------------------------------------------------------------------------------- events

  private tell(f: (w: World) => void): void {
    f(this.world);
    if (this.next && this.crossing !== null) f(this.next);
  }
  /** The bus has burst at x. */
  burst(x: number): void {
    this.tell((w) => w.burst(x));
  }
  /** Somebody went in. */
  pop(): void {
    this.tell((w) => w.pop());
  }
  honk(): void {
    this.tell((w) => w.honk());
  }
  /** Fares come forward. */
  pay(): void {
    this.tell((w) => w.pay());
  }

  // ------------------------------------------------------------------------------------------------------------- places

  /** Lane units from stop to stop here. */
  get leg(): number {
    return this.world.leg;
  }
  /** Where the lane of stop number `place` is now, seen from where it is at rest. Add it to the x of people who wait there. */
  stopX(place: number): number {
    if (this.crossing === null) return (place - this.place - this.trip.way) * this.leg + (place > this.place ? this.lead : -this.roam);
    const run = this.trip.way * CROSSING;
    return place < this.arrival ? (place - this.arrival + 1) * this.leg - run : CROSSING - run + (place - this.arrival) * this.next!.leg;
  }
  /** The dress of a stop: its name and where things are. */
  stop(place: number): Stop {
    return (this.crossing !== null && place >= this.arrival ? this.next! : this.world).stop(place);
  }
  /** Where the houses of a stop near the bus stand, in the units of their row when the bus is there, and which they are; the row moves `depth` times as fast as the lane. */
  houses(place: number): { id: string; x: number; depth: number } | null {
    const h = this.world.houses(place);
    return h && { ...h, depth: this.world.setting.rowDepth };
  }
  /** Lane units driven since the start: turns the wheels. */
  get distance(): number {
    return this.crossing === null ? this.origin + this.roam + (this.place - this.since + this.trip.way) * this.leg : this.origin + (this.place - this.since) * this.leg + this.trip.way * CROSSING;
  }
  get garage(): GarageSpec {
    return this.world.setting.garage;
  }
  get layers(): readonly SceneLayer[] {
    return LAYERS.map((name) => ({ name, view: this.world.views[name], depth: this.world.depth(name) }));
  }
  /** Draw calls now, without what others added, and memory of the textures with their mipmaps. */
  cost(): { draws: number; textureMB: number; textures: string[]; toPaint: number } {
    const all = [this.world, ...(this.next ? [this.next] : [])];
    const sources = all.flatMap((w) => w.sources);
    const px = sources.reduce((n, s) => n + s.pixelWidth * s.pixelHeight, 0);
    const draws = this.world.draws() + (this.next && this.crossing !== null ? this.next.draws() : 0);
    return { draws, textureMB: Math.round((px * 4 * 4) / 3 / 1048576), textures: sources.map((s) => `${s.pixelWidth}x${s.pixelHeight}`), toPaint: printShop.jobs.length };
  }
  state(): Record<string, unknown> {
    const { world } = this;
    return { setting: world.setting.id, crossing: this.crossing, place: this.place, stop: this.stop(this.place).name, phase: this.trip.phase, speed: this.trip.speed, cat: world.catMode, pigeons: world.resting, ...this.cost() };
  }

  // ------------------------------------------------------------------------------------------------------------- update

  update(dt: number, state: SceneState): void {
    this.time += dt;
    // One step at a time: paint, or bring a strip of a picture to the GPU.
    this.ordered = this.world.fresh() || this.ordered;
    if (this.uploads.length > 0 || this.ordered) {
      if (printShop.jobs.length > 0) printShop.work(this.world.setting === dusk && this.trip.speed > 0 ? HURRY_MS : PAINT_MS);
      else if (this.uploads.length > 0) this.uploads.shift()!();
      else this.ordered = false;
    }
    if (this.crossing !== null) {
      this.crossing += dt / CROSSING_SECONDS;
      if (this.crossing >= 1) this.arrive(state.place);
    }
    if (this.crossing === null) {
      if (this.stale !== null && state.place !== this.stale) this.stale = null;
      const place = this.stale === null ? state.place : this.arrival;
      if (place !== this.place || state.drive <= 0) {
        this.origin += this.roam;
        this.roam = 0;
      }
      this.place = place;
      if (state.cruise) this.roam += (this.leg * TOP_SPEED * dt) / (LEG * TRIP_SECONDS);
      this.lead = ((state.lead ?? 0) * this.leg * TOP_SPEED) / LEG;
      this.trip = trip(this.stale === null ? state.drive : 0);
    } else this.trip = trip(this.crossing);

    const { speed, way } = this.trip;
    const m: Moment = {
      time: this.time, place: this.place, way, speed, run: this.distance, breath: state.breath, strain: state.strain, gloom: state.gloom ?? 0,
      clear: state.clear ?? false, tail: state.tail ?? 0, eye: state.lookAt ?? { x: 620, y: 560 }, shadows: state.shadows ?? [], camera: this.camera, box: this.app.visible, roam: this.roam, lead: this.crossing === null ? this.lead : 0, city: state.city ?? null,
    };
    if (this.crossing === null) {
      this.world.update(dt, m);
      this.garageMount.x = this.stopX(this.place + (way > 0.42 ? 1 : 0));
      return;
    }
    this.open(dt, m, this.crossing);
  }

  private arrive(told: number): void {
    this.origin = this.origin + (this.place - this.since) * this.leg + CROSSING;
    this.since = this.arrival;
    this.stale = told === this.arrival ? null : told;
    this.crossing = null;
    this.settle();
  }

  /**
   * The road leaves the houses. The last of them passes by like a curtain; what stood behind them sinks, the sea comes up in its place
   * as in a paper theatre, and a new sky opens like a fan with a new sun in its middle.
   */
  private open(dt: number, m: Moment, t: number): void {
    const { world, next } = this;
    const run = this.trip.way * CROSSING;
    // Two stretches of houses are left, the second of them cut short where a wall ends.
    const depth = world.setting.rowDepth;
    const end = world.rowEnd(0) + Math.min(2268, world.leg * depth * 0.62);
    world.aim(this.camera);
    const edge = World.corner(world.views.row, depth, end, run);
    const { x: left, width } = this.app.visible;
    // 0 when the corner comes in on the right, 1 when it is out on the left.
    const seen = Math.max(0, Math.min(1, (left + width - edge) / width));
    const since = (a: number, b: number): number => Math.max(0, Math.min(1, (t - a) / (b - a)));
    const down = since(0.27, 0.42);
    const up = since(0.35, 0.57);
    const part = (side: Part['side'], o: Partial<Part>): Part => ({ edge, side, open: 1, sunk: 0, low: 0, stop: side === 'leaves' ? this.place : this.arrival, ...o });
    world.update(dt, { ...m, way: run / world.leg, part: part('leaves', { low: 760 * down * down, rows: { last: this.place + 1, end } }) });
    next!.update(dt, {
      ...m, place: this.arrival - 1, way: 1 - (CROSSING - run) / next!.leg,
      part: part('comes', { open: since(0.33, 0.66), sunk: 560 * (1 - back(since(0.36, 0.7))), low: 420 * (1 - back(up)) }),
    });
    next!.welcome(since(0.4, 0.98));
    for (const n of ['far', 'town', 'row'] as const) world.views[n].visible = seen < 1 && (n === 'row' || down < 1);
    next!.views.row.visible = seen > 0;
    next!.views.far.visible = up > 0;
    this.garageMount.x = this.stopX(edge < 960 ? this.arrival : this.place);
  }

  destroy(): void {
    this.drop();
    this.world.destroy();
    this.view.destroy({ children: true });
  }
}

/** Goes a little too far and comes back. */
const back = (t: number): number => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2;
