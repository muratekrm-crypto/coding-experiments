import { Container, Texture } from 'pixi.js';
import { Rng } from '../../engine/rng.ts';
import type { BeanPose } from '../../squeeze/types.ts';
import { InkBatch, PicAtlas } from '../ink.ts';
import { PeopleView, restRing, type Mood, type PersonDraw } from '../people.ts';
import { GroundPlane, ROW_Y, SkyPlane, wrap, wrapPin } from './backdrop.ts';
import { Cat, drawLaundry, drawSteam, Pigeons, type Pics } from './life.ts';
import { dressOf, LEG } from './trip.ts';
import type { CityLight } from './dusk/light.ts';
import type { AtlasPlan, Belt, Extra, GarageSpec, Item, Rect, Setting, Stop, Surroundings } from './types.ts';

const HOME = { x: 960, y: 540 };
export const LAYERS = ['sky', 'far', 'town', 'row', 'lane', 'passing'] as const;
export type LayerName = (typeof LAYERS)[number];

/** One frame, as the street tells it to its settings. */
export interface Moment {
  time: number;
  /** The stop behind, and the part of the way done. While one act changes to the next, `way` may be far from 0..1. */
  place: number;
  way: number;
  speed: number;
  /** Lane units since the start of the game: only for patterns that repeat. */
  run: number;
  breath: number;
  strain: number;
  gloom: number;
  clear: boolean;
  tail: number;
  eye: { x: number; y: number };
  shadows: readonly { x: number; y: number; rx: number; ry: number }[];
  camera: { x: number; y: number; zoom: number };
  /** Lane units driven since the last stop without coming nearer to the next. */
  roam?: number;
  /** And by which the next stop is further away than `way` says. */
  lead?: number;
  city?: CityLight | null;
  box: Rect;
  /** Only while acts change. */
  part?: Part;
}

/** What a setting shows of itself while the next one opens, or while it opens itself. */
export interface Part {
  /** The corner of the last house, on the screen: one setting ends there and the other begins. */
  edge: number;
  side: 'leaves' | 'comes';
  /** How far the sky has opened, and how far the sun, the sea and the town are below their places. */
  open: number;
  sunk: number;
  low: number;
  /** The one stop that has things on its pavement, and the stretches of the row that are left. */
  stop: number;
  rows?: { last: number; end: number };
}

/** A setting on the stage: its pictures on the GPU, and everything that lives in it. `SceneView` has one, or two while acts change. */
export class World {
  readonly views: Record<LayerName, Container>;
  readonly leg: number;
  private readonly sky: SkyPlane;
  private readonly ground: GroundPlane;
  private readonly far: InkBatch;
  private readonly town: InkBatch;
  private readonly row: InkBatch;
  private readonly things: InkBatch;
  private readonly near: InkBatch;
  private readonly passing: InkBatch;
  private readonly rails: InkBatch;
  private readonly keepers: PeopleView;
  private readonly cityPics: Pics;
  private readonly pics: Pics;
  private readonly textures: Texture[] = [];
  private readonly cat: Cat;
  private readonly pigeons: Pigeons;
  private readonly extra: Extra | null;
  private readonly faces = new Map<number, { pose: BeanPose & { ray: Float32Array }; draw: PersonDraw }>();
  /** How much further left people wait at each stop: told once, when it comes in sight, so that nothing slides over the pavement. */
  private readonly tails = new Map<number, number>();
  private lifeAt = NaN;
  private flash = 0;
  private quake = 0;
  private gust = 0;
  private mood: Mood = 'calm';
  private moodFor = 0;
  private laugh = false;
  private left = false;
  private now!: Moment;

  constructor(
    readonly setting: Setting,
    seed: number,
    detail: number,
    /** `all` has the pavement (`below`), what others put on it, and what is before that (`above`). */
    readonly lane: { all: Container; below: Container; above: Container },
  ) {
    const set = setting;
    const rng = new Rng(seed);
    this.leg = set.leg ?? LEG;
    this.cat = new Cat(rng.fork('cat'), set.life.coat);
    this.pigeons = new Pigeons(rng.fork('pigeons'));
    this.extra = set.extra?.(rng.fork('extra')) ?? null;
    this.keepers = new PeopleView({ max: set.folk ?? 3, boil: 0.6 });
    const city = this.print(set.city, detail);
    const street = this.print(set.street, detail);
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
    const box = (name: string, ...children: Container[]): Container => new Container({ label: `${set.id} ${name}`, children });
    this.views = {
      sky: box('sky', this.sky.view),
      far: box('far', this.far.view),
      town: box('town', this.town.view),
      row: box('row', this.row.view, ...(this.extra?.views ? [this.extra.views.row] : []), this.keepers.view, this.rails.view),
      lane: lane.all,
      passing: box('passing', this.passing.view),
    };
    lane.below.addChild(this.ground.view, this.things.view);
    lane.above.addChild(this.near.view);
    if (this.extra?.views) {
      lane.below.addChild(this.extra.views.lane);
      lane.above.addChild(this.extra.views.front);
    }
  }

  depth(name: LayerName): number {
    const { setting: s } = this;
    return { sky: 0, far: s.far.depth, town: s.town.depth, row: s.rowDepth, lane: 1, passing: s.passing.depth }[name];
  }
  /** True once after pictures were ordered: somebody has to work off what is in the shop. */
  fresh(): boolean {
    return this.extra?.fresh?.() ?? false;
  }
  /** All pictures, for the GPU. */
  get sources(): Texture['source'][] {
    return this.textures.map((t) => t.source);
  }
  get catMode(): string {
    return this.cat.mode;
  }
  get resting(): number {
    return this.pigeons.resting;
  }

  // ------------------------------------------------------------------------------------------------------------- events

  burst(x: number): void {
    this.flash = 1;
    this.quake = 1;
    this.gust += 1.5;
    this.cat.flee();
    this.pigeons.scatter(x);
    this.feel('shocked', 1.1);
    this.laugh = true;
    this.extra?.burst(x);
  }
  pop(): void {
    this.quake = Math.max(this.quake, 0.14);
    this.gust += 0.12;
    this.cat.notice(0.5);
    this.pigeons.startle(0.35);
    this.extra?.pop();
  }
  honk(): void {
    this.quake = Math.max(this.quake, 0.2);
    this.gust += 0.3;
    this.cat.notice(1);
    this.pigeons.scatter(960);
    this.feel('annoyed', 1.6);
    this.extra?.honk();
  }
  pay(): void {
    this.cat.notice(0.4);
    this.pigeons.startle(0.2);
    this.feel('paying', 1.6);
    this.extra?.pay();
  }
  welcome(t: number): void {
    this.extra?.welcome?.(t);
  }
  private feel(mood: Mood, seconds: number): void {
    this.mood = mood;
    this.moodFor = seconds;
    this.laugh = false;
  }

  // ------------------------------------------------------------------------------------------------------------- places

  stop(place: number): Stop {
    return this.extra?.stop?.(place) ?? this.setting.stops[dressOf(place, this.setting.stops.length)]!;
  }
  /** See `Extra.houses`. */
  houses(place: number): { id: string; x: number } | null {
    return this.extra?.houses?.(place) ?? null;
  }
  private tail(place: number): number {
    let t = this.tails.get(place);
    if (t === undefined) this.tails.set(place, (t = this.now.tail));
    return t;
  }
  /** The right end of the last stretch of houses on the screen. */
  static corner(row: Container, depth: number, end: number, run: number): number {
    return row.x + (end - run * depth) * row.scale.x;
  }
  /** Where stretch number `k` of the row begins, seen from its first stop. */
  rowEnd(k: number): number {
    return (this.setting.rowStart ?? -1200) + (k + 1) * this.leg * this.setting.rowDepth;
  }

  draws(): number {
    return [this.sky, this.ground, this.far, this.town, this.row, this.things, this.near, this.passing, this.rails, this.keepers].filter((v) => v.view.visible).length;
  }

  // ------------------------------------------------------------------------------------------------------------- update

  /** Give the layers their places for the camera. Every layer keeps its foot on the line where the houses meet the street. */
  aim(camera: Moment['camera'], low = 0): void {
    const { x, y, zoom } = camera;
    const foot = HOME.y + (ROW_Y - y) * zoom;
    for (const name of LAYERS) {
      const depth = this.depth(name);
      if (depth === 0) continue;
      const z = 1 + (zoom - 1) * Math.min(1.2, 0.3 + 0.7 * depth);
      const v = this.views[name];
      v.scale.set(z);
      v.position.set(HOME.x - (HOME.x + (x - HOME.x) * depth) * z, foot - ROW_Y * z + (name === 'far' || name === 'town' ? low * z : 0));
    }
  }
  /** What the window shows of a layer, in the layer's units. */
  private span(name: LayerName): Rect {
    const l = this.views[name];
    const v = this.now.box;
    const z = l.scale.x;
    return { x: (v.x - l.x) / z, y: (v.y - l.y) / z, width: v.width / z, height: v.height / z };
  }
  /** The part of it that belongs to this setting. */
  private share(name: LayerName): Rect {
    const r = this.span(name);
    const { part } = this.now;
    if (!part) return r;
    const l = this.views[name];
    const cut = Math.max(r.x, Math.min(r.x + r.width, (part.edge - l.x) / l.scale.x));
    return part.side === 'leaves' ? { ...r, width: cut - r.x } : { ...r, x: cut, width: r.x + r.width - cut };
  }
  /** Stops that a layer may show: number, and how far they are from where they would be at rest. */
  private *reach(depth: number, seen: Rect): Generator<{ place: number; ox: number }> {
    const { place, way } = this.now;
    const long = this.leg * depth;
    const from = Math.floor(way + (seen.x - 2600) / long);
    const to = Math.ceil(way + (seen.x + seen.width + 3900) / long);
    const roam = (this.now.roam ?? 0) * depth;
    const lead = (this.now.lead ?? 0) * depth;
    for (let k = from; k <= to; k++) yield { place: place + k, ox: (k - way) * long + (k > 0 ? lead : -roam) };
  }

  update(dt: number, m: Moment): void {
    this.now = m;
    const { setting: set } = this;
    const { time: t, speed, run, part } = m;
    const fade = (half: number): number => Math.pow(2, -dt / half);
    this.flash *= fade(0.12);
    this.quake *= fade(0.16);
    this.gust = Math.min(2, this.gust) * fade(0.5);
    const wind = this.gust * 0.35 - speed * 0.5;
    const lungs = 0.5 - 0.5 * Math.cos(m.breath * Math.PI * 2);
    for (const k of this.tails.keys()) if (k < m.place - 1 || k > m.place + 1) this.tails.delete(k);

    this.extra?.plan?.(dt, { place: m.place, way: m.way, speed, leg: this.leg, roam: m.roam ?? 0, tail: m.tail, camera: m.camera, side: part?.side, city: m.city });
    const hour = this.extra?.hour ?? 0;
    this.aim(m.camera, part?.low);
    this.sky.update(m.box, t, lungs, m.strain, this.flash, m.gloom, part?.open ?? 1, part?.sunk ?? 0, hour);

    // -- who lives where. Cat, pigeons and shopkeeper change stops while both are out of sight.
    const nearest = part ? part.stop : m.place + (m.way > 0.42 ? 1 : 0);
    const home = this.stop(nearest);
    if (nearest !== this.lifeAt) {
      this.lifeAt = nearest;
      const tail = this.tail(nearest);
      this.cat.settle({ x: home.cat.x - tail, y: home.cat.y });
      this.pigeons.settle(home.pigeons);
      this.extra?.settle(home, tail);
      this.left = false;
    }
    if (nearest === m.place && speed > 0.12 && !this.left) {
      this.left = true;
      this.pigeons.scatter(960);
    }
    const lane = this.span('lane');
    const lifeX = (nearest - m.place - m.way) * this.leg + (nearest > m.place ? (m.lead ?? 0) : -(m.roam ?? 0));
    const own = { x: lane.x - lifeX, y: lane.y, width: lane.width, height: lane.height };
    this.cat.update(dt, own, { x: m.eye.x - lifeX, y: m.eye.y });
    this.pigeons.update(dt, own);
    const round = (name: LayerName, pics: Pics): Surroundings => {
      const l = this.views[name];
      const seen = this.span(name);
      return {
        time: t, wind, speed, run, strain: m.strain, eye: m.eye, pics, seen, fromScreen: (x) => (x - l.x) / l.scale.x,
        near: name === 'row' || (name === 'lane' && this.extra?.lane) ? [...this.reach(this.depth(name), seen)].map((s) => ({ stop: this.stop(s.place), place: s.place, x: s.ox })) : [],
        ...(part && { edge: { x: (part.edge - l.x) / l.scale.x, side: part.side } }),
      };
    };
    this.extra?.update(dt, round('row', this.pics));

    this.belt(this.far, 'far', set.far, run, () => this.extra?.far(this.far, round('far', this.cityPics)));
    this.belt(this.town, 'town', set.town, run, () => this.extra?.town?.(this.town, round('town', this.cityPics)));

    // -- the row of houses, with washing and steam
    {
      const d = set.rowDepth;
      const b = this.row;
      const seen = this.share('row');
      const { rows } = part ?? {};
      const end = rows ? rows.end - (this.now.way * this.leg * d) : Infinity;
      const each = (f: (stop: Stop, ox: number, place: number) => void): void => {
        for (const { place, ox } of this.reach(d, seen)) if (!rows || place <= rows.last) f(this.stop(place), ox, place);
      };
      const put = (to: InkBatch, i: Item, ox: number, shake: number): void => {
        // Nothing sticks out beyond the corner of the last house.
        if (rows && i.x + ox + this.pics[i.pic]!.box[2] * (i.s ?? 1) > end) return;
        this.item(to, this.pics, i, ox, seen, shake);
      };
      b.begin(...wrapPin(-run * d, 0));
      for (const back of [true, false]) each((stop, ox) => {
        for (const i of stop.row) if (!!i.back === back && !i.over) put(b, i, ox, back ? 0 : 0.012);
      });
      if (rows && set.corner) this.item(b, this.pics, { pic: set.corner.pic, x: end - set.corner.half, y: ROW_Y }, 0, seen, 0);
      each((stop, ox, place) => {
        if (place < 0) return;
        if (stop.keeper) put(b, { pic: 'perch', x: stop.keeper.x, y: stop.keeper.y }, ox, 0.012);
        for (const s of stop.steam ?? []) if (s.x + ox < end - 300 && inside(s.x + ox, 90, seen)) drawSteam(b, this.pics, s, ox, t, wind);
        for (const l of stop.laundry ?? []) if (l.to[0] + ox < end && l.to[0] + ox > seen.x - 80 && l.from[0] + ox < seen.x + seen.width + 80) drawLaundry(b, this.pics, l, ox, t, wind, set.life.rope);
      });
      const around = this.extra && !rows ? round('row', this.pics) : null;
      if (around) this.extra!.row(b, around);
      b.end(t);

      const list = this.keep(dt, m, d, seen);
      this.rails.begin(...wrapPin(-run * d, 0));
      for (const who of list) this.item(this.rails, this.pics, { pic: 'rail', x: who.x, y: who.y }, 0, seen, 0.012);
      if (around) this.extra!.veil?.(this.rails, around);
      each((stop, ox) => {
        for (const i of stop.row) if (i.over) put(this.rails, i, ox, 0.008);
      });
      const people = list.map((w) => w.draw);
      if (around) {
        this.extra!.folk(people, around);
        this.extra!.over(this.rails, around);
      }
      this.rails.end(t);
      this.keepers.update(people, dt);
      this.keepers.view.visible = people.length > 0;
    }

    // -- the lane
    const street = this.share('lane');
    const stops = [...this.reach(1, street)].filter((s) => !part || (part.side === 'leaves' ? s.place <= part.stop : s.place >= part.stop));
    const back = (i: Item, place: number): number => (i.waits ? -this.tail(place) : 0);
    const shadows = m.shadows.slice(0, 8);
    for (const { place, ox } of stops) for (const i of this.stop(place).things) {
      const x = i.x + ox + back(i, place);
      if (i.shade && inside(x, i.shade, lane)) shadows.push({ x: x + 14, y: i.y + 5, rx: i.shade, ry: 13 });
    }
    this.ground.update(street, run, speed, shadows, hour);
    this.things.begin(...wrapPin(-run, 0));
    this.near.begin();
    for (const { place, ox } of stops) {
      this.item(this.things, this.pics, set.garage, ox, street, 0.004);
      for (const i of this.stop(place).things) this.item(this.things, this.pics, i, ox + back(i, place), street, 0.03);
      if (inside(set.garage.x - 340 + ox, 200, street)) {
        // The mechanic's foot keeps time with whoever is breathing.
        this.things.pic(this.pics.boots!, { x: set.garage.x - 410 + ox, y: set.garage.y + 2, rot: -0.16 * Math.max(0, Math.sin(m.breath * Math.PI * 4)) });
      }
    }
    this.cat.draw(this.cat.running ? this.near : this.things, this.pics, lifeX, t);
    this.pigeons.draw(this.near, this.pics, lifeX);
    const lanes = round('lane', this.pics);
    this.extra?.front(this.near, lanes, lifeX);
    this.extra?.lane?.(lanes);
    this.things.end(t);
    this.near.end(t);

    // -- in front of everything, half way only
    {
      const d = set.passing.depth;
      const far = this.leg * d;
      let ox = (0.5 - m.way) * far;
      // On a road that goes on and on they come by again and again.
      if (m.roam) ox = wrap(ox - m.roam * d + far / 2, far) - far / 2;
      ox += 960;
      const seen = this.span('passing');
      this.passing.begin(...wrapPin(-run * d, 0));
      if (speed > 0 && !m.clear && !part) {
        // Always as large as life and rooted below the window, however far the camera has gone back.
        const u = 1 / this.views.passing.scale.x;
        const tall = Math.max(1, m.box.height / 1080);
        for (const i of set.passing.items) this.item(this.passing, this.pics, { ...i, y: seen.y + seen.height + (i.y - 1080) * u, s: (i.s ?? 1) * u * tall }, ox, seen, 0);
      }
      this.passing.end(t);
    }
  }

  private item(b: InkBatch, pics: Pics, i: Item | GarageSpec, ox: number, seen: Rect, shake: number): void {
    const pic = pics[i.pic];
    if (!pic) throw new Error(`Street: no picture '${i.pic}'`);
    const s = ('s' in i && i.s) || 1;
    const x = i.x + ox;
    const reach = Math.max(-pic.box[0], pic.box[2]) * s;
    if (x + reach < seen.x || x - reach > seen.x + seen.width) return;
    const { time } = this.now;
    const q = this.quake * shake;
    let rot = q * Math.sin(time * 34 + i.x) + (('sway' in i && i.sway) || 0) * Math.sin(time * 1.3 + i.x);
    let y = i.y;
    if ('bob' in i && i.bob) {
      // A bang goes through the water, too, and takes its time.
      const swell = i.bob * (1 + this.gust);
      y += swell * Math.sin(time * 1.5 + i.x);
      rot += swell * 0.003 * Math.sin(time * 1.1 + i.x * 2);
    }
    b.pic(pic, { x, y, rot, sx: 'flip' in i && i.flip ? -s : s, sy: s * (1 + q * 2 * Math.sin(time * 41 + i.x * 2)) });
  }

  private belt(b: InkBatch, name: 'far' | 'town', belt: Belt, run: number, more?: () => void): void {
    const seen = this.span(name);
    const { period } = belt;
    const { time } = this.now;
    const shift = wrap(run * belt.depth, period);
    b.begin(...wrapPin(-run * belt.depth, 0));
    const each = (i: Item, dx: number): void => {
      const reach = Math.max(-this.cityPics[i.pic]!.box[0], this.cityPics[i.pic]!.box[2]) * (i.s ?? 1);
      // The first copy that can be seen from the left, and on to the right edge.
      let x = i.x - wrap(shift + dx, period);
      x += Math.ceil((seen.x - reach - x) / period) * period;
      for (; x - reach < seen.x + seen.width; x += period) this.item(b, this.cityPics, i, x - i.x, seen, 0.004);
    };
    for (const i of belt.drift ?? []) each(i, time * i.speed);
    for (const i of belt.items) each(i, 0);
    more?.();
    b.end(time);
  }

  /** The shopkeepers on their balconies: where, and how they feel about it. */
  private keep(dt: number, m: Moment, depth: number, seen: Rect): { x: number; y: number; draw: PersonDraw }[] {
    if (this.moodFor > 0) {
      this.moodFor -= dt;
      if (this.moodFor <= 0) {
        // First the shock, then the best thing that has happened in this street all week.
        if (this.laugh) this.feel('paying', 2.4);
        else this.mood = 'calm';
      }
    }
    const out: { x: number; y: number; draw: PersonDraw }[] = [];
    for (let k = 0; k <= 1; k++) {
      const place = m.place + k;
      const who = this.stop(place).keeper;
      if (!who || (m.part && !m.part.rows && place !== m.part.stop)) continue;
      const x = who.x + (k - m.way) * this.leg * depth;
      if (m.part?.rows && x + 90 > m.part.rows.end - m.way * this.leg * depth) continue;
      if (!inside(x, 120, seen)) continue;
      const id = dressOf(place, this.setting.stops.length) + 1;
      let f = this.faces.get(id);
      if (!f) {
        const ray = restRing(who.look, who.size);
        const pose = { id, x: 0, y: who.y - ray[ray.length / 4]! - who.size * 0.68, vx: 0, vy: 0, tilt: 0, rest: who.size, ray, squeeze: 0, wall: 0 };
        this.faces.set(id, (f = { pose, draw: { pose, look: who.look, mood: 'calm', crowd: false, arms: 'hips' } }));
      }
      f.pose.x = x;
      f.pose.tilt = 0.03 * Math.sin(m.time * 0.8 + id);
      f.draw.mood = this.mood !== 'calm' ? this.mood : m.strain > 0.82 ? 'shocked' : 'calm';
      f.draw.arms = this.mood === 'shocked' ? 'flail' : 'hips';
      f.draw.lookAt = m.eye;
      out.push({ x, y: who.y, draw: f.draw });
    }
    return out;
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

  /** Everything that is only of this setting. */
  get own(): Container[] {
    const { sky, far, town, row, passing } = this.views;
    return [sky, far, town, row, passing, this.lane.below, this.lane.above];
  }

  /** Off the stage, and its pictures off the GPU. */
  destroy(): void {
    for (const b of [this.far, this.town, this.row, this.things, this.near, this.passing, this.rails]) b.destroy();
    this.sky.destroy();
    this.ground.destroy();
    this.keepers.destroy();
    this.extra?.destroy?.();
    for (const v of this.own) v.destroy({ children: true });
    for (const t of this.textures) t.destroy(true);
  }
}

const batch = (texture: Texture, label: string, boil: number): InkBatch => {
  const b = new InkBatch(texture.source, label);
  b.boil = boil;
  return b;
};
const inside = (x: number, reach: number, r: Rect): boolean => x + reach > r.x && x - reach < r.x + r.width;
