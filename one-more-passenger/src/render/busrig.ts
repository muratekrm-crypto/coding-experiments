import { Container } from 'pixi.js';
import { approach, Spring } from '../engine/spring.ts';
import { INSIDE, LOOSE, OUTSIDE, type Bean, type Container as Shell, type Corner, type SqueezeWorld } from '../squeeze/index.ts';
import { BusView, type BusPose, type BusState } from './bus.ts';
import { PeopleView, type Arms, type Look, type Mood, type PersonDraw } from './people.ts';

/** Somebody for the rig to draw. Where they stand, and with that how, it finds out by itself. */
export interface Rider {
  readonly bean: Bean;
  readonly look: Look;
  mood: Mood;
  lookAt?: { x: number; y: number } | null;
  arms?: Arms;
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
interface Part {
  legs: number;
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
  /** The bus has driven this far from its stop. */
  x = 0;
  /** The body on its springs: units down, units forward, radians (> 0 = nose down). Kick them; they come back. */
  readonly sag = new Spring(0, { freq: 2.7, damping: 0.24 });
  readonly sway = new Spring(0, { freq: 3.1, damping: 0.26 });
  readonly tilt = new Spring(0, { freq: 2.3, damping: 0.24 });

  /** Those on the roof, half hidden by its edge, and those on the running board, before everything. */
  readonly roofers = new PeopleView({ max: 8 });
  readonly steppers = new PeopleView({ max: 8 });

  private readonly world: SqueezeWorld;
  private readonly door: string;
  /** The people in the bus and in its openings. */
  readonly crowd: PeopleView;
  private readonly hull = new Container({ label: 'rig hull' });
  private readonly inside = new Container({ label: 'rig inside' });
  private readonly outline: number[] = [];
  private readonly pose: BusPose;
  private readonly corners: [number, number, number, number] = [0, 0, 0, 0];
  private readonly nodes: [number, number, number, number] = [0, 0, 0, 0];
  private readonly parts = new Map<number, Part>();
  /** The body turns about this place: the middle of the floor. It drifts there when the body grows, or the bus would jump. */
  private readonly pivot = { x: 0, y: 0 };
  private readonly middle = { x: 0, y: 0 };
  private frame = 0;

  constructor(o: RigOpts) {
    this.world = o.world;
    this.door = o.door ?? 'door';
    this.bus = new BusView({ motto: o.motto });
    this.crowd = new PeopleView({ max: o.max ?? 160 });
    this.street = new PeopleView({ max: o.max ?? 160 });
    this.inside.addChild(this.crowd.view);
    this.behind.addChild(this.roofers.view);
    this.before.addChild(this.steppers.view);
    this.hull.addChild(this.behind, this.bus.back, this.inside, this.bus.front, this.before);
    this.view.addChild(this.hull, this.street.view);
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

  destroy(): void {
    this.bus.destroy();
    for (const v of [this.crowd, this.street, this.roofers, this.steppers]) v.destroy();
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
    this.hull.x = this.x;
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

  private people(riders: readonly Rider[], dt: number): void {
    const inside: PersonDraw[] = [];
    const guests: PersonDraw[] = [];
    const street: PersonDraw[] = [];
    const roof: PersonDraw[] = [];
    const step: PersonDraw[] = [];
    const shell = this.world.container!;
    const o = { x: 0, y: 0 };
    for (const r of riders) {
      const b = r.bean;
      let p = this.parts.get(b.id);
      const inGap = b.slotIn >= 0 && !shell.broken;
      if (!p) {
        const pose = { id: b.id, x: 0, y: 0, vx: 0, vy: 0, tilt: 0, rest: b.rest, ray: b.ray, squeeze: 0, wall: 0, midX: 0, midY: 0 };
        p = { legs: b.layer === INSIDE ? 0 : 1, place: b.layer === INSIDE ? 'crowd' : 'street', seen: 0, pose, draw: { pose, look: r.look, mood: r.mood, crowd: false } };
        this.parts.set(b.id, p);
      }
      const was = p.place;
      if (r.perch) p.place = r.perch.place;
      else if (b.layer === LOOSE) p.place = 'street';
      else if (b.layer === INSIDE) p.place = inGap && was !== 'crowd' ? 'guest' : 'crowd';
      else p.place = inGap ? 'guest' : 'street';
      // Off the street and into the bus or back: the same person, with the same eyes.
      const [from, to] = [this.viewOf(was), this.viewOf(p.place)];
      if (from !== to) to.adopt(from, b.id);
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
          this.toView(b.x, b.y, o);
          q.x += (o.x - b.x + this.x) * w;
          q.y += (o.y - b.y) * w;
          q.tilt += this.tilt.value * w;
        }
      }
      let legs = 1;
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
      d.crowd = p.place === 'crowd';
      d.legs = p.legs;
      d.lookAt = r.lookAt ?? null;
      d.arms = r.arms ?? (p.place === 'guest' ? 'brace' : 'auto');
      if (p.place === 'crowd') d.arms = 'auto';
      (p.place === 'crowd' ? inside : p.place === 'guest' ? guests : p.place === 'roof' ? roof : p.place === 'step' ? step : street).push(d);
    }
    for (const [id, p] of this.parts) if (p.seen < this.frame) this.parts.delete(id);
    for (const g of guests) inside.push(g);
    this.crowd.update(inside, dt);
    this.street.update(street, dt);
    this.roofers.update(roof, dt);
    this.steppers.update(step, dt);
  }

  private viewOf(place: Part['place']): PeopleView {
    return place === 'street' ? this.street : place === 'roof' ? this.roofers : place === 'step' ? this.steppers : this.crowd;
  }
}

function mod(a: number, n: number): number {
  return ((a % n) + n) % n;
}
