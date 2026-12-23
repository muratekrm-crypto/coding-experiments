import { Container } from 'pixi.js';
import { Spring } from '../engine/spring.ts';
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
  place: 'crowd' | 'guest' | 'street';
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

  private readonly world: SqueezeWorld;
  private readonly door: string;
  private readonly crowd: PeopleView;
  private readonly hull = new Container({ label: 'rig hull' });
  private readonly inside = new Container({ label: 'rig inside' });
  private readonly outline: number[] = [];
  private readonly pose: BusPose;
  private readonly corners: [number, number, number, number] = [0, 0, 0, 0];
  private readonly nodes: [number, number, number, number] = [0, 0, 0, 0];
  private readonly parts = new Map<number, Part>();
  private readonly pivot = { x: 0, y: 0 };
  private frame = 0;

  constructor(o: RigOpts) {
    this.world = o.world;
    this.door = o.door ?? 'door';
    this.bus = new BusView({ motto: o.motto });
    this.crowd = new PeopleView({ max: o.max ?? 160 });
    this.street = new PeopleView({ max: o.max ?? 160 });
    this.inside.addChild(this.crowd.view);
    this.hull.addChild(this.behind, this.bus.back, this.inside, this.bus.front, this.before);
    this.view.addChild(this.hull, this.street.view);
    this.pose = { outline: this.outline, corners: this.corners, ground: 0, strain: 0, state: 'idle', plate: '', gaps: [] };
    this.reshape(o.corners);
  }

  /** Call it when the shell got other corners. */
  reshape(corners: readonly Corner[]): void {
    const c = this.world.container!;
    corners.slice(0, 4).forEach((q, i) => {
      let best = Infinity;
      for (let k = 0; k < c.n; k++) {
        const d = (c.restX[k]! - q.x) ** 2 + (c.restY[k]! - q.y) ** 2;
        if (d < best) {
          best = d;
          this.nodes[i] = k;
        }
      }
    });
    this.pivot.x = (corners[3]!.x + corners[2]!.x) / 2;
    this.pivot.y = corners[2]!.y;
  }

  destroy(): void {
    this.bus.destroy();
    this.crowd.destroy();
    this.street.destroy();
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
    this.hull.x = this.x;
    this.trace(f.heat ?? {});
    const { strain, state, plate, patches, distance, lookAt } = f;
    Object.assign(this.pose, { strain, state, plate, patches, distance, lookAt });
    this.pose.doorHeat = f.heat?.[this.door] ?? 0;
    this.pose.leaf = f.leaf ?? null;
    this.pose.rack = f.rack;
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
      if (b.layer === LOOSE) p.place = 'street';
      else if (b.layer === INSIDE) p.place = inGap && was !== 'crowd' ? 'guest' : 'crowd';
      else p.place = inGap ? 'guest' : 'street';
      // Off the street and into the bus or back: the same person, with the same eyes.
      if ((was === 'street') !== (p.place === 'street')) {
        if (p.place === 'street') this.street.adopt(this.crowd, b.id);
        else this.crowd.adopt(this.street, b.id);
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
          this.toView(b.x, b.y, o);
          q.x += (o.x - b.x + this.x) * w;
          q.y += (o.y - b.y) * w;
          q.tilt += this.tilt.value * w;
        }
      }
      let legs = 1;
      if (p.place === 'crowd') legs = 0;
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
      (p.place === 'crowd' ? inside : p.place === 'guest' ? guests : street).push(d);
    }
    for (const [id, p] of this.parts) if (p.seen < this.frame) this.parts.delete(id);
    for (const g of guests) inside.push(g);
    this.crowd.update(inside, dt);
    this.street.update(street, dt);
  }
}

function mod(a: number, n: number): number {
  return ((a % n) + n) % n;
}
