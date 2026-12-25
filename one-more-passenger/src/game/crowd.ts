import type { Game, GameEvent } from '../core/index.ts';
import { ACT4, CITY } from '../core/data/act4.ts';
import { Rng } from '../engine/rng.ts';
import { buildOf, type BusRig, type Rider } from '../render/busrig.ts';
import { settle } from '../render/busrig-row.ts';
import { Bunch } from '../render/bunch.ts';
import { bulk, Gang, shareOf } from '../render/gang.ts';
import { Acting, restRing, type PeopleView, type Kind, type Look, type Mood } from '../render/people.ts';
import { lookOf } from '../render/street/moods/looks.ts';
import { INSIDE, LOOSE, OUTSIDE, SqueezeWorld, type Bean, type Opening } from '../squeeze/index.ts';
import { bodyFor, doughFor, FLOOR, type Body } from './shape.ts';
import { Walkers } from './walkers.ts';

// The soft-body world as a mirror of the core's bus. The core says who is where; in here they get a body. Whoever is in the core's lists
// has exactly one person in this world, found by the party's id, and whoever is no longer in them leaves in a way that fits. So the
// picture cannot drift from the numbers, whatever happens and however fast.
//
// In Act II those aboard are too many for that: they are cells of a `CrowdView` (see `dough.ts`). In here are only those at the door and in
// the queue, and whoever has just gone in: they sink into the dough for a moment, and there they become some of the many.

type Party = Game['bus']['riders'][number];
type Grade = 'perfect' | 'good' | 'dull';

export interface Person extends Rider {
  /** The party's id in the core. */
  readonly id: number;
  readonly kind: Kind;
  heads: number;
  bean: Bean;
  look: Look;
  mood: Mood;
  /** They make this face, whatever goes on. */
  act: Mood | null;
  role:
    | 'queue'
    /** In the player's hand. */
    | 'hand'
    /** Aboard for the core. With `entry` they are still on their way through an opening. */
    | 'aboard'
    /** Has arrived, and gets off when their turn comes. */
    | 'leaving'
    /** Thrown out by a burst. */
    | 'loose';
  /** Seconds in this role. */
  since: number;
  entry: Entry | null;
  /** Seconds until they get off. */
  wait: number;
  mark: number;
  /** Rides outside, and has left the squeeze: on the roof rack or on the running board. */
  perch: Perch | null;
  /** Their place in the line. */
  place: number;
  gang: Gang | null;
  /** In a bus inside the bus one stands for many: they are tied on behind. */
  bunch: Bunch | null;
  /** Has just been put into the line: stands there at once. */
  settle?: boolean;
  /** Seconds since they went in, in Act II: how deep they have sunk. */
  deep: number;
  small?: number;
}

/** The giants of Act IV and the last one of all have no body in here: see `city/` and `ending.ts`. */
const ELSEWHERE: ReadonlySet<string> = new Set(ACT4.kinds.map((k) => k.id));

/** So long it takes to become one of the many. */
const SINK = 0.36;

interface Perch {
  place: 'roof' | 'step';
  i: number;
  /** Seconds there. */
  t: number;
}

/** So many ride outside when there is a place for them. */
const PERCHES = { roof: 3, step: 3 } as const;

interface Entry {
  hole: string;
  t: number;
  /** Seconds of flight from the queue to the opening. */
  fly: number;
  /** They wriggle in the frame until then; after that they are in, whatever the crowd says. */
  until: number;
  speed: number;
  grade: Grade;
  /** Forced through: touches nobody for a moment. */
  forced: number;
}

/** More than this many are not drawn aboard: a face would be a dot, and nobody can count them. */
export const MOST_DRAWN = 150;
const MOST_BODIES = 192;
/** So far to the rear of the bus somebody may stand: with bundles as large as houses the line is a long one. */
const AWAY = { few: 1100, many: 12000 } as const;
export const LINE = { front: 160, step: 100, pace: 420 };
const SIZE = 56;

export interface CrowdHooks {
  /** Somebody is through an opening. `slow` = they were stuck in it for a while. */
  in?: (who: Person, hole: string, slow: boolean) => void;
  /** Two people knock together, or somebody the wall. `force` about 1 for a hearty shove. */
  hit?: (x: number, y: number, force: number) => void;
  /** Somebody lands in the street. */
  land?: (x: number, force: number, id: number) => void;
}

/** Of a group of hundreds this many are drawn: more would be crumbs without a face. The bundle itself is as large as they are many. */
const MOST = 34;
class Horde extends Gang {
  override readonly swell: number;
  constructor(of: string, n: number, seed: number, one: (seed: number) => Look) {
    super(of, Math.min(MOST, n), seed, one);
    this.swell = Math.max(1, (SIZE * bulk(n)) / 80);
  }
}

export class Crowd {
  readonly world: SqueezeWorld;
  readonly acting = new Acting();
  readonly walkers = new Walkers();
  /** By the party's id. */
  readonly people = new Map<number, Person>();
  body: Body;
  /** Who hangs on at the door, or is in the hand. */
  guest: Person | null = null;
  /** Somebody in the queue who makes an entrance: they walk by themselves, and everybody looks. See `debut.ts`. */
  star: { who: Person; own: Mood; others: Mood | null; on: boolean } | null = null;
  /** Whoever is in the hand has had enough and looks at the player. */
  stares = false;
  /** The free hand touches people in the street. */
  readonly palm;
  rig: BusRig | null = null;
  hooks: CrowdHooks = {};
  /** Act II: those aboard are somebody else's. How large a head is among them, in units of this room. */
  soft = false;
  cell = 40;
  /** One of the many, for whoever has to leave: how they look, and where they were. */
  one: (i: number) => { look: Look; x: number; y: number; r: number } | null = () => null;
  private readonly byBean = new Map<number, Person>();
  private readonly list: Person[] = [];
  private readonly rng: Rng;
  private key = '';
  private mark = 0;
  private dirty = true;
  /** Steps until it looks again, even when nothing was said. */
  private look = 0;
  private hung = 0;

  /** `level`: the bus that this is about. `game` has to be the view of it, see `view.ts`. */
  constructor(public game: Game, seed = 5, private readonly level = 0) {
    this.rng = new Rng(seed);
    this.body = this.measure();
    this.world = new SqueezeWorld({ container: this.body.spec, groundY: 0, minX: this.body.rear - AWAY.few, maxX: 1400, seed: 3 });
    this.palm = this.world.addPusher({ radius: 22, force: 0.7, layer: OUTSIDE });
    this.walkers.onLand = (x, v, id) => this.hooks.land?.(x, v / 900, id);
  }

  // ------------------------------------------------------------------------------------------------------------------ the body

  private measure(): Body {
    const { sheet, openings, people } = this.game.live();
    const wide = (this.game.state.parts['wide-door'] ?? 0) > 0;
    // In Act IV they all stay aboard, and the belly is as large as they are many. It grows in small steps.
    const room = this.game.city ? Math.pow(1.02, Math.round(Math.log(Math.max(CITY.start, people)) / Math.log(1.02))) : sheet.room;
    this.key = `${room.toFixed(2)} ${openings.join()} ${wide} ${this.soft}`;
    if (this.soft) return doughFor(room, openings);
    return bodyFor(sheet.room, openings, wide);
  }

  /** The rules have changed the room or the holes: the belly follows. */
  private grow(seconds: number): boolean {
    const was = this.key;
    const next = this.measure();
    if (was === this.key) return false;
    const by = next.rear - this.body.rear;
    this.body = next;
    this.world.container!.reshape(next.spec, seconds);
    this.rig?.reshape(next.spec.corners);
    this.world.minX = next.rear - (this.soft ? AWAY.many : AWAY.few);
    // The whole street stands a little further back: nobody has to walk for that.
    if (this.soft) for (const p of this.people.values()) if (p.bean.layer !== INSIDE) p.bean.x += by;
    this.line();
    return true;
  }

  opening(id: string): Opening | undefined {
    return this.world.container!.opening(id);
  }

  // ------------------------------------------------------------------------------------------------------------------- people

  private make(p: Party, x: number, y: number, layer: typeof INSIDE | typeof OUTSIDE, role: Person['role'], small = false): Person {
    const kind = p.kind as Kind;
    const look = lookOf(kind, p.id * 17 + 3);
    const own = (p.id * 0.618034) % 1;
    const many = this.soft && p.people > 1;
    const rest = many ? Math.min(80, SIZE * bulk(p.people)) : kind === 'cat' ? 40 : (p.kind === 'pupil' ? 0.82 : 1) * Math.min(80, SIZE * Math.pow(Math.max(0.5, p.load), 0.36) * (0.94 + 0.12 * own));
    const build = many ? { legs: rest * shareOf(Math.min(MOST, p.people)), tall: 0, pear: 0.04 } : buildOf(look, rest);
    const bean = this.world.add({ x, y, rest: small ? 15 : rest, layer, ...build });
    if (small) this.world.resize(bean.id, rest);
    const who: Person = { id: p.id, kind, heads: p.people, bean, look, mood: 'calm', act: null, role, since: 0, entry: null, wait: 0, mark: this.mark, perch: null, place: x, gang: many ? new Horde(p.kind, p.people, p.id * 7 + 1, (s) => lookOf(kind, s)) : null, bunch: this.level > 0 && p.people > 1 ? new Bunch(p.people, p.id * 7 + 1, (s) => lookOf(kind, s)) : null, deep: 0 };
    this.people.set(p.id, who);
    this.byBean.set(bean.id, who);
    return who;
  }

  private drop(who: Person): void {
    this.world.remove(who.bean.id);
    this.acting.forget(who.bean.id);
    this.byBean.delete(who.bean.id);
    this.people.delete(who.id);
    if (this.guest === who) this.guest = null;
    if (this.star?.who === who) this.star = null;
  }

  *beans(layer: number): Iterable<Bean> {
    for (const b of this.world.beans) if (b.layer === layer) yield b;
  }
  get inside(): Iterable<Bean> {
    return this.beans(INSIDE);
  }
  person(id: number | undefined): Person | undefined {
    return id === undefined ? undefined : this.people.get(id);
  }
  /** How many of the many are drawn. */
  many: () => number = () => 0;
  /** Heads aboard as they are drawn, by whomever. */
  get drawn(): number {
    let n = this.soft ? this.many() : 0;
    for (const p of this.people.values()) if (p.role === 'aboard') n += p.heads;
    return n;
  }
  /** The tin gives way, and Act II begins: those aboard go on as some of the many. Returns how many were in the picture. */
  melt(): number {
    let n = 0;
    for (const p of [...this.people.values()]) {
      if (p.role !== 'aboard' && p.role !== 'leaving') continue;
      n += p.heads;
      this.drop(p);
    }
    this.dirty = true;
    return n;
  }
  /** `soft` has changed: be the box that goes with it. */
  turn(): void {
    this.grow(0);
  }
  /** Heads that have arrived and are not out of the door yet. For the core they are gone already. */
  get leaving(): number {
    let n = 0;
    for (const p of this.people.values()) if (p.role === 'leaving') n += p.heads;
    return n;
  }
  /** For the tests: whoever is aboard for the core, but not yet inside for the eye. */
  get outside(): number {
    let n = 0;
    for (const p of this.people.values()) if (p.role === 'aboard' && p.bean.layer !== INSIDE) n++;
    return n;
  }

  /** Somebody in the queue near a place. */
  pick(x: number, y: number, slack = 26, wanted?: number): Person | undefined {
    let best: Person | undefined;
    let least = slack;
    for (const p of this.people.values()) {
      if (p.role !== 'queue' && p.role !== 'hand') continue;
      const b = p.bean;
      // Legs count too.
      const d = Math.hypot(b.x - x, (b.y - y) * (y > b.y ? 0.7 : 1)) - b.a * (p.id === wanted ? 1.6 : 1.1);
      if (d < least) {
        least = d;
        best = p;
      }
    }
    return best;
  }

  // ---------------------------------------------------------------------------------------------------------- from the core

  /** Begin with the bus as it is: a new game, or a loaded one. Nobody moves until they have settled. */
  reset(game: Game): void {
    this.game = game;
    this.world.clear();
    if (this.world.container!.broken) this.world.mend();
    this.people.clear();
    this.byBean.clear();
    this.walkers.clear();
    this.acting.clear();
    this.guest = null;
    this.star = null;
    this.beckons = null;
    this.mark = 0;
    this.perchLater = -1;
    this.body = this.measure();
    this.world.container!.reshape(this.body.spec, 0);
    this.world.minX = this.body.rear - (this.soft ? AWAY.many : AWAY.few);
    this.dirty = true;
    const { bus } = game;
    const { rear, w, h } = this.body;
    if (!this.soft) for (const p of bus.riders) {
      if (this.people.size >= MOST_DRAWN) break;
      if (p.kind === 'parcel') continue;
      this.make(p, rear + 60 + this.rng.next() * (w - 120), FLOOR - 60 - this.rng.next() * (h - 150), INSIDE, 'aboard');
    }
    this.sync();
    this.perchSome(true);
    for (const o of this.world.container!.openings) this.world.container!.setOpen(o.id, bus.phase === 'board' || bus.phase === 'arrive' ? 1 : 0, true);
    for (let i = 0; i < 110; i++) this.world.step(1 / 120);
    this.world.drain(() => {});
  }

  /** Everything the core tells goes through here, in order. */
  note(e: GameEvent): void {
    if ('level' in e && e.level !== this.level) return;
    switch (e.type) {
      case 'shoved': {
        const { shove } = e;
        const { fill } = this.game.live();
        // As long as the next one has to wait, this one may wriggle.
        const until = Math.max(0.18, this.game.bus.next - 0.08);
        shove.parties.forEach((p, i) => {
          const who = this.people.get(p.id) ?? (this.soft && shove.by === 'crew' && i < 2 && !ELSEWHERE.has(p.kind) ? this.thrown(p, i) : undefined);
          if (!who) return;
          const mine = i === 0 && shove.by === 'you';
          this.goIn(who, shove.opening, { fly: mine ? 0 : 0.13 + 0.05 * i, until: mine ? until : until + 0.2, grade: shove.grade, speed: 640 + 420 * shove.charge + 160 * (1 - fill) });
        });
        break;
      }
      case 'spilled':
        this.spill(e.parties);
        break;
      case 'burst':
        this.burst();
        break;
      case 'antic':
        if (e.what === 'off' && e.party) this.letOut(e.party.id);
        // They take each other by the hand, all the way back.
        if (e.what === 'chain') this.game.bus.queue.slice(0, e.n).forEach((p, i) => {
          const who = this.people.get(p.id);
          if (who?.role === 'queue') this.world.walk(who.bean.id, this.soft ? who.place + 50 : this.body.rear - LINE.front + 34 - 66 * i, 700);
        });
        break;
      case 'phase':
        this.phase(e.phase);
        break;
      case 'bought':
        if (e.part === 'roof-rack' || e.part === 'running-board') this.perchLater = 1.1;
        break;
      default:
    }
    this.dirty = true;
  }

  // ----------------------------------------------------------------------------------------------------------------- outside

  /** Seconds until those who prefer the fresh air climb out to a place that has just been bolted on. */
  private perchLater = -1;

  private free(place: Perch['place']): number[] {
    if (this.soft) return [];
    const { parts } = this.game.state;
    if (!parts[place === 'roof' ? 'roof-rack' : 'running-board']) return [];
    const all = Array.from({ length: PERCHES[place] }, (_, i) => i);
    for (const p of this.people.values()) if (p.perch?.place === place) all[p.perch.i] = -1;
    return all.filter((i) => i >= 0);
  }

  /** Out of the squeeze with them, and up there. */
  private climb(who: Person, place: Perch['place'], i: number, at: 'there' | 'street' | 'here'): void {
    const b = who.bean;
    who.perch = { place, i, t: at === 'there' ? 9 : 0 };
    who.entry = null;
    this.world.remove(b.id);
    this.byBean.delete(b.id);
    b.layer = INSIDE;
    b.slotIn = -1;
    b.ghost = false;
    b.squeeze = b.wall = b.midX = b.midY = 0;
    b.ray.set(restRing(who.look, b.rest));
    const goal = this.seat(who.perch, b);
    if (at !== 'here') {
      b.x = goal.x;
      b.y = at === 'there' ? goal.y : place === 'roof' ? goal.y + 130 : -b.legs - b.a;
      b.vx = b.vy = 0;
    }
  }

  /** Where the middle of their body belongs, in the engine's room. */
  private seat({ place, i }: Perch, b: Bean): { x: number; y: number } {
    const { rig } = this;
    const o = { x: 0, y: 0 };
    if (!rig) return o;
    if (place === 'roof') {
      const at = this.game.state.parts['hatch'] ? 0.72 : 0.5;
      rig.bus.onRoof(at, [-140, -20, 98][i]!, 92 + 10 * (i % 2), o);
      o.y -= b.a * 0.42;
    } else {
      rig.bus.onSkirt([0.9, 0.78, 0.66][i]!, 0, 50, o);
      o.y -= b.legs + b.a * 0.98;
    }
    return rig.toRoom(o.x, o.y);
  }

  /** Some of those aboard go outside, if there is a place and enough of them. `there` = they have been there all the time. */
  private perchSome(there: boolean): void {
    if (!this.rig || this.soft) return;
    const list = [...this.people.values()].filter((p) => p.role === 'aboard' && !p.entry && !p.perch && p.kind === 'regular');
    if (list.length < 6) return;
    for (const place of ['step', 'roof'] as const) {
      for (const i of this.free(place)) {
        // Whoever is nearest to it, as if they had seen it first.
        const up = place === 'roof' ? 1 : -1;
        list.sort((a, b) => up * (a.bean.y - b.bean.y));
        const who = list.shift();
        if (who) this.climb(who, place, i, there ? 'there' : 'here');
      }
    }
  }

  private stepPerches(dt: number): void {
    if (this.perchLater > 0 && (this.perchLater -= dt) <= 0) this.perchSome(false);
    const { lean } = this.world;
    for (const p of this.people.values()) {
      const { perch } = p;
      if (!perch) continue;
      perch.t += dt;
      const b = p.bean;
      const goal = this.seat(perch, b);
      // On springs: they sway, and in a curve they hang out.
      const [k, c] = [330, 12];
      b.vx += ((goal.x - b.x) * k - b.vx * c + 0.3 * lean) * dt;
      b.vy += ((goal.y - b.y) * k - b.vy * c) * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      const own = perch.i * 2.1 + (perch.place === 'roof' ? 1 : 0);
      const want = Math.max(-0.4, Math.min(0.4, 0.09 * Math.sin(perch.t * 2.2 + own) + b.vx * 0.0011));
      b.tilt += (want - b.tilt) * (1 - Math.pow(2, -dt / 0.06));
    }
  }

  private phase(phase: string): void {
    const shell = this.world.container!;
    if (phase === 'pull') {
      // The doors shut: nobody stays in the frame.
      for (const p of this.people.values()) if (p.entry) this.force(p, true);
      for (const o of shell.openings) shell.setOpen(o.id, 0);
      if (this.guest) this.letGo(this.guest);
      this.guest = null;
    } else if (phase === 'arrive' || phase === 'recover' || phase === 'change') {
      // The act may change straight out of a burst: they get up all the same.
      if (phase === 'recover' || (phase === 'change' && [...this.people.values()].some((p) => p.role === 'loose'))) {
        this.sendAway();
        this.world.mend();
      }
      for (const o of shell.openings) shell.setOpen(o.id, 1);
    }
  }

  /** One more look at the lists of the core. Whoever is new gets a body, whoever is gone leaves. */
  private sync(): void {
    this.dirty = false;
    this.look = 24;
    const { bus } = this.game;
    this.mark++;
    if (this.grow(0.7)) this.look = 6;
    let aboard = 0;
    for (const p of this.people.values()) if (p.role === 'aboard') aboard++;
    for (const p of bus.riders) {
      // A load that was folded further in lies on the floor: that is a parcel, and nobody that one could draw a face on.
      if (p.kind === 'parcel' || ELSEWHERE.has(p.kind)) continue;
      let who = this.people.get(p.id);
      if (!who) {
        if (this.soft || aboard >= MOST_DRAWN) continue;
        const outside = this.climbUp(p, aboard);
        if (outside) {
          outside.mark = this.mark;
          aboard++;
          continue;
        }
        // No room for another body until some of the old riders are out of the door.
        if (this.world.beans.length >= MOST_BODIES) {
          this.look = 2;
          continue;
        }
        who = this.boardAlone(p);
        aboard++;
      } else if (who.role !== 'aboard') this.goIn(who, 'door', { fly: 0.12, until: 0.3, grade: 'good', speed: 800 });
      who.mark = this.mark;
      // The bus inside this one takes some of them away.
      if (who.bunch) who.heads = who.bunch.people = p.people;
    }
    const riding = bus.phase === 'ride';
    bus.queue.forEach((p, i) => {
      if (ELSEWHERE.has(p.kind)) return;
      let who = this.people.get(p.id);
      if (!who) {
        if (this.world.beans.length >= MOST_BODIES + 6) return;
        const last = this.body.rear - LINE.front - i * (this.soft ? 150 : LINE.step);
        // At the next stop they have been standing for a while; at this one they come running.
        const runs = !riding && this.mark >= 2;
        const x = runs ? Math.min(this.body.rear - 620, last - 220, this.tail() - 90) : last;
        who = this.make(p, x, -90, OUTSIDE, 'queue');
        if (this.soft && !runs) who.settle = true;
        // Behind the last of them, and no bundle inside another one.
        if (this.soft && runs) who.bean.x = Math.min(x, this.tail(who) - 60 - this.half(who));
        // On their feet: whoever begins with them in the road is thrown over the roofs.
        who.bean.y = -who.bean.legs - who.bean.a;
      } else if (who.role === 'hand') this.letGo(who);
      who.mark = this.mark;
    });
    const held = bus.hand && this.people.get(bus.hand.party.id);
    if (held) {
      if (held.role !== 'hand') this.take(held);
      held.mark = this.mark;
    }
    const gone: Person[] = [];
    for (const who of this.people.values()) if (who.mark !== this.mark && who.role !== 'loose' && who.role !== 'leaving') gone.push(who);
    if (gone.length > 0) this.gone(gone, bus.phase);
    this.line();
  }

  /** Where the queue ends. Whoever comes running starts behind it. */
  private tail(but?: Person): number {
    let x = this.body.rear;
    for (const p of this.people.values()) if (p.role === 'queue' && p !== but) x = Math.min(x, this.soft ? Math.min(p.bean.x, p.place) - this.half(p) : p.bean.x - p.bean.a);
    return x;
  }
  /** Half the width that somebody takes in the line, as they are drawn. */
  half(p: Person): number {
    return p.bean.rest * (p.gang ? p.gang.swell * 0.94 : 0.92);
  }
  /** Whoever is as large as a house has long legs. */
  pace(p: Person): number {
    return LINE.pace * (p.gang ? Math.max(1, p.gang.swell) : 1);
  }
  /** How high the line stands between these two places, over the road: for a hand that wants to rest above it. */
  high(from: number, to: number): number {
    let y = 0;
    for (const p of this.people.values()) {
      if (p.role !== 'queue' && p.role !== 'hand') continue;
      const r = p.bean.rest * (p.gang?.swell ?? 1);
      if (p.bean.x + r > from && p.bean.x - r < to) y = Math.max(y, r * (p.gang ? 2.25 : 2.6));
    }
    return y;
  }

  /** Routine people were sitting on the floor all the time, one might think: they pop up between the others. */
  private boardAlone(p: Party): Person {
    const { rear, w } = this.body;
    const phase = this.game.bus.phase;
    const quick = phase === 'arrive' || phase === 'recover' || phase === 'board';
    const x = rear + 60 + this.rng.next() * (w - 120);
    const who = this.make(p, x, FLOOR - (quick ? 24 : 120), INSIDE, 'aboard', quick);
    if (quick) this.world.kick(who.bean.id, this.rng.range(-60, 60), -this.rng.range(240, 460), this.rng.range(-2, 2));
    return who;
  }

  /** Of the routine people some never go in: they step up to the board, or are on the roof already. */
  private climbUp(p: Party, aboard: number): Person | null {
    const { phase } = this.game.bus;
    if (!this.rig || p.kind !== 'regular' || aboard < 3 || (phase !== 'arrive' && phase !== 'recover')) return null;
    for (const place of ['step', 'roof'] as const) {
      const [i] = this.free(place);
      if (i === undefined) continue;
      const who = this.make(p, 0, -90, INSIDE, 'aboard');
      this.climb(who, place, i, 'street');
      return who;
    }
    return null;
  }

  private gone(list: Person[], phase: string): void {
    const aboard = list.filter((p) => p.role === 'aboard');
    if (phase === 'arrive' || phase === 'change') {
      // Whoever is next to the cab is first at the door.
      aboard.sort((a, b) => b.bean.x + b.bean.y * 0.4 - (a.bean.x + a.bean.y * 0.4));
      const long = Math.min(0.62, 0.12 + aboard.length * 0.02);
      aboard.forEach((p, i) => {
        this.world.release(p.bean.id);
        p.entry = null;
        p.role = 'leaving';
        p.since = 0;
        p.wait = 0.03 + (long * i) / aboard.length;
      });
    } else for (const p of aboard) this.drop(p);
    for (const p of list) {
      if (p.role !== 'queue' && p.role !== 'hand') continue;
      if (phase === 'ride' && p.bean.layer !== INSIDE) this.walk('missed', p, p.mood, this.rig?.street ?? null, { lane: 0 });
      this.drop(p);
    }
  }

  // ------------------------------------------------------------------------------------------------------------ in and out

  private goIn(who: Person, hole: string, o: { fly: number; until: number; grade: Grade; speed: number }): void {
    if (this.guest === who) this.guest = null;
    who.role = 'aboard';
    who.since = 0;
    who.entry = { hole, t: 0, forced: 0, ...o };
    const b = who.bean;
    if (o.fly > 0) {
      b.ghost = true;
      this.world.kick(b.id, 0, -300, 2);
    } else {
      this.world.release(b.id);
      this.world.pop(b.id, hole, o.speed);
    }
  }

  private stepEntries(dt: number): void {
    const { world } = this;
    for (const who of this.people.values()) {
      const e = who.entry;
      if (!e) continue;
      const b = who.bean;
      const o = this.opening(e.hole) ?? this.opening('door')!;
      e.t += dt;
      if (e.fly > 0) {
        e.fly -= dt;
        world.grab(b.id, o.cx + o.nx * (b.a + 10), o.cy + o.ny * (b.a + 10), 7);
        if (e.fly <= 0) {
          b.ghost = false;
          world.release(b.id);
          world.pop(b.id, e.hole, e.speed);
          e.t = 0;
        }
        continue;
      }
      if (e.forced > 0) {
        e.forced -= dt;
        if (e.forced <= 0 || (b.layer === INSIDE && b.slotIn < 0)) this.force(who, b.layer !== INSIDE);
        continue;
      }
      if (e.t < 0.3 && e.t < e.until) continue;
      if (e.t < e.until) {
        // In the frame, half in and half out: a wriggle at a time.
        const u = (e.t - 0.3) / Math.max(0.05, e.until - 0.3);
        const deep = (-0.3 + 0.75 * u) * b.a + 5 * Math.sin(e.t * 24);
        const side = 7 * Math.sin(e.t * 17);
        world.grab(b.id, o.cx - o.nx * deep + o.ny * side, o.cy - o.ny * deep - o.nx * side, 2.6);
      } else {
        b.ghost = true;
        e.forced = 0.16;
        world.grab(b.id, o.cx - o.nx * 1.5 * b.a, o.cy - o.ny * 1.5 * b.a, 8);
      }
    }
  }

  /** They are in now. `jump` = put them there, wherever they are. */
  private force(who: Person, jump: boolean): void {
    const e = who.entry!;
    const b = who.bean;
    const o = this.opening(e.hole) ?? this.opening('door')!;
    who.entry = null;
    b.ghost = false;
    this.world.release(b.id);
    if (jump && b.layer !== INSIDE) {
      b.layer = INSIDE;
      b.slotIn = -1;
      b.x = o.cx - o.nx * 1.15 * b.a;
      b.y = o.cy - o.ny * 1.15 * b.a;
      b.vx = -o.nx * 200;
      b.vy = -o.ny * 200;
    }
    this.hooks.in?.(who, e.hole, e.until > 0.5);
  }

  /** Out of the door again, on their own two feet. */
  private letOut(id: number): void {
    const who = this.people.get(id);
    if (!who) return void (this.soft && this.leave(1, id));
    const o = this.opening('door')!;
    who.bean.spin = -3;
    this.walk('off', who, 'flying', (who.perch ? (who.perch.place === 'roof' ? this.rig?.roofers : this.rig?.steppers) : this.rig?.crowd) ?? null, {
      dir: -1, lane: 1, x: who.perch ? who.bean.x : o.cx - 30, y: who.perch ? who.bean.y : o.cy, vx: -380, vy: -520,
    });
    this.drop(who);
  }

  private take(who: Person): void {
    if (this.guest && this.guest !== who) this.letGo(this.guest);
    this.guest = who;
    who.role = 'hand';
    who.since = 0;
    who.bean.ghost = false;
  }

  /** Back into the queue. */
  private letGo(who: Person): void {
    if (this.guest === who) this.guest = null;
    who.role = 'queue';
    who.since = 0;
    this.world.release(who.bean.id);
  }

  /** The entrance is over: back into the line. */
  exit(): void {
    this.star = null;
    this.line();
  }

  /** They stand in line; the first one is at the door. Whoever waits to be asked has a place of their own, second in line, and lets the others by. */
  private line(): void {
    const waits = this.game.mood?.guest;
    if (this.soft) return this.lineUp(waits);
    let i = 0;
    for (const p of this.game.bus.queue) {
      const who = this.people.get(p.id);
      if (!who || who.role !== 'queue') continue;
      if (who === this.guest) continue;
      if (waits !== undefined && i === 1) i++;
      who.place = this.body.rear - LINE.front - (p.id === waits ? 1 : i++) * LINE.step;
      if (who !== this.star?.who) this.world.walk(who.bean.id, who.place, LINE.pace);
    }
  }

  /** Bundles need as much room as they are wide. */
  private lineUp(waits: number | undefined): void {
    const { guest } = this;
    // Behind the one who hangs at the door, however large they are.
    let x = Math.min(this.body.rear - LINE.front + 56, guest ? this.waitX(guest.bean) - this.half(guest) : Infinity);
    let i = 0;
    const put = (who: Person): void => {
      const half = this.half(who);
      who.place = x - half;
      x -= 2 * half;
      i++;
      if (who.settle) {
        who.settle = false;
        who.bean.x = who.place;
      }
      if (who !== this.star?.who) this.world.walk(who.bean.id, who.place, this.pace(who));
    };
    const asks = waits === undefined ? undefined : this.people.get(waits);
    for (const p of this.game.bus.queue) {
      const who = this.people.get(p.id);
      if (!who || who.role !== 'queue' || who === this.guest || who === asks) continue;
      if (i === 1 && asks?.role === 'queue') put(asks);
      put(who);
    }
    if (i < 2 && asks?.role === 'queue') put(asks);
  }

  /** A conductor has somebody by the collar who was not in the line: they come flying from behind the others. */
  private thrown(p: Party, i: number): Person | undefined {
    if (this.world.beans.length >= MOST_BODIES) return undefined;
    const o = this.opening('door')!;
    const who = this.make(p, o.cx - 150 - 60 * i, o.cy + 40 - 60 * i, OUTSIDE, 'aboard');
    who.bean.ghost = true;
    return who;
  }

  /** Whoever comes back from the door, and whoever has to get past others who are behind them in the line, slips through between them. */
  private stepLine(): void {
    const { queue } = this.game.bus;
    const waits = this.game.mood?.guest;
    let ahead = -Infinity;
    for (let i = queue.length - 1; i >= 0; i--) {
      const who = this.people.get(queue[i]!.id);
      if (!who || who.role !== 'queue') continue;
      const { bean } = who;
      if (who.id === waits) {
        bean.ghost = true;
        continue;
      }
      if (who !== this.guest && who !== this.star?.who) bean.ghost = who.since < 0.3 || bean.x < ahead + (bean.ghost ? 40 : 0);
      ahead = Math.max(ahead, bean.x);
    }
  }

  /** Is somebody still in the frame of this opening? */
  busy(hole: string): boolean {
    for (const p of this.people.values()) if (p.entry && p.entry.hole === hole && p.entry.until - p.entry.t > 0.1) return true;
    return false;
  }

  /** The first in line hops on and holds on to the frame. */
  private stepGuest(): void {
    const { bus } = this.game;
    if (bus.hand || bus.phase !== 'board') {
      if (this.guest && this.guest.role === 'queue') this.letGo(this.guest);
      return;
    }
    const waits = this.game.mood?.guest;
    const next = bus.queue.find((p) => p.id !== waits);
    const first = next && this.people.get(next.id);
    if (this.guest && this.guest !== first && this.guest.role === 'queue') this.letGo(this.guest);
    if (!this.guest && first && first.role === 'queue' && first !== this.star?.who && !this.busy('door') && first.bean.x > (this.soft ? first.place : this.body.rear - LINE.front) - 90) {
      this.guest = first;
      first.bean.ghost = false;
      this.hung = 0;
      this.world.kick(first.bean.id, 60, -460, -1);
      this.line();
    }
    if (!this.guest) return;
    const b = this.guest.bean;
    const o = this.opening('door')!;
    this.hung += 1 / 120;
    this.world.grab(b.id, this.waitX(b), o.cy + Math.sin(this.hung * 5) * 3, 2);
  }
  /** "Me!" Whoever is next hops, for a player who has not seen that it is their turn. */
  beckon(): void {
    const first = this.guest ?? this.people.get(this.game.bus.queue[0]?.id ?? -1);
    if (!first || first.role !== 'queue' || first.act) return;
    this.world.kick(first.bean.id, 0, -560, 1.4);
    first.act = 'paying';
    this.beckons = { who: first, left: 1.1 };
  }
  /** So many were aboard when it was looked at last. */
  private told = 0;
  private beckons: { who: Person; left: number } | null = null;

  /** Where somebody hangs who waits at the door. */
  waitX(b: Bean): number {
    return this.opening('door')!.ax - 30 - b.a * 0.85;
  }

  /** Act II: a little further in, a little smaller, and gone: somebody else draws them now, among all the others. */
  private stepDeep(dt: number): void {
    for (const p of [...this.people.values()]) {
      if (p.role !== 'aboard' || p.entry) continue;
      const b = p.bean;
      p.deep += dt;
      const o = this.opening('door')!;
      const u = Math.min(1, p.deep / SINK);
      b.ghost = true;
      this.world.grab(b.id, b.x + 150 + 90 * ((p.id * 0.618) % 1), b.y + (o.cy - 120 - 150 * ((p.id * 0.381) % 1) - b.y) * 0.4, 1.6);
      // To the size of those who are there already.
      const goal = Math.min(1, (this.cell * 0.56) / (b.rest * (p.gang ? shareOf(p.gang.members.length) : 1)));
      p.small = 1 + (goal - 1) * u * u * (3 - 2 * u);
      if (p.deep >= SINK) this.drop(p);
    }
  }

  /** So many of the many come out of the door and run home. */
  leave(n: number, since: number): void {
    const o = this.opening('door')!;
    for (let i = 0; i < n; i++) {
      const id = Math.floor(since * 1000) + i * 7;
      const one = this.one(i);
      if (!one) continue;
      const own = (id * 0.754877) % 1;
      this.stray('off', one.look, o.cx + 10, o.cy + 20 * (own - 0.5), Math.max(34, one.r), { dir: own < 0.35 ? -1 : 1, lane: 0.3 + 0.7 * own, vx: -260 + 640 * own, vy: -420 - 380 * ((id * 0.5698) % 1) });
    }
  }
  private strays = 1e7;
  /** They have nothing more to do with the bus. Whoever came in a bundle goes one by one. */
  private walk(way: 'off' | 'missed' | 'spilled' | 'risen', p: Person, mood: Mood, from: PeopleView | null, o: { dir?: number; lane?: number; wait?: number; vx?: number; vy?: number; x?: number; y?: number }): void {
    const b = p.bean;
    if (!p.gang) this.walkers.add(way, b, p.look, mood, from, o);
    if (!p.gang && !p.bunch) return;
    // Of a bunch a few run along, enough to see that it was one.
    const size = b.rest * (p.gang?.swell ?? 1.15);
    const { x = b.x, y = b.y, vx = b.vx, vy = b.vy, lane = 0.5, wait = 0 } = o;
    (p.gang ? p.gang.members.slice(0, 14) : p.bunch!.members.slice(0, Math.min(4, p.bunch!.people - 1))).forEach((m, i) => {
      const own = (this.strays * 0.618034) % 1;
      const rest = Math.max(30, size * m.r * 0.9);
      const [dx, dy] = [Math.cos(m.a) * m.d * size, Math.sin(m.a) * m.d * size];
      const bean = { id: this.strays++, x, y, vx, vy, tilt: 0, rest, ray: new Float32Array(28).fill(rest), spin: b.spin * (0.6 + 0.8 * own) };
      this.walkers.add(way, bean as unknown as Bean, m.look, mood, null, {
        ...o, x: x + dx, y: Math.min(-rest, y + dy), vx: way === 'missed' || way === 'risen' ? vx : vx + dx * 4, vy: way === 'missed' || way === 'risen' ? vy : vy + dy * 5, lane: Math.min(1, 0.6 * lane + 0.5 * own), wait: wait + 0.06 * i,
      });
    });
  }
  private stray(way: 'off' | 'spilled', look: Look, x: number, y: number, rest: number, o: { dir?: number; lane?: number; wait?: number; vx?: number; vy?: number }): void {
    const ray = new Float32Array(28).fill(rest);
    const spin = way === 'spilled' ? (((this.strays * 0.618) % 1) - 0.5) * 16 : -2;
    this.walkers.add(way, { id: this.strays++, x, y, vx: 0, vy: 0, tilt: 0, rest, ray, spin } as unknown as Bean, look, 'flying', null, o);
  }

  /** A parcel has torn in the street at x, in units of the room: `n` of those who were in it sit there and see stars. They get up by `walkers.rise`. */
  topple(x: number, y: number, n: number, rest: number): void {
    for (let i = 0; i < n; i++) {
      const one = this.one(this.strays % 997);
      if (!one) return;
      const own = (i * 0.618034 + 0.2) % 1;
      this.stray('spilled', one.look, x + (own - 0.5) * 120, y - 60 * ((i * 0.5698) % 1), rest, { dir: -1, lane: 0.25 + 0.75 * ((i * 0.754877) % 1), vx: (own - 0.5) * 1100, vy: -380 - 620 * ((i * 0.381966) % 1) });
    }
  }

  private stepLeaving(dt: number): void {
    for (const p of this.people.values()) {
      if (p.role !== 'leaving') continue;
      p.wait -= dt;
      if (p.wait > 0) continue;
      const b = p.bean;
      const own = (p.id * 0.754877) % 1;
      // Over the skirt and into the street, in front of the bus.
      this.walkers.add('off', b, p.look, 'flying', (p.perch ? (p.perch.place === 'roof' ? this.rig?.roofers : this.rig?.steppers) : this.rig?.crowd) ?? null, { dir: 1, lane: own, vx: 260 + 520 * own, vy: -520 - 420 * ((p.id * 0.569840) % 1) });
      this.drop(p);
    }
  }

  /** Those who hung out at the back when it pulled away in the last moment. */
  private spill(parties: readonly Party[]): void {
    const o = this.opening('door')!;
    let out = 0;
    parties.forEach((q, i) => {
      const p = this.people.get(q.id);
      if (!p) {
        // Those who were inside already: as many of them as fit through the door in a moment.
        for (let n = 0; this.soft && n < q.people && out < 26; n++) {
          const one = this.one(out++);
          const own = (out * 0.618034) % 1;
          if (one) this.stray('spilled', one.look, o.cx - 30 - 40 * own, o.cy - 30 + 60 * ((out * 0.38) % 1), Math.max(34, one.r), { dir: -1, lane: 0.2 + 0.8 * own, vx: -240 - 700 * own, vy: -200 - 620 * ((out * 0.5698) % 1) });
        }
        return;
      }
      const own = (q.id * 0.618034) % 1;
      p.bean.spin = -6 - 8 * own;
      this.walk('spilled', p, 'flying', this.rig?.crowd ?? null, {
        dir: -1, lane: 0.2 + 0.7 * own, x: o.cx - 30 - 60 * own, y: o.cy - 20 + 60 * (i % 3) - 50, vx: -260 - 560 * own, vy: -240 - 460 * ((q.id * 0.569840) % 1),
      });
      this.drop(p);
    });
  }

  private burst(): void {
    const { world } = this;
    for (const p of [...this.people.values()]) {
      if (p.perch) {
        // They go with the metal that they were holding on to.
        const own = (p.id * 0.618034) % 1;
        const up = p.perch.place === 'roof';
        p.bean.spin = 7 * (own > 0.5 ? 1 : -1);
        this.walk('spilled', p, 'flying', up ? this.rig!.roofers : this.rig!.steppers, { dir: own > 0.5 ? 1 : -1, lane: 0.4 + 0.6 * own, vx: (up ? 700 : 420) * (own - 0.5) * 2, vy: up ? -1150 : -720 });
        this.drop(p);
      } else if (p.role === 'aboard' || p.role === 'leaving') {
        p.role = 'loose';
        p.since = 0;
        p.entry = null;
        p.bean.ghost = false;
        world.release(p.bean.id);
      }
    }
    if (this.guest) this.letGo(this.guest);
    this.guest = null;
    // It spits out what does not fit, and holds together: see `city/`.
    if (this.game.city) return;
    // As many of the many as the eye can follow.
    if (this.soft) for (let i = 0; i < 64; i++) {
      const one = this.one(i);
      if (!one) continue;
      const a = -Math.PI * (0.04 + 0.92 * ((i * 0.618034) % 1));
      const v = 700 + 1300 * ((i * 0.754877) % 1);
      this.stray('spilled', one.look, one.x, one.y, Math.max(30, one.r), { dir: Math.cos(a) > 0 ? 1 : -1, lane: (i * 0.5698) % 1, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.95 });
    }
    world.burst(1);
    world.impulse(this.body.rear, FLOOR - 100, 900, 500, OUTSIDE);
  }

  /** Whoever still lies in the street gets up, says what there is to say, and goes. */
  sendAway(): void {
    this.walkers.rise();
    const loose = [...this.people.values()].filter((p) => p.role === 'loose').sort((a, b) => a.bean.x - b.bean.x);
    loose.forEach((p, i) => {
      const u = i / Math.max(1, loose.length);
      this.walk('risen', p, 'annoyed', this.rig?.street ?? null, { dir: u < 0.3 ? -1 : 1, lane: 0.15 + 0.8 * ((p.id * 0.618034) % 1), wait: 0.35 * ((p.id * 0.754877) % 1) });
      this.drop(p);
    });
  }

  // -------------------------------------------------------------------------------------------------------------------- time

  /** Who is where: with every step of the clock. */
  step(dt: number): void {
    if (this.level > 0) {
      // The bus further in has taken some of them, hundreds at a time: they are gone at once, and the tags say so.
      const n = this.game.bus.riders.reduce((sum, p) => sum + p.people, 0);
      if (n !== this.told) this.dirty = true;
      this.told = n;
    }
    if (this.dirty || --this.look <= 0) this.sync();
    for (const p of this.people.values()) p.since += dt;
    const { beckons } = this;
    if (beckons && ((beckons.left -= dt) <= 0 || beckons.who.role !== 'queue')) {
      beckons.who.act = null;
      this.beckons = null;
    }
    this.stepEntries(dt);
    this.stepLine();
    this.stepGuest();
    this.stepLeaving(dt);
    if (this.soft) this.stepDeep(dt);
    this.stepPerches(dt);
  }

  /** The bodies. At high speed this may be left out now and then: the numbers stay right. */
  stepBodies(dt: number): void {
    const { world, game } = this;
    const { bus } = game;
    const { fill } = game.live();
    const { air } = game.breath;
    // Few people breathe lightly; a packed bus breathes as one.
    const deep = bus.phase === 'board' ? 0.35 + 0.65 * Math.min(1, fill * 1.4) : 0.3;
    world.breath = 1 + deep * (air > 0 ? air * 0.075 : air * 0.1);
    world.step(dt);
    world.drain((e) => {
      const p = this.byBean.get(e.a);
      if (!p) return;
      if (e.kind === 'pop' && e.inward) {
        if (p.entry) this.force(p, false);
      } else if (e.kind === 'hit' && e.force > 0.5) {
        this.acting.happen(this.inside, e.x, e.y, 90, 'squeezed', 0.35);
        this.hooks.hit?.(e.x, e.y, e.force);
      } else if (e.kind === 'ground' && e.force > 0.35) this.hooks.land?.(e.x, e.force, e.a);
    });
  }

  private readonly row: Person[] = [];
  /** Everybody for the rig: those further back in the queue stand behind the others. */
  riders(): Person[] {
    const { list } = this;
    list.length = 0;
    for (const p of this.people.values()) list.push(p);
    settle(list, 0, this.row, (p) => (p === this.guest ? 1e6 : p.bean.x), 14);
    return list;
  }

  /** For looking closely: who lies where, who is in which hole. */
  state(): Record<string, unknown> {
    let [loose, leaving, entering] = [0, 0, 0];
    for (const p of this.people.values()) {
      if (p.role === 'loose' || p.bean.layer === LOOSE) loose++;
      if (p.role === 'leaving') leaving++;
      if (p.entry) entering++;
    }
    // Of a hundred of the many: how small the small ones are, and how large the large ones (all but three on either side), in parts of the usual.
    // Who is yet to squeeze in has no size.
    const some: number[] = [];
    for (let i = 0; i < 100 && this.soft; i++) some.push(this.one(i)?.r || NaN);
    const there = some.filter((r) => r > 0).sort((a, b) => a - b);
    const mean = there.reduce((a, b) => a + b, 0) / there.length;
    const heads = there.length > 20 ? [there[3]! / mean, there.at(-4)! / mean].map((v) => Math.round(v * 100) / 100) : [1, 1];
    return { bodies: this.world.beans.length, drawn: this.drawn, heads, outside: this.outside, loose, leaving, entering, walkers: this.walkers.count, guest: this.guest?.id ?? null };
  }
}
