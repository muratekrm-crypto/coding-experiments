import { Container } from 'pixi.js';
import type { Command, Game, GameEvent, Refusal } from '../core/index.ts';
import { HandView, type HandPose } from '../render/hand.ts';
import { INSIDE, LOOSE, OUTSIDE, type Opening, type Pusher } from '../squeeze/index.ts';
import { FEEL } from '../core/data/feel.ts';
import { coachOf } from './coach.ts';
import type { Person } from './crowd.ts';
import type { Ground, Spot, Stage } from './stage.ts';

type Mode =
  | 'free'
  /** Pulls somebody to the opening. */
  | 'lift'
  /** Carries them through the air. */
  | 'carry'
  | 'press'
  /** Lets go: goes in after them. */
  | 'follow';

/** What lies under a free hand, for its shape. */
export type Over = 'cord' | 'horn' | 'part' | 'pause' | 'above' | 'thing' | 'shoo' | 'vent' | 'glass' | null;

const FORCE = 2.6;
const RADIUS = 30;
/** Where the bus ends in front, in the engine's room. A press on it or to the left of it is a shove. */
const NOSE = 420;
/** The hand as a pointer, over things to read. */
const SMALL = 0.5;

/**
 * The player's hand: turns presses into commands, and shows what the core says about whoever is in it. The rule of the prototype stays:
 * a press is seen in the very next frame, before anybody has thought about it.
 */
export class Hand {
  readonly view = new Container({ label: 'hands' });
  /** On the screen. */
  readonly at: Spot = { x: 430, y: 560 };
  /** What the pointer is over; whoever owns the signs says so. */
  over: Over = null;
  /** The menu is open: there is nothing to shove, only to point at. */
  points = false;
  /** The cord is being pulled. */
  pulls = false;
  mode: Mode = 'free';
  /** Openings that arrow keys have chosen. */
  hole = 'door';
  onRefusal: (why: Refusal) => void = () => {};
  /** Somebody was let go at this place of the room, and not into an opening. */
  onDrop: (who: Person, at: Spot) => void = () => {};
  /** Where the hand is while it has the dough, or a neck, instead of a passenger; null = neither. */
  elsewhere: () => HandPose | null = () => null;
  /** What a press at the pointer would be for, if it is on the belly of Act II. */
  belly: () => 'air' | 'door' | 'dough' | null = () => null;
  /** Whoever says `elsewhere` counts this up when it goes over to something else: then the hand glides there, too. */
  turns = 0;
  private turned = 0;
  /** They are pressed for ever: at first, after a while, and when they have gone in by themselves. */
  onTired: (who: Person, step: 0 | 1 | 2) => void = () => {};
  private push: Pusher;
  private readonly pushers = new Map<Stage<Ground>, Pusher>();
  private readonly draw = new HandView();
  /** The one that is bought: it brings the next in line along. */
  private readonly other = new HandView();
  private readonly helper = { x: -300, y: 900, on: 0, sweep: 9 };
  private who: Person | null = null;
  private t = 0;
  private down = false;
  private byKey = false;
  /** Pressed on the bus, somewhere: the hand went to an opening, and only another opening can call it away. */
  private blind = false;
  /** How often they have complained. */
  private said = 0;
  private dragged = false;
  private readonly from: Spot = { x: 0, y: 0 };
  private drawn = false;
  private seen = false;
  private readonly now = { x: -200, y: 700, dx: 0, dy: 0, busy: false };
  /** Seconds since the pointer moved: a hand that nobody holds goes to the door by itself. */
  private idle = 99;
  private strain = 0;
  private wave = 0;
  private sway = 0;

  constructor(
    private stage: Stage<Ground>,
    private game: Game,
    private readonly give: (c: Command) => Refusal | null,
  ) {
    this.push = this.pusher(stage);
    this.view.addChild(this.other.view, this.draw.view);
  }

  private pusher(stage: Stage<Ground>): Pusher {
    let p = this.pushers.get(stage);
    if (!p) this.pushers.set(stage, (p = stage.crowd.world.addPusher({ radius: RADIUS, force: FORCE })));
    return p;
  }
  /** From now on it is at the bus of another level. `game` = the view of it. */
  to(stage: Stage<Ground>, game: Game): void {
    if (stage === this.stage) return;
    this.stage.crowd.palm.on = false;
    this.reset(this.game);
    this.stage = stage;
    this.game = game;
    this.push = this.pusher(stage);
    this.hole = 'door';
  }

  reset(game: Game): void {
    this.game = game;
    this.finish();
    this.down = false;
  }

  get busy(): boolean {
    return this.mode !== 'free' && this.mode !== 'follow';
  }
  /** Where it was drawn last, on the screen. */
  get shown(): Spot {
    return this.now;
  }
  /** Who is in it, and how flat: for faces and voices. */
  get guest(): Person | null {
    return this.who;
  }
  get held(): boolean {
    return this.down;
  }
  /** Nobody moves the mouse, or whoever plays uses the keys: it waits where it is needed. */
  get rests(): boolean {
    return this.idle > 60 || !this.seen || this.byKey;
  }

  private opening(id = this.hole): Opening {
    const { crowd } = this.stage;
    return crowd.opening(id) ?? crowd.opening('door')!;
  }

  // ------------------------------------------------------------------------------------------------------------------- input

  move(x: number, y: number): void {
    // A mouse that stands still says nothing.
    if (x !== this.at.x || y !== this.at.y) this.byKey = this.down && this.byKey;
    this.at.x = x;
    this.at.y = y;
    this.idle = 0;
    this.seen = true;
  }

  leave(): void {
    this.idle = 99;
  }

  /** The button goes down at the pointer, or a key without a place. Returns false when there was nothing to take. */
  press(byKey = false): boolean {
    if (this.down) return false;
    const { stage, game } = this;
    const { bus } = game;
    let person: number | undefined;
    let opening: string | undefined;
    // Come on!
    if (bus.phase === 'pull' || bus.phase === 'ride') this.give({ type: 'rush' });
    if (bus.phase === 'pull' || bus.phase === 'ride' || bus.phase === 'burst') return false;
    const p = stage.toRoom(this.at.x, this.at.y);
    this.blind = false;
    if (byKey) opening = this.hole;
    else {
      const at = this.seek(p, 1);
      // Whoever waits to be asked is easy to take, but never by a press at the door.
      const who = stage.crowd.pick(p.x, p.y, 26, at ? undefined : game.mood?.guest);
      const belly = at ? null : this.belly();
      if (who && who !== stage.crowd.guest && who.role === 'queue') person = who.id;
      else if (at) opening = at;
      else if (belly === 'door') {
        // Right beside the door, and no air there: whoever presses here means the people.
        opening = this.nearest(p);
        this.blind = true;
      } else if (p.x > NOSE / stage.k || (stage.dough.on && stage.dough.place(p.x, p.y, 0.03))) return false;
      else {
        opening = this.nearest(p);
        this.blind = p.x > stage.crowd.body.rear;
      }
      this.hole = 'door';
    }
    return this.begin(person, opening, byKey);
  }

  /** Take somebody: this one, or the next in line. */
  begin(person: number | undefined, opening: string | undefined, byKey: boolean): boolean {
    if (this.down) return false;
    this.byKey = byKey;
    const no = this.give({ type: 'beginShove', person, opening });
    if (no) {
      this.onRefusal(no);
      return false;
    }
    this.down = true;
    this.dragged = false;
    this.from.x = this.at.x;
    this.from.y = this.at.y;
    return true;
  }

  /** `lost`: nobody has let go, the window has lost the focus. That is no shove: they stand in the line again, as if nothing had been. */
  release(lost = false): void {
    if (!this.down) return;
    this.down = false;
    if (lost) {
      this.give({ type: 'aim', opening: null });
      this.give({ type: 'endShove' });
      return;
    }
    const who = this.mode === 'carry' ? this.who : null;
    this.give({ type: 'endShove' });
    if (who) this.onDrop(who, { x: who.bean.x, y: who.bean.y });
  }

  /** Arrow keys: the next opening. */
  choose(by: number): void {
    const holes = this.game.live().openings;
    const i = Math.max(0, holes.indexOf(this.hole));
    this.hole = holes[(i + by + holes.length) % holes.length]!;
    if (this.down && this.byKey) this.give({ type: 'aim', opening: this.hole });
  }

  /** Wherever one presses on the bus: this one is meant. */
  private nearest({ x, y }: Spot): string {
    const far = (o: Opening): number => Math.hypot(x - o.cx, y - o.cy);
    return this.stage.crowd.world.container!.openings.reduce((a, b) => (far(b) < far(a) ? b : a)).id;
  }

  /** The opening at a place: their own one keeps hold a little longer. */
  private seek({ x, y }: Spot, reach = 1): string | null {
    let best: string | null = null;
    let least = 1;
    for (const o of this.stage.crowd.world.container!.openings) {
      const along = Math.abs((x - o.cx) * -o.ny + (y - o.cy) * o.nx);
      const out = (x - o.cx) * o.nx + (y - o.cy) * o.ny;
      const own = o.id === this.hole && this.who ? 0.75 : 1;
      // What is behind the lips is dough, and belongs to the other hand.
      const deep = this.stage.dough.on && !this.who ? 2.2 : 0.55;
      const d = Math.hypot(along / (Math.max(70, o.gap * 0.85) * reach), (out < 0 ? out * deep : out) / (150 * reach)) * own;
      if (d < least) {
        least = d;
        best = o.id;
      }
    }
    return best;
  }

  // -------------------------------------------------------------------------------------------------------------- the core says

  note(e: GameEvent): void {
    if ('level' in e && e.level !== this.stage.level) return;
    const { crowd } = this.stage;
    switch (e.type) {
      case 'took': {
        this.finish();
        const who = crowd.person(e.party.id);
        if (!who) return;
        this.who = who;
        this.hole = e.opening;
        const b = who.bean;
        const o = this.opening();
        const { push } = this;
        push.only = b.id;
        push.force = FORCE;
        push.angle = Math.atan2(-o.ny, -o.nx);
        push.place(b.x + o.nx * (b.a + 4), b.y + o.ny * (b.a + 4));
        // Seen in the very next frame: the back flattens under the palm, the neighbours look up.
        crowd.world.kick(b.id, -o.nx * 260, -o.ny * 260 - 20, 0.6);
        crowd.acting.happen(crowd.inside, o.cx, o.cy, 210, 'squeezed', 0.5);
        const near = Math.hypot(b.x - (o.cx + o.nx * (30 + b.a * 0.85)), b.y - o.cy) < 75;
        this.go(near && e.reach < 0.05 ? 'press' : 'lift');
        break;
      }
      case 'aimed':
        if (!this.who) return;
        if (e.opening === null) this.go('carry');
        else {
          this.hole = e.opening;
          this.go('lift');
        }
        break;
      case 'putBack':
        this.finish();
        break;
      case 'shoved':
        if (e.shove.by !== 'you') return;
        if (this.down && this.who) this.onTired(this.who, 2);
        if (e.shove.parties.length > 1) this.helper.sweep = 0;
        this.push.force = FORCE * 1.6;
        if (this.who) this.go('follow');
        break;
      case 'phase':
        if (e.phase !== 'board' && this.mode === 'follow') this.finish();
        break;
      default:
    }
  }

  private go(mode: Mode): void {
    this.mode = mode;
    this.t = 0;
    if (mode === 'press') this.stage.crowd.world.release(this.who!.bean.id);
    if (mode === 'lift' || mode === 'press') this.drawn = true;
    this.push.on = mode === 'press' || mode === 'follow';
  }

  private finish(): void {
    this.who = null;
    this.said = 0;
    this.stage.crowd.stares = false;
    this.mode = 'free';
    this.push.on = false;
    this.push.only = -1;
    this.drawn = false;
  }

  // -------------------------------------------------------------------------------------------------------------------- time

  step(dt: number): void {
    const { stage, push } = this;
    const { crowd } = stage;
    const { world } = crowd;
    this.t += dt;
    const { palm } = crowd;
    const free = this.game.bus.phase === 'board' && !this.busy && this.over === null && this.seen;
    if (free) this.feel(dt);
    else palm.on = false;
    const { who } = this;
    if (!who) return;
    const hand = this.game.bus.hand;
    const b = who.bean;
    if (this.down && !this.byKey && this.mode !== 'follow') this.steer();
    const o = this.opening();
    const [dx, dy] = [-o.nx, -o.ny];
    const back = b.a + push.radius - 14;
    if (this.mode === 'lift') {
      // To the place before the opening, as fast as the core counts.
      world.grab(b.id, o.cx + o.nx * (b.a + 22), o.cy + o.ny * (b.a + 22), 4.2);
      if (!hand || hand.reach <= 0.012) {
        b.layer = OUTSIDE;
        push.angle = Math.atan2(dy, dx);
        push.place(b.x + o.nx * (b.a + 8), b.y + o.ny * (b.a + 8));
        this.go('press');
      }
    } else if (this.mode === 'carry') {
      const p = stage.pointer;
      // Held up before everything, the bus too.
      b.layer = LOOSE;
      world.grab(b.id, p.x, p.y + b.a * 0.8, 3.2);
    } else if (this.mode === 'press') {
      const charge = this.game.charge;
      const e = -0.95 + 0.75 * charge;
      push.moveTo(o.cx + dx * (e * b.a - back), o.cy + dy * (e * b.a - back) + 2);
      who.mood = charge > 0.55 ? 'crushed' : 'squeezed';
      // An arm is only an arm. After a while they notice, and then they say so.
      const tired = this.tired;
      crowd.stares = tired > 0.12;
      if (crowd.stares) who.mood = 'annoyed';
      if ((tired > 0.14 && this.said === 0) || (tired > 0.62 && this.said === 1)) this.onTired(who, this.said++ as 0 | 1);
    } else if (this.mode === 'follow') {
      push.moveTo(o.cx - dx * 6, o.cy - dy * 6);
      if (this.t > 0.42 || !who.entry || who.bean.layer === INSIDE) this.finish();
    }
    if (this.mode === 'lift' || this.mode === 'carry') who.mood = 'shocked';
  }

  /** 0 at first, 1 when the arm gives up. */
  private get tired(): number {
    const held = this.game.bus.hand?.held ?? 0;
    return this.mode === 'press' ? Math.max(0, Math.min(1, (held - 2.8) / (FEEL.hand.tired - 2.8))) : 0;
  }

  /** How far the hand leans on the bus, for its springs. */
  get lean(): number {
    if (this.mode !== 'press') return 0;
    return 5 * this.game.charge * -this.opening().nx;
  }

  /** As long as the button is down the pointer says where to. */
  private steer(): void {
    const { stage } = this;
    if (!this.dragged) {
      if (Math.hypot(this.at.x - this.from.x, this.at.y - this.from.y) < 48) return;
      this.dragged = true;
    }
    const at = this.seek(stage.pointer);
    if (at === (this.mode === 'carry' ? null : this.hole)) return;
    if (at === null && this.blind) return;
    this.blind = false;
    this.give({ type: 'aim', opening: at });
  }

  /** The palm goes where the pointer goes, and those who wait feel it. */
  private feel(dt: number): void {
    const { crowd, pointer } = this.stage;
    const { palm, world } = crowd;
    if (!palm.on) palm.place(pointer.x, pointer.y);
    palm.on = true;
    const dx = pointer.x - palm.x;
    const dy = pointer.y - palm.y;
    // Left to its own spring, a gentle pusher is also a slow one and never arrives.
    const k = Math.min(1, (2600 * dt) / Math.max(1, Math.hypot(dx, dy)));
    palm.place(palm.x + dx * k, palm.y + dy * k);
    palm.vx = (dx * k) / dt;
    palm.vy = (dy * k) / dt;
    for (const p of crowd.people.values()) {
      if (p.role !== 'queue' || p === crowd.guest) continue;
      const b = p.bean;
      // Whoever feels the hand gives way and only then walks back to their place.
      b.pace = Math.hypot(palm.x - b.x, palm.y - b.y) < b.a + palm.radius + 8 ? 90 : crowd.pace(p);
    }
  }

  // -------------------------------------------------------------------------------------------------------------------- view

  /** What the hand does, on the screen. After the bus has moved. */
  private pose(): HandPose | null {
    const { stage, push, who } = this;
    const size = stage.scale;
    // In the menu it is the pointer, whatever it was doing before; time stands still for everything else.
    if (!who || this.mode === 'free' || this.points) return null;
    const b = who.bean;
    if (this.mode === 'carry' || this.mode === 'lift') {
      const s = stage.seeStreet(b.x + Math.sin(b.tilt) * b.a * 0.8, b.y - b.a * 1.12);
      return { x: s.x, y: s.y, gesture: 'grab', angle: 0.35, scale: 0.86 * size };
    }
    const c = Math.cos(push.angle);
    const n = Math.sin(push.angle);
    const s = stage.see(push.x + c * (push.radius - 6), push.y + n * (push.radius - 6));
    const charge = this.game.charge;
    const effort = this.mode === 'press' ? charge * (0.25 + 0.75 * Math.min(1, this.game.live().fill)) : 0;
    const { tired } = this;
    const shake = 20 * tired * tired * size;
    // As they breathe out they give, and the hand feels it: it sinks in at once. For whoever is new it does so as clearly as an elbow.
    const { phase, exhale, period } = this.game.breath;
    const since = (phase - exhale) * period;
    const gives = this.mode !== 'press' ? 0 : since < 0 ? -0.25 * Math.min(1, charge) : Math.exp(-since * 3.2) * Math.min(1, since * 14);
    const nudge = (10 + 26 * coachOf(this.game)) * gives * size;
    s.x += c * nudge;
    s.y += n * nudge;
    return {
      x: s.x + shake * Math.sin(this.t * 61), y: s.y + shake * Math.sin(this.t * 47 + 1), gesture: effort > 0.45 || tired > 0.2 ? 'strain' : 'push',
      press: this.mode === 'press' ? 0.35 + 0.6 * charge : 0.2, strain: Math.max(effort, 1.4 * tired), angle: push.angle + 0.05 + tired * (0.3 + 0.2 * Math.sin(this.t * 23)), scale: 0.86 * size,
    };
  }

  private idlePose(): HandPose {
    const { stage } = this;
    const { crowd } = stage;
    const size = Math.max(0.7, stage.scale) * 0.82;
    // Without a mouse it waits behind the next one in line.
    const rests = this.idle > 60 || !this.seen;
    const other = this.points ? null : this.elsewhere();
    if (other) return other;
    if (rests && this.points) return { x: 300, y: 1500, gesture: 'point', angle: -0.95, scale: SMALL };
    if (rests) {
      const o = this.opening();
      const guest = crowd.guest;
      if (guest?.gang && this.hole === 'door') {
        // Over the shoulder of a bundle: behind it is the next one, and in front of it one would see nothing of either.
        const r = guest.bean.rest * guest.gang.swell;
        const at = stage.seeStreet(guest.bean.x - 0.72 * r, guest.bean.y - (guest.gang.swell - 1) * guest.bean.rest - 0.95 * r);
        return { x: at.x, y: at.y, gesture: 'open', angle: 0.5, scale: size };
      }
      const s = stage.seeStreet(o.cx + o.nx * 190, o.cy + o.ny * 190);
      return { x: s.x, y: s.y, gesture: 'open', angle: Math.atan2(-o.ny, -o.nx), scale: size };
    }
    const { x, y } = this.at;
    // It points from below, so that the arm does not lie on the words.
    if (this.points) return { x, y, gesture: 'point', angle: -0.95, scale: SMALL };
    // At the cord it is small and comes from below: what is written on the ball stays in sight before, while and after it is pulled.
    if (this.pulls) return { x: x + 16, y: y + 58, gesture: 'pull', angle: -0.5, scale: SMALL * 1.1 };
    if (this.over === 'cord') return { x: x + 6, y: y + (this.game.bus.phase === 'board' ? 34 : 62), gesture: 'point', angle: -1.25, scale: SMALL };
    if (this.over === 'horn' || this.over === 'vent') return { x, y, gesture: 'grab', angle: -0.5, scale: size };
    // Small, and from under the part: neither its picture nor its price lies under the hand.
    if (this.over === 'part') return { x, y: Math.max(y, stage.app.visible.y + stage.app.visible.height - 22), gesture: 'point', angle: -1.3, scale: SMALL };
    // Off with you!
    if (this.over === 'shoo') return { x, y, gesture: 'open', angle: -0.5 + 0.55 * Math.sin(this.wave * 19), scale: size };
    if (this.over) return { x, y, gesture: 'point', angle: -0.8, scale: SMALL };
    const over = crowd.pick(stage.pointer.x, stage.pointer.y, 6);
    if (this.game.bus.phase !== 'board') return { x, y, gesture: 'open', angle: 0, scale: size };
    // On the belly the hand shows before the press what it will be good for: flat on the dough, or behind whoever is next at the door.
    const belly = over ? null : this.belly();
    if (belly === 'door') return { x, y, gesture: 'push', angle: 0.05, press: 0.1, scale: size };
    if (belly) return { x, y, gesture: 'open', angle: 0.12 * Math.sin(this.sway * 2.6), press: belly === 'air' ? 0.75 : 0.45, scale: size * 1.12 };
    if (over && over === crowd.guest) return { x, y, gesture: 'push', angle: 0.05, press: 0.1, scale: size };
    return { x, y, gesture: over && !over.act ? 'grab' : 'open', angle: 0, scale: size };
  }

  frame(dt: number): void {
    this.idle += dt;
    this.sway += dt;
    this.wave = this.over === 'shoo' ? this.wave + dt : 0;
    const s = this.now;
    const h = this.pose();
    const pose = h ?? this.idlePose();
    // Between its own way and the pointer's the hand does not jump: the difference melts away in a few frames.
    if (!!h !== s.busy || this.turned !== this.turns) {
      s.busy = !!h;
      this.turned = this.turns;
      s.dx = s.x - pose.x;
      s.dy = s.y - pose.y;
    }
    const k = Math.pow(2, -dt / 0.022);
    s.dx *= k;
    s.dy *= k;
    s.x = pose.x + s.dx;
    s.y = pose.y + s.dy;
    this.strain = pose.strain ?? 0;
    this.draw.update({ ...pose, x: s.x, y: s.y }, dt);
    this.second(dt);
  }

  /** Where the second hand waits: at the edge of the picture, over the heads of the queue. */
  get rest(): Spot {
    const { stage } = this;
    const v = stage.app.visible;
    const from = stage.toRoom(v.x, 0).x;
    const high = stage.dough.on ? Math.max(520, stage.crowd.high(from, from + 150 / stage.scale) + 60 / stage.scale) : 318;
    return { x: v.x + 66, y: Math.max(v.y + 330, Math.min(v.y + v.height - 200, stage.seeStreet(0, -high).y)) };
  }

  /** While the first hand presses, the second one takes the next in line by the back, and in they go together. */
  private second(dt: number): void {
    const { helper: h, stage, game, other } = this;
    const { bus } = game;
    const own = !!game.state.parts['second-hand'] && stage.level === 0 && !game.city;
    other.view.visible = own && !this.points;
    if (!other.view.visible) return;
    const size = Math.max(0.98, stage.scale) * 0.8;
    h.sweep += dt;
    const door = this.opening();
    const next = bus.queue.map((p) => stage.crowd.person(p.id)).find((p) => p && p !== this.who && p.role === 'queue');
    let pose: HandPose;
    if (h.sweep < 0.3) {
      // After them, into the opening.
      const s = stage.see(door.cx + door.nx * 40, door.cy + door.ny * 40 + 30);
      pose = { x: s.x, y: s.y, gesture: 'push', press: 0.4, angle: Math.atan2(-door.ny, -door.nx), scale: size };
    } else if (this.mode === 'press' && next) {
      const b = next.bean;
      const s = stage.seeStreet(b.x - b.a * 0.9, b.y);
      pose = { x: s.x, y: s.y, gesture: 'push', press: 0.2 + 0.5 * game.charge, angle: 0.02, scale: size, strain: 0.4 * game.charge };
      stage.crowd.world.walk(b.id, stage.crowd.body.rear - 150 + 46 * game.charge, 520);
    } else {
      // It has seen a perfect one, or it drums with its fingers.
      const { rest } = this;
      const happy = bus.trip.streak > 1 && h.sweep < 1.3;
      const air = 5 * game.breath.air;
      pose = { x: rest.x, y: rest.y + air, gesture: happy ? 'thumb' : 'open', angle: happy ? -0.1 : 0.16, scale: size * 0.9 };
    }
    const k = 1 - Math.pow(2, -dt / (this.mode === 'press' || h.sweep < 0.3 ? 0.035 : 0.09));
    if (h.x < -200) Object.assign(h, { x: pose.x - 300, y: pose.y });
    h.x += (pose.x - h.x) * k;
    h.y += (pose.y - h.y) * k;
    other.update({ ...pose, x: h.x, y: h.y }, dt);
  }

  state(): Record<string, unknown> {
    return { mode: this.mode, hole: this.hole, who: this.who?.id ?? null, down: this.down, over: this.over, x: Math.round(this.now.x), y: Math.round(this.now.y), strain: this.strain, drawn: this.drawn };
  }
}
