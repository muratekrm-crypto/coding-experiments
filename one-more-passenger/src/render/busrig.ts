import { Container } from 'pixi.js';
import { approach, Spring } from '../engine/spring.ts';
import { INSIDE, LOOSE, OUTSIDE, type Bean, type Container as Shell, type Corner, type SqueezeWorld } from '../squeeze/index.ts';
import { BusView, type BusPose, type BusState } from './bus.ts';
import { FRONT, type Bunch } from './bunch.ts';
import type { Body, Gang } from './gang.ts';
import { settle } from './busrig-row.ts';
import { InkBatch } from './ink.ts';
import { PeopleView, type Arms, type Look, type Mood, type PersonDraw } from './people.ts';

/** Somebody for the rig to draw. Where they stand, and with that how, it finds out by itself. */
export interface Rider {
  readonly bean: Bean;
  readonly look: Look;
  mood: Mood;
  lookAt?: { x: number; y: number } | null;
  arms?: Arms;
  /** Not one, but several, in one body. */
  gang?: Gang | null;
  /** They stand for many, who are tied on behind them: in the buses inside the bus. */
  bunch?: Bunch | null;
  /** So much smaller than their body they are drawn: on the way from the door into the crowd. Default 1. */
  small?: number;
  /** Has found a place outside: among the luggage on the roof, or on the step along the skirt. Rocks with the bus. */
  perch?: { place: 'roof' | 'step' } | null;
}

/** What the bus shows in this frame. */
export interface RigFrame {
  strain: number;
  state: BusState;
  since?: number;
  plate: string;
  patches?: number;
  /** Units driven: turns the wheels. */
  distance?: number;
  lookAt?: { x: number; y: number } | null;
  leaf?: BusPose['leaf'];
  rack?: BusPose['rack'];
  /** By opening: how sore its lips are, 0..1. */
  heat?: Readonly<Record<string, number>>;
  /** The good moment for a shove: the lips light up, 0..1. */
  glow?: number;
  benches?: boolean;
  motto?: BusPose['motto'];
  rip?: number;
}

/**
 * Act II: the hull has given way to a belly that somebody else draws. The rig goes on with the people, and with its springs. Both ways
 * lead from the engine's room to the containers of the people, which are then scaled by others.
 */
export interface Soft {
  /** Where the belly has taken a place that touches it: seen from the street. */
  street(x: number, y: number, o: { x: number; y: number }): void;
  /** The same, seen from inside the belly. */
  inside(x: number, y: number, o: { x: number; y: number }): void;
}

export interface RigOpts {
  world: SqueezeWorld;
  /** The corners the shell was made of: rear top, front top, front bottom, rear bottom. */
  corners: readonly Corner[];
  /** Id of the opening at the rear, where the outline begins. Others become gaps. */
  door?: string;
  motto?: string;
  /** Most people at once, inside and outside. */
  max?: number;
}

/** How a person stands above the street, for `BeanSpec.legs`; and their build, for the engine's free outline. */
export function buildOf(look: Look, rest: number): { legs: number; tall: number; pear: number } {
  const aspect = (look.tall * 1.1) / look.wide;
  return { legs: rest * 0.68, tall: Math.min(0.2, (aspect - 1) / (aspect + 1)), pear: 0.02 + 0.2 * Math.max(0, look.pear) * 0.25 };
}

const SMOOTH = 3;
/** Heads behind those in front, in a bus inside the bus. */
const BEHIND = 420;
/** So far the skirt of the tin reaches up over the floor, with half a tag. */
const SKIRT = 46;
interface Part {
  legs: number;
  /** For a gang: how much of its size it can show, and its body as it is drawn. */
  swell: number;
  body: Body & { ray: Float32Array };
  /** For a gang: who of it stood behind whom a moment ago. */
  row: PersonDraw[];
  place: 'crowd' | 'guest' | 'street' | 'roof' | 'step';
  draw: PersonDraw;
  pose: { id: number; x: number; y: number; vx: number; vy: number; tilt: number; rest: number; ray: Float32Array; squeeze: number; wall: number; midX: number; midY: number };
  seen: number;
}

/**
 * The bus with real people: turns the shell of the squeeze engine into the outline that the bus art wants, and the engine's
 * people into drawings, each in the right place: the crowd behind the metal, whoever is in an opening half behind it, everybody
 * else in the street before it.
 *
 * The engine's room stands still. The body of the bus rocks on `sag`, `sway` and `tilt`, and takes along the people in it; the
 * wheels and the street stay. Everything is in the engine's units, with the street at `world.groundY`.
 *
 *   scene.addChild(rig.view);      // rig.view.scale and position are yours
 *   rig.update({ strain, state: 'idle', plate: '12' }, riders, dt);
 */
export class BusRig {
  readonly view = new Container({ label: 'bus rig' });
  readonly bus: BusView;
  /** Below the bus and above it, for whatever belongs in between: both move with `x`. */
  readonly behind = new Container({ label: 'rig behind' });
  readonly before = new Container({ label: 'rig before' });
  /** People in the street. Above the bus. */
  readonly street: PeopleView;
  /** What they are in, with whatever they have brought. */
  readonly streetBox = new Container({ label: 'rig street' });
  readonly crowdBox = new Container({ label: 'rig crowd' });
  /** Null in Act I. Set it with `soften`. */
  soft: Soft | null = null;
  /** The bus has driven this far from its stop. */
  x = 0;
  /** It is being folded: scaled about this foot on the ground, turned and hopping. The queue is not. See `render/interior/fold.ts`. */
  fold: { pivot: number; sx: number; sy: number; rot: number; hop: number } | null = null;
  /** The body on its springs: units down, units forward, radians (> 0 = nose down). Kick them; they come back. */
  readonly sag = new Spring(0, { freq: 2.7, damping: 0.24 });
  readonly sway = new Spring(0, { freq: 3.1, damping: 0.26 });
  readonly tilt = new Spring(0, { freq: 2.3, damping: 0.24 });

  /** Those on the roof, half hidden by its edge, and those on the running board, before everything. */
  /** The left edge of the picture, in units of the room: bundles beyond it are not drawn. */
  seenFrom = -Infinity;
  readonly roofers = new PeopleView({ max: 8 });
  readonly steppers = new PeopleView({ max: 8 });

  private readonly world: SqueezeWorld;
  private readonly door: string;
  /** The people in the bus and in its openings. */
  readonly crowd: PeopleView;
  private readonly hull = new Container({ label: 'rig hull' });
  private readonly inside = new Container({ label: 'rig inside' });
  private readonly outline: number[] = [];
  /** The line of the tin round its people, in units of the bus: what splits at the end of Act I. */
  get tin(): readonly number[] {
    return this.outline;
  }
  private readonly pose: BusPose;
  private readonly corners: [number, number, number, number] = [0, 0, 0, 0];
  private readonly nodes: [number, number, number, number] = [0, 0, 0, 0];
  private readonly parts = new Map<number, Part>();
  /** The body turns about this place: the middle of the floor. It drifts there when the body grows, or the bus would jump. */
  private readonly pivot = { x: 0, y: 0 };
  private readonly middle = { x: 0, y: 0 };
  private frame = 0;
  private time = 0;
  /** Ropes and tubas: over the people in the street, and over those in the openings. */
  private readonly ties = { street: new InkBatch(null, 'ties street'), crowd: new InkBatch(null, 'ties crowd') };

  /** Those who are tied on behind the others, in the street and in the bus, and their ropes. Only a bus inside the bus has them. */
  private many: Record<'street' | 'crowd', { people: PeopleView; ropes: InkBatch; list: PersonDraw[] }> | null = null;

  constructor(o: RigOpts) {
    this.world = o.world;
    this.door = o.door ?? 'door';
    this.bus = new BusView({ motto: o.motto });
    this.crowd = new PeopleView({ max: o.max ?? 160 });
    this.street = new PeopleView({ max: Math.ceil((o.max ?? 160) * 1.7) });
    this.inside.addChild(this.crowdBox);
    this.behind.addChild(this.roofers.view);
    this.before.addChild(this.steppers.view);
    this.hull.addChild(this.behind, this.bus.back, this.inside, this.bus.front, this.before);
    this.crowdBox.addChild(this.crowd.view, this.ties.crowd.view);
    this.streetBox.addChild(this.street.view, this.ties.street.view);
    this.view.addChild(this.hull, this.streetBox);
    this.pose = { outline: this.outline, corners: this.corners, ground: 0, strain: 0, state: 'idle', plate: '', gaps: [] };
    this.reshape(o.corners);
  }

  /** Call it when the shell got other corners. */
  reshape(corners: readonly Corner[]): void {
    // While the shell is still on its way to its new shape, only the shell knows which node goes where.
    for (let i = 0; i < 4; i++) this.nodes[i] = this.world.container!.corners[i]!;
    this.middle.x = (corners[3]!.x + corners[2]!.x) / 2;
    this.middle.y = corners[2]!.y;
    if (this.frame === 0) Object.assign(this.pivot, this.middle);
  }

  /** The hull goes, and whatever hung before and behind it hangs in `to` from now on; null brings it back. */
  soften(soft: Soft | null): void {
    this.soft = soft;
    this.hull.visible = soft === null;
    if (soft) return;
    this.inside.addChild(this.crowdBox);
    this.hull.addChild(this.before);
  }

  destroy(): void {
    this.bus.destroy();
    for (const v of [this.crowd, this.street, this.roofers, this.steppers]) v.destroy();
    if (this.many) for (const v of Object.values(this.many)) {
      v.people.destroy();
      v.ropes.destroy();
    }
    this.view.destroy({ children: true });
  }

  /** From the engine's room to where the rocking body has taken it. */
  toView(x: number, y: number, o: { x: number; y: number } = { x: 0, y: 0 }): { x: number; y: number } {
    const a = this.tilt.value;
    const dx = x - this.pivot.x;
    const dy = y - this.pivot.y;
    o.x = this.pivot.x + dx * Math.cos(a) - dy * Math.sin(a) + this.sway.value;
    o.y = this.pivot.y + dx * Math.sin(a) + dy * Math.cos(a) + this.sag.value;
    return o;
  }

  /** The other way round: what does the pointer touch in the engine's room? */
  toRoom(x: number, y: number): { x: number; y: number } {
    const a = this.tilt.value;
    const dx = x - this.pivot.x - this.sway.value;
    const dy = y - this.pivot.y - this.sag.value;
    return { x: this.pivot.x + dx * Math.cos(a) + dy * Math.sin(a), y: this.pivot.y - dx * Math.sin(a) + dy * Math.cos(a) };
  }

  /** The place about which the body turns. */
  get pivotAt(): Readonly<{ x: number; y: number }> {
    return this.pivot;
  }

  /** Is this person drawn as part of the packed crowd (and not in a doorway or the street)? */
  placeOf(id: number): Part['place'] | undefined {
    return this.parts.get(id)?.place;
  }

  update(f: RigFrame, riders: readonly Rider[], dt: number): void {
    this.sag.step(dt);
    this.sway.step(dt);
    this.tilt.step(dt);
    this.frame++;
    this.pivot.x = approach(this.pivot.x, this.middle.x, 0.12, dt);
    this.pivot.y = approach(this.pivot.y, this.middle.y, 0.12, dt);
    if (this.soft) return this.people(riders, dt);
    const { fold, hull } = this;
    hull.pivot.set(fold?.pivot ?? 0, this.world.groundY);
    hull.position.set(this.x + (fold?.pivot ?? 0), this.world.groundY + (fold?.hop ?? 0));
    hull.scale.set(fold?.sx ?? 1, fold?.sy ?? 1);
    hull.rotation = fold?.rot ?? 0;
    this.trace(f.heat ?? {});
    const { strain, state, plate, patches, distance, lookAt } = f;
    Object.assign(this.pose, { strain, state, plate, patches, distance, lookAt });
    this.pose.doorHeat = f.heat?.[this.door] ?? 0;
    this.pose.leaf = f.leaf ?? null;
    this.pose.rack = f.rack;
    this.pose.glow = f.glow ?? 0;
    this.pose.benches = f.benches ?? true;
    this.pose.motto = f.motto;
    this.pose.rip = f.rip ?? 0;
    this.pose.since = f.since;
    this.pose.ground = this.world.groundY;
    this.bus.update(this.pose, dt);
    // The people inside turn with the body as one picture, so that they keep touching the metal.
    this.inside.pivot.set(this.pivot.x, this.pivot.y);
    this.inside.position.set(this.pivot.x + this.sway.value, this.pivot.y + this.sag.value);
    this.inside.rotation = this.tilt.value;
    this.people(riders, dt);
  }

  private trace(heat: Readonly<Record<string, number>>): void {
    const c = this.world.container! as Shell;
    const { n, x, y, openings } = c;
    const out = this.outline;
    out.length = 0;
    const door = openings.find((o) => o.id === this.door);
    const s0 = door ? door.sOpen : 0;
    const s1 = door ? door.s0 + n : n;
    const p = { x: 0, y: 0 };
    const at = (s: number): void => {
      const k = Math.floor(s);
      const t = s - k;
      const [a, b, d, e] = [mod(k - 1, n), mod(k, n), mod(k + 1, n), mod(k + 2, n)];
      const t2 = t * t;
      const t3 = t2 * t;
      const [h0, h1, h2, h3] = [-0.5 * t + t2 - 0.5 * t3, 1 - 2.5 * t2 + 1.5 * t3, 0.5 * t + 2 * t2 - 1.5 * t3, 0.5 * t3 - 0.5 * t2];
      this.toView(h0 * x[a]! + h1 * x[b]! + h2 * x[d]! + h3 * x[e]!, h0 * y[a]! + h1 * y[b]! + h2 * y[d]! + h3 * y[e]!, p);
      out.push(p.x, p.y);
    };
    // Points at even steps from the edge of the door leaf round to the other post.
    const m = Math.max(8, Math.round((s1 - s0) * SMOOTH));
    for (let i = 0; i <= m; i++) at(s0 + ((s1 - s0) * i) / m);
    const number = (s: number): number => (mod(s - s0, n) / (s1 - s0)) * m;
    for (let i = 0; i < 4; i++) this.corners[i] = Math.round(number(this.nodes[i]!));
    const gaps = (this.pose.gaps = [] as { from: number; to: number; heat: number }[]);
    for (const o of openings) if (o !== door && o.open > 0.02) gaps.push({ from: number(o.s0), to: number(o.sOpen), heat: heat[o.id] ?? 0 });
    gaps.sort((a, b) => a.from - b.from);
  }

  private hire(): NonNullable<BusRig['many']> {
    const make = (box: Container, name: string, max: number) => {
      const one = { people: new PeopleView({ max }), ropes: new InkBatch(null, `ropes ${name}`), list: [] as PersonDraw[] };
      box.addChildAt(one.people.view, 0);
      box.addChildAt(one.ropes.view, 1);
      return one;
    };
    return { street: make(this.streetBox, 'street', BEHIND), crowd: make(this.crowdBox, 'crowd', BEHIND) };
  }
  /** For things that lie in front of the people in the bus: the tags stay readable over them. */
  beforeCrowd(view: Container): void {
    this.crowdBox.addChildAt(view, this.crowdBox.getChildIndex(this.ties.crowd.view));
  }

  private people(riders: readonly Rider[], dt: number): void {
    this.time += dt;
    const { ties, time } = this;
    const many = this.many ?? (riders.some((r) => r.bunch) ? (this.many = this.hire()) : null);
    if (many) for (const v of [many.street, many.crowd]) {
      v.list.length = 0;
      v.ropes.begin(0, 0);
    }
    ties.street.begin(0, 0);
    ties.crowd.begin(0, 0);
    const inside: PersonDraw[] = [];
    const guests: PersonDraw[] = [];
    const street: PersonDraw[] = [];
    const roof: PersonDraw[] = [];
    const step: PersonDraw[] = [];
    const shell = this.world.container!;
    const o = { x: 0, y: 0 };
    const crowded = many !== null && riders.reduce((n, r) => n + (r.bunch && this.parts.get(r.bean.id)?.place === 'crowd' ? 1 : 0), 0) > 10;
    for (const r of riders) {
      const b = r.bean;
      let p = this.parts.get(b.id);
      const inGap = b.slotIn >= 0 && !shell.broken;
      if (!p) {
        const pose = { id: b.id, x: 0, y: 0, vx: 0, vy: 0, tilt: 0, rest: b.rest, ray: b.ray, squeeze: 0, wall: 0, midX: 0, midY: 0 };
        p = { swell: b.layer === INSIDE ? 0 : 1, row: [], body: { id: 0, x: 0, y: 0, vx: 0, vy: 0, tilt: 0, rest: 1, ray: new Float32Array(b.ray.length) }, legs: b.layer === INSIDE ? 0 : 1, place: b.layer === INSIDE ? 'crowd' : 'street', seen: 0, pose, draw: { pose, look: r.look, mood: r.mood, crowd: false } };
        this.parts.set(b.id, p);
      }
      const was = p.place;
      if (r.perch) p.place = r.perch.place;
      else if (b.layer === LOOSE) p.place = 'street';
      else if (b.layer === INSIDE) p.place = inGap && was !== 'crowd' ? 'guest' : 'crowd';
      else p.place = inGap ? 'guest' : 'street';
      // Off the street and into the bus or back: the same person, with the same eyes.
      const [from, to] = [this.viewOf(was), this.viewOf(p.place)];
      if (from !== to) {
        for (const id of r.gang?.ids(b.id) ?? [b.id]) to.adopt(from, id);
        if (r.bunch) for (const id of r.bunch.ids(b.id)) this.behindOf(p.place).people.adopt(this.behindOf(was).people, id);
      }
      p.seen = this.frame;
      const q = p.pose;
      q.vx = b.vx;
      q.vy = b.vy;
      q.rest = b.rest;
      q.squeeze = b.squeeze;
      q.wall = b.layer === INSIDE ? b.wall : 0;
      q.midX = b.midX;
      q.midY = b.midY;
      q.x = b.x;
      q.y = b.y;
      q.tilt = b.tilt;
      if (p.place === 'street' && b.layer === OUTSIDE && !shell.broken) {
        // Whoever touches the bus rocks with it.
        const door = shell.opening(this.door);
        const far = door ? Math.max(0, Math.abs(b.x - door.cx) - b.a) : 999;
        const w = b.grounded ? 0 : 1 - Math.min(1, far / 150);
        if (w > 0) {
          if (this.soft) this.soft.street(b.x, b.y, o);
          else {
            this.toView(b.x, b.y, o);
            o.x += this.x;
          }
          q.x += (o.x - b.x) * w;
          q.y += (o.y - b.y) * w;
          q.tilt += this.tilt.value * w;
        }
      }
      let legs = 1;
      if (this.soft && (p.place === 'crowd' || p.place === 'guest')) {
        this.soft.inside(b.x, b.y, o);
        q.x = o.x;
        q.y = o.y;
      }
      if (r.perch) {
        this.toView(b.x, b.y, o);
        q.x = o.x;
        q.y = o.y;
        q.tilt += this.tilt.value;
        if (p.place === 'roof') legs = 0;
      } else if (p.place === 'crowd') legs = 0;
      else if (p.place === 'guest') {
        const g = shell.openings[b.slotIn];
        // They are pulled in after the rest of the body.
        const e = g ? ((g.ax - b.x) * g.nx + (g.ay - b.y) * g.ny) / b.a : -1;
        legs = Math.max(0, Math.min(1, 0.55 - e * 0.9));
      }
      p.legs += (legs - p.legs) * (1 - Math.pow(2, -dt / 0.04));
      const d = p.draw;
      d.mood = r.mood;
      d.look = r.look;
      // In the belly they stand before thousands, one by one; in the tin they are the crowd.
      d.crowd = p.place === 'crowd' && !this.soft;
      d.legs = p.legs;
      d.lookAt = r.lookAt ?? null;
      d.arms = r.arms ?? (p.place === 'guest' ? 'brace' : 'auto');
      if (p.place === 'crowd') d.arms = 'auto';
      let small = r.small ?? 1;
      if (r.bunch) {
        const { body } = p;
        Object.assign(body, { id: b.id, x: q.x, y: q.y, vx: q.vx, vy: q.vy, tilt: q.tilt, rest: b.rest });
        body.ray.set(b.ray);
        const v = this.behindOf(p.place);
        r.bunch.crowded = crowded && p.place === 'crowd';
        r.bunch.draw(body, { mood: r.mood, lookAt: d.lookAt ?? null }, time, v.list);
        r.bunch.tie(body, v.ropes);
        r.bunch.tag(body, p.place === 'street' ? ties.street : ties.crowd, time, p.place === 'crowd' ? this.middle.y - SKIRT : Infinity);
        small *= FRONT;
        q.y += (1 - FRONT) * 0.6 * b.rest;
      }
      if (small < 1 && !r.gang) {
        q.rest *= small;
        q.ray = shrunk(q.ray, b.ray, small);
      } else if (!r.gang) q.ray = b.ray;
      if (r.gang) {
        // In the opening there is only so much room, whoever they are.
        const free = p.place === 'street' ? 1 : 0;
        p.swell += (free - p.swell) * (1 - Math.pow(2, -dt / 0.05));
        const k = (1 + (r.gang.swell - 1) * p.swell) * small;
        const body = p.body;
        Object.assign(body, { id: b.id, x: q.x, y: q.y - (k - 1) * b.rest * p.swell, vx: q.vx, vy: q.vy, tilt: q.tilt, rest: b.rest * k });
        for (let i = 0; i < body.ray.length; i++) body.ray[i] = b.ray[i]! * k;
        // The line goes on far beyond the picture, and forty people cost something even where nobody sees them.
        if (p.place === 'street' && body.x + body.rest * 1.6 < this.seenFrom) continue;
        const list = p.place === 'street' ? street : p.place === 'crowd' ? inside : guests;
        const from = list.length;
        r.gang.draw(body, { mood: r.mood, lookAt: d.lookAt ?? null, legs: p.legs, ground: this.world.groundY, from: p.place === 'street' ? this.seenFrom : -Infinity }, time, list);
        settle(list, from, p.row, (d) => d.pose.y, body.rest * 0.12);
        if (small > 0.8) r.gang.tieUp(body, p.place === 'street' ? ties.street : ties.crowd, time);
        continue;
      }
      (p.place === 'crowd' ? inside : p.place === 'guest' ? guests : p.place === 'roof' ? roof : p.place === 'step' ? step : street).push(d);
    }
    for (const [id, p] of this.parts) if (p.seen < this.frame) this.parts.delete(id);
    for (const g of guests) inside.push(g);
    this.crowd.update(inside, dt);
    this.street.update(street, dt);
    if (many) for (const v of [many.street, many.crowd]) {
      v.people.update(v.list, dt);
      v.ropes.end(time);
    }
    ties.street.end(time);
    ties.crowd.end(time);
    this.roofers.update(roof, dt);
    this.steppers.update(step, dt);
  }

  private behindOf(place: Part['place']): NonNullable<BusRig['many']>['street'] {
    return this.many![place === 'street' ? 'street' : 'crowd'];
  }
  private viewOf(place: Part['place']): PeopleView {
    return place === 'street' ? this.street : place === 'roof' ? this.roofers : place === 'step' ? this.steppers : this.crowd;
  }
}

const shrunk = (out: Float32Array, ray: ArrayLike<number>, k: number): Float32Array => {
  const o = out === ray ? new Float32Array(ray.length) : out;
  for (let i = 0; i < o.length; i++) o[i] = ray[i]! * k;
  return o;
};

function mod(a: number, n: number): number {
  return ((a % n) + n) % n;
}
