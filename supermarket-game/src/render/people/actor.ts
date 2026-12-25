/**
 * One person on the screen. The simulation says ten times a second where it is and what it is about; from that this makes
 * a body that carries its weight: feet that stay where they are, eyes that go first, hands that arrive.
 */
import { Matrix4, Quaternion, Vector3 } from 'three';
import { turnBetween } from '../../shared/heading';
import type { Body, Gesture } from '../../sim/state/people';
import { Acts, type Act, type Point } from './acts';
import { Room } from './apart';
import { Attention, type Aim } from './attention';
import { Belonging } from './belongings';
import type { Clip, Figure, Person, Side } from './cast';
import { Cloth } from './cloth';
import { Face, murmur, type Voice } from './face';
import { Feet, type Going } from './feet';
import { Gaze, type Surroundings } from './gaze';
import { Hands } from './hands';
import { hopAt, lacksTo, reachOf, type Reach } from './hop';
import { newFooting, type Kit } from './kit';
import { chance, mannerOf, type Manner } from './manner';
import { SIDES, soft, type Footing } from './puppet';
import { goSoftly, type Moving } from './softly';
import { newRoot, TICK, Track, type Plan, type Root } from './track';

/** The longest step in which feet are moved, in seconds. */
const LONGEST = 1 / 24;
/** Seconds between two pictures of which every step is worked out; of more than that, the last ones are. */
const CAUGHT_UP = 1.5;
/** Part of a round that nobody walks in one step of time, and seconds in which arms go from one round to the next. */
const LEAP = 0.12;
const CROSSES = 0.3;
/** How somebody stands whose hands have something to do at a counter, and for so many seconds after the last of it. */
const READY = 'idle_1';
const WORKS = 4;
/** Seconds after which cloth has come to rest. */
const RESTS = 0.3;
/** Hips come down softly over this many metres before a leg is quite long. */
const SOFT = 0.008;
/** So much of its length a leg is stretched to at most: a knee of eight degrees. */
const LONG = 0.9976;
const GRAVITY = 9.81;
/** Metres per second: slower than this somebody has as good as arrived. */
const SLOW = 0.4;
/** Radians that shoulders are ahead of the feet at most. */
const TWIST = 0.6;
/** The walk that most people have a part of. */
const ORDINARY = 'walk_easy';
/** The hands are before the body for so many seconds more than it takes to squeeze past somebody, and go there and back so quickly: rounds per second times 2π. */
const THIN = { holds: 0.7, quick: 6.5 };
/** Seconds that a nod takes. */
const NOD = 0.55;
/** Radians and seconds of one shake of the head, and how bad the mood looks meanwhile. */
const SHAKES = 0.24;
const SHAKE = 0.45;
const FROWNS = 0.68;
/** How much a head goes to what somebody was told to look at on a counter; radians below the face opposite at which the face stays up, and by which it bows at most. */
const TOLD = 0.4;
const BELOW = 0.12;
const BOWED = 0.26;
/** Radians by which somebody with a bag in the hand leans to the other side. */
const LEANS_AWAY = 0.035;
/** Standing about: these take turns with the way the person usually stands. */
const IDLES = ['idle_1', 'idle_2', 'idle_3'] as const;

export class Actor {
  readonly who: string;
  readonly person: Person;
  readonly manner: Manner;
  readonly figure: Figure;
  /** Against the person in the pack: whoever wears this look may be a little taller. */
  readonly size: number;
  /** Where it is drawn. Its axes are those of the person, its floor is y = 0. */
  readonly place = new Matrix4();
  readonly root: Root = newRoot();
  readonly feet: Feet;
  readonly face = new Face();
  readonly acts = new Acts();
  readonly gaze = new Gaze();
  readonly attention = new Attention();
  readonly hands = new Hands();
  /** How much room it takes up, and who else is close by: apart.ts moves it a little for them. */
  readonly room = new Room();
  /** What it always has with it. */
  private readonly belonging: Belonging | null;
  /** Only a child hops for what is too high: how far it can reach, and when it is how high up. */
  private readonly reach: Reach | null;
  private readonly hop = { at: -99, high: 0 };
  /** The floor it stands on: the street lies lower than the shop. */
  floor = 0;
  /** Set by the sound; until then talking is made up. */
  voice: Voice | null = null;
  /** Somebody else says where it looks, or what a hand does. */
  lookAt: Point | null = null;

  private readonly kit: Kit;
  private readonly floorAt: (x: number, z: number) => number;
  private readonly track = new Track();
  /** Seconds before the newest tick, of the picture that is made. */
  private ago = 0;
  private now = 0;
  /** Seconds by which the way of the body waits for the feet. */
  private lag = 0;
  /** 1 with both feet on the floor: only then heels rise for a hand that goes up. */
  private firm = 1;
  /** How much the arms are in the walk. */
  private swings = 0;
  /** Whoever stops and goes on at once begins a new round: the place in the last one, and how much of it is still to be seen. */
  private readonly lastRound = { phase: 0, now: 0, part: 0 };
  /** What hangs round the legs, and when it was last looked at. */
  private readonly cloth = { l: new Cloth(), r: new Cloth() };
  private draped = -9;
  private readonly shownAt = { x: 0, z: 0, heading: 0 };
  private gesture: Gesture | null = null;
  private body: Body;
  private hasBasket = 0;
  /** Something hangs from the left hand: a bag, a broom. */
  private hasBag = 0;
  private hasCarton = 0;
  /** How much the right hand holds something up, and how much of that before the eyes. */
  private holds = 0;
  private weighs = 0;
  private around: Surroundings | null = null;
  private idle = { now: 'idle_1', before: 'idle_1', part: 1, until: 0, count: 0 };
  private readonly home: Record<Side, Footing> = { l: newFooting(), r: newFooting() };
  private readonly spare: Record<Side, Footing> = { l: newFooting(), r: newFooting() };
  private readonly aim: Aim = { yaw: 0, pitch: 0 };
  /** The same for the face, if that stays with somebody else. */
  private readonly faces: Aim = { yaw: 0, pitch: 0 };
  /** Radians by which the body is not yet turned as far as the simulation says, because the feet have to follow. */
  private behind = 0;
  /** Metres per second squared, forwards and to the left, smoothed. */
  private readonly push = { ahead: 0, aside: 0 };
  private wonder = 0;
  /** How much it makes itself thin, 0 to 1, seconds since it had to, and seconds since it began to nod. */
  private readonly thin: Moving = { is: 0, goes: 0 };
  private squeezed = Infinity;
  private nodded = 9;
  private shaken = 0;
  /** When a hand last had something to do. */
  private worked = -9;
  /** Part of a round by which an ordinary walk is ahead of its own. */
  private armsAhead = 0;
  private mood = 0;
  private readonly going: Going;
  private readonly soon: Root = newRoot();

  constructor(kit: Kit, floorAt: (x: number, z: number) => number, who: string, body: Body, size: number) {
    this.kit = kit;
    this.floorAt = floorAt;
    this.who = who;
    this.body = body;
    this.size = size;
    this.person = kit.cast.people[who] as Person;
    this.figure = kit.cast.figures[who] as Figure;
    this.belonging = this.person.held ? new Belonging(this.person.held) : null;
    const { shoulder, arm } = reachOf(kit.cast, this.figure);
    this.hands.reach = { shoulder: shoulder * size, arm: arm * size };
    Object.assign(this.hands, { room: this.room, size });
    this.reach = this.person.kind === 'schoolchild' ? { shoulder, arm } : null;
    if (this.reach) this.hands.short = this.hands.reach;
    this.manner = mannerOf(body.id, body.person ?? body.look);
    this.feet = new Feet(this.manner.first);
    this.going = {
      dt: 0, home: this.home, leads: null, slow: this.manner.slow, long: this.manner.long, stride: kit.stride(who, this.person.walk),
      ahead: (seconds, target) => {
        this.track.read(this.ago + this.lag - seconds, target);
        const { shift } = this.room;
        // Feet think in the measures of the person.
        target.x = (target.x + shift.x) / size;
        target.z = (target.z + shift.z) / size;
        target.vx = (target.vx + shift.vx) / size;
        target.vz = (target.vz + shift.vz) / size;
        return target;
      },
    };
  }

  /** Stands where the body is, at once, and does nothing yet. */
  reset(tick: number, body: Body): void {
    this.body = body;
    this.track.reset(tick, body.x, body.z, body.heading);
    this.now = tick * TICK;
    this.ago = 0;
    this.lag = 0;
    this.behind = 0;
    this.swings = 0;
    this.lastRound.part = 0;
    this.gesture = null;
    this.acts.reset();
    this.gaze.reset();
    this.face.reset(this.manner);
    this.attention.reset(body.heading);
    this.wonder = this.push.ahead = this.push.aside = this.thin.is = this.thin.goes = 0;
    this.squeezed = Infinity;
    this.nodded = 9;
    this.worked = -9;
    this.mood = body.mood;
    this.hasBasket = isBasket(body) ? 1 : 0;
    this.hasBag = hasSomething(body) ? 1 : 0;
    this.hasCarton = carriesCarton(body) ? 1 : 0;
    this.holds = holdsProduct(body) ? 1 : 0;
    this.weighs = 0;
    this.hands.reset();
    this.room.reset();
    this.hands.load.reset(body, this.now);
    this.belonging?.reset(this.needsLeft());
    this.hop.high = 0;
    this.idle = { now: this.person.idle, before: this.person.idle, part: 1, until: this.now + 6 + 14 * chance(this.manner.seed, 60), count: 0 };
    this.going.ahead(0, this.root);
    this.readHome();
    this.feet.reset(this.root, this.home);
    this.putRoot();
  }

  /** Puts the feet where the body was some seconds ago. */
  private land(seconds: number): void {
    const { ago } = this;
    this.ago = ago + seconds;
    this.going.ahead(0, this.root);
    this.readHome();
    this.feet.reset(this.root, this.home);
    this.attention.reset(this.root.heading);
    this.behind = this.lag = this.swings = 0;
    this.ago = ago;
  }

  /** After every tick: where the body is now, and what it looks at. */
  tick(tick: number, body: Body, plan: Plan | null, around: Surroundings): void {
    this.body = body;
    if (!this.track.push(tick, body, plan)) {
      this.reset(tick, body);
      return;
    }
    this.around = around;
    this.hands.load.follow(body, tick * TICK);
    const { left } = body.hands;
    const { drawn } = this;
    const basket = left?.kind === 'basket' ? (left.goods.length > 0 ? 'full' : 'empty') : null;
    this.hands.standAt(around.counterAt(body), basket, body.speed < SLOW, drawn.x, drawn.z, body.heading);
    this.gaze.choose(body, this.manner, body.speed > 0.35, around);
    // The eyes get there first.
    if (this.gaze.nods) this.nodded = -0.3;
    this.gaze.nods = false;
  }

  /** Something has caught its eye: it stops short for a moment, and the brows go up. */
  notice(): void {
    this.wonder = 0.75;
  }

  /**
   * Moves everything on to this moment: `alpha` says how much of the next tick has passed. Only the clock of the world
   * counts, not that of the pictures, so that feet never lose the body, however the pictures come.
   */
  move(tick: number, alpha: number): void {
    const passed = Math.max(0, (tick + alpha) * TICK - this.now);
    this.now += passed;
    this.ago = (1.5 - alpha) * TICK;
    // The world went on for long without pictures: the last moments are caught up on, from wherever the body was then.
    const dt = Math.min(passed, CAUGHT_UP);
    if (passed > dt) this.land(dt);
    const { body, manner } = this;
    if (body.gesture !== this.gesture && !(body.gesture && this.gesture && body.gesture.start === this.gesture.start && body.gesture.kind === this.gesture.kind)) {
      const act = this.acts.begin(body.gesture, this.now, {
        clips: this.kit.cast.clips, fps: this.kit.cast.fps, manner, height: this.person.height * this.size, hasBasket: isBasket(body),
        isHolding: body.hands.right !== null, isLaden: carriesCarton(body) || (body.hands.left !== null && !isBasket(body)), hasOwn: this.isKept, walks: this.feet.mode === 'walk',
      });
      if (act?.hand) this.worked = this.now;
      if (act?.hand) this.hands.begin(act, act.target ? (this.around?.thingAt(act.target) ?? null) : null, body);
      if (act?.hand) this.hopFor(act, body);
    }
    this.gesture = body.gesture;
    this.acts.tidy(this.now);

    const near = (now: number, to: number, settles: number) => now + (to - now) * (1 - Math.exp(-dt / settles));
    this.hasBasket = near(this.hasBasket, this.hasBasketOn ? 1 : 0, this.hands.isCarrying ? 0.18 : 0.12);
    this.hasBag = near(this.hasBag, hasSomething(body) ? 1 : 0, 0.14);
    this.hasCarton = near(this.hasCarton, carriesCarton(body) ? 1 : 0, 0.12);
    this.holds = near(this.holds, holdsProduct(body) ? 1 : 0, 0.14);
    this.weighs = near(this.weighs, holdsProduct(body) && body.gesture?.kind === 'look' ? 1 : 0, 0.13);
    this.belonging?.update(dt, this.needsLeft());
    this.mood = near(this.mood, body.mood, 0.6);
    this.wonder = Math.max(0, this.wonder - dt);
    // Once somebody has taken the hands before the body for others, they stay there until all are past.
    this.squeezed = body.gait === 'squeeze' ? 0 : this.squeezed + dt;
    goSoftly(this.thin, this.squeezed < THIN.holds ? 1 : 0, dt, THIN.quick);
    this.nodded += dt;

    const parts = Math.max(1, Math.ceil(dt / LONGEST - 1e-6));
    const each = dt / parts;
    const { ago } = this;
    for (let k = 1; k <= parts; k++) {
      // In a long frame the feet take the steps that lie between.
      this.ago = ago + (parts - k) * each;
      this.step(each);
    }
    this.ago = ago;
    this.putRoot();
    this.hands.move(dt, this.now, this.push.ahead / GRAVITY, this.push.aside / GRAVITY);
    this.lookAround(dt);
    const talks = this.gesture?.kind === 'talk' && this.acts.list.some(({ clip }) => clip.loop);
    const level = this.voice ? this.voice() : talks ? murmur(this.now + manner.offset, manner.seed) : null;
    const usual = this.clipMouth() ?? this.person.mouth;
    this.face.update(dt, manner, Math.min(this.mood, -FROWNS * this.much('shake')), this.wonder > 0.1 ? 1 : 0, level, usual, body.gait === 'squeeze' ? 0.5 : 0);
  }

  /** Boards that are too high for a small arm. */
  private hopFor({ hand, at }: Act, { x, z, heading }: Body): void {
    const { hands: { last: errand }, reach, size, floor, hop } = this;
    if (!reach || !errand || errand.isOver || (hand !== 'take' && hand !== 'give') || errand.kind !== hand) return;
    // From the right shoulder.
    const aside = 0.16 * size;
    const flat = Math.hypot(errand.grip.x - x + Math.cos(heading) * aside, errand.grip.z - z - Math.sin(heading) * aside);
    Object.assign(hop, { at, high: lacksTo((errand.grip.y - floor) / size, flat / size, reach, errand.tips) });
  }

  private step(dt: number): void {
    const { going, root, feet, push, soon } = this;
    const leader = this.acts.list.findLast(({ leads }) => leads);
    // Nobody walks off or turns on one knee: the way waits until the legs are up again.
    const isDown = leader !== undefined && feet.mode === 'clip' && this.home.r.lift + Math.abs(this.home.r.pitch) > 0.3;
    this.lag = isDown ? Math.min(0.9, this.lag + dt * Math.min(1, Math.hypot(root.vx, root.vz) * 6 + Math.abs(root.spin) * 2)) : Math.max(0, this.lag - dt * 0.3);
    going.ahead(0, root);
    going.ahead(0.1, soon);
    const [sin, cos] = [Math.sin(root.heading), Math.cos(root.heading)];
    const [ax, az] = [(soon.vx - root.vx) / 0.1, (soon.vz - root.vz) / 0.1];
    const much = 1 - Math.exp(-dt / 0.09);
    push.ahead += (ax * sin + az * cos - push.ahead) * much;
    push.aside += (ax * cos - az * sin - push.aside) * much;
    this.readHome();
    going.dt = dt;
    going.leads = leader ?? null;
    going.long = this.manner.long * (1 + (this.mood > 0 ? 0.05 : 0.1) * this.mood);
    const walk = this.walkClip();
    going.stride = this.kit.stride(this.who, walk);
    this.armsAhead = this.kit.stride(this.who, ORDINARY).l.down - going.stride.l.down;
    feet.update(going);
    this.belonging?.goesWith(feet.r, root, dt);
    this.keepRound(dt);
    this.swings += (feet.walking - this.swings) * (1 - Math.exp(-dt / 0.15));
    const isStill = feet.mode !== 'walk' && !feet.l.isUp && !feet.r.isUp;
    this.firm += ((isStill ? 1 : 0) - this.firm) * (1 - Math.exp(-dt / (isStill ? 0.12 : 0.05)));
    const ahead = turnBetween(root.heading, (feet.l.turn + turnBetween(feet.l.turn, feet.r.turn) / 2));
    const over = Math.abs(ahead) - TWIST;
    // Whoever walks has to look where the way goes.
    const wanted = over > 0 && feet.mode !== 'clip' ? Math.sign(ahead) * Math.min(over, feet.mode === 'walk' ? 0.5 : 1.2) : 0;
    this.behind += clamp((wanted - this.behind) * (1 - Math.exp(-dt / 0.06)), 5 * dt);
  }

  /** Feet begin with the step that suits them; arms and back get there from wherever they were. */
  private keepRound(dt: number): void {
    const { lastRound: last, feet: { phase } } = this;
    last.part = Math.max(0, last.part - dt / CROSSES);
    const ahead = (((phase - last.now) % 1) + 1) % 1;
    if (Math.min(ahead, 1 - ahead) > LEAP && this.swings > 0.02) {
      last.phase = last.now;
      last.part = 1;
    }
    last.now = phase;
  }

  private walkClip(): string {
    if (this.hasCarton > 0.5) return 'carton_walk';
    const { walk } = this.person;
    const { pace } = this.body;
    // Whoever is in more of a hurry than this walk was made for has to walk in another way.
    if (pace < this.kit.stride(this.who, walk).speed * this.size * 1.4) return walk;
    return pace > 1.5 ? 'walk_brisk' : 'walk_easy';
  }

  /** Where the feet belong now: as it stands, or as a clip has them that moves them. */
  private readHome(): void {
    const { kit, who, home, spare, idle } = this;
    const leader = this.acts.list.findLast(({ leads }) => leads);
    if (leader) {
      kit.feetAt(who, leader.clip, Acts.frame(leader, this.now, kit.cast.fps), home);
      return;
    }
    kit.feetAt(who, this.clip(idle.now), this.idleFrame(idle.now), home);
    if (idle.part >= 1) return;
    kit.feetAt(who, this.clip(idle.before), this.idleFrame(idle.before), spare);
    for (const side of SIDES) {
      const [to, from] = [home[side], spare[side]];
      for (const what of ['x', 'z', 'turn', 'pitch', 'toes', 'lift'] as const) to[what] = from[what] + (to[what] - from[what]) * idle.part;
    }
  }

  private clip(name: string): Clip {
    return this.kit.cast.clips[name] as Clip;
  }

  private idleFrame(name: string): number {
    const { frames } = this.clip(name);
    return ((this.now + this.manner.offset) * this.kit.cast.fps) % frames;
  }

  /** Now and then it stands in another way. */
  private changeIdle(dt: number): void {
    const { idle, body, manner } = this;
    idle.part = Math.min(1, idle.part + dt / 0.9);
    if (this.now < this.worked + WORKS && this.hands.isAtCounter) {
      // Nobody puts the hands behind the back between one thing on a counter and the next.
      idle.until = this.worked + WORKS;
      if (idle.now === READY || idle.part < 1) return;
      idle.before = idle.now;
      idle.now = READY;
      idle.part = 0;
      return;
    }
    if (this.now < idle.until || idle.part < 1 || this.feet.mode === 'walk') return;
    idle.count++;
    const luck = chance(manner.seed, 600 + idle.count);
    const isFree = body.hands.left === null && body.hands.right === null && !this.isKept;
    const waits = body.gesture?.kind === 'queue' || body.waitsFor !== null;
    const usual = this.person.idle;
    const next = isFree && waits && luck < 0.3 ? 'wait_folded' : luck < (this.mood < -0.4 ? 0.1 : 0.55) && usual !== idle.now ? usual : (IDLES[Math.floor(chance(manner.seed, 700 + idle.count) * IDLES.length)] as string);
    idle.until = this.now + 7 + 15 * chance(manner.seed, 800 + idle.count);
    if (next === idle.now) return;
    idle.before = idle.now;
    idle.now = next;
    idle.part = 0;
  }

  /** A thing of their own in one hand keeps the arms from what needs both of them free. */
  private get isKept(): boolean {
    return this.belonging !== null;
  }

  private putRoot(): void {
    const { root, size, place, hop } = this;
    this.going.ahead(0, root);
    root.heading += this.behind;
    // Down from the kerb in one step's time, not at once.
    const [x, z] = [root.x * size, root.z * size];
    this.room.goes(root, size, this.going.ahead, this.behind);
    this.floor = (this.floorAt(x, z) + this.floorAt(x - 0.12, z) + this.floorAt(x + 0.12, z) + this.floorAt(x, z - 0.12) + this.floorAt(x, z + 0.12)) / 5;
    place.makeRotationY(root.heading).setPosition(x, this.floor + Math.max(0, hopAt(this.now - hop.at, hop.high)) * size, z);
    if (size !== 1) place.scale(v1.setScalar(size));
  }

  private lookAround(dt: number): void {
    this.changeIdle(dt);
    const { root, size, gaze: { now }, attention, aim, manner, person } = this;
    const at = this.lookAt ?? (now.isFree ? null : now);
    if (at) {
      const [dx, dz] = [at.x - root.x * size, at.z - root.z * size];
      aim.yaw = Math.hypot(dx, dz) < 0.12 ? root.heading : Math.atan2(dx, dz);
      aim.pitch = Math.atan2(at.y - this.floor - person.eyes * size, Math.max(0.25, Math.hypot(dx, dz)));
    } else {
      // Heads turn before bodies do: they look where the way goes.
      this.going.ahead(0.55, this.soon);
      aim.yaw = this.soon.heading + now.yaw;
      aim.pitch = now.pitch;
    }
    aim.pitch += Math.min(0, this.mood) * 0.24 + Math.max(0, this.mood) * 0.05;
    const head = this.facesOver(this.lookAt ? TOLD : now.much);
    attention.update(dt, root.heading, aim, this.lookAt ? `told ${Math.round(this.lookAt.x * 4)} ${Math.round(this.lookAt.z * 4)}` : now.key, manner.pause, manner.keen, now.haste, head);
    if (attention.jumped > 0.6) this.face.blink(0.02);
    attention.jumped = 0;
  }

  /** Where the face goes while the eyes are at `aim`: at a counter it stays with whoever serves, and goes only this much of the way down to what lies there. */
  private facesOver(much: number): Aim {
    const { gaze: { opposite }, aim, faces, person, size } = this;
    if (!opposite) return aim;
    const [dx, dz] = [opposite.x - this.root.x * size, opposite.z - this.root.z * size];
    const pitch = Math.atan2(opposite.eye - this.floor - person.eyes * size, Math.max(0.25, Math.hypot(dx, dz)));
    if (aim.pitch > pitch - BELOW) return aim;
    const yaw = Math.atan2(dx, dz);
    faces.yaw = yaw + turnBetween(yaw, aim.yaw) * much;
    faces.pitch = Math.max(pitch - BOWED, pitch + (aim.pitch - pitch) * much);
    return faces;
  }

  private clipMouth(): string | null {
    const { fps } = this.kit.cast;
    for (let k = this.acts.list.length - 1; k >= 0; k--) {
      const act = this.acts.list[k] as Act;
      const { mouth } = act.clip;
      if (!mouth || act.clip.loop || act.mask === 'none' || Acts.share(act, this.now) < 0.5) continue;
      const frame = Acts.frame(act, this.now, fps);
      let shown = 'rest';
      for (const [from, name] of mouth) if (from <= frame) shown = name;
      if (shown !== 'rest') return shown;
    }
    return null;
  }

  /** The hand that takes or gives something at this moment. */
  get handling(): Act | null {
    return this.acts.list.findLast(({ hand }) => hand !== null) ?? null;
  }

  get id(): number {
    return this.body.id;
  }

  /** Whether the left hand has something else to do than to hold what is its own. */
  private needsLeft(): boolean {
    return this.body.hands.left !== null || carriesCarton(this.body) || this.hands.goesForBag || this.hands.isLowering || this.tied() > 0;
  }

  get hasBasketOn(): boolean {
    return this.hands.shows(isBasket(this.body), this.now) || this.hands.isLowering;
  }

  get hasBagOn(): boolean {
    return this.body.hands.left?.kind === 'bag';
  }

  /** The basket comes from this place onto the arm, or goes back there, while they walk to `goes`: who turns before they are there has the stack on the other side. */
  bringBasket(place: Matrix4, isBack: boolean, goes: { x: number; z: number } | null = null): void {
    const { x, z, heading } = this.body;
    const [dx, dz] = goes && Math.hypot(goes.x - x, goes.z - z) > 0.3 ? [goes.x - x, goes.z - z] : [Math.sin(heading), Math.cos(heading)];
    const { elements } = place;
    this.hands.bringBasket(place, isBack, this.now, ((elements[12] as number) - x) * dz - ((elements[14] as number) - z) * dx > 0 ? 'l' : 'r');
  }

  get goesForBag(): boolean {
    return this.hands.goesForBag;
  }

  /** The left hand goes for the bag that stands at this place, and has it after so many seconds; if it is on its way already, only the place is new. */
  bringBag(place: Matrix4, seconds: number): void {
    this.hands.takeBag(place, seconds, this.now);
  }

  /** Where it is drawn. */
  get drawn(): Readonly<{ x: number; z: number; heading: number }> {
    const { shownAt, place: { elements }, root } = this;
    shownAt.x = elements[12] as number;
    shownAt.z = elements[14] as number;
    shownAt.heading = root.heading;
    return shownAt;
  }

  get time(): number {
    return this.now;
  }

  /** Puts the puppet into the pose of this moment and writes its joints. The puppet stays like this until the next one. */
  pose(target: Float32Array, at: number): void {
    const { kit: { puppet, masks, cast }, feet, idle, manner, hasCarton, swings, now } = this;
    const lowered = soft(this.hands.low);
    const hasBasket = this.hasBasket * (1 - lowered);
    const hasBag = Math.max(this.hasBag, this.hasBasket * lowered);
    const { index } = puppet;
    const { walking } = feet;
    // Mood and breath leave the back alone while both hands are on a broom, or it leaves the floor.
    const free = 1 - this.tied();
    const low = Math.max(0, -this.mood) * free;
    const high = Math.max(0, this.mood) * free;
    puppet.begin(this.figure);
    puppet.rises = this.firm;

    /* what the body does */
    if (idle.part < 1) puppet.play(this.clip(idle.before), this.idleFrame(idle.before));
    puppet.play(this.clip(idle.now), this.idleFrame(idle.now), idle.part * idle.part * (3 - 2 * idle.part));
    const walk = this.clip(this.walkClip());
    if (walking > 0 || swings > 0.005) {
      // Short steps move the body less than long ones.
      const much = Math.min(1, 0.45 + 0.55 * feet.size);
      const easy = this.clip(ORDINARY);
      const { phase, part } = this.lastRound;
      for (const [round, share] of [[feet.phase, 1], [phase, part * part * (3 - 2 * part)]] as const) {
        if (share <= 0) continue;
        puppet.play(walk, round * walk.frames, walking * much * share, masks.walk);
        // Arms take a little longer than legs to find into a walk, and out of it.
        puppet.play(walk, round * walk.frames, swings * much * share, masks.arms);
        if (easy !== walk) puppet.play(easy, ((round + this.armsAhead + 2) % 1) * easy.frames, swings * manner.arms * share, masks.arms);
      }
      // Whoever is out of sorts hardly swings the arms.
      if (low > 0.05) puppet.play(this.clip('idle_1'), this.idleFrame('idle_1'), swings * low * 0.5, masks.arms);
    }
    if (hasCarton > 0.01) puppet.play(this.clip('carton_walk'), walking > 0 ? feet.phase * this.clip('carton_walk').frames : 0, hasCarton, masks.carton);
    for (const act of this.acts.list) {
      const share = Acts.share(act, now);
      if (share <= 0) continue;
      const frame = Acts.frame(act, now, cast.fps);
      const shift = act.hand && act.name !== 'pay' ? null : ZERO;
      const isFull = act.mask === 'all' && walking > 0;
      puppet.play(act.clip, frame, isFull ? share * (1 - walking) : share, masks[act.mask], false, shift);
      // Legs that walk off leave the rest of the body to it.
      if (isFull) puppet.play(act.clip, frame, share, masks.upper, false, shift);
    }
    // An arm with a weight on it hangs, and swings less.
    // A weight in the hand: the shoulders keep the balance.
    if (hasBag > 0.01) puppet.bend(index.spine_01 as number, 0, 0, LEANS_AWAY * hasBag);
    if (hasBasket > 0.01) {
      // Whatever the rest of it does, the arm with the basket stays where it is.
      puppet.play(this.clip('basket_stand'), this.idleFrame('basket_stand'), hasBasket, masks.left);
      if (walking > 0) puppet.play(this.clip('basket_walk'), feet.phase * this.clip('basket_walk').frames, hasBasket * walking, masks.left);
    }

    /* what is its own */
    const breath = Math.sin((now + manner.offset) * manner.breath * Math.PI * 2) * free;
    const deep = 1 + 0.6 * walking;
    const lean = clamp((this.push.ahead / GRAVITY) * 0.55, 0.12) + low * 0.03;
    const tilt = clamp((this.push.aside / GRAVITY) * 0.6, 0.09);
    const hips = this.hipTurn();
    puppet.bend(0, lean, hips, -tilt);
    puppet.bend(index.spine_01 as number, -lean * 0.35 + low * 0.04, -hips * 0.6, tilt * 0.4);
    puppet.bend(index.spine_02 as number, low * 0.11 - high * 0.04 - breath * 0.008 * deep, -hips * 0.4);
    puppet.bend(index.spine_03 as number, low * 0.15 - high * 0.055 - breath * 0.012 * deep);
    puppet.bend(index.neck as number, low * 0.1 - high * 0.02 + breath * 0.012 * deep);
    const shrug = breath * 0.014 * deep - low * 0.09 + high * 0.02 + (this.wonder > 0.4 ? 0.03 : 0);
    puppet.bend(index.clavicle_l as number, 0, -low * 0.2 + high * 0.09, shrug);
    puppet.bend(index.clavicle_r as number, 0, low * 0.2 - high * 0.09, -shrug);
    // Hands with nothing to do hang from the wrist.
    const idles = swings * (1 - this.busy());
    if (idles > 0) for (const side of SIDES) puppet.loosen(puppet.arms[side].hand, 0.6 * idles);
    puppet.settle();
    if (idles > 0) {
      for (const side of SIDES) {
        const { upper } = puppet.arms[side];
        puppet.turnAll(upper, q1.setFromAxisAngle(AHEAD, (side === 'l' ? -1 : 1) * manner.close * idles));
        puppet.curl(side, manner.loose + (side === 'l' ? 0.05 : 0), 0.35, 0.8 * idles);
      }
    }
    if (hasBag > 0.01) puppet.curl('l', 0.85, 0.6, hasBag);

    /* where it stands */
    const { root, size } = this;
    const [sin, cos] = [Math.sin(root.heading), Math.cos(root.heading)];
    const wander = 0.006 * (1 - walking);
    const swayX = feet.sway.x + wander * Math.sin((now + manner.offset) * 0.61) * cos;
    const swayZ = feet.sway.z - wander * Math.sin((now + manner.offset) * 0.61) * sin;
    // A good mood springs: the knees give a little more under each step.
    const spring = 0.018 * high * walking * (0.5 + 0.5 * Math.cos((feet.phase - this.going.stride.l.down - 0.06) * Math.PI * 4));
    puppet.shift(cos * swayX - sin * swayZ, Math.min(0, hopAt(now - this.hop.at, this.hop.high)) - spring, sin * swayX + cos * swayZ);
    let down = 0;
    const hipsZ = puppet.body.places[0]?.z ?? 0;
    for (const side of SIDES) {
      const foot = feet[side];
      const own = planted[side];
      const [dx, dz] = [foot.x - root.x, foot.z - root.z];
      own.x = cos * dx - sin * dz;
      own.z = sin * dx + cos * dz;
      own.turn = turnBetween(root.heading, foot.turn);
      own.pitch = foot.pitch;
      own.toes = foot.toes;
      own.lift = foot.lift + (this.floorAt(foot.x * size, foot.z * size) - this.floor) / size;
      // A leg that is left behind lifts its heel before the hips come down.
      let over = puppet.tooHigh(side, own, LONG);
      if (over > 0 && !foot.isUp && own.z < hipsZ) {
        own.pitch = Math.min(1, Math.max(own.pitch, 0) + over / 0.1);
        over = puppet.tooHigh(side, own, LONG);
      }
      down = Math.max(down, over > SOFT ? over : over > -SOFT ? (over + SOFT) ** 2 / (4 * SOFT) : 0);
    }
    if (down > 0) puppet.shift(0, -down, 0);
    for (const side of SIDES) puppet.plant(side, planted[side]);
    puppet.keepTouch();
    this.shaken = this.shake();
    this.turnHead();
    this.makeThin();
    puppet.keepGoals();
    const { belonging } = this;
    const own = belonging?.inHand ?? 0;
    if (own > 0.01) puppet.curl('l', 0.85, 0.6, own);
    // Hands that stay on a broom stay there, whatever is under the arm.
    belonging?.makeRoom(puppet, 1 - this.tied());
    this.hands.apply(puppet, this.place, root.heading, now, this.hasBasketOn ? 'basket' : this.hasBagOn ? 'bag' : null, hasBasket, Math.max(hasBag, own), this.holds, this.weighs);
    belonging?.leanOn(puppet, root);
    belonging?.hang(puppet);

    this.drape();

    /* the face */
    const { face, attention } = this;
    // Eyes stay where they look when the head says no.
    puppet.slideEyes((attention.eyeYaw - this.shaken) * 0.0085, attention.eyePitch * 0.008);
    // The lids go down with the eyes.
    const follows = Math.max(0, -attention.eyePitch) * 0.55;
    puppet.moveFace(Math.max(face.lid, Math.min(0.6, face.lid + follows)), Math.max(face.lid, Math.min(0.6, face.lid + follows)), face.browLeft, face.browRight, face.frown, face.jaw);
    puppet.finish(target, at);
    this.room.see(puppet, this.figure.coat, target, at, size, this.hasBagOn || (this.hasBasketOn && this.hasBasket > 0.5) ? this.hands.basket : null, this.hasBagOn, belonging?.long ?? 0);
    // The first time the arm with the basket is where it is without a coat.
    if (this.hasBasketOn && this.hasBasket > 0.01 && this.hands.measure(this.figure.coat, target, at, walking)) this.pose(target, at);
  }

  /** Skirts and coats follow the legs as they are now, whatever a clip has thought of. */
  private drape(): void {
    const { kit: { puppet }, cloth, now, draped } = this;
    if (puppet.index.skirt_front_l === undefined) return;
    const dt = now - draped;
    this.draped = now;
    for (const side of SIDES) {
      const { x: swing, y: wide } = puppet.thigh(side, v1);
      const one = cloth[side];
      if (dt > RESTS) one.reset(swing, wide);
      else one.update(dt, swing, wide);
      puppet.drape(side, one.front.angle, one.back.angle, one.aside.angle);
    }
  }

  /** Radians by which the hips stay behind the shoulders, because the feet still point elsewhere. */
  private hipTurn(): number {
    const { feet: { l, r }, root } = this;
    const turned = ((turnBetween(root.heading, l.turn) + turnBetween(root.heading, r.turn)) / 2) * 0.55 * (1 - this.feet.walking * 0.6);
    return clamp(turned, 0.5);
  }

  private turnHead(): void {
    const { kit: { puppet }, attention: { chestYaw }, manner, nodded, shaken } = this;
    const headYaw = this.attention.headYaw + shaken;
    const nod = nodded > 0 && nodded < NOD ? Math.sin((nodded / NOD) * Math.PI) ** 2 * 0.3 : 0;
    const headPitch = this.attention.headPitch - nod;
    const { index } = puppet;
    const nods = this.much('nod');
    puppet.turnAll(index.spine_02 as number, q1.setFromAxisAngle(UP, chestYaw * 0.45));
    puppet.turnAll(index.spine_03 as number, q1.setFromAxisAngle(UP, chestYaw * 0.55));
    // A clip may move the head a little. What is more than that belongs to the back, and the head does not go along.
    puppet.facing(index.head as number, v1, v2);
    const turned = Math.atan2(v1.x, v1.z);
    const rest = headYaw - turned + clamp(turned - chestYaw, 0.12);
    const pitch = headPitch - beyond(Math.asin(clamp(v1.y, 1)), 0.1 + 0.4 * nods);
    const roll = -0.75 * beyond(Math.asin(clamp(v2.y, 1)), 0.05);
    v1.set(Math.cos(headYaw), 0, -Math.sin(headYaw));
    // Deep down the back helps too.
    const deep = Math.max(0, -headPitch - 0.35) * 0.35;
    if (deep > 0) puppet.turnAll(index.spine_03 as number, q1.setFromAxisAngle(v1, deep));
    puppet.turnAll(index.neck as number, q1.setFromAxisAngle(UP, rest * 0.4).premultiply(q2.setFromAxisAngle(v1, (-pitch - deep) * 0.4)));
    v2.set(Math.sin(headYaw), 0, Math.cos(headYaw));
    puppet.turnAll(index.head as number, q1.setFromAxisAngle(UP, rest * 0.6).premultiply(q2.setFromAxisAngle(v1, (-pitch - deep) * 0.6)).premultiply(q2.setFromAxisAngle(v2, manner.tip - headYaw * 0.06 + roll)));
  }

  /** How much of a nod or a shake of the head is to be seen that somebody was told to give. */
  private much(of: 'nod' | 'shake'): number {
    const act = this.acts.list.findLast(({ name }) => name === of);
    return act ? Acts.share(act, this.now) : 0;
  }

  /** Radians to the left: a head that says no, twice, and less the second time. */
  private shake(): number {
    const act = this.acts.list.findLast(({ name }) => name === 'shake');
    if (!act) return 0;
    const since = this.now - (act.times[0] as number);
    return SHAKES * Math.sin((since / SHAKE) * Math.PI * 2) * Math.max(0.3, 1 - 0.5 * since) * Acts.share(act, this.now);
  }

  /** How much the hands are tied to something in the room for as long as a clip goes round, like a broom: 0 to 1. */
  private tied(): number {
    let most = 0;
    for (const act of this.acts.list) if (act.clip.loop && act.clip.goals) most = Math.max(most, Acts.share(act, this.now));
    return most;
  }

  /** How much the arms have to do besides swinging: 0 to 1. */
  private busy(): number {
    let most = Math.max(this.hasCarton, this.thin.is, this.holds);
    for (const act of this.acts.list) if (act.mask !== 'head') most = Math.max(most, Acts.share(act, this.now));
    return most;
  }

  /** Whoever squeezes past somebody takes the hands in front of the body. */
  private makeThin(): void {
    const { thin, hasCarton, hasBasket, kit: { puppet } } = this;
    const much = Math.min(1, thin.is) * (1 - hasCarton);
    if (much < 0.01) return;
    const chest = puppet.body.places[puppet.index.spine_01 as number] as Vector3;
    const wide = this.figure.scale[puppet.index.spine_02 as number] as Vector3;
    const facing = this.attention.chestYaw;
    for (const side of SIDES) {
      const way = side === 'l' ? 1 : -1;
      const amount = side === 'l' ? much * (1 - hasBasket) : much * (1 - this.holds);
      if (amount < 0.01) continue;
      // One over the other, a little below the ribs.
      v3.set(way * 0.035, 0.1 + (side === 'l' ? 0.035 : 0), 0.19 * wide.z + (side === 'l' ? 0.05 : 0.02)).applyAxisAngle(UP, facing).add(chest);
      v1.set(-way, 0.25, 0.25).applyAxisAngle(UP, facing).normalize();
      v2.set(0, 0.1, -1).applyAxisAngle(UP, facing);
      puppet.handTurn(side, v1, v2, q2);
      v1.set(way, -0.8, -0.25).applyAxisAngle(UP, facing);
      puppet.reach(side, v3, q2, v1, amount);
      puppet.curl(side, 0.35, 0.3, amount);
    }
  }
}

/** What is left of a number that may be this large. */
const beyond = (value: number, most: number) => value - clamp(value, most);
const clamp = (value: number, most: number) => Math.max(-most, Math.min(most, value));
const isBasket = ({ hands: { left } }: Body) => left?.kind === 'basket';
const hasSomething = ({ hands: { left } }: Body) => left !== null && left.kind !== 'basket' && left.kind !== 'carton';
const holdsProduct = ({ hands: { right } }: Body) => right?.kind === 'product';
const carriesCarton = ({ hands: { left, right } }: Body) => right?.kind === 'carton' || left?.kind === 'carton';

const UP = new Vector3(0, 1, 0);
const AHEAD = new Vector3(0, 0, 1);
const ZERO = new Vector3();
const [v1, v2, v3] = [new Vector3(), new Vector3(), new Vector3()];
const [q1, q2] = [new Quaternion(), new Quaternion()];
const planted: Record<Side, Footing> = { l: newFooting(), r: newFooting() };
