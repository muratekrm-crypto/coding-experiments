import { Container, Texture, type Renderer } from 'pixi.js';
import type { GameApp } from '../../engine/app.ts';
import { Rng } from '../../engine/rng.ts';
import { InkBatch, PicAtlas, printShop } from '../ink.ts';
import { PAPER, SUNFLOWER, TURQUOISE } from '../palette.ts';
import { PeopleView, type PersonDraw } from '../people.ts';
import { LANE, ROW_Y, wrapPin } from '../street/backdrop.ts';
import { Cat, drawLaundry, drawSteam, Pigeons } from '../street/life.ts';
import { dressOf, trip, type Trip } from '../street/trip.ts';
import type { AtlasPlan, Rect } from '../street/types.ts';
import { dice } from './bean.ts';
import type { ClothFloor } from './floor.ts';
import { fold, FOLD_SECONDS, type FoldPose, LANDS, NO_FOLD, parcelWay, POP } from './fold.ts';
import { kindOf, PARCEL, Pile } from './pile.ts';
import type { Plane } from './plane.ts';
import { Body, tumble } from './react.ts';
import { type Air, type Halt, type Here, LAYERS, type LayerName, type Life, type Pics, type Realm, type Thing } from './types.ts';

/** What the world inside needs to know, every frame. The first half is the same as for the street outside. */
export interface InteriorState {
  /** Stops of the bus in here, as in `SceneState`: place + 1 and drive = 0 in the same frame. */
  place: number;
  /** 0 … 1, evenly over TRIP_SECONDS. */
  drive: number;
  /** Phase of the breath in here, 0..1: 0 = lungs empty. */
  breath: number;
  strain: number;
  clear?: boolean;
  lookAt?: { x: number; y: number } | null;
  tail?: number;
  shadows?: readonly { x: number; y: number; rx: number; ry: number }[];
  /** The bus around us: its breath, how full it is, and its own ride. */
  outerBreath?: number;
  outerStrain?: number;
  outerPlace?: number;
  outerDrive?: number;
  /** Loads folded so far. Raise it when you call `fold`: a parcel that is still in the air is not drawn on the pile. */
  stack?: number;
}

export interface InteriorOpts {
  seed?: number;
  /** Scale of all textures. */
  detail?: number;
  /** Paint by and by: call `work` in every frame until `ready`. */
  patient?: boolean;
}

/** The body of the bus that is folded, in lane units, without the cab. */
export interface FoldBox {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  /** The foot about which the bus is squeezed: use the same one for `folding.sx` and `sy`. Default: the middle of the box, on the lane. */
  pivot?: number;
}

const HOME = { x: 960, y: 540 };
/**
 * Where the camera of the game stands at each zoom: the cab is always at the right edge, and the bus grows to the left. The layers behind
 * turn about a point above those who wait, so that window, houses and pile stand where they stood, however long the bus is.
 */
const homeX = (zoom: number): number => 1330 - (920 - 565 * zoom) / zoom;
const STILL = 330;
/** The left end of a bus as it is at the beginning, in lane units. */
const TAIL = 522;
const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/**
 * A world inside the bus. Made like `SceneView`, and used like it:
 *
 *   const inside = new InteriorView(app, plush);          // or pocket, or speck
 *   app.scene.addChild(inside.view);
 *   inside.actors.addChild(queue.view, bus.back, …);      // lane units; people and wheels stand on LANE
 *   inside.update(dt, { place, drive, breath, strain, outerBreath, outerStrain, outerPlace, outerDrive, stack });
 *   inside.burst(x); inside.fold(box); inside.sigh(); inside.shock(0.5);
 *
 * Write `camera` before `update`; all layers follow by their depth. While `folding.phase` is not 'none', scale the bus by it.
 */
export class InteriorView {
  readonly view: Container;
  readonly actors = new Container({ label: 'actors inside' });
  readonly camera = { x: 960, y: 540, zoom: 1 };
  trip: Trip = trip(0);
  /** How the bus is to be squeezed at this moment. Live. */
  folding: FoldPose = NO_FOLD;
  /** The parcel has come down on the pile. */
  onStacked: (() => void) | null = null;

  private readonly layers_: Record<LayerName, Container>;
  private readonly body = new Body();
  private readonly pile: Pile;
  private readonly lining: Plane<string>;
  private readonly floor: ClothFloor | null;
  private readonly life: Life;
  private readonly cat: Cat;
  private readonly pigeons: Pigeons;
  private readonly people: PeopleView;
  private readonly batches: Record<'outside' | 'far' | 'town' | 'row' | 'rails' | 'things' | 'near' | 'passing', InkBatch>;
  private readonly textures: Texture[] = [];
  private readonly uploads: Texture['source'][] = [];
  private readonly cityPics: Pics;
  private readonly pics: Pics;
  private readonly rng: Rng;
  private readonly tails = new Map<number, number>();
  private time = 0;
  private place = 0;
  private lifeAt = NaN;
  private left = false;
  private foldFor = -1;
  private foldBox: Required<FoldBox> = { x0: 520, y0: 130, x1: 1330, y1: 820, pivot: 925 };
  private flying = 0;
  /** Where the parcel is, in lane units: everybody looks. */
  private parcelAt: { x: number; y: number } | null = null;
  private roof = { x: 306, y: 620 };
  private stack = 0;
  private tail = 0;
  private box!: Rect;

  constructor(
    private readonly app: GameApp,
    readonly realm: Realm,
    opts: InteriorOpts = {},
  ) {
    const rng = (this.rng = new Rng(opts.seed ?? 5));
    const detail = opts.detail ?? 1;
    const was = printShop.patient;
    printShop.patient = opts.patient ?? false;
    let city: { texture: Texture; pics: Pics };
    let street: { texture: Texture; pics: Pics };
    try {
      city = this.print(realm.city, detail);
      street = this.print(realm.street, detail);
    } finally {
      printShop.patient = was;
    }
    if (opts.patient) this.uploads.push(...this.textures.map((t) => t.source));
    this.cityPics = city.pics;
    this.pics = street.pics;
    this.lining = realm.lining();
    this.floor = realm.floor();
    this.life = realm.life(rng.fork('life'), this.lining);
    this.pile = new Pile(realm.pile);
    this.cat = new Cat(rng.fork('cat'), realm.coat);
    this.pigeons = new Pigeons(rng.fork('pigeons'));
    this.people = new PeopleView({ max: realm.folk, boil: 0.6 });
    const batch = (from: { texture: Texture }, label: string, boil: number): InkBatch => {
      const b = new InkBatch(from.texture.source, `${realm.id} ${label}`);
      b.boil = boil;
      return b;
    };
    const b = (this.batches = {
      outside: batch(city, 'outside', 0), far: batch(city, 'far', 0), town: batch(city, 'town', 0), row: batch(street, 'row', 0.35), rails: batch(street, 'rails', 0.35),
      things: batch(street, 'things', 0.8), near: batch(street, 'near', 1), passing: batch(street, 'passing', 0),
    });
    const box = (name: LayerName, ...children: Container[]): Container => new Container({ label: `${realm.id} ${name}`, children });
    this.layers_ = {
      outside: box('outside', b.outside.view), lining: box('lining', this.lining.view), far: box('far', b.far.view), town: box('town', b.town.view),
      row: box('row', b.row.view, this.people.view, b.rails.view),
      lane: box('lane', ...(this.floor ? [this.floor.view] : []), b.things.view, this.actors, b.near.view), passing: box('passing', b.passing.view),
    };
    this.view = new Container({ label: `inside: ${realm.id}`, children: LAYERS.map((n) => this.layers_[n]) });
    this.view.visible = !opts.patient;
  }

  private print(plan: AtlasPlan, detail: number): { texture: Texture; pics: Pics } {
    const at = new PicAtlas<string>();
    plan.paint(at);
    const texture = Texture.from(at.print(Math.ceil((plan.width * detail) / 64) * 64, plan.scale * detail));
    texture.source.autoGenerateMipmaps = true;
    this.textures.push(texture);
    return { texture, pics: at.pics };
  }

  // ----------------------------------------------------------------------------------------------------- painting ahead

  /** Paint for about `ms`, or bring one finished picture to the GPU. True = the world can be shown. */
  work(ms = 3): boolean {
    if (this.uploads.length === 0) return true;
    if (printShop.jobs.length > 0) printShop.work(ms);
    else (this.app.renderer as Renderer & { texture: { initSource(s: unknown): void } }).texture.initSource(this.uploads.shift()!);
    if (this.uploads.length === 0) this.view.visible = true;
    return this.uploads.length === 0;
  }
  get ready(): boolean {
    return this.uploads.length === 0;
  }

  // ------------------------------------------------------------------------------------------------------------- events

  /** The bus in here has burst at x: everything flies up, turns over and comes down again. */
  burst(x: number): void {
    this.body.burst(x);
    this.life.burst(x);
    this.cat.flee();
    this.pigeons.scatter(x);
  }
  /** Something has shaken the bus around us, 0..1. */
  shock(k: number): void {
    this.body.shock(k);
    if (k > 0.3) this.pigeons.scatter(960);
    this.cat.notice(k);
  }
  /** The lining rises and everybody has more room. `fold` does it by itself. */
  sigh(): void {
    this.body.sigh();
    this.life.sigh();
    this.cat.notice(0.4);
  }
  pop(): void {
    this.body.shock(0.12);
    this.life.pop();
    this.cat.notice(0.5);
    this.pigeons.startle(0.35);
  }
  honk(): void {
    this.body.shock(0.18);
    this.life.honk();
    this.cat.notice(1);
    this.pigeons.scatter(960);
  }
  pay(): void {
    this.life.pay();
    this.cat.notice(0.4);
    this.pigeons.startle(0.2);
  }
  /** Squeeze, lace and roll the load of the bus into a parcel, FOLD_SECONDS long. It may ride meanwhile. */
  fold(box?: FoldBox): void {
    if (this.foldFor >= 0) this.stacked();
    if (box) this.foldBox = { pivot: (box.x0 + box.x1) / 2, ...box };
    this.foldFor = 0;
    this.flying = 1;
  }
  private stacked(): void {
    this.flying = 0;
    this.pile.land();
    this.onStacked?.();
  }

  // ------------------------------------------------------------------------------------------------------------- places

  get leg(): number {
    return this.realm.leg;
  }
  stopX(place: number): number {
    return (place - this.place - this.trip.way) * this.leg;
  }
  stop(place: number): Halt {
    return this.realm.stops[dressOf(place, this.realm.stops.length)]!;
  }
  get distance(): number {
    return (this.place + this.trip.way) * this.leg;
  }
  depth(name: LayerName): number {
    return name === 'lane' ? 1 : name === 'row' ? this.realm.rowDepth : this.realm.depths[name];
  }
  get layers(): readonly { name: LayerName; view: Container; depth: number }[] {
    return LAYERS.map((name) => ({ name, view: this.layers_[name], depth: this.depth(name) }));
  }
  cost(): { draws: number; textureMB: number; textures: string[] } {
    const px = this.textures.reduce((n, t) => n + t.source.pixelWidth * t.source.pixelHeight, 0);
    const views = [this.lining.view, this.floor?.view, this.people.view, ...Object.values(this.batches).map((b) => b.view)];
    return { draws: views.filter((v) => v?.visible).length, textureMB: Math.round((px * 4 * 4) / 3 / 1048576), textures: this.textures.map((t) => `${t.source.pixelWidth}x${t.source.pixelHeight}`) };
  }
  state(): Record<string, unknown> {
    return { realm: this.realm.id, place: this.place, stop: this.stop(this.place).name, phase: this.trip.phase, fold: this.folding.phase, foldT: this.folding.t, stack: this.stack, flying: this.flying, press: this.body.press, ...this.cost() };
  }

  // ------------------------------------------------------------------------------------------------------------- update

  /** Every layer keeps its foot on the line of the houses. What is far away comes nearer when the bus is squeezed. */
  private aim(lungs: number): void {
    const { x, y, zoom } = this.camera;
    const foot = HOME.y + (ROW_Y - y) * zoom;
    const home = homeX(zoom);
    for (const name of LAYERS) {
      const depth = this.depth(name);
      let z = 1 + (zoom - 1) * Math.min(1.2, 0.3 + 0.7 * depth);
      if (depth < 0.6) z *= 1 + (0.034 * (0.5 - lungs) + 0.075 * this.body.press + 0.012 * this.body.creak - 0.012 * this.body.rise.value) * (1 - depth);
      const v = this.layers_[name];
      v.scale.set(z);
      if (depth < 1) v.position.set(STILL * (1 - z) - (x - home) * depth * z, foot - ROW_Y * z);
      else v.position.set(HOME.x - (HOME.x + (x - HOME.x) * depth) * z, foot - ROW_Y * z);
    }
  }
  private span(name: LayerName): Rect {
    const l = this.layers_[name];
    const v = this.box;
    const z = l.scale.x;
    return { x: (v.x - l.x) / z, y: (v.y - l.y) / z, width: v.width / z, height: v.height / z };
  }
  private *reach(depth: number, seen: Rect): Generator<{ place: number; ox: number }> {
    const { way } = this.trip;
    const long = this.leg * depth;
    const from = Math.floor(way + (seen.x - 2600) / long);
    const to = Math.ceil(way + (seen.x + seen.width + 1400) / long);
    for (let k = from; k <= to; k++) yield { place: this.place + k, ox: (k - way) * long };
  }
  private tailOf(place: number): number {
    let t = this.tails.get(place);
    if (t === undefined) this.tails.set(place, (t = this.tail));
    return t;
  }

  update(dt: number, s: InteriorState): void {
    if (!this.ready) return;
    this.time += dt;
    this.box = this.app.visible;
    this.place = s.place;
    this.trip = trip(s.drive);
    this.tail = s.tail ?? 0;
    this.stack = s.stack ?? 0;
    const { body, time: t } = this;
    const { speed, way } = this.trip;
    const outer = trip(s.outerDrive ?? 0);
    const lungsOf = (phase: number): number => 0.5 - 0.5 * Math.cos(phase * Math.PI * 2);
    body.step(dt, { press: clamp01(s.outerStrain ?? 0), outer: outer.speed, inner: speed, dice: () => this.rng.next() });
    this.stepFold(dt);
    const run = this.distance;
    const lane = this.parcelAt ?? s.lookAt ?? { x: 620, y: 560 };
    const air: Air = {
      dt, time: t, lungs: lungsOf(s.breath), outerLungs: lungsOf(s.outerBreath ?? 0), strain: s.strain, body, speed, run, outerSpeed: outer.speed,
      outerRun: ((s.outerPlace ?? 0) + outer.way) * 5040, eye: lane, stack: this.stack, clear: s.clear || this.foldFor >= 0,
    };
    for (const k of this.tails.keys()) if (k < s.place - 1 || k > s.place + 1) this.tails.delete(k);
    this.aim(air.outerLungs);
    this.life.update(air);

    const pin = this.layers_.lane;
    const town = this.layers_.town;
    this.pile.step(dt, speed, (pin.x + (TAIL - this.tail) * pin.scale.x - 118 - town.x) / town.scale.x);

    // -- who lives where: changes while both stops are out of sight
    const nearest = s.place + (way > 0.42 ? 1 : 0);
    const home = this.stop(nearest);
    if (nearest !== this.lifeAt) {
      this.lifeAt = nearest;
      this.cat.settle({ x: home.cat.x - this.tailOf(nearest), y: home.cat.y });
      if (home.pigeons) this.pigeons.settle(home.pigeons);
      this.life.settle(home, nearest);
      this.left = false;
    }
    if (nearest === s.place && speed > 0.12 && !this.left) {
      this.left = true;
      this.pigeons.scatter(960);
    }

    const l = this.layers_.lane;
    const look = { x: l.x + lane.x * l.scale.x, y: l.y + lane.y * l.scale.y };
    const here = (name: LayerName, pics: Pics): Here => {
      const v = this.layers_[name];
      const seen = this.span(name);
      const fromScreen = (x: number, y: number): { x: number; y: number } => ({ x: (x - v.x) / v.scale.x, y: (y - v.y) / v.scale.y });
      const near = [...this.reach(this.depth(name), seen)].map((k) => ({ stop: this.stop(k.place), place: k.place, x: k.ox }));
      return { ...air, pics, seen, fromScreen, watch: fromScreen(look.x, look.y), near };
    };
    const { batches: b, life, cityPics, pics } = this;
    const d = this.realm.depths;
    const print = (batch: InkBatch, depth: number, draw: () => void): void => {
      batch.begin(...wrapPin(-run * depth, 0));
      draw();
      batch.end(t);
    };
    print(b.outside, d.outside, () => life.outside(b.outside, here('outside', cityPics)));
    life.lining(here('lining', cityPics));
    print(b.far, d.far, () => life.far(b.far, here('far', cityPics)));
    print(b.town, d.town, () => {
      const h = here('town', cityPics);
      life.town(b.town, h);
      this.drawPile(h);
    });
    this.drawRow(dt, here('row', pics));
    this.drawLane(dt, here('lane', pics), s, home, nearest);
    print(b.passing, d.passing, () => life.passing(b.passing, here('passing', pics)));
  }

  // --------------------------------------------------------------------------------------------------------- the houses

  private drawRow(dt: number, h: Here): void {
    const { row, rails } = this.batches;
    const { time: t } = this;
    const wind = -this.body.swing.value * 1.4;
    const pin = wrapPin(-h.run * this.realm.rowDepth, 0);
    row.begin(...pin);
    rails.begin(...pin);
    for (const back of [true, false]) for (const { stop, x } of h.near) for (const i of stop.row) if (!!i.back === back) this.item(i.over ? rails : row, i, x, h, 0.6);
    this.life.row(row, h);
    const { seen } = h;
    for (const { stop, x: ox } of h.near) {
      for (const s of stop.steam ?? []) if (Math.abs(s.x + ox - seen.x - seen.width / 2) < seen.width / 2 + 90) drawSteam(row, this.pics, s, ox, t, wind);
      for (const w of stop.laundry ?? []) if (w.to[0] + ox > seen.x - 80 && w.from[0] + ox < seen.x + seen.width + 80) drawLaundry(row, this.pics, w, ox, t, wind, this.realm.rope);
    }
    row.end(t);
    const list: PersonDraw[] = [];
    this.life.folk(list, h);
    this.people.update(list.slice(0, this.realm.folk), dt);
    this.people.view.visible = list.length > 0;
    this.life.over(rails, h);
    rails.end(t);
  }

  /** Things stand, breathe, slide, lean and fly. `loose` = how much, in this layer. */
  private item(b: InkBatch, i: Thing, ox: number, h: Here, loose: number, dx = 0): void {
    const pic = this.pics[i.pic];
    if (!pic) throw new Error(`Inside: no picture '${i.pic}'`);
    const { body, time } = this;
    const { seen } = h;
    const s = i.s ?? 1;
    let x = i.x + ox + dx;
    const wide = Math.max(-pic.box[0], pic.box[2]) * s;
    if (x + wide < seen.x - 60 || x - wide > seen.x + seen.width + 60) return;
    let y = i.y;
    let rot = 0;
    let sy = s;
    if (i.hang) rot = 0.03 * Math.sin(time * 1.3 + i.x) - body.swing.value * 0.8;
    else if (!i.back) {
      const n = i.x * 0.37 + i.pic.length;
      const own = dice(i.x, 4);
      const t = tumble(body.since, x - body.burstX, n, loose, i.turns ?? 0);
      const soft = i.soft ?? 0;
      x += body.slide.value * loose * (i.waits ? 0.25 : 0.5 + 0.7 * own);
      const lean = -body.swing.value * 0.06 * loose + body.press * 0.045 * Math.sin(n * 2.1) * soft + body.quake * 0.014 * Math.sin(time * 34 + n);
      sy = s * (1 + t.flat + soft * (0.018 * (h.lungs - 0.5) - 0.07 * body.press + 0.05 * body.rise.value) + body.quake * 0.02 * Math.sin(time * 41 + n));
      rot = lean + t.rot;
      y += t.y;
      if (Math.abs(t.rot) > 0.4) {
        // Turns about its middle, not about its feet.
        const m = ((pic.box[1] + pic.box[3]) / 2) * s;
        x += Math.sin(rot) * m;
        y += m - Math.cos(rot) * m;
      }
    }
    if (i.sway) rot += i.sway * Math.sin(time * 1.3 + i.x);
    b.pic(pic, { x, y, rot, sx: i.flip ? -s : s * (2 - sy / s) ** 0.5, sy });
  }

  // ----------------------------------------------------------------------------------------------------------- the lane

  private drawLane(dt: number, h: Here, s: InteriorState, home: Halt, nearest: number): void {
    const { things, near } = this.batches;
    const { time: t } = this;
    const { seen, run, speed } = h;
    const lifeX = (nearest - s.place - this.trip.way) * this.leg;
    const own = { x: seen.x - lifeX, y: seen.y, width: seen.width, height: seen.height };
    this.cat.update(dt, own, { x: h.eye.x - lifeX, y: h.eye.y });
    if (home.pigeons) this.pigeons.update(dt, own);
    // Where the parcel comes down. On the way the roofs run past below it, so the place stays where it was.
    if (this.foldFor < 0) this.roof = { x: 306 - this.tail, y: home.cat.y + 4 };
    const shadows = (s.shadows ?? []).slice(0, 8);
    const back = (i: Thing, place: number): number => (i.waits ? -this.tailOf(place) : 0);
    for (const { stop, place, x: ox } of h.near) for (const i of stop.things) if (i.shade && Math.abs(i.x + ox - seen.x - seen.width / 2) < seen.width / 2 + i.shade) shadows.push({ x: i.x + ox + back(i, place) + 14, y: i.y + 5, rx: i.shade, ry: 13 });
    this.floor?.update(seen, run, speed, h.lungs, shadows);
    things.begin(...wrapPin(-run, 0));
    near.begin();
    this.life.ground(things, h);
    for (const { stop, place, x: ox } of h.near) for (const i of stop.things) this.item(things, i, ox, h, 1, back(i, place));
    this.cat.draw(this.cat.running ? near : things, this.pics, lifeX, t);
    if (home.pigeons) this.pigeons.draw(near, this.pics, lifeX);
    this.life.front(near, h, lifeX);
    if (this.foldFor >= 0) this.drawStraps(near, h);
    things.end(t);
    near.end(t);
  }

  // -------------------------------------------------------------------------------------------------------- the parcel

  private stepFold(dt: number): void {
    if (this.foldFor < 0) return;
    const was = this.foldFor / FOLD_SECONDS;
    this.foldFor += dt;
    const now = this.foldFor / FOLD_SECONDS;
    if (was < POP && now >= POP) {
      this.sigh();
      this.pop();
    }
    if (was < LANDS && now >= LANDS) this.stacked();
    if (now >= LANDS) this.parcelAt = null;
    if (now >= 1) this.foldFor = -1;
    this.folding = now >= 1 ? NO_FOLD : fold(now);
  }

  /** Two straps come down from the roof, are pulled tight three times, and a cord laces them together, like a corset. */
  private drawStraps(b: InkBatch, h: Here): void {
    const f = this.folding;
    const { x0, y0, x1, y1, pivot } = this.foldBox;
    const busX = this.trip.busX;
    const at = (x: number, y: number): [number, number] => {
      const px = (x - pivot) * f.sx;
      const py = (y - LANE) * f.sy;
      return [pivot + busX + px * Math.cos(f.rot) - py * Math.sin(f.rot), LANE + f.hop + px * Math.sin(f.rot) + py * Math.cos(f.rot)];
    };
    const w = x1 - x0;
    const cols = [x0 + w * 0.2, x0 + w * 0.8];
    if (!f.empty) {
      const taut = f.squeeze;
      const side = (k: number, v: number): [number, number] => {
        const [x, y] = at(cols[k]!, lerp(y0 - 14, y1 + 16, v));
        // The load swells out on both sides of a strap.
        return [x + (k ? 1 : -1) * 26 * (1 - taut) * Math.sin(v * Math.PI), y];
      };
      const lace: { a: [number, number]; b: [number, number] }[] = [];
      for (let i = 0; i < 5; i++) {
        const p = clamp01(f.lace - i);
        if (p <= 0) continue;
        const [v0, v1] = [0.1 + i * 0.165, 0.1 + (i + 1) * 0.165];
        for (const k of [0, 1]) {
          const a = side(k, v0);
          const c = side(1 - k, v1);
          const q = clamp01(p * 2 - k);
          if (q > 0) lace.push({ a, b: [lerp(a[0], c[0], q), lerp(a[1], c[1], q)] });
        }
      }
      const thread = (a: [number, number], c: [number, number], wide: number, color: number, line = 0): void => {
        const sag = 34 * (1 - taut);
        const p: number[] = [];
        for (let i = 0; i <= 6; i++) p.push(lerp(a[0], c[0], i / 6), lerp(a[1], c[1], i / 6) + sag * 4 * (i / 6) * (1 - i / 6));
        b.ribbon(p, wide, color, line);
      };
      for (const l of lace) thread(l.a, l.b, 8, SUNFLOWER, 3.4);
      for (const k of [0, 1]) {
        const p: number[] = [];
        const top = side(k, 0);
        const up = h.seen.y - 60;
        const far = clamp01(f.straps * 2);
        p.push(top[0] + (k ? 40 : -40), up);
        p.push(lerp(top[0] + (k ? 40 : -40), top[0], far), lerp(up, top[1], far));
        const down = clamp01(f.straps * 2 - 1);
        for (let i = 1; i <= 10; i++) p.push(...side(k, (i / 10) * down));
        b.ribbon(p, 19, TURQUOISE, 6, 0.16, 0.3);
        b.ribbon(p, 3, PAPER);
        if (down > 0) for (let i = 0; i <= 5; i++) {
          const v = 0.1 + i * 0.165;
          if (v < down) b.disc(...side(k, v), 9, SUNFLOWER, 4);
        }
      }
      return;
    }
    // Out it comes, in a cloud.
    const p = (f.t - POP) / 0.13;
    if (p < 1) {
      const [cx, cy] = at((x0 + x1) / 2, y0 + 60);
      const puff = this.pics.puff0;
      if (puff) for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2 + 0.4;
        const r = (60 + 250 * Math.sqrt(p)) * (0.8 + 0.3 * dice(i, 11));
        b.pic(this.pics[`puff${i % 2}`]!, { x: cx + Math.cos(a) * r * 1.25, y: cy + Math.sin(a) * r * 0.7, rot: a + p, sx: (1.5 + 1.6 * dice(i, 12)) * Math.sin(Math.min(1, p * 1.2 + 0.25) * Math.PI) });
      }
      // The straps fly up again.
      for (const k of [0, 1]) {
        const x = cols[k]! + busX;
        const y = lerp(y0, h.seen.y - 260, p * p);
        b.ribbon([x, h.seen.y - 60, x + 30 * Math.sin(p * 9), y * 0.6 + h.seen.y * 0.4, x - 40 * Math.sin(p * 7), y], 19, TURQUOISE, 6);
      }
    }
    if (f.t < LANDS && parcelWay(f.t) < 2.5) this.drawParcel(b, 'lane');
  }

  private drawPile(h: Here): void {
    this.pile.draw(this.batches.town, h, Math.max(0, this.stack - this.flying));
    if (this.foldFor >= 0 && this.folding.empty && this.folding.t < LANDS && parcelWay(this.folding.t) >= 2.5) this.drawParcel(this.batches.town, 'town');
  }

  /**
   * The one that is on its way: up out of the bus, down on the roof of the stop, along it like a barrel, and with a hop behind it on
   * the pile. All in screen space, because it changes the layer on the way.
   */
  private drawParcel(b: InkBatch, name: 'lane' | 'town'): void {
    const f = this.folding;
    const way = parcelWay(f.t);
    const n = Math.max(1, this.stack);
    const lane = this.layers_.lane;
    const town = this.layers_.town;
    const { x0, x1, y0 } = this.foldBox;
    const s = this.pile.size(n);
    const screen = (l: Container, x: number, y: number): [number, number] => [l.x + x * l.scale.x, l.y + y * l.scale.y];
    const k = lane.scale.x;
    const BIG = 1.5;
    const half = (PARCEL.h / 2) * BIG;
    const from = screen(lane, (x0 + x1) / 2 + this.trip.busX, y0 + 130);
    const left = screen(lane, this.roof.x - 210, this.roof.y - half);
    const right = screen(lane, this.roof.x + 60, this.roof.y - half);
    const goal = this.pile.spot(n - 1, n);
    const end = screen(town, goal.x, goal.y - (PARCEL.h / 2) * s);
    let p: [number, number];
    let size: number;
    let rot: number;
    if (way < 1) {
      p = [lerp(from[0], left[0], way), lerp(from[1], left[1], way) - 330 * k * 4 * way * (1 - way)];
      size = lerp(2.7, BIG, way) * k;
      rot = -Math.PI * 4 * way;
    } else if (way < 2) {
      const q = way - 1;
      p = [lerp(left[0], right[0], q), left[1] - 44 * k * Math.abs(Math.cos(q * Math.PI * 1.5)) * Math.sin(Math.min(1, q * 6) * Math.PI * 0.5) * (1 - q)];
      size = BIG * k;
      rot = Math.PI * 2 * q;
    } else {
      const q = way - 2;
      const e = q * q * (3 - 2 * q);
      p = [lerp(right[0], end[0], e), lerp(right[1], end[1], q) - 190 * k * 4 * q * (1 - q)];
      size = lerp(BIG * k, s * town.scale.x, e);
      rot = Math.PI * 2 * e;
    }
    this.parcelAt = { x: (p[0] - lane.x) / k, y: (p[1] - lane.y) / k };
    const l = name === 'lane' ? lane : town;
    const z = size / l.scale.x;
    const m = -PARCEL.h * 0.5 * z;
    const [x, y] = [(p[0] - l.x) / l.scale.x, (p[1] - l.y) / l.scale.y];
    b.pic((name === 'lane' ? this.pics : this.cityPics)[`parcel${kindOf(n - 1)}`]!, { x: x + Math.sin(rot) * m, y: y - Math.cos(rot) * m, rot, sx: z });
  }

  destroy(): void {
    for (const b of Object.values(this.batches)) b.destroy();
    this.lining.destroy();
    this.floor?.destroy();
    this.people.destroy();
    this.view.destroy({ children: true });
    for (const t of this.textures) t.destroy(true);
  }
}
