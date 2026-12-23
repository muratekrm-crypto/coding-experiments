import { Container, Text } from 'pixi.js';
import type { GameApp } from '../engine/app.ts';
import { Rng } from '../engine/rng.ts';
import { approach, Spring } from '../engine/spring.ts';
import { BusRig, buildOf, type Rider } from '../render/busrig.ts';
import { HandView, type HandPose } from '../render/hand.ts';
import { INK, PAPER, TOMATO } from '../render/palette.ts';
import { Acting, makeLook, type Kind, type Mood } from '../render/people.ts';
import { INSIDE, LOOSE, OUTSIDE, SqueezeWorld, type ContainerSpec, type Corner, type Pusher } from '../squeeze/index.ts';
import { hash, Props } from './props.ts';
import { Trip } from './trip.ts';
import { T } from './tune.ts';

export type Phase = 'board' | 'leave' | 'arrive' | 'burst';

export interface Person extends Rider {
  /** Where they belong. 'hand' = the take looks after them. */
  role: 'queue' | 'hand' | 'aboard' | 'loose' | 'going';
}

/** One way to squeeze. All coordinates are the bus's own. */
export interface Take {
  readonly name: string;
  readonly openings: ContainerSpec['openings'];
  readonly rack?: { at: number; size: number };
  /** Forget everything: a new trip begins or the take changes. */
  reset(): void;
  /** Mouse (or Space, without a place). */
  down(p: { x: number; y: number } | null): void;
  up(): void;
  step(dt: number): void;
  /** Somebody came through an opening. */
  boarded(p: Person, opening: string, tight: number): void;
  /** What the hand does, or null when it is free. */
  hand(): HandPose | null;
  /** The face of somebody in the hand. */
  mood(p: Person): Mood;
  leaf?(): { x: number; y: number; half: number; angle: number; bend: number } | null;
  /** By opening: how jammed it is there, 0..1. */
  readonly heat?: Readonly<Record<string, number>>;
  state(): Record<string, unknown>;
}

const SIZE: Partial<Record<Kind, number>> = { wrestler: 1.22, auntie: 1.12, cat: 0.72, student: 0.86 };
const { w: W, h: H, floor: FLOOR } = T.body;
export const REAR = -W;
const CORNERS: Corner[] = [
  { x: REAR, y: FLOOR - H, round: 66, stiff: 0.15, bow: 12 },
  { x: 0, y: FLOOR - H, round: 60, stiff: 2.4 },
  { x: 0, y: FLOOR, round: 46, stiff: 1.6, bow: 5 },
  { x: REAR, y: FLOOR, round: 46, stiff: 0.42, bow: 4 },
];

/** World, bus, queue, trip and everything that all takes share. */
export class Stage {
  readonly world: SqueezeWorld;
  readonly rig: BusRig;
  readonly trip = new Trip();
  readonly acting = new Acting();
  readonly props = new Props();
  readonly people = new Map<number, Person>();
  readonly queue: Person[] = [];
  /** The free hand, as the people in the street feel it. */
  readonly palm: Pusher;
  readonly pointer = { x: -900, y: -420 };
  phase: Phase = 'board';
  since = 0;
  fares = 0;
  patches = 0;
  trips = 0;
  bursts = 0;
  best = 0;
  shown = 0;
  take!: Take;

  private rng = new Rng(5);
  private seed = 100;
  private readonly hand = new HandView();
  private readonly handDrawn = { x: -900, y: -420, dx: 0, dy: 0, busy: false };
  private readonly list: Person[] = [];
  private distance = 0;
  private counted = 0;
  private readonly money: Text;
  private readonly tag: Text;
  private readonly jump = new Spring(0, { freq: 5, damping: 0.35 });
  private readonly tagJump = new Spring(0, { freq: 4, damping: 0.35 });
  private readonly box = new Container({ label: 'stage' });
  private restored = false;

  constructor(app: GameApp) {
    this.world = new SqueezeWorld({ container: { corners: CORNERS, thickness: 25 }, groundY: 0, minX: -1500, maxX: 520, seed: 3 });
    this.palm = this.world.addPusher({ radius: T.palm.radius, force: T.palm.force, layer: OUTSIDE });
    this.rig = new BusRig({ world: this.world, corners: CORNERS });
    const { scale, x, y } = T.view;
    this.box.scale.set(scale);
    this.box.position.set(x, y);
    this.box.addChild(this.rig.view, this.hand.view);
    const style = { fontFamily: 'Tabela Display', fill: PAPER, stroke: { color: INK, width: 14, join: 'round' as const } };
    this.money = new Text({ text: '0', style: { ...style, fontSize: 84 }, anchor: { x: 0, y: 0.5 }, position: { x: 118, y: 96 } });
    this.tag = new Text({ text: '', style: { ...style, fontSize: 62, fill: TOMATO }, anchor: { x: 0, y: 0.5 }, position: { x: 60, y: 190 }, visible: false });
    app.scene.addChild(this.box, this.props.view, this.money, this.tag);
    app.clock.onStep((dt) => this.step(dt));
    app.clock.onFrame((dt) => this.frame(dt));
  }

  // ------------------------------------------------------------------------------------------------------------- places

  toRoom(px: number, py: number): { x: number; y: number } {
    const { scale, x, y } = T.view;
    return { x: (px - x) / scale, y: (py - y) / scale };
  }
  /** Room of the engine to the screen, with the rocking of the bus. */
  toScreen(x: number, y: number): { x: number; y: number } {
    const o = this.rig.toView(x, y);
    return { x: (o.x + this.rig.x) * T.view.scale + T.view.x, y: o.y * T.view.scale + T.view.y };
  }

  // ------------------------------------------------------------------------------------------------------------- people

  private person(x: number, y: number, layer: typeof INSIDE | typeof OUTSIDE, role: Person['role']): Person {
    const r = this.rng.next();
    const kind: Kind = r < 0.7 ? 'regular' : this.rng.pick(['student', 'auntie', 'sleeper', 'baker', 'wrestler', 'musician', 'hiccupper', 'balloons'] as const);
    const look = makeLook(kind, ++this.seed * 17);
    const rest = this.rng.range(T.people.small, T.people.big) * (SIZE[kind] ?? 1);
    const bean = this.world.add({ x, y, rest, layer, ...buildOf(look, rest) });
    const p: Person = { bean, look, mood: 'calm', role };
    this.people.set(bean.id, p);
    return p;
  }

  private drop(p: Person): void {
    this.world.remove(p.bean.id);
    this.people.delete(p.bean.id);
    this.acting.forget(p.bean.id);
  }

  /** Take somebody out of the queue; the others move up. */
  pull(p: Person): void {
    const i = this.queue.indexOf(p);
    if (i >= 0) this.queue.splice(i, 1);
    p.role = 'hand';
    this.line();
  }

  /** Back in the queue, at the front. */
  back(p: Person): void {
    this.world.release(p.bean.id);
    if (this.queue.includes(p)) return;
    p.role = 'queue';
    this.queue.unshift(p);
    this.line();
  }

  private line(): void {
    const { size, front, step } = T.queue;
    while (this.queue.length < size) {
      const last = this.queue[this.queue.length - 1];
      const x = Math.min(-1270, (last?.bean.x ?? 0) - 120);
      this.queue.push(this.person(x, -90, OUTSIDE, 'queue'));
    }
    this.queue.forEach((p, i) => this.world.walk(p.bean.id, front - i * step, 420));
  }

  /** Who is under the pointer in the street? */
  pick(x: number, y: number, slack = 26): Person | undefined {
    let best: Person | undefined;
    let least = slack;
    for (const p of this.people.values()) {
      if (p.bean.layer === INSIDE || p.role === 'going') continue;
      const b = p.bean;
      // Legs count too.
      const d = Math.hypot(b.x - x, (b.y - y) * (y > b.y ? 0.7 : 1)) - b.a * 1.1;
      if (d < least) {
        least = d;
        best = p;
      }
    }
    return best;
  }

  /** Mean pressure among those aboard near a point, 0 = nobody there. */
  tightAt(x: number, y: number, reach = 170): number {
    let sum = 0;
    let n = 0;
    for (const b of this.world.beans) {
      if (b.layer !== INSIDE) continue;
      const w = 1 - Math.hypot(b.x - x, b.y - y) / reach;
      if (w <= 0) continue;
      sum += b.pressure * w;
      n += w;
    }
    return n > 0 ? sum / Math.max(n, 1.2) : 0;
  }

  // --------------------------------------------------------------------------------------------------------------- trips

  /** Begin with this take. */
  use(take: Take): void {
    this.take = take;
    this.world.clear();
    this.people.clear();
    this.queue.length = 0;
    this.acting.clear();
    this.world.container!.reshape({ corners: CORNERS, openings: take.openings, thickness: 25 }, 0);
    this.rig.reshape(CORNERS);
    this.trip.time = 0;
    this.fares = this.counted = this.patches = 0;
    this.money.text = '0';
    this.fill();
    this.begin();
    // They have been standing there for a while.
    this.queue.forEach((p, i) => {
      p.bean.x = T.queue.front - i * T.queue.step;
      p.bean.y = -90;
    });
    for (let i = 0; i < 60; i++) this.world.step(1 / 120);
    this.world.drain(() => {});
  }

  private fill(): void {
    for (const p of [...this.people.values()]) if (p.bean.layer === INSIDE) this.drop(p);
    for (let i = 0; i < T.startAboard; i++) {
      this.person(this.rng.range(REAR + 90, -90), this.rng.range(FLOOR - 200, FLOOR - 60), INSIDE, 'aboard');
    }
    for (let i = 0; i < 100; i++) this.world.step(1 / 120);
    this.world.drain(() => {});
  }

  private begin(): void {
    this.phase = 'board';
    this.since = 0;
    this.trip.reset(T.startAboard);
    this.rig.x = 0;
    this.world.lean = 0;
    for (const o of this.take.openings ?? []) this.world.container!.setOpen(o.id, 1);
    this.take.reset();
    this.line();
  }

  /** Pull away: everybody pays. */
  leave(): void {
    if (this.phase !== 'board') return;
    const saved = this.trip.scream >= 0;
    this.take.up();
    this.take.reset();
    for (const p of this.people.values()) if (p.role === 'hand') this.back(p);
    this.phase = 'leave';
    this.since = 0;
    this.trips++;
    this.best = Math.max(this.best, this.trip.aboard);
    this.props.cordHeld = true;
    for (const o of this.take.openings ?? []) this.world.container!.setOpen(o.id, 0);
    // The money comes forward from hand to hand.
    const cram = this.trip.cram * (saved ? 1.25 : 1);
    const each = Math.round(T.fare.each * cram);
    const riders = [...this.people.values()].filter((p) => p.bean.layer === INSIDE).sort((a, b) => a.bean.x - b.bean.x);
    riders.forEach((p, i) => {
      const s = this.toScreen(p.bean.x, p.bean.y);
      const wait = 0.05 + (T.time.payout * i) / riders.length;
      this.props.add('coin', s.x, s.y, {
        to: { x: 78, y: 96 }, t: -wait, life: 0.55,
        done: () => {
          this.counted += each;
          this.money.text = String(this.counted);
          this.jump.kick(5);
        },
      });
    });
    this.fares += each * riders.length;
    this.tag.text = `×${cram.toFixed(1)}`;
    this.tag.visible = true;
    this.tagJump.snap(-1);
    this.tagJump.target = 0;
    this.trip.scream = -1;
    this.rig.sag.kick(160);
  }

  private burst(): void {
    this.take.up();
    this.take.reset();
    this.phase = 'burst';
    this.since = 0;
    this.bursts++;
    this.restored = false;
    this.world.minX = -1110;
    this.world.maxX = 440;
    for (const p of this.people.values()) {
      this.world.release(p.bean.id);
      if (p.bean.layer === INSIDE || p.role === 'hand') p.role = 'loose';
    }
    this.world.burst(1);
    this.world.impulse(REAR + 200, FLOOR - 100, 900, 500, OUTSIDE);
    this.rig.tilt.kick(0.5);
    this.trip.scream = -1;
    this.trip.shock = 0;
    const c = this.toScreen(-W / 2, FLOOR - H / 2);
    this.props.pop(c.x, c.y, 2.4, 0, Math.PI * 2);
    for (let i = 0; i < 4; i++) this.props.puffs(c.x - 260 + i * 170, c.y, 5, 700 * (i - 1.5), -420, i + this.bursts);
  }

  // ---------------------------------------------------------------------------------------------------------------- time

  private step(dt: number): void {
    this.since += dt;
    const { trip, world } = this;
    const { full, empty } = T.breath;
    const air = trip.air;
    // Few people breathe lightly; a packed bus breathes as one.
    const deep = this.phase === 'board' ? 0.35 + 0.65 * Math.min(1, trip.fill * 1.4) : 0.3;
    world.breath = 1 + deep * (air > 0 ? air * (full - 1) : -air * (empty - 1));
    if (trip.step(dt, this.phase === 'board')) this.burst();
    this.take.step(dt);
    const free = this.phase === 'board' && !this.take.hand();
    if (free !== this.palm.on) {
      if (free) this.palm.place(this.pointer.x, this.pointer.y);
      else this.palm.on = false;
    }
    if (free) this.follow(dt);
    // Whoever feels the hand gives way and only then walks back to their place.
    for (const p of this.queue) p.bean.pace = this.touched(p) ? T.palm.pace : 420;
    const tight = this.phase === 'burst' ? 0 : Math.min(1.1, trip.fill);
    world.container!.inflate = T.inflate * (Math.pow(tight, 2.2) * (1 + 0.16 * air) + 0.3 * (this.phase === 'board' ? this.shown * this.shown : 0));
    world.step(dt);
    world.drain((e) => {
      const p = this.people.get(e.a);
      if (e.kind === 'pop' && p) {
        if (e.inward) {
          if (p.role !== 'aboard') {
            p.role = 'aboard';
            world.release(p.bean.id);
            this.trip.aboard++;
            this.take.boarded(p, e.opening, e.force);
          }
        } else if (p.role === 'aboard') {
          this.trip.aboard--;
          this.back(p);
        }
      } else if (e.kind === 'hit' && e.force > 0.5 && p) {
        this.acting.happen(this.beans(INSIDE), e.x, e.y, 90, 'squeezed', 0.35);
      } else if (e.kind === 'ground' && this.phase === 'burst' && e.force > 0.35) {
        const s = this.toScreen(e.x, 0);
        this.props.puffs(s.x, s.y - 6, 2, 160, -60, e.a);
      }
    });
    if (this.phase === 'leave') this.stepLeave(dt);
    else if (this.phase === 'arrive') this.stepArrive();
    else if (this.phase === 'burst') this.stepBurst(dt);
  }

  *beans(layer: number): Iterable<Person['bean']> {
    for (const b of this.world.beans) if (b.layer === layer) yield b;
  }

  private stepLeave(dt: number): void {
    const t = this.since - T.time.payout;
    if (this.since > 0.2) this.props.cordHeld = false;
    if (t < 0) return;
    // First it sinks back on its rear springs, then it goes.
    const wind = 0.22;
    if (t - dt <= 0) {
      this.rig.tilt.kick(-0.35);
      this.rig.sway.kick(-160);
      this.world.lean = -1500;
      const s = this.toScreen(REAR - 40, -30);
      this.props.puffs(s.x, s.y, 6, -420, -40, this.trips);
    }
    const go = Math.max(0, t - wind);
    this.rig.x = 1700 * go * go;
    if (go > T.time.drive - wind) {
      this.phase = 'arrive';
      this.since = 0;
      this.world.lean = 0;
      this.fill();
      this.trip.reset(T.startAboard);
      this.rig.x = -1700;
    }
  }

  private stepArrive(): void {
    const u = Math.min(1, this.since / T.time.arrive);
    this.rig.x = -1700 * Math.pow(1 - u, 2.4);
    this.world.lean = u < 0.55 ? 0 : 700 * (1 - u) * 2;
    if (u >= 1) {
      this.rig.tilt.kick(0.28);
      this.rig.sway.kick(120);
      this.begin();
    }
  }

  private stepBurst(dt: number): void {
    const t = this.since;
    const end = T.time.burst;
    if (t > end - 1.15 && !this.restored) {
      this.restored = true;
      this.world.minX = -1500;
      this.world.maxX = 900;
      // Some join the queue again, the rest have had enough.
      const loose = [...this.people.values()].filter((p) => p.role === 'loose').sort((a, b) => a.bean.x - b.bean.x);
      loose.forEach((p, i) => {
        p.role = 'going';
        p.bean.ghost = true;
        const left = p.bean.x < -330 || i % 3 === 0;
        this.world.walk(p.bean.id, left ? -1600 : 1000, 1150);
        this.world.kick(p.bean.id, left ? -300 : 300, -120 - 120 * hash(i));
      });
    }
    // They get to their feet over a moment: legs that appear at once would throw them in the air.
    if (this.restored) for (const p of this.people.values()) if (p.role === 'going') p.bean.limp = Math.max(0, p.bean.limp - dt * 5);
    if (t < end) return;
    for (const p of [...this.people.values()]) if (p.role === 'going') this.drop(p);
    this.world.mend();
    this.fill();
    this.patches = Math.min(5, this.patches + 1);
    this.world.minX = -1500;
    this.world.maxX = 520;
    const c = this.toScreen(-W / 2, FLOOR - 120);
    for (let i = 0; i < 5; i++) this.props.puffs(c.x - 340 + i * 170, c.y, 4, 360 * (i - 2), -200, i * 3 + this.bursts);
    this.rig.sag.kick(-420);
    this.begin();
  }

  // --------------------------------------------------------------------------------------------------------------- views

  /** A shove went in: the bus rocks, faces turn, and you see whether it was a cork or a mattress. */
  thump(x: number, y: number, dir: { x: number; y: number }, weight = 1): void {
    const { quality } = this.trip.last;
    const f = this.trip.fill;
    const rough = (1 - quality) * weight;
    const { shoveTilt, shoveSway, shoveSag } = T.rock;
    this.rig.sway.kick(shoveSway * dir.x * (0.6 + rough + f));
    this.rig.sag.kick(shoveSag * (0.4 + Math.max(0, dir.y) + rough * f));
    this.rig.tilt.kick(shoveTilt * (0.5 + 1.6 * rough) * (0.5 + f));
    this.world.impulse(x, y, 260 + 260 * f, (150 + 330 * rough) * (0.4 + f), INSIDE);
    this.acting.happen(this.beans(INSIDE), x, y, 150 + 430 * rough * f + 90 * f, rough > 0.5 ? 'shocked' : 'squeezed', 0.3 + 0.5 * rough);
    const s = this.toScreen(x, y);
    const away = Math.atan2(-dir.y, -dir.x);
    if (quality > 0.5) this.props.pop(s.x, s.y, 0.5 + quality, away - 1, away + 1);
    else this.props.puffs(s.x, s.y, 3, -260 * dir.x, -260 * dir.y - 60, this.trip.aboard);
  }

  private frame(dt: number): void {
    const { trip, rig, acting } = this;
    acting.step(dt);
    this.shown = approach(this.shown, this.phase === 'leave' ? this.shown * 0.99 : this.phase === 'board' ? Math.min(1, trip.strain) : 0, 0.045, dt);
    const x = trip.fill;
    rig.sag.target = this.phase === 'burst' ? 0 : T.rock.sagFull * Math.pow(Math.min(1.1, x), 1.3) - 3.5 * trip.air * Math.min(1, x * 1.5);
    rig.tilt.target = -0.02 * Math.min(1, x) + (this.phase === 'leave' && this.since > T.time.payout ? -0.05 : 0);
    if (trip.scream >= 0) {
      rig.sway.value += Math.sin(trip.scream * 190) * 2.4;
      rig.sag.value += Math.sin(trip.scream * 230) * 1.6;
    }
    this.faces();
    const b = rig.bus.takeRivets();
    for (const r of b) if (this.phase === 'board') this.props.add('rivet', (r.x + rig.x) * T.view.scale + T.view.x, r.y * T.view.scale + T.view.y, { vx: (hash(r.x) - 0.5) * 700, vy: -500 - 300 * hash(r.y), life: 0.9 });

    const h = this.take.hand();
    this.list.length = 0;
    for (const p of this.people.values()) this.list.push(p);
    // Those further back in the queue stand behind.
    this.list.sort((p, q) => (p.role === 'hand' ? 1 : 0) - (q.role === 'hand' ? 1 : 0) || p.bean.x - q.bean.x);
    const guest = this.list.find((p) => p.role === 'hand');
    this.distance = rig.x;
    rig.update({
      strain: this.shown,
      state: this.phase === 'burst' ? 'burst' : this.phase === 'board' ? 'idle' : 'driving',
      since: this.phase === 'burst' ? this.since : undefined,
      plate: String(this.phase === 'burst' ? 0 : trip.aboard),
      patches: this.patches,
      distance: this.distance,
      rack: this.take.rack,
      heat: this.take.heat,
      leaf: this.phase === 'board' ? this.take.leaf?.() : null,
      lookAt: guest && this.phase === 'board' && this.shown > 0.2 ? { x: guest.bean.x, y: guest.bean.y } : null,
    }, this.list, dt);

    this.drawHand(h, dt);
    this.props.update(dt);
    this.jump.step(dt);
    this.tagJump.step(dt);
    this.money.scale.set(1 + 0.12 * this.jump.value);
    this.tag.scale.set(Math.max(0, 1 + this.tagJump.value));
    if (this.phase === 'board' && this.since > 0.8) this.tag.visible = false;
  }

  private drawHand(h: HandPose | null, dt: number): void {
    const s = this.handDrawn;
    const cord = this.props.hot || this.props.cordHeld;
    const over = !h && this.phase === 'board' && !cord ? this.pick(this.pointer.x, this.pointer.y, 6) : undefined;
    const pose: HandPose = h ?? { x: this.pointer.x, y: this.pointer.y, gesture: this.props.cordHeld ? 'pull' : cord || over ? 'grab' : 'open', angle: cord ? -0.5 : 0, scale: 0.82 };
    // Between its own way and the pointer's the hand does not jump: the difference melts away in a few frames.
    if (!!h !== s.busy) {
      s.busy = !!h;
      s.dx = s.x - pose.x;
      s.dy = s.y - pose.y;
    }
    const k = Math.pow(2, -dt / 0.022);
    s.dx *= k;
    s.dy *= k;
    s.x = pose.x + s.dx;
    s.y = pose.y + s.dy;
    this.hand.update({ ...pose, x: s.x, y: s.y }, dt);
  }

  private faces(): void {
    const { trip, acting } = this;
    const { hold, out } = T.breath;
    const air = { phase: trip.phase, hold, out, strain: this.phase === 'board' ? this.shown : 0 };
    const door = { x: REAR, y: T.shove.y };
    let guest: Person | undefined;
    for (const p of this.people.values()) if (p.role === 'hand') guest = p;
    for (const p of this.people.values()) {
      const b = p.bean;
      p.arms = undefined;
      if (b.layer === LOOSE || p.role === 'loose' || p.role === 'going') {
        const air = this.since < 0.9 || (this.since < 1.5 && Math.abs(b.vx) + Math.abs(b.vy) > 260);
        p.mood = air ? 'flying' : this.since < 1.75 ? 'dazed' : 'annoyed';
        p.lookAt = air ? null : { x: 60, y: -300 };
      } else if (p.role === 'hand') {
        p.mood = this.take.mood(p);
        p.lookAt = { x: REAR + 60, y: b.y };
      } else if (b.layer === INSIDE) {
        if (this.phase === 'leave') {
          p.mood = this.since < T.time.payout + 0.25 ? (this.since > 0.05 + ((b.x + W) / W) * T.time.payout * 0.7 ? 'paying' : 'shocked') : 'squeezed';
          p.lookAt = null;
          continue;
        }
        p.mood = acting.aboard(b, p.look, air, door);
        const near = guest && Math.hypot(guest.bean.x - b.x, guest.bean.y - b.y) < 270 ? guest.bean : null;
        p.lookAt = acting.gaze(b.id) ?? near;
      } else {
        const d = Math.hypot(this.pointer.x - b.x, this.pointer.y - b.y);
        const touched = this.touched(p);
        const far = Math.abs(b.goal - b.x) > 60;
        p.mood = this.phase === 'burst' ? 'shocked' : touched ? 'annoyed' : trip.scream >= 0 ? 'shocked' : far ? 'calm' : p.look.seed < 0.5 ? 'waiting' : 'calm';
        p.lookAt = d < 330 ? this.pointer : { x: REAR, y: -330 };
      }
    }
  }

  /** The palm goes where the pointer goes. Left to its own spring, a gentle pusher is also a slow one and never arrives. */
  private follow(dt: number): void {
    const { palm, pointer } = this;
    const dx = pointer.x - palm.x;
    const dy = pointer.y - palm.y;
    const k = Math.min(1, (T.palm.speed * dt) / Math.max(1, Math.hypot(dx, dy)));
    palm.place(palm.x + dx * k, palm.y + dy * k);
    palm.vx = (dx * k) / dt;
    palm.vy = (dy * k) / dt;
  }

  private touched(p: Person): boolean {
    const { palm } = this;
    return palm.on && Math.hypot(palm.x - p.bean.x, palm.y - p.bean.y) < p.bean.a + palm.radius + 8;
  }

  /** For tests: a trip that has come this far. */
  cheat(n: number): void {
    while (this.trip.aboard < n) {
      this.person(this.rng.range(REAR + 90, -90), this.rng.range(FLOOR - H + 90, FLOOR - 90), INSIDE, 'aboard');
      this.trip.aboard++;
      for (let i = 0; i < 30; i++) this.world.step(1 / 120);
    }
    for (let i = 0; i < 160; i++) this.world.step(1 / 120);
    this.world.drain(() => {});
  }

  state(): Record<string, unknown> {
    const t = this.trip;
    return {
      take: this.take.name, phase: t.scream >= 0 ? 'scream' : this.phase, since: this.since, aboard: t.aboard, strain: t.strain, steady: t.steady, shock: t.shock, breath: t.phase, air: t.air,
      quality: t.quality(), last: { ...t.last }, scream: t.scream, fares: this.fares, trips: this.trips, bursts: this.bursts, best: this.best, inside: this.world.count(INSIDE), fill: this.world.fill, pressure: this.world.pressure,
      queue: this.queue.map((p) => ({ id: p.bean.id, ...this.toScreenFlat(p.bean.x, p.bean.y), mood: p.mood })), hand: this.take.state(),
    };
  }
  private toScreenFlat(x: number, y: number): { x: number; y: number } {
    return { x: x * T.view.scale + T.view.x, y: y * T.view.scale + T.view.y };
  }
}
