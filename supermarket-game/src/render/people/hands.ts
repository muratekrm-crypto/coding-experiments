/**
 * Hands that arrive. A clip lifts the arm; here the right hand finds the one unit in front of it, comes to it with open
 * fingers, closes round it, draws it out along its shelf, and lets go of it in the basket on the left arm. What an arm is
 * too short for, shoulder, back and toes make up. Also keeps where the basket hangs. All of it on the puppet, after the feet.
 */
import { Matrix4, Quaternion, Vector3, Vector4 } from 'three';
import type { Act, Point } from './acts';
import type { Room, Spot } from './apart';
import { Outline, type Coat } from './coat';
import { BAG, BASKET, type Size } from './contents';
import { farOver, tallOver, type Reach } from './hop';
import { heldLike, Load, type Item, type VesselKind } from './load';
import { soft, type Puppet } from './puppet';
import { goSoftly, type Moving } from './softly';
import { closedOn, gripOn, ORDINARY, type Counter, type Thing } from './things';
import { HOLDS, PEN, pointing, signature } from './tips';

/** One thing that the right hand does. */
interface Errand {
  kind: 'take' | 'give' | 'stow' | 'pay' | 'sign' | 'point' | 'receive';
  /** What it is for: that one is told when to end. */
  act: Act;
  start: number;
  /** When it is there over a counter; when it has the thing, or lets go of it (Infinity: not yet known), and when the hand is free again. */
  there: number;
  at: number;
  ends: number;
  /** A hand that was held out for nothing. */
  isEmpty: boolean;
  size: Size;
  /** The thing and the hand on it, in the room; not for the basket, which moves. */
  thing: Matrix4;
  grip: Vector3;
  /** Away from the shelf. */
  out: Vector3;
  /** Metres under and over the grip that a hand has between two boards. */
  low: number;
  high: number;
  /** How much only the tips of the fingers get there, 0 to 1. */
  tips: number;
  /** On a counter, with nothing above it: one leans over it. */
  isOver: boolean;
  /** Coins come out of the hand from then until then, in seconds after `at`. */
  counts: { from: number; until: number };
  /** What it gives lies in the basket still, and is taken out at `picks`: one thing, or a few side by side, each with the place where it goes. */
  items: { item: Item; thing: Matrix4 }[];
  picks: number;
  /** How far the hand was at the basket, or held out, already when this began, 0 to 1, and where it was then. */
  had: number;
  from: Vector3 | null;
  /** And how far it is there now. */
  much: number;
}

/** Where the body is. */
type Stand = Readonly<{ x: number; z: number; heading: number }>;

/** A bag on its way from a counter into the hand. */
interface Fetch {
  from: number;
  /** Seconds until the hand has the cords, and until all is done. */
  reaches: number;
  lasts: number;
  /** Seconds after which somebody really had that bag: the hand may have to wait for it. */
  has: number;
  place: Matrix4;
}

/** A basket that goes from a stack onto the arm, or back onto the stack, in passing, and all the time in a hand. */
interface Passing {
  isBack: boolean;
  /** Where it stands on the stack. */
  readonly place: Matrix4;
  /** The hand that is on this side when they pass it. */
  side: 'l' | 'r';
  /** When it was asked for, and when the hand set out. */
  readonly asked: number;
  from: number;
  /** How far it is on its way from the stack onto the arm, 0 to 1 and a little on; and when the hand had it, or let go of it. */
  on: number;
  held: number;
  /** Metres that were missing from the hand to the grips, at the least. */
  lacked: number;
}

/**
 * Seconds in which a hand goes to a basket, it from there onto the arm, in which it comes from its place into the hand or the
 * other way round, and in which the hand is itself again; after which a hand waits no longer to be nearer, and somebody no
 * longer to come past the stack. Metres from which on a hand goes for it, and that it may be from the grips, as a rule and at
 * most; by which it gets further away again; and from the shoulder outwards to what the back does not turn for.
 */
const STACK = { reaches: 0.32, carries: 0.85, closes: 0.12, goes: 0.35, most: 1.7, waits: 5, begins: 1.2, near: 0.03, far: 0.4, past: 0.01, beside: 0.3 };
/** It is lifted this high out of the others, passes so far before the body, and is slipped onto the arm over the hand: from so far before it, on the last part of the way. */
const PASSES = { high: 0.14, ahead: 0.18, before: 0.24, last: 0.6 };
/** Seconds in which a basket is put down on a counter or taken from it, and how high it is lifted over the straight way (metres). */
const FETCHES = 0.62;
/** How long a hand needs that goes for a bag, and the bag from there down to the side. */
const REACHES = 0.4;
const LOWERS_BAG = 0.6;
/** Metres before the body that it passes there, and which part of that time it needs for each part of its way. */
const DRAWN = { ahead: 0.29, near: [0, 0.4], past: [0.18, 0.8], down: [0.5, 1], turned: [0.35, 0.95] } as const;
const LIFTED = 0.1;
/** The same over a counter, where its grips are as high as a chin. */
const LIFTED_OVER = 0.025;
/** On this part of its way there the left hand goes over from its handles to its rim. */
const RIM = { from: 0.3, to: 0.75 };
const NEAR = 0.62;

/** Metres before the thing from which on the hand goes straight, how far it draws back, and how high it lifts. */
const BEFORE = 0.11;
const BACK = 0.26;
/** Metres that a hand keeps from a shelf on its way along it. */
const CLEAR = 0.14;
/** Metres from a thing at which nobody minds its shelf any more, and at which nobody reaches for it. */
const GONE = 1.1;
const OUT_OF_REACH = 1.75;
const UP_BY = 0.02;
/** Seconds that a hand still belongs to a thing after it has it, and in which it goes over to what comes next. */
const STAYS = 0.2;
const LEAVES = 0.24;
/** Seconds in which coins go from the palm to the tray, at most, and metres over the tray at which they are let go. */
const COINS = 0.55;
const DROPS = 0.03;
/** Radians by which the clip has the hand too far to the side for that. */
const STRAIGHT = 1.05;
/** Metres that the hand moves along the tray while it counts them out, most of it in the first `soon` seconds, and up and down over it, once in so many. */
const COUNTS = { along: 0.03, soon: 0.4, high: 0.007, every: 0.21 };
/** Seconds in which a pen or a finger comes to its place, at most, in which the hand leaves it as the back comes up, in which an open hand is held out, and for which one is in the pocket. */
const TIP_COMES = 0.32;
const TIP_GOES = 0.55;
const HELD_OUT = 0.42;
/** Metres that a hand moves which is held out. */
const WAVERS = 0.005;
const INTO_POCKET = 0.35;
/** Metres that an arm has to spare over a counter: the back turns the hand as well, and coins have to stay in it; whoever writes bows over it. */
const SPARE: Partial<Record<Errand['kind'], number>> = { pay: 0.05, sign: 0.05, point: 0.05, receive: 0.05 };
/** Metres: how high counters are. */
const COUNTER = [0.6, 1.2] as const;
/** Over a counter the hips go this many metres along and the knees give by so many, but no belly goes into the wood, and a back bends and turns this many radians; seconds until it does, and until it is up again. */
const HIPS = 0.15;
const KNEES = 0.06;
/** Whoever stands further than this from the wood leans on it: so much further. */
const STANDS = { near: 0.28, more: 0.26, little: 0.05 };
const BELLY = 0.205;
const BOWS = 1.1;
const TURNS = 0.65;
const DOWN = 0.26;
/** How quickly a back that is down already goes over from one thing to the next: most of it in 0.2 s. */
const GOES_OVER = 18;
/** And one that helps the left hand: most of the way down in 0.15 s, and up again in 0.3 s. */
const HELPS = 24;
const STRAIGHTENS = 12;
/**
 * So far to the side of straight ahead (radians) and away (metres more than the arm is long) it can be, and how much less far
 * when it is all the way to the side. Anything else is laid down nearer by, and slides: nobody lies down on a counter for it.
 */
const BESIDE = 1.45;
const FAR = 0.32;
const LESS = 0.3;
const UP_AGAIN = 0.7;
/** Over a counter the shoulder comes forward too, by so many radians. */
const SHOULDER = 0.4;
/**
 * Metres before the edge of a counter from which on a hand is lifted that has something to do there, and one that has not;
 * how far it is over the top then; seconds in which somebody gets used to it.
 */
const EDGE = { from: 0.2, idle: 0.08, to: 0.05, near: 0.01, over: 0.03, tips: 0.006, soon: 0.2 };
/** Metres to the right of the middle of the body at which it comes up; and at which one stays whose chin is no higher than the counter. */
const BESIDE_FACE = -0.18;
const BESIDE_CHIN = -0.24;
/** Metres before the edge from which on it does: over the counter it is where it has something to do. */
const COMES_BESIDE = 0.06;
/** Metres from the middle of a face at which a hand is beside it, and below the neck at which it is under it; and how far one looks down on it. */
const FACE = { wide: 0.18, under: 0.16, soft: 0.06, slope: 0.4 };
/** So much sooner than over the edge a hand is up. */
const RISES = 1.8;
/** Metres from the last joint of a finger to its tip. */
const TIPS = 0.035;
/** Metres that the bone of a forearm stays over that edge, and how the elbow gets out of its way if hanging it would not: from below to the side, no higher than it must. */
const SLEEVE = 0.05;
const ASIDE = new Vector3(-1, 0.12, -0.2);
/** Seconds in which a hand comes up for the edge once it has something to do beyond it; how quickly it is lifted near the edge, and comes down behind it. */
const COMES_UP = 0.2;
const LIFTS_IN = 0.028;
const SINKS_IN = 0.07;
/** And how quickly out of the way of the face, and back. */
const GOES_ASIDE = 0.035;
const COMES_BACK = 0.06;
/** Metres that something is on the other side of the left shoulder when the back turns all the way for it. */
const ACROSS = 0.15;
/** Metres between things in one hand, and how high they are lifted over what stands on a counter. */
const BETWEEN = 0.004;
const OVER_THINGS = 0.09;
/** With more to unpack, the hand is back at the basket after so many seconds, and waits there no longer than this. */
const RETURNS = 0.28;
const WAITS = 2.5;
/** Radians: how far shoulders turn and a back bends for a hand. */
const TWISTS = 0.5;
const LIFTS = 0.8;
const BENDS = 0.5;
/** And how far a back leans to the other side, so that this shoulder gets higher. */
const LEANS = 0.5;
/** Metres: how far hips go over the toes, and heels rise. */
const OVER = 0.12;
const TOES = 0.075;
/**
 * What is higher than that is worth a step: hips go so many metres further, the right foot with them, a little over the floor, and
 * so much stays between the belly and the shelf.
 */
const STEP = { hips: 0.14, foot: 0.2, high: 0.035, near: 0.2 };
/**
 * Whoever reaches no higher takes a thing so many metres over its foot. If that is not low enough, only the tips of the fingers
 * get there: they point up, in radians, and draw it out by its front, which is so far before the middle of the grip and from the palm.
 */
const FOOT = 0.035;
const TIPPED = { up: 1.1, front: 0.05, palm: 0.075 };
/** A shoulder rises by this part of its height with all of the above; metres that a hand that lies flat is away from the wrist, and that tips bring. */
const RISES_BY = 0.13;
const LIES = 0.07;
const BRINGS = 0.12;
/** Metres from the elbow at which the basket hangs, on a short arm no further than its wrist, and how thick the arm is there. */
const HANGS = { from: 0.176, thick: 0.036 };
/** From the floor of the basket to the underside of its grips: the socket `hang` of art/props/basket.py. */
const HANG = 0.3285;
/** The same for the paper bag, art/goods/bag_paper.py: from its foot to the underside of its cords. */
const BAG_HANG = 0.3534;
/** The left hand held out for a bag, its cords come to lie on the fingers; and seconds in which these close. */
const UNDER = { fingers: new Vector3(-0.2, 0.05, 0.98), palm: new Vector3(-0.25, 0.95, -0.1), elbow: new Vector3(0.3, -1, -0.2), closes: 0.1 };
/**
 * An arm with a basket on it makes room for the coat: radians by which the forearm turns outwards, by which the elbow comes
 * forward, and to the side. `costs` is how little one likes to do each of it, standing at a shelf and walking, where the
 * basket is before the body rather than beside it; `inside` the same for each metre in the coat, squared.
 */
const ROOMY = {
  ways: [-0.6, -0.3, 0, 0.3, 0.6, 0.9, 1.2].flatMap((out) => [0, 0.25, 0.5, 0.8, 1.2].flatMap((ahead) => [0, 0.3, 0.7].map((aside) => [out, ahead, aside] as const))),
  stands: [0.5, 1.2, 0.9], walks: [0.9, 0.6, 1.2], inside: 900, spare: 0.015,
  /** Seconds after which it looks again how far that is, and how quickly it does it: rounds per second times 2π. */
  looks: 0.045, quick: 30,
} as const;
/**
 * The same for others: where the basket is in the way of somebody, one makes room for them once, and stays like that until
 * they are gone. It may come round before the belly, too, or hang from the hand beside the leg.
 */
const CROWDED = {
  /** From the hand: how far ahead (metres), and what one minds of it standing and walking. Seconds without anything to do for this hand until one does it, and in which the basket goes down there or up again. */
  hangs: [0, 0.2, -0.2], stands: 1.2, walks: 0.95, idles: 1, lowers: 1, back: 0.05,
  ways: [-1.4, -1, -0.6, -0.3, 0, 0.3, 0.6, 0.9, 1.2].flatMap((out) => [0, 0.25, 0.5, 0.8].flatMap((ahead) => [0, 0.3].map((aside) => [out, ahead, aside] as const))),
  /** How much one minds a metre of the basket in somebody else, squared, or of the hand, and to change over from one way to another; and so little of it that one stays as one is. */
  inside: 8000, hand: 16000, changes: 0.25, little: 1.5,
  /** Seconds for which one stays like that at least, for which nobody would be in the way any more until one stops, and after which one looks for a better way again; that has to be so much better, a part of it. */
  holds: 1, waits: 0.6, asks: 0.1, better: 0.4,
  /** An arm that makes room begins softly and ends softly, and goes no faster than one lifts a basket out of the way: rounds per second times 2π, and radians per second. */
  quick: 9, fastest: 2,
} as const;
/** Where a basket could hang, how the arm is turned for that, or how far ahead it hangs from the hand; and where the hand is then. */
interface Way extends Place {
  out: number;
  ahead: number;
  aside: number;
  readonly hand: Place;
}
type Place = { -readonly [K in keyof Spot]: Spot[K] };
const newWay = (): Way => ({ out: 0, ahead: 0, aside: 0, x: 0, z: 0, sin: 0, cos: 1, low: 0, hand: { x: 0, z: 0, sin: 0, cos: 1, low: 0 } });
const [alone, best, hung, tried] = [newWay(), newWay(), newWay(), newWay()] as const;
// Many times in every picture: one number after the other is far quicker than all at once.
function lay(place: Place, x: number, z: number, sin: number, cos: number, low: number): void {
  place.x = x;
  place.z = z;
  place.sin = sin;
  place.cos = cos;
  place.low = low;
}
function keep(way: Way, { out, ahead, aside, x, z, sin, cos, low, hand }: Way): void {
  way.out = out;
  way.ahead = ahead;
  way.aside = aside;
  lay(way, x, z, sin, cos, low);
  lay(way.hand, hand.x, hand.z, 0, 1, hand.low);
}
/** How much one minds that others have a basket in them that hangs there, or the hand that holds it. */
const mindedAt = (others: Room, way: Way) => CROWDED.inside * others.goesInto(way) ** 2 + CROWDED.hand * others.goesInto(way.hand, FINGERS) ** 2;
/** Half as thick as a hand is with its fingers (metres). */
const FINGERS = 0.08;
/** Metres that the foot of what hangs from a hand goes ahead when `hangs` says a metre. */
const SWINGS_BY = 1.1;
/** Seconds in which an empty basket goes from the arm down into the hand. */
const LOWERS = 0.4;
/** Metres from the middle of the body to what hangs beside the leg, for hips of usual width, and half as thick as that is. */
const HIPS_OUT = 0.215;
const THICK = 0.1;
/** How far before the body a hand goes that crosses over to the other side. */
const ROUND_BY = 0.2;
/** From the middle of a knee to its outside. */
const KNEE = 0.125;
/** Metres that it has to be below the hand for that; twice as many for all of it. */
const KNEE_BELOW = 0.1;
/** How a basket swings: rounds per second times 2π, and how soon it is quiet. */
const SWING = { quick: 6.4, calm: 0.3 };
const OPEN = 0.1;
/** Part of the time in which something is given that it takes to get it out of the basket. */
const PICKS = 0.58;
/** The same for a hand that is there already. */
const PICKS_AGAIN = 0.15;
/** Metres over the basket at which it waits for what comes next. */
const READY_OVER = 0.02;
/** Seconds in which what has lain there comes to stand upright in the hand. */
const TURNS_UP = 0.18;

export class Hands {
  readonly load = new Load();
  /** Of somebody small, as they stand in the room. The arms of all others are long enough for a counter. */
  short: Reach | null = null;
  /** How high this arm reaches, whoever it is. */
  reach: Reach | null = null;
  /** Who stands close by, and the size of the person. */
  room: Room | null = null;
  size = 1;
  /** In the room: what is held is measured against these. */
  readonly right = new Matrix4();
  readonly left = new Matrix4();
  readonly basket = new Matrix4();
  /** Where a pen is that this right hand writes with. */
  readonly pen = new Matrix4();
  private readonly errands: Errand[] = [];
  /** How far the hand is closed, and round what. */
  private shut = 0;
  /** Somebody who lays one thing after the other on a counter stays bent over it; only the arm goes to and fro. */
  private over = 0;
  private readonly counter = new Vector3();
  /** What it bends over the counter for, and how far the hand is in the pocket already. */
  private does: Errand['kind'] = 'give';
  private hides = 0;
  /** That place in the metres of the person with what an arm has to spare there, and the turn of the wrist: from one to the next they pass through two sieves, and so nothing starts or stops at once. */
  private readonly aims = [{ at: new Vector4(), wrist: new Quaternion() }, { at: new Vector4(), wrist: new Quaternion() }];
  private readonly aiming = { passed: 0, isNew: true };
  /** What the back does for the left hand: turned to the right by `y` radians, bent about x and z. And what is left of that, passed through two sieves. */
  private readonly helps = { passed: 0, wanted: new Vector3(), isWanted: false, sieves: [new Vector3(), new Vector3()] };
  private readonly stands = new Vector3();
  private closed = 0.5;
  /** The counter in front of it, if it stands where one unpacks. */
  private wood: Counter | null = null;
  private isWoodThere = false;
  private minds = 0;
  private readonly lifted = { by: 0, aside: 0, at: 0, y: 0 };
  /** Whoever is served has no more use for an empty basket: it hangs from the hand, 0 to 1, below the edge of the counter. */
  low = 0;
  private lowers = false;
  /** To make room it hangs from the hand as well: whether it should, how far ahead of the shoulder, seconds since this hand had to do something, and whether some of that is still to be seen. */
  private readonly sinks = { is: false, ahead: { is: 0, goes: 0 }, wanted: 0, idle: 0, hangs: false };
  /** Whether the arm makes room for somebody, seconds since it has decided that, or that it need not any more, since when it would not have to, and since it looked for a better way. */
  private readonly yields = { is: false, since: Infinity, free: 0, asked: 0 };
  /** Where the basket goes since then. */
  private readonly taken = newWay();
  /** It is no longer the customer's, but not out of sight yet. */
  isLowering = false;
  /** The basket stands there meanwhile: whether it should, how far it is on its way, and how far the left hand has gone from its handles to its rim. */
  private readonly rest = { isWanted: false, part: 0, held: 0, place: new Matrix4(), rim: new Vector3() };
  /** How far the hand is on its way back to the basket before anybody has said what comes next. */
  private ready = 0;
  /** How far the coat goes, and how the arm with the basket makes room for it. */
  private readonly outline = new Outline();
  private readonly roomy = { is: new Vector3(), goes: new Vector3(), wanted: new Vector3(), shoulder: new Vector3(), arm: new Vector3(), forearm: new Vector3(), passed: 0, looked: Infinity, isMeasured: false, walks: 0, kept: [new Quaternion(), new Quaternion(), new Quaternion()] };
  private fetch: Fetch | null = null;
  private passing: Passing | null = null;
  /** The basket is back on the stack, although the state has it on the arm until they are out of the door. */
  private isBare = false;
  /** How the basket hangs from straight down, forwards and to the left, and how fast that changes. */
  private readonly swing = { ahead: 0, aside: 0, goesAhead: 0, goesAside: 0 };

  reset(): void {
    this.errands.length = 0;
    this.fetch = this.passing = null;
    this.isBare = false;
    this.shut = 0;
    this.over = 0;
    this.ready = 0;
    for (const sieve of this.helps.sieves) sieve.set(0, 0, 0);
    this.wood = null;
    this.minds = 0;
    this.low = 0;
    this.roomy.goes.set(0, 0, 0);
    Object.assign(this.roomy, { passed: Infinity, looked: Infinity, isMeasured: false });
    this.lowers = this.isLowering = false;
    Object.assign(this.sinks, { is: false, ahead: { is: 0, goes: 0 }, wanted: 0, idle: 0, hangs: false });
    Object.assign(this.yields, { is: false, since: Infinity, free: 0 });
    Object.assign(this.rest, { isWanted: false, part: 0, held: 0 });
    Object.assign(this.swing, { ahead: 0, aside: 0, goesAhead: 0, goesAside: 0 });
  }

  /** The basket for the left arm comes from the stack where it has this place in the room, or goes back there (`isBack`), on that side of whoever passes it. */
  bringBasket(place: Matrix4, isBack: boolean, now: number, side: 'l' | 'r'): void {
    const { passing } = this;
    if (this.isBare && isBack) return;
    if (passing?.isBack === isBack) passing.place.copy(place);
    else this.passing = { isBack, place: place.clone(), side, asked: now, from: now, on: isBack ? 1 : 0, held: Infinity, lacked: Infinity };
  }

  /** Whether a basket is on its way to the arm: there is time to hold it out. */
  get isCarrying(): boolean {
    return this.passing !== null && !this.passing.isBack;
  }

  /** Whether a basket is to be seen on the arm of somebody who has one, or had one until now. */
  shows(hasBasket: boolean, now: number): boolean {
    const { passing } = this;
    if (!hasBasket && !passing) this.isBare = false;
    return passing ? (passing.isBack ? !this.isBare : passing.held < now) : hasBasket && !this.isBare;
  }

  /** The left hand has the handles of a bag that stands there after so many seconds, and has it with it from then on. */
  takeBag(place: Matrix4, seconds: number, now: number): void {
    if (this.goesForBag) this.fetch?.place.copy(place);
    else {
      // Not before it is time: a hand that waits up there is between two faces.
      const reaches = Math.min(seconds, REACHES);
      this.fetch = { from: now + seconds - reaches, reaches, lasts: reaches + LOWERS_BAG, has: Infinity, place: place.clone() };
    }
  }

  get isAtCounter(): boolean {
    return this.isWoodThere;
  }

  get goesForBag(): boolean {
    return this.fetch !== null;
  }

  /**
   * Stands at this counter, or at none, with something in the basket or nothing. Whoever stands `still` puts a full basket
   * down on it, and takes it up again when it is empty.
   */
  standAt(counter: Counter | null, holds: 'full' | 'empty' | null, isStill: boolean, x: number, z: number, heading: number): void {
    const { rest } = this;
    this.wood = counter ?? this.wood;
    this.isWoodThere = counter !== null;
    // Behind one that stands there a child would not be seen.
    rest.isWanted = counter !== null && holds === 'full' && isStill && !this.short;
    // The simulation takes the basket away when the total is known, wherever it is just then.
    const isOnItsWay = this.lowers && (rest.part > 0 || this.low < 1);
    this.lowers = counter?.isFirst === true && (holds === 'empty' || (holds === null && isOnItsWay));
    this.isLowering = holds === null && this.lowers;
    if (!counter || !rest.isWanted || rest.part > 0) return;
    const { basket } = counter;
    rest.place.makeRotationY(basket.turn).setPosition(basket.x, basket.y, basket.z);
    // The left hand steadies it at the side of the rim that is nearest to it.
    let nearest = Infinity;
    for (const [px, pz] of [[BASKET.w / 2, 0], [-BASKET.w / 2, 0], [0, BASKET.d / 2], [0, -BASKET.d / 2]] as const) {
      v1.set(px, BASKET.h, pz).applyMatrix4(rest.place);
      const far = Math.hypot(v1.x - x - 0.3 * Math.sin(heading) - 0.2 * Math.cos(heading), v1.z - z - 0.3 * Math.cos(heading) + 0.2 * Math.sin(heading));
      if (far >= nearest) continue;
      nearest = far;
      rest.rim.set(px, BASKET.h, pz);
    }
  }

  /** What it has just begun with. */
  get last(): Readonly<Pick<Errand, 'kind' | 'grip' | 'out' | 'isOver' | 'tips'>> | null {
    return this.errands.at(-1) ?? null;
  }

  /** The right hand goes for something. `thing` is what stands at the target; nobody knows of anything there: null. */
  begin(act: Act, thing: Thing | null, { x: bodyX, z: bodyZ, heading }: Stand): void {
    const { hand, at, seen: start } = act;
    let { target } = act;
    if (!hand) return;
    const errand: Errand = { kind: hand, act, start, there: at, at, ends: at + STAYS + LEAVES, isEmpty: false, from: null, much: 0, size: ORDINARY, thing: new Matrix4(), grip: new Vector3(), out: new Vector3(), low: 0, high: 0, tips: 0, isOver: false, counts: { from: 0, until: 0 }, items: [], picks: start, had: 0 };
    const { errands, load } = this;
    const held = load.in('right');
    if (errands.length > 2) errands.shift();
    if (!target) {
      if (hand !== 'give') return;
      errand.kind = 'stow';
      errand.size = held?.size ?? ORDINARY;
      errands.push(errand);
      return;
    }
    if (act.name === 'pay' || act.name === 'sign' || act.name === 'point' || act.name === 'receive') {
      const isPaying = act.name === 'pay';
      errand.kind = act.name;
      errand.isOver = true;
      if (isPaying) errand.picks = Math.max(start, at - COINS);
      else if (act.name === 'receive') {
        errand.there = Math.min(at - 0.03, errand.start + HELD_OUT);
        errand.ends = act.ends;
        this.goesOn(errand);
      } else {
        errand.there = errand.start + Math.min(TIP_COMES, (at - errand.start) * 0.35);
        errand.ends = at + TIP_GOES;
      }
      if (this.short) target = this.within(target, bodyX, bodyZ, heading);
      errand.grip.set(target.x, target.y + (isPaying ? DROPS : 0), target.z);
      errand.out.set(-Math.sin(heading), 0, -Math.cos(heading));
      errands.push(errand);
      return;
    }
    // Shelves know all their places.
    errand.isOver = hand === 'give' && !thing && target.y > COUNTER[0] && target.y < COUNTER[1];
    if (errand.isOver && !held) {
      this.unpack(errand, [target, ...(act.others ?? [])], bodyX, bodyZ, heading);
      return;
    }
    if (hand === 'give' && !held) {
      const item = load.items.findLast(({ by, lying }) => by === 'basket' && lying);
      if (item) {
        errand.items.push({ item, thing: errand.thing });
        errand.picks += (at - errand.picks) * PICKS;
      }
    }
    if (errand.isOver) target = this.within(target, bodyX, bodyZ, heading);
    const { w, h, d } = held?.size ?? errand.items[0]?.item.size ?? thing ?? ORDINARY;
    const { turn: facing, free } = thing ?? { turn: heading + Math.PI, free: 0.3 };
    errand.size = { w, h, d };
    errand.thing.makeRotationY(facing).setPosition(target.x, target.y, target.z);
    const { x, y: usual, z } = gripOn(errand.size);
    errand.grip.set(x, usual, z).applyMatrix4(errand.thing);
    // Whoever is short takes it further down, by its foot if need be, and with the tips of the fingers after that.
    const short = this.reach && !errand.isOver ? Math.max(0, errand.grip.y - this.reach.shoulder * (1 + RISES_BY) - this.reach.arm + LIES) : 0;
    const y = usual - Math.min(Math.max(0, usual - FOOT), short);
    errand.grip.y += y - usual;
    errand.tips = Math.min(1, (short - (usual - y)) / BRINGS);
    errand.out.set(Math.sin(facing), 0, Math.cos(facing));
    errand.low = y;
    errand.high = h + free - y;
    this.closed = closedOn(errand.size);
    errands.push(errand);
  }

  /** Metres that hips go further than usual, because the counter is further away. */
  private leansOn(x: number, z: number): number {
    return this.wood && this.isWoodThere ? Math.min(STANDS.more, Math.max(0, this.wood.gap(x, z) - STANDS.near)) : 0;
  }

  /** This place on a counter, or the one nearest to it that somebody who stands there can lay something on. */
  private within(target: Point, x: number, z: number, heading: number): Point {
    const more = this.leansOn(x, z);
    const away = Math.hypot(target.x - x, target.z - z);
    const aside = turnTo(heading, Math.atan2(target.x - x, target.z - z));
    const angle = Math.max(-BESIDE, Math.min(BESIDE, aside));
    if (this.short) return besideChin(target, x, z, heading, farOver(this.short, target.y));
    const far = Math.min(away, (this.reach?.arm ?? 0.65) + FAR + more - (LESS + more) * (angle / BESIDE) ** 2);
    if (angle === aside && far > away - 1e-6) return target;
    return { x: x + Math.sin(heading + angle) * far, y: target.y, z: z + Math.cos(heading + angle) * far };
  }

  /** The hand that is held out already takes it. */
  private goesOn(errand: Errand): void {
    const at = this.errands.findLastIndex((one) => one.kind === 'receive' && one.at === Infinity);
    for (const before of at < 0 ? [] : this.errands.splice(at, 1)) {
      errand.had = before.much;
      errand.from = before.grip;
    }
  }

  /** How things are turned that somebody lays on a counter: towards the other side of it. */
  private frontOver(heading: number): number {
    return this.wood && this.isWoodThere ? Math.atan2(-this.wood.out.x, -this.wood.out.z) : heading;
  }

  /** The next things out of the basket, as many as there are places, side by side in one hand. */
  private unpack(errand: Errand, places: readonly Point[], x: number, z: number, heading: number): void {
    const { load } = this;
    const items = load.items.filter(({ isStowed, by }) => isStowed && by === 'basket').slice(0, places.length);
    const facing = heading + Math.PI;
    // Whoever serves sees their fronts.
    const front = this.frontOver(heading);
    const middle = { x: 0, y: (places[0] as Point).y, z: 0 };
    for (const place of places) {
      middle.x += place.x / places.length;
      middle.z += place.z / places.length;
    }
    const near = this.within(middle, x, z, heading);
    const all = { w: BETWEEN * (items.length - 1), h: Infinity, d: 0 };
    for (const { size: { w, h, d } } of items) Object.assign(all, { w: all.w + w, h: Math.min(all.h, h), d: Math.max(all.d, d) });
    errand.size = items.length > 0 ? all : ORDINARY;
    errand.items = items.map((item, k) => {
      const place = places[k] as Point;
      return { item, thing: new Matrix4().makeRotationY(front).setPosition(place.x + near.x - middle.x, place.y, place.z + near.z - middle.z) };
    });
    errand.thing.makeRotationY(facing).setPosition(near.x, near.y, near.z);
    const { y, z: deep } = gripOn(errand.size);
    // One thing is taken as it is always taken; a few are held in the middle.
    errand.grip.set(items.length > 1 ? 0 : gripOn(errand.size).x, y, deep).applyMatrix4(errand.thing);
    errand.out.set(Math.sin(facing), 0, Math.cos(facing));
    errand.low = y;
    errand.high = 0.3;
    errand.had = this.ready > 0 ? soft(this.ready) : 0;
    this.ready = 0;
    if (items.length > 0) errand.picks += (errand.at - errand.picks) * (errand.had > 0.6 ? PICKS_AGAIN : PICKS);
    this.closed = closedOn(errand.size);
    this.errands.push(errand);
  }

  /** Between two pictures. `ahead` and `aside` are what pushes at the basket, as a part of what the earth does. */
  move(dt: number, now: number, ahead: number, aside: number): void {
    const { errands, load, swing } = this;
    // Something else begins, and nobody has put anything into the hand.
    for (const one of errands) if (one.at === Infinity && one.act.ends !== Infinity) Object.assign(one, { at: now, ends: now + TIP_GOES, isEmpty: true });
    for (let k = errands.length - 1; k >= 0; k--) if (now > (errands[k] as Errand).ends) errands.splice(k, 1);
    const last = errands.at(-1);
    load.update(now, last?.kind === 'stow' ? last.at : null);
    const isShut = load.in('right') !== null || (last !== undefined && last.kind === 'take' && now > last.at - 0.13 && now < last.at + 0.12);
    this.shut += ((isShut ? 1 : 0) - this.shut) * (1 - Math.exp(-dt / 0.045));
    const lays = errands.findLast((errand) => errand.isOver && now < errand.at + 0.1);
    if (lays) {
      this.counter.copy(lays.grip);
      this.does = lays.kind;
    }
    const { rest, passing } = this;
    if (passing) {
      if (!passing.isBack && passing.held < now - STACK.closes / 2) passing.on += dt / STACK.carries;
      if (passing.isBack && now - passing.from > STACK.closes) passing.on = Math.max(0, passing.on - dt / STACK.carries);
      if (passing.held < now && (passing.isBack || passing.on >= 1) && this.shareOf(passing, now) <= 0) this.passing = null;
    }
    const goesOn = last !== undefined && last.isOver && last.kind === 'give' && now > last.at + 0.06 && now < last.at + WAITS && load.items.some(({ isStowed, by }) => isStowed && by === 'basket');
    this.ready = goesOn ? Math.min(1, this.ready + dt / RETURNS) : Math.max(0, this.ready - dt / 0.4);
    this.over = lays && now > lays.picks - 0.12 ? Math.min(1, this.over + dt / DOWN) : lays || goesOn ? this.over : Math.max(0, this.over - dt / UP_AGAIN);
    if (this.over <= 0) this.aiming.isNew = true;
    this.aiming.passed += dt;
    this.helps.passed += dt;
    this.roomy.passed += dt;
    this.roomy.looked += dt;
    this.yields.since += dt;
    this.yields.free += dt;
    this.yields.asked += dt;
    this.minds = Math.min(1, Math.max(0, this.minds + (this.isWoodThere ? dt : -dt) / EDGE.soon));
    rest.held = Math.min(1, Math.max(0, rest.held + (rest.isWanted && rest.part >= 1 ? dt : -dt) / 0.25));
    rest.part = Math.min(1, Math.max(0, rest.part + (rest.isWanted ? dt : rest.held > 0 ? 0 : -dt) / FETCHES));
    const { sinks } = this;
    const isBusy = passing !== null || this.fetch !== null || this.isWoodThere || rest.part > 0 || this.ready > 0 || load.in('right') !== null || errands.some(({ kind, ends }) => now < ends && (kind === 'take' || kind === 'give' || kind === 'stow'));
    sinks.idle = isBusy ? 0 : sinks.idle + dt;
    if (isBusy) sinks.is = false;
    goSoftly(sinks.ahead, sinks.is ? sinks.wanted : 0, dt, CROWDED.quick);
    // From the counter straight into the hand, and not onto the arm first.
    this.low = Math.min(1, Math.max(0, this.low + ((this.lowers || sinks.is) && rest.held <= 0 ? dt : -dt) / (this.lowers ? LOWERS : CROWDED.lowers)));
    sinks.hangs = !this.lowers && this.low > 0 && (sinks.is || sinks.hangs);
    const { quick, calm } = SWING;
    for (let more = dt; more > 1e-6; more -= 1 / 60) {
      const step = Math.min(more, 1 / 60);
      swing.goesAhead += (-(swing.ahead + ahead) * quick * quick - 2 * calm * quick * swing.goesAhead) * step;
      swing.goesAside += (-(swing.aside + aside) * quick * quick - 2 * calm * quick * swing.goesAside) * step;
      swing.ahead += swing.goesAhead * step;
      swing.aside += swing.goesAside * step;
    }
  }

  /** Puts the hands where they belong. `place` is where the person is drawn, `heading` how it is turned, `size` how large. */
  apply(puppet: Puppet, place: Matrix4, heading: number, now: number, hanging: VesselKind | null, onArm: number, inHand: number, holds: number, eyes: number): void {
    toRoom.copy(place);
    toPerson.copy(place).invert();
    this.stands.setFromMatrixPosition(place);
    turnBack.setFromAxisAngle(UP, -heading);
    const { load } = this;
    if (this.over > 0) this.bow(puppet, soft(this.over));
    if (onArm > 0.01) this.unbend(puppet, onArm);
    /** Whether the arm goes along when the back leans for the other hand, with the basket that hangs on it. */
    const goesAlong = onArm > 0.01 && (inHand <= 0.01 || this.sinks.hangs) && (hanging === 'basket' || this.passing !== null) && !this.fetch && this.passing?.side !== 'l' && this.rest.part <= 0;
    // Behind a counter that is as high as they are nobody sees the coat of the small ones, and an arm that comes forward is before the face.
    const roomy = soft(onArm) * (this.short ? 1 - this.minds : 1);
    if (onArm > 0.01) {
      this.keepArm(puppet);
      this.makeRoom(puppet, roomy, !goesAlong);
    }
    else if (hanging === 'basket' && this.low >= 1) this.findRoom(puppet);
    else if (hanging === 'bag' && inHand >= 1) this.swingAside();
    if (inHand > 0.01) this.hangDown(puppet, inHand);
    if (onArm > 0.01 && this.minds > 0) this.underChin(puppet, onArm * this.minds);
    if (hanging) this.hang(puppet, place, heading, hanging);
    this.hides = 0;
    this.helps.isWanted = false;
    if (this.fetch) this.bringAlong(puppet, this.fetch, now, hanging);
    else if (this.rest.part > 0 && hanging === 'basket') this.setDown(puppet);
    if (!this.helps.isWanted) this.straighten(puppet);
    if (holds > 0.01) this.holdUp(puppet, holds, eyes);
    let some = 0;
    for (const errand of this.errands) {
      if (errand.kind === 'stow') continue;
      // Fingers with coins in them stay as the clip has them.
      if (errand.kind === 'pay') this.pay(puppet, errand, now);
      else if (errand.kind === 'sign' || errand.kind === 'point') this.tip(puppet, errand, errand.kind, now);
      else if (errand.kind === 'receive') this.receive(puppet, errand, now);
      else some = Math.max(some, this.go(puppet, errand, now));
    }
    const { passing } = this;
    if (passing) this.reachStack(puppet, passing, now, hanging === 'basket');
    if (goesAlong) {
      this.keepArm(puppet, soft(onArm));
      this.makeRoom(puppet, roomy, true);
      if (inHand > 0.01) this.hangDown(puppet, inHand);
      if (hanging) this.hang(puppet, place, heading, hanging);
    }
    if (passing && hanging === 'basket') this.hangFrom(puppet, passing, place, now);
    for (const errand of this.errands) if (errand.kind === 'stow') some = Math.max(some, this.stow(puppet, errand, now));
    if (this.ready > 0) {
      this.overBasket(puppet, load.items.find(({ isStowed, by }) => isStowed && by === 'basket') ?? null, soft(this.ready), READY_OVER);
      some = Math.max(some, soft(this.ready));
    }
    this.overEdge(puppet, place, now);
    const much = Math.max(some, holds, load.in('right') ? 1 : 0);
    if (much > 0) puppet.curl('r', OPEN + (this.closed - OPEN) * this.shut, 0.15 + 0.6 * this.shut, much);
    frameOf(puppet, 'grip_r', place, this.right);
    this.pen.multiplyMatrices(this.right, PEN);
    frameOf(puppet, 'grip_l', place, this.left);
    // The back may have taken the hand along.
    if (hanging === 'bag' && !this.fetch) this.fromHand(puppet, place, heading, BAG_HANG, BAG.d / 2, this.basket);
    load.place(now, this.right, this.left, this.basket);
  }

  /** To the shelf and back. */
  private go(puppet: Puppet, errand: Errand, now: number): number {
    const { kind, picks, at, grip, out, thing, low, high } = errand;
    const first = this.pick(puppet, errand, now);
    const part = (now - picks) / Math.max(0.1, at - picks);
    // Whoever walks off lets it be.
    const far = Math.hypot(grip.x - this.stands.x, grip.z - this.stands.z);
    const stays = errand.isOver ? 1 : soft(Math.min(1, Math.max(0, (OUT_OF_REACH - far) / 0.4)));
    const amount = stays * soft(Math.min(1, Math.max(0, (part - 0.03) / 0.75))) * (1 - soft(Math.min(1, Math.max(0, (now - at - STAYS) / LEAVES))));
    if (amount <= 0) return first;
    const isBack = now > at;
    const away = isBack ? BACK * soft(Math.min(1, Math.max(0, (now - at - 0.04) / 0.34))) : BEFORE * (1 - soft(Math.min(1, Math.max(0, (part - 0.52) / 0.41))));
    goal.copy(grip).addScaledVector(out, away).applyMatrix4(toPerson);
    // Onto a counter from above.
    if (!isBack && kind === 'give' && high > 0.25) goal.y += away * 0.6;
    if (errand.isOver) goal.y += OVER_THINGS * 4 * amount * (1 - amount);
    if (isBack && kind === 'take') goal.y += UP_BY * soft(Math.min(1, (now - at) / 0.12));
    outward.copy(out).applyQuaternion(turnBack);

    // Fingers go into the shelf, a little the way the arm comes, and do not touch the boards.
    const shoulder = puppet.body.places[puppet.arms.r.upper] as Vector3;
    way.copy(goal).sub(shoulder);
    const flat = Math.hypot(way.x, way.z);
    const pitch = Math.max(-Math.asin(Math.min(0.75, Math.max(0, high - 0.05) / 0.12)), Math.min(Math.asin(Math.min(0.75, Math.max(0, low - 0.03) / 0.12)), Math.atan2(way.y, flat) * 0.8));
    const straight = Math.atan2(-outward.x, -outward.z);
    const aside = Math.max(-0.5, Math.min(0.5, turnTo(straight, Math.atan2(way.x, way.z)) * 0.6));
    const yaw = straight + aside;
    fingers.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    palm.set(Math.cos(yaw), -0.12, -Math.sin(yaw));
    puppet.handTurn('r', fingers, palm, turn);

    usually.copy(turn);
    const tips = errand.tips * (isBack ? 1 - soft(Math.min(1, (now - at) / 0.25)) : 1);
    if (tips > 0) {
      const up = pitch + (TIPPED.up - pitch) * tips;
      fingers.set(Math.sin(yaw) * Math.cos(up), Math.sin(up), Math.cos(yaw) * Math.cos(up));
      puppet.handTurn('r', fingers, palm.addScaledVector(outward, -0.8 * tips), turn);
      goal.addScaledVector(outward, TIPPED.front * tips).addScaledVector(fingers, -TIPPED.palm * tips);
    }
    if (!errand.isOver) this.lean(puppet, amount);
    // The elbow hangs: overEdge() keeps it out of a counter.
    elbow.set(-0.6, -1, -0.25);
    this.bring(puppet, amount, grip, out, false);

    if (!isBack) {
      // Where the thing will be in the hand, if it is there as it should be.
      const { grasp } = this.load;
      hand.compose(grip, q1.copy(turnBack).invert().multiply(usually), ONE);
      own.copy(hand).invert().multiply(thing);
      if (kind === 'take') {
        grasp.own.copy(own);
        grasp.thing.copy(thing);
        grasp.tips = errand.tips;
        grasp.until = at + 0.15;
      } else {
        // It is given back as it will stand.
        const settled = soft(Math.min(1, Math.max(0, (part - 0.2) / 0.6)));
        const held = this.load.in('right');
        if (now < picks) return Math.max(first, amount);
        if (errand.isOver) own.copy(hand).invert().multiply(whole.copy(thing).multiply(ROUND));
        if (errand.items.length === 0 && held) blend(held.own, own, settled);
        for (const { item, thing: its } of errand.items) if (item.by === 'right') blend(item.own, own.copy(hand).invert().multiply(its), settled);
      }
    }
    return Math.max(first, amount);
  }

  /** The hand that is over the tray stays there until the last coin is out of it. */
  countsOut(pieces: number, every: number, now: number): void {
    const errand = this.errands.findLast(({ kind }) => kind === 'pay');
    if (!errand) return;
    const { counts, at } = errand;
    const passed = Math.max(0, now - at);
    if (counts.until <= passed) counts.from = passed;
    counts.until = passed + (pieces - 1) * every;
    errand.ends = Math.max(errand.ends, at + counts.until + STAYS + LEAVES);
  }

  /** Coins, or a card, from where the clip has the hand to the tray, from above, and back into the clip. */
  private pay(puppet: Puppet, { picks, at, counts, grip, out }: Errand, now: number): void {
    const part = Math.min(1, Math.max(0, (now - picks) / Math.max(0.1, at - 0.03 - picks)));
    const passed = Math.max(0, now - at);
    const amount = soft(part) * (1 - soft(Math.min(1, Math.max(0, (passed - counts.until - STAYS * 0.5) / (LEAVES * 1.4)))));
    if (amount <= 0) return;
    goal.copy(grip).applyMatrix4(toPerson);
    goal.y += BEFORE * 0.6 * (1 - soft(Math.min(1, part * 1.15)));
    const counted = Math.max(0, Math.min(passed, counts.until) - counts.from);
    goal.x += COUNTS.along * (1 - Math.exp(-counted / COUNTS.soon));
    goal.y += COUNTS.high * Math.sin((Math.PI * counted) / COUNTS.every) ** 2;
    this.turnOver(puppet, 'pay');
    elbow.set(-0.4, -1, -0.3);
    this.bring(puppet, amount, grip, out, false);
  }

  /** The point of the pen is on the paper at `grip` and writes until the time is over; or the fingers point at what lies there. */
  private tip(puppet: Puppet, { start, there, at, grip }: Errand, does: 'sign' | 'point', now: number): void {
    const { tip, closed, thumb } = HOLDS[does];
    const part = Math.min(1, Math.max(0, (now - start) / (there - start)));
    const gone = Math.max(0, now - at);
    const amount = soft(part) * (1 - soft(Math.min(1, gone / TIP_GOES)));
    if (amount <= 0) return;
    this.turnOver(puppet, does);
    if (does === 'sign') signature(Math.min(1, Math.max(0, (now - there) / (at - there))), v3);
    else pointing(now - there, v3);
    goal.copy(grip).applyMatrix4(toPerson).add(v3).sub(v2.copy(tip).applyQuaternion(turn).multiplyScalar(toPerson.getMaxScaleOnAxis()));
    // Down to it, and up from it.
    goal.y += BEFORE * 0.6 * Math.max(1 - soft(Math.min(1, part * 1.05)), soft(Math.min(1, gone / 0.12)));
    elbow.set(-0.45, -1, -0.4);
    this.bring(puppet, amount, null, null, false);
    puppet.curl('r', closed, thumb, amount);
  }

  /** The open hand comes under what is held out to it, closes round it, and takes it into the pocket: the clip has the hand there. Or it waits for it, and goes back empty. */
  private receive(puppet: Puppet, errand: Errand, now: number): void {
    const { start, there, at, ends, isEmpty, had, from: before, grip } = errand;
    const comes = soft(Math.min(1, Math.max(0, (now - start) / Math.max(0.1, there - start))));
    const back = now <= at ? 0 : isEmpty ? soft(Math.min(1, (now - at) / TIP_GOES)) : soft(Math.min(1, Math.max(0, (now - at - 0.08) / Math.max(0.1, ends - INTO_POCKET - at - 0.08))));
    const amount = (had + (1 - had) * comes) * (1 - back);
    errand.much = amount;
    if (!isEmpty && back > 0) this.hides = Math.max(this.hides, back * (1 - soft(Math.min(1, Math.max(0, (now - ends + INTO_POCKET) / INTO_POCKET)))));
    if (amount <= 0) return;
    this.turnOver(puppet, 'receive');
    goal.copy(grip);
    if (before) goal.lerp(before, 1 - comes);
    goal.applyMatrix4(toPerson);
    goal.y -= BEFORE * 0.4 * (1 - comes) * (1 - had);
    // Nobody holds a hand quite still while waiting.
    const waits = at === Infinity ? comes : had * (1 - comes);
    goal.y += WAVERS * waits * Math.sin(now * 2.3);
    goal.x += WAVERS * waits * Math.sin(now * 1.4);
    elbow.set(-0.6, -1, -0.2);
    // With the thumb up on the way: a palm that looks down could turn to either side.
    puppet.handTurn('r', fingers.set(0.15, 0.05, 0.98), palm.set(1, 0, 0), thumbUp);
    this.bring(puppet, amount, null, null, false, thumbUp);
    const closes = isEmpty ? 0 : soft(Math.min(1, Math.max(0, (now - at) / 0.14)));
    puppet.curl('r', OPEN + 0.5 * closes, 0.1 + 0.5 * closes, amount);
  }

  /** How a hand is turned over a counter that does this there: into `turn`. `goal` is where it goes. */
  private turnOver(puppet: Puppet, does: Errand['kind']): void {
    if (does === 'pay') {
      // Coins are held as the clip has them; but however the back is turned, they are laid down straight.
      puppet.facing(puppet.index.spine_03 as number, v1, v2);
      turn.copy(puppet.body.turns[puppet.arms.r.hand] as Quaternion).premultiply(q1.setFromAxisAngle(UP, STRAIGHT - Math.atan2(v1.x, v1.z)));
    } else if (does === 'sign' || does === 'point') puppet.handTurn('r', HOLDS[does].fingers, HOLDS[does].palm, turn);
    else if (does === 'receive') puppet.handTurn('r', fingers.set(0.25, 0.05, 0.97), palm.set(0.1, 1, -0.05), turn);
    else puppet.handTurn('r', fingers.set(goal.x, -0.3, goal.z).normalize(), palm.set(1, -0.12, 0), turn);
  }

  /** No hand goes through the edge of a counter: it comes up before it, and goes down behind it. */
  private overEdge(puppet: Puppet, place: Matrix4, now: number): void {
    const { wood, minds, lifted } = this;
    const passed = now - lifted.at;
    lifted.at = now;
    if (!wood || minds <= 0) {
      lifted.by = lifted.aside = 0;
      return;
    }
    puppet.gripOf('r', from);
    v1.copy(from).applyMatrix4(place);
    const { upper, lower, hand: wrist, fingers: [knuckles, middles] } = puppet.arms.r;
    const { places, turns } = puppet.body;
    // The tips of the fingers may hang lower than the palm.
    v2.copy(places[middles] as Vector3).sub(places[knuckles] as Vector3).setLength(TIPS).add(places[middles] as Vector3).applyMatrix4(place);
    const lacks = wood.top + Math.max(EDGE.over - v1.y, EDGE.tips - v2.y);
    // It may go into a pocket before it, and stay there.
    const busy = Math.max(soft(this.over), this.errands.length > 0 ? 1 : 0);
    const begins = EDGE.idle + (EDGE.from - EDGE.idle) * busy;
    const full = EDGE.near + (EDGE.to - EDGE.near) * busy;
    const isOver = (at: Vector3) => minds * (1 - this.hides) * soft(Math.min(1, Math.max(0, (begins - wood.gap(at.x, at.z)) / (begins - full))));
    // Whoever goes over it knows that before the hand is there.
    const goes = this.errands.findLast((errand) => errand.isOver && now < errand.at);
    const hangs = Math.max(isOver(v1), goes ? minds * (1 - this.hides) * soft(Math.min(1, Math.max(0, (now - goes.start) / COMES_UP))) : 0);
    // Quickly, but not from one picture to the next.
    const wanted = Math.max(0, lacks) * hangs;
    // What the arm has done by itself since then need not be done for it.
    lifted.by = Math.max(Math.min(wanted, lifted.by), lifted.by - Math.max(0, from.y - lifted.y));
    lifted.y = from.y;
    lifted.by += (wanted - lifted.by) * (1 - Math.exp(-Math.max(0, passed) / (goes || wanted > lifted.by ? LIFTS_IN : SINKS_IN)));
    const raised = lifted.by;
    from.y += raised;
    // It comes up beside the body, not before the face of somebody small.
    const comesUp = isOver(v1) * soft(Math.min(1, Math.max(0, wood.gap(v1.x, v1.z) / COMES_BESIDE))) * soft(Math.min(1, raised / (this.short ? 0.04 : 0.1)));
    const beside = Math.min(
      Math.min(0, (this.short ? BESIDE_CHIN : BESIDE_FACE) - from.x) * comesUp,
      Math.min(0, (places[puppet.index.head as number] as Vector3).x - FACE.wide - from.x) * this.isBefore(puppet, from) * minds * busy,
    );
    lifted.aside += (beside - lifted.aside) * (1 - Math.exp(-Math.max(0, passed) / (beside < lifted.aside ? GOES_ASIDE : COMES_BACK)));
    from.x += lifted.aside;
    hangsTo.copy(places[lower] as Vector3).addScaledVector(places[upper] as Vector3, -0.5).addScaledVector(places[wrist] as Vector3, -0.5);
    // An arm that hung has its elbow behind it when the hand comes up.
    hangsTo.normalize().lerp(v3.set(-0.25, -0.5, -0.85), soft(Math.min(1, raised / 0.08)));
    q3.copy(turns[wrist] as Quaternion);
    if (raised >= 0.001 || lifted.aside < -0.001) puppet.reach('r', from, q3, hangsTo, 1);
    // Nor does the arm: its elbow goes out to the side, as little as it can.
    if (this.sinksIn(puppet, place, wood) <= 0) return;
    let [least, most] = [0, 1];
    for (let k = 0; k < 6; k++) {
      const middle = (least + most) / 2;
      puppet.reach('r', from, q3, elbow.copy(hangsTo).lerp(ASIDE, middle), 1);
      if (this.sinksIn(puppet, place, wood) > 0) least = middle;
      else most = middle;
    }
    puppet.reach('r', from, q3, elbow.copy(hangsTo).lerp(ASIDE, most * minds), 1);
  }

  /** How much a hand that is there, in the space of the person, is before the face for somebody who looks down on it a little over a counter, 0 to 1. */
  private isBefore(puppet: Puppet, at: Vector3): number {
    const { x } = puppet.body.places[puppet.index.head as number] as Vector3;
    return soft(Math.min(1, Math.max(0, overChin(puppet, at) / FACE.soft))) * soft(Math.min(1, Math.max(0, (x + 2 * FACE.wide - at.x) / FACE.wide)));
  }

  /** Metres by which the right forearm would go into the edge of the counter, or its elbow into the top; 0 and less if it does not. */
  private sinksIn(puppet: Puppet, place: Matrix4, { top, gap }: Counter): number {
    const { lower, hand: wrist } = puppet.arms.r;
    v1.copy(puppet.body.places[lower] as Vector3).applyMatrix4(place);
    v2.copy(puppet.body.places[wrist] as Vector3).applyMatrix4(place);
    const [far, near] = [gap(v1.x, v1.z), gap(v2.x, v2.z)];
    // Before the edge it may hang.
    if (near >= 0) return -1;
    const part = far > 0 ? far / (far - near) : 0;
    return top + SLEEVE - (v1.y + (v2.y - v1.y) * part);
  }

  /** What is to be given comes out of the basket first. */
  private pick(puppet: Puppet, { items, size, start, picks, at, had }: Errand, now: number): number {
    const [one] = items;
    if (!one) return 0;
    if (now >= picks && one.item.by === 'basket') {
      let aside = -size.w / 2;
      const { y } = gripOn(size);
      for (const { item } of items) {
        heldLike(item.size, item.own).multiply(ROUND);
        // Next to each other, all of them on one level.
        if (items.length > 1) item.own.setPosition(-(aside + item.size.w / 2), item.own.elements[13] as number, -y);
        aside += item.size.w + BETWEEN;
        this.load.give(item, 'right', now, Math.min(TURNS_UP, (at - now) * 0.6));
        item.isLeaving = true;
      }
    }
    const comes = soft(Math.min(1, Math.max(0, (now - start) / Math.max(0.06, picks - start - 0.03))));
    const amount = (had + (1 - had) * comes) * (1 - soft(Math.min(1, Math.max(0, (now - picks - 0.05) / 0.3))));
    if (amount > 0) this.overBasket(puppet, one.item, amount, READY_OVER * had * (1 - comes));
    return amount;
  }

  /**
   * Takes the hand a part of the way from where it is to `goal`, on a straight line, turned like `turn` when it is there.
   * `shelf` is a grip in the room, and `out` the way out of its shelf: unless the hand is in front of that one, it stays
   * out of the boards. With `inBow` it comes down in front of the body, and nothing goes past the nose. `past` is how it is
   * turned halfway.
   */
  private bring(puppet: Puppet, amount: number, shelf: Vector3 | null, out: Vector3 | null, inBow: boolean, past?: Quaternion): void {
    const { arms: { r: { upper, lower, hand: wrist } }, body: { places, turns } } = puppet;
    puppet.gripOf('r', from);
    const bow = inBow ? Math.min(0.16, Math.max(0, from.y - goal.y) * 0.4) * 4 * amount * (1 - amount) : 0;
    // At a counter a hand goes up first and then over, and back in the other order.
    const { y } = from;
    from.lerp(goal, amount);
    if (this.wood && goal.y > y) from.y += (goal.y - y) * (Math.min(1, amount * RISES) - amount) * this.minds;
    from.z += bow;
    if (shelf && out) {
      outward.copy(out).applyQuaternion(turnBack);
      v2.copy(from).sub(v1.copy(shelf).applyMatrix4(toPerson));
      const away = v2.dot(outward);
      const beside = v2.addScaledVector(outward, -away).length();
      const least = CLEAR * soft(Math.min(1, beside / 0.16));
      const minds = soft(Math.min(1, Math.max(0, (GONE - Math.hypot(beside, away)) / (GONE - NEAR))));
      if (away < least) from.addScaledVector(outward, (least - away) * minds);
    }
    v2.copy(places[lower] as Vector3).addScaledVector(places[upper] as Vector3, -0.5).addScaledVector(places[wrist] as Vector3, -0.5).multiplyScalar(6);
    elbow.normalize().lerp(v2, 1 - amount);
    q1.copy(turns[wrist] as Quaternion);
    if (past) q1.slerp(past, amount).slerp(q2.copy(past).slerp(turn, amount), amount);
    else q1.slerp(turn, amount);
    puppet.reach('r', from, q3.copy(q1), elbow, soft(Math.min(1, amount * 5)));
  }

  /** Over a counter: shoulders and hips turn to the place, the hips go along, and the back bends as far as the arm needs it. */
  private bow(puppet: Puppet, amount: number): void {
    const { index, body: { places }, arms: { r } } = puppet;
    const { does } = this;
    goal.copy(this.counter).applyMatrix4(toPerson);
    this.turnOver(puppet, does);
    if (does === 'sign' || does === 'point') goal.sub(v1.copy(HOLDS[does].tip).applyQuaternion(turn));
    if (does === 'point') goal.y += pointing(0, v1).y;
    const shoulder = places[r.upper] as Vector3;
    const spare = this.takeAim(SPARE[does] ?? 0.03);
    const gap = () => puppet.missing('r', goal, turn) + spare;
    const twist = amount * Math.min(TURNS, Math.max(0, gap()) * 4);
    turnBy(puppet, index.spine_02 as number, q1.setFromAxisAngle(UP, twist * 0.5));
    turnBy(puppet, index.spine_03 as number, q1.setFromAxisAngle(UP, twist * 0.5));
    const flat = Math.max(0.05, Math.hypot(goal.x, goal.z));
    const [dx, dz] = [goal.x / flat, goal.z / flat];
    puppet.turnAll(index.clavicle_r as number, q1.setFromAxisAngle(UP, amount * Math.min(SHOULDER, Math.max(0, gap()) * 5)));
    const more = this.leansOn(this.stands.x, this.stands.z);
    const hips = amount * Math.min(HIPS + more, Math.max(0, gap()) * (0.6 + 0.4 * Math.min(1, more / STANDS.little)));
    puppet.leanOver(hips * dx, -amount * Math.min(KNEES, Math.max(0, gap()) * Math.max(0, shoulder.y - goal.y) * 2), hips * dz);
    this.fromWood(puppet);
    v1.set(dz, 0, -dx);
    // What a bend brings depends on the bend: a few times are enough. Whoever is too short for it goes up on the toes.
    const most = BOWS * amount * (this.short ? tallOver(this.short, this.wood?.top ?? this.counter.y) : 1);
    let bends = 0;
    for (let k = 0; k < 6; k++) {
      const left = Math.max(0, gap());
      if (k === 3 && left > 0) {
        puppet.tiptoe(amount * Math.min(TOES, left * 4));
        this.fromWood(puppet);
        continue;
      }
      const further = Math.min(most - bends, (amount * left) / Math.max(0.25, shoulder.y - goal.y + 0.15));
      if (further < 0.003 && k > 2) break;
      bends += further;
      turnBy(puppet, index.spine_01 as number, q1.setFromAxisAngle(v1, further * 0.6));
      turnBy(puppet, index.spine_02 as number, q1.setFromAxisAngle(v1, further * 0.4));
      // The shoulder in front would dip under the top of the counter: they stay level.
      v2.copy(places[puppet.arms.l.upper] as Vector3).sub(shoulder);
      const flatly = Math.hypot(v2.x, v2.z);
      if (v2.y > 0 && flatly > 0.05) turnBy(puppet, index.spine_03 as number, q1.setFromAxisAngle(v3.set(v2.z / flatly, 0, -v2.x / flatly), amount * Math.atan2(v2.y, flatly)));
    }
  }

  /** What stands in `goal` and `turn`, and the metres to spare, become what they are on the way there from the last ones. */
  private takeAim(spare: number): number {
    const { aims, aiming } = this;
    const much = aiming.isNew ? 1 : 1 - Math.exp(-aiming.passed * GOES_OVER);
    Object.assign(aiming, { passed: 0, isNew: false });
    v4.set(goal.x, goal.y, goal.z, spare);
    for (const { at, wrist } of aims) {
      v4.copy(at.lerp(v4, much));
      turn.copy(wrist.slerp(turn, much));
    }
    goal.set(v4.x, v4.y, v4.z);
    return v4.w;
  }

  /** Hips that would have the belly in the counter go back. */
  private fromWood(puppet: Puppet): void {
    const { wood, minds, stands } = this;
    if (!wood || minds <= 0) return;
    outward.set(wood.out.x, 0, wood.out.z).applyQuaternion(turnBack);
    const { x, z } = puppet.body.places[0] as Vector3;
    const lacks = minds * (BELLY - wood.gap(stands.x, stands.z) - (x * outward.x + z * outward.z));
    if (lacks > 0.001) puppet.leanOver(lacks * outward.x, 0, lacks * outward.z);
  }

  /** What the arm is too short for: hips, shoulder and toes for what is high, then the back. */
  private lean(puppet: Puppet, amount: number, twists = 1): void {
    const { index, body } = puppet;
    let gap = puppet.missing('r', goal, turn) + 0.02;
    if (gap <= 0) return;
    const shoulder = body.places[puppet.arms.r.upper] as Vector3;
    const above = goal.y - shoulder.y;
    const flatly = Math.max(0.05, Math.hypot(goal.x - shoulder.x, goal.z - shoulder.z));
    if (above > 0) {
      const high = Math.min(1, above / 0.2) * amount;
      const hips = high * Math.min(OVER + STEP.hips, Math.max(0.05, goal.z - STEP.near), (gap * 0.8 * Math.hypot(above, flatly)) / flatly);
      const steps = Math.max(0, hips - OVER) / STEP.hips;
      const [aheadX, aheadZ] = [(goal.x - shoulder.x) / flatly, (goal.z - shoulder.z) / flatly];
      // Off the floor on the way there and on the way back.
      step.set(aheadX * steps * STEP.foot, 4 * amount * (1 - amount) * Math.min(1, steps * 4) * STEP.high, aheadZ * steps * STEP.foot);
      puppet.leanOver(hips * aheadX, -hips * 0.06, hips * aheadZ, step);
      gap = Math.max(0, puppet.missing('r', goal, turn) + 0.02);
      puppet.turnAll(index.clavicle_r as number, q1.setFromAxisAngle(AHEAD, -high * Math.min(LIFTS, gap * 5)));
      gap = Math.max(0, puppet.missing('r', goal, turn) + 0.01);
      const side = high * Math.min(LEANS, gap * 5);
      turnBy(puppet, index.spine_01 as number, q1.setFromAxisAngle(AHEAD, -side * 0.5));
      turnBy(puppet, index.spine_02 as number, q1.setFromAxisAngle(AHEAD, -side * 0.5));
      gap = Math.max(0, puppet.missing('r', goal, turn) + 0.015);
      puppet.tiptoe(high * Math.min(gap * 1.4, TOES));
      gap = puppet.missing('r', goal, turn) + 0.01;
    }
    const twist = amount * twists * Math.min(TWISTS, Math.max(0, gap) * 5);
    turnBy(puppet, index.spine_02 as number, q1.setFromAxisAngle(UP, twist * 0.5));
    turnBy(puppet, index.spine_03 as number, q1.setFromAxisAngle(UP, twist * 0.5));
    // The other arm does not swing along.
    puppet.turnAll(index.upperarm_l as number, q1.setFromAxisAngle(UP, -twist));
    gap = puppet.missing('r', goal, turn) + 0.01;
    if (gap <= 0) return;
    const [dx, dz] = [goal.x - shoulder.x, goal.z - shoulder.z];
    const flat = Math.max(0.05, Math.hypot(dx, dz));
    // Under something high a bent back would only take the shoulder down.
    const most = above > 0 ? Math.min(BENDS, (flat * BENDS) / Math.max(0.05, goal.y - shoulder.y)) : BENDS;
    const bend = amount * Math.min(most, (gap * Math.hypot(flat, goal.y - shoulder.y)) / flat / 0.4);
    v1.set(dz / flat, 0, -dx / flat);
    turnBy(puppet, index.spine_01 as number, q1.setFromAxisAngle(v1, bend * 0.6));
    turnBy(puppet, index.spine_02 as number, q1.setFromAxisAngle(v1, bend * 0.4));
    // And what is still missing, the hips do.
    gap = puppet.missing('r', goal, turn) + 0.005;
    if (gap <= 0) return;
    const more = amount * Math.min(above > 0 ? 0.05 : 0.1, gap * 1.6, flat);
    puppet.leanOver((more * dx) / flat, 0, (more * dz) / flat);
  }

  /** Over the rim and into the basket. */
  private stow(puppet: Puppet, { start, at, size }: Errand, now: number): number {
    const part = Math.min(1, Math.max(0, (now - start - 0.04) / Math.max(0.1, at - start - 0.05)));
    const amount = soft(part) * (1 - soft(Math.min(1, Math.max(0, (now - at - 0.05) / LEAVES))));
    if (amount <= 0) return 0;
    const item = this.load.in('right') ?? this.load.items.findLast(({ by }) => by === 'basket') ?? null;
    // Over the rim, and then down.
    this.overBasket(puppet, item, amount, 0.03 + Math.min(0.09, size.h * 0.3) + 0.1 * (1 - soft(Math.max(0, part * 2 - 1))));
    return amount;
  }

  /** The hand to the place of something in the basket, so many metres over the rim. */
  private overBasket(puppet: Puppet, item: Item | null, amount: number, over: number): void {
    const lying = item?.lying;
    const { h, w } = BASKET;
    // Not into the middle, where handles and arm are.
    const x = lying ? Math.sign(lying.box.x || -1) * Math.max(0.11, Math.abs(lying.box.x)) : -w * 0.27;
    const deep = lying ? lying.box.z * 0.6 : 0;
    goal.set(x, h + over, deep).applyMatrix4(this.basket).applyMatrix4(toPerson);
    fingers.set(0.62, -0.6, 0.5);
    palm.set(0.35, -0.35, -0.85);
    puppet.handTurn('r', fingers, palm, turn);
    elbow.set(-1, -0.55, 0.1);
    const shelf = this.errands.findLast(({ kind }) => kind !== 'stow');
    this.bring(puppet, amount, shelf?.grip ?? null, shelf?.out ?? null, true);
  }

  /** A single thing is carried in front of the body, and lifted before the eyes when it is looked at. */
  private holdUp(puppet: Puppet, amount: number, eyes: number): void {
    const { index, body } = puppet;
    const chest = body.places[index.spine_01 as number] as Vector3;
    goal.set(-0.15 + 0.07 * eyes, 0.02 + 0.27 * eyes, 0.31 + 0.05 * eyes).add(chest);
    fingers.set(0.45, 0.15 + 0.2 * eyes, 0.88);
    palm.set(0.88, -0.1, -0.45);
    puppet.handTurn('r', fingers, palm, turn);
    elbow.set(-0.5, -1, -0.35);
    this.bring(puppet, amount, null, null, false);
  }

  /** From the arm onto the counter, and back. The left hand has the handles as long as it is low, and then the rim. */
  private setDown(puppet: Puppet): void {
    const { part, place, rim } = this.rest;
    this.moveBasket(place, 1 - soft(part), true);
    // Up there its handles are before the chin of whoever is small.
    goal.set(0, HANG + 0.012, 0).lerp(rim, soft(Math.min(1, Math.max(0, (part - RIM.from) / (RIM.to - RIM.from))))).applyMatrix4(this.basket).applyMatrix4(toPerson);
    // And before that of anybody else on the way: then the hand has the side of it.
    goal.y -= Math.max(0, overChin(puppet, goal));
    this.leftTo(puppet, soft(Math.min(1, part / 0.16)));
  }

  /** The left hand has the cords of a bag until it hangs beside the leg. */
  private bringAlong(puppet: Puppet, fetch: Fetch, now: number, hanging: VesselKind | null): void {
    const { from: since, place } = fetch;
    const passed = Math.max(0, now - since);
    if (hanging === 'bag') fetch.has = Math.min(fetch.has, passed);
    const reaches = fetch.has < Infinity ? Math.max(fetch.reaches, fetch.has) : fetch.reaches;
    const lasts = fetch.lasts - fetch.reaches + reaches;
    if (passed >= lasts) {
      this.fetch = null;
      return;
    }
    // Until somebody has let go of it, the hand is held out.
    const isEmpty = fetch.has === Infinity;
    const goes = isEmpty ? 0 : Math.min(1, Math.max(0, (passed - reaches) / (lasts - reaches - 0.06)));
    if (hanging === 'bag') this.draw(place, goes);
    else this.basket.copy(place);
    // Goes to the cords first, and keeps them.
    goal.set(0, BAG_HANG, 0).applyMatrix4(this.basket).applyMatrix4(toPerson);
    if (passed < reaches) {
      // From beside the leg round the belly, not through it.
      const gone = soft(passed / reaches);
      puppet.gripOf('l', v1);
      goal.lerp(v1, 1 - gone);
      goal.z += ROUND_BY * 4 * gone * (1 - gone);
      this.leftTo(puppet, soft(Math.min(1, passed / reaches / 0.3)), gone, 0);
      return;
    }
    this.leftTo(puppet, 1, 1 - soft(goes), isEmpty ? 0 : Math.min(1, (passed - reaches) / UNDER.closes));
  }

  /** How much of a hand belongs to the basket that it takes or puts back. */
  private shareOf({ isBack, side, from: since, on, held }: Passing, now: number): number {
    const part = (seconds: number, long: number) => soft(Math.min(1, Math.max(0, seconds / long)));
    if (held === Infinity && !isBack) return part(now - since, STACK.reaches);
    if (isBack && held < Infinity) return 1 - part(now - held - STACK.closes, STACK.goes);
    // Its own arm has it anyway.
    if (side === 'l') return 1 - part(on - PASSES.last, 1 - PASSES.last);
    return isBack ? part(now - since, STACK.reaches) : 1 - part(on - 1, STACK.goes / STACK.carries);
  }

  /** In passing, a hand goes for the basket on the stack, or puts it back there. `isOn`: the basket hangs on the arm as far as hang() knows. */
  private reachStack(puppet: Puppet, passing: Passing, now: number, isOn: boolean): void {
    const { place, isBack } = passing;
    grips.set(0, HANG, 0).applyMatrix4(place).applyMatrix4(toPerson);
    if (passing.held === Infinity && !isBack && Math.hypot(grips.x, grips.z) > STACK.begins) {
      // Not there yet; and if they never get there, they have one all the same.
      passing.from = now;
      if (now > passing.asked + STACK.waits) this.passing = null;
      return;
    }
    const { side } = passing;
    const amount = this.shareOf(passing, now);
    if (isOn && passing.on > 0) {
      // Out of the others, before the body, and over the left hand onto the arm.
      const { places } = puppet.body;
      const { lower, hand: wrist } = puppet.arms.l;
      const lands = goal.set(0, HANG, 0).applyMatrix4(this.basket).applyMatrix4(toPerson);
      const first = Math.min(1, passing.on / PASSES.last);
      const slips = side === 'l' ? 1 : soft(Math.min(1, Math.max(0, (passing.on - PASSES.last) / (1 - PASSES.last))));
      lands.addScaledVector(way.copy(places[wrist] as Vector3).sub(places[lower] as Vector3).normalize(), PASSES.before * (1 - slips));
      grips.y += PASSES.high * soft(Math.min(1, first * 2));
      grips.lerp(lands, soft(first));
      grips.z += PASSES.ahead * 4 * first * (1 - first);
    }
    goal.copy(grips);
    if (side === 'l') this.leftTo(puppet, amount);
    else if (amount > 0) {
      turn.copy(puppet.body.turns[puppet.arms.r.hand] as Quaternion);
      const beside = (puppet.body.places[puppet.arms.r.upper] as Vector3).x - goal.x;
      this.lean(puppet, amount, 1 - soft(Math.min(1, Math.max(0, beside / STACK.beside))));
      puppet.reach('r', goal, turn, elbow.set(-0.5, -0.4, -1), amount);
      puppet.curl('r', 0.8, 0.6, amount);
    }
    if (passing.held < Infinity || now - passing.from < STACK.reaches || (isBack && passing.on > 0)) return;
    const lacks = puppet.gripOf(side, v1).distanceTo(grips);
    passing.lacked = Math.min(passing.lacked, lacks);
    if (lacks > STACK.near && lacks <= passing.lacked + STACK.past && now < passing.from + STACK.most) return;
    passing.held = now;
    if (lacks <= STACK.far) return;
    // Too far away: it stays on the arm, or is there at once.
    if (isBack) Object.assign(passing, { isBack: false, held: now - STACK.closes });
    else this.passing = null;
  }

  /** Where the basket is meanwhile: in that hand, and at the end on the arm, where it hangs already. */
  private hangFrom(puppet: Puppet, passing: Passing, place: Matrix4, now: number): void {
    const { side, on, isBack, held } = passing;
    this.basket.decompose(v2, q2, v3);
    own.copy(passing.place).decompose(v3, q1, v3);
    // A basket has no front: it turns the shorter way.
    if (Math.abs(q3.copy(q1).invert().multiply(q2).y) > Math.SQRT1_2) own.multiply(ROUND).decompose(v3, q1, v3);
    q1.slerp(q2, soft(Math.min(1, on / 0.8)));
    const isIn = side === 'l' ? PASSES.last : 0.8;
    puppet.gripOf(side, grips).applyMatrix4(place).addScaledVector(v1.set(0, HANG, 0).applyQuaternion(q1), -1);
    grips.lerp(v2, soft(Math.min(1, Math.max(0, (on - isIn) / (1 - isIn)))));
    this.basket.compose(grips, q1, ONE);
    if (held === Infinity) return;
    const closed = Math.min(1, (now - held) / STACK.closes);
    if (closed < 1) blend(this.basket, own, isBack ? closed : 1 - closed);
    if (isBack && closed >= 1) this.isBare = true;
  }

  /**
   * The basket is somewhere between this place and the arm. On a counter it stands the other way round, and always turns
   * past the leg, not now this way and now that; and it comes down only when it is off that.
   */
  private moveBasket(place: Matrix4, share: number, isOnCounter = false): void {
    hand.copy(this.basket);
    this.basket.copy(place);
    blend(this.basket, hand, share, isOnCounter ? QUARTER : undefined);
    const [from, to] = [place.elements[13] as number, hand.elements[13] as number];
    this.basket.elements[13] = from + (to - from) * (isOnCounter ? share * share * share : share) + (isOnCounter ? LIFTED_OVER : LIFTED) * 4 * share * (1 - share);
  }

  /**
   * Whoever takes a bag draws it to themselves first, behind all that stands on a counter; then it goes past the front of
   * them, and down beside the leg at last. It is never lifted: hand and arm stay below the face.
   */
  private draw(place: Matrix4, part: number): void {
    const share = (from: number, to: number) => soft(Math.min(1, Math.max(0, (part - from) / (to - from))));
    const { near, past, down, turned } = DRAWN;
    is.setFromMatrixPosition(place).applyMatrix4(toPerson);
    ends.setFromMatrixPosition(this.basket).applyMatrix4(toPerson);
    const sinks = share(...down);
    const ahead = is.z + (Math.min(is.z, DRAWN.ahead) - is.z) * share(...near);
    is.set(is.x + (ends.x - is.x) * share(...past), is.y + (ends.y - is.y) * sinks, ahead + (ends.z - ahead) * sinks).applyMatrix4(toRoom);
    hand.copy(this.basket);
    this.basket.copy(place);
    blend(this.basket, hand, share(...turned));
    this.basket.setPosition(is);
  }

  /**
   * The left hand goes to `goal`, and the back helps. It hangs from its wrist as it does beside the leg; but as much as it is
   * `out`, its palm looks up and the arm stays below it: a wrist and an elbow over the hand would be before the face.
   */
  private leftTo(puppet: Puppet, amount: number, out = 0, closed = 1): void {
    q3.copy(puppet.body.turns[puppet.arms.l.hand] as Quaternion);
    // Above a counter it would stand beside the ear.
    if (this.minds > 0) elbow.set(0.5 - 0.1 * this.minds, -0.4 - 0.6 * this.minds, -1 + 0.7 * this.minds);
    else elbow.set(0.5, -0.4, -1);
    if (out > 0) {
      puppet.handTurn('l', UNDER.fingers, UNDER.palm, turn);
      q3.slerp(turn, out);
      elbow.lerp(UNDER.elbow, out);
    }
    const shoulder = puppet.body.places[puppet.arms.l.upper] as Vector3;
    // The shoulder comes forward for what is on the other side, and the back does the rest.
    const lacks = Math.max(0, puppet.missing('l', goal, q3)) * soft(Math.min(1, Math.max(0, (shoulder.x - goal.x) / ACROSS)));
    const { wanted } = this.helps;
    this.helps.isWanted = true;
    wanted.set(0, amount * Math.min(TWISTS, lacks * 4), 0);
    if (lacks > 0) turnBy(puppet, puppet.index.spine_02 as number, q1.setFromAxisAngle(UP, -wanted.y));
    let bends = 0;
    for (let k = 0; k < 3; k++) {
      const short = puppet.missing('l', goal, q3) + (k > 0 ? 0.004 : 0);
      if (short <= 0) break;
      const [dx, dz] = [goal.x - shoulder.x, goal.z - shoulder.z];
      const flat = Math.max(0.05, Math.hypot(dx, dz));
      const further = Math.min(0.45 - bends, short * 3);
      bends += further;
      turnBy(puppet, puppet.index.spine_01 as number, q1.setFromAxisAngle(v1.set(dz / flat, 0, -dx / flat), amount * further));
      wanted.addScaledVector(v1, amount * further);
    }
    this.straighten(puppet);
    puppet.reach('l', goal, q3, elbow, amount);
    puppet.curl('l', 0.25 + 0.55 * closed, 0.6 * closed, amount);
  }

  /** It bends when the hand needs that, and comes up again more slowly: from what the hand needs now to what there is of it. */
  private straighten(puppet: Puppet): void {
    const { passed, isWanted, wanted, sieves } = this.helps;
    this.helps.passed = 0;
    if (!isWanted) wanted.set(0, 0, 0);
    v2.copy(wanted);
    for (const sieve of sieves) v2.copy(sieve.lerp(v2, 1 - Math.exp(-passed * (v2.lengthSq() > sieve.lengthSq() ? HELPS : STRAIGHTENS))));
    const turns = v2.y - wanted.y;
    const bent = Math.hypot(v2.x, v2.z);
    const bends = bent - Math.hypot(wanted.x, wanted.z);
    if (Math.abs(turns) > 0.001) turnBy(puppet, puppet.index.spine_02 as number, q1.setFromAxisAngle(UP, -turns));
    if (Math.abs(bends) > 0.001 && bent > 0) turnBy(puppet, puppet.index.spine_01 as number, q1.setFromAxisAngle(v1.set(v2.x / bent, 0, v2.z / bent), bends));
  }

  /** However deep the back bends, an arm with a basket on it hangs from the shoulder, and beside the knee. */
  private unbend(puppet: Puppet, laden: number): void {
    puppet.facing(puppet.index.spine_03 as number, v1, v2);
    const bent = Math.max(0, Math.asin(Math.max(-1, Math.min(1, -v1.y))) - 0.12) * laden;
    if (bent > 0) puppet.turnAll(puppet.arms.l.upper, q1.setFromAxisAngle(LEFT, -bent * 0.85).premultiply(q2.setFromAxisAngle(AHEAD, bent * 0.6)));
  }

  /** After a picture, now and then: how far the body goes with all it wears. `walks`: 0 to 1. True if it was high time, and the arm does not know yet where to go. */
  measure(coat: Coat, matrices: Float32Array, at: number, walks: number): boolean {
    const { roomy } = this;
    if (roomy.looked < ROOMY.looks) return false;
    this.outline.measure(coat, matrices, at);
    roomy.isMeasured = true;
    roomy.walks = walks;
    const isNew = roomy.looked === Infinity;
    roomy.looked = 0;
    return isNew;
  }

  /** Remembers how the left arm is turned, or turns it like that `again`, as much as that: a weight on it keeps it as it is, whichever way the back goes. */
  private keepArm(puppet: Puppet, again = 0): void {
    const { arms: { l: { upper, lower, hand: wrist } }, body: { turns } } = puppet;
    for (const [k, joint] of [upper, lower, wrist].entries()) {
      const [is, was] = [turns[joint] as Quaternion, this.roomy.kept[k] as Quaternion];
      if (again > 0) puppet.turnAll(joint, q2.copy(is).invert().premultiply(was).slerp(NO_TURN, 1 - again));
      else was.copy(is);
    }
  }

  /** Where the basket hangs, now that one knows how far the coat goes and who is close by. */
  private findRoom(puppet: Puppet): void {
    const { roomy, room, sinks, yields } = this;
    if (!roomy.isMeasured) return;
    roomy.isMeasured = false;
    const others = room !== null && room.count > 0 ? room : null;
    this.findWay(ROOMY.ways, null, alone);
    const isFree = !others || mindedAt(others, alone) < CROWDED.little;
    if (!isFree) yields.free = 0;
    if (!yields.is) {
      if (isFree || yields.since < CROWDED.waits) this.take(alone);
      else this.makeWay(puppet, others, Infinity);
      return;
    }
    // The way there takes a while: everybody reckons with where it is going to be.
    others?.plan(this.taken);
    if (yields.since < CROWDED.holds) return;
    if (yields.free > CROWDED.waits) {
      sinks.is = false;
      Object.assign(yields, { is: false, since: 0 });
      this.take(alone);
      return;
    }
    if (!others) return;
    const minded = mindedAt(others, this.taken);
    if (minded <= CROWDED.little || yields.asked < CROWDED.asks) return;
    yields.asked = 0;
    this.makeWay(puppet, others, minded * CROWDED.better);
  }

  /** Holds it out of the way of others, once and for all of this meeting, if there is a way that one minds less than so much. */
  private makeWay(puppet: Puppet, others: Room, least: number): void {
    const { sinks, yields } = this;
    const onArm = this.findWay(CROWDED.ways, others, best);
    const inHand = sinks.idle > CROWDED.idles ? this.findSide(others, this.besideLeg(puppet), CROWDED.stands * (1 - this.roomy.walks) + CROWDED.walks * this.roomy.walks) : Infinity;
    if (Math.min(onArm, inHand) >= least) return;
    Object.assign(yields, { is: true, since: 0, free: 0 });
    sinks.is = inHand < onArm;
    if (sinks.is) this.hangsAt(others);
    else this.take(best);
  }

  private take(way: Way): void {
    keep(this.taken, way);
    this.roomy.wanted.set(way.out, way.ahead, way.aside);
    this.room?.plan(way);
  }

  /** The best one of these ways to hold it on the arm, and how much one minds it. */
  private findWay(ways: typeof ROOMY.ways, others: Room | null, found: Way): number {
    const { outline, roomy: { wanted, walks, shoulder, arm, forearm }, size } = this;
    const part = Math.min(0.98, HANGS.from / forearm.length());
    const [byOut, byAhead, byAside] = ROOMY.stands.map((cost, k) => cost * (1 - walks) + (ROOMY.walks[k] as number) * walks) as [number, number, number];
    let least = Infinity;
    for (const [out, ahead, aside] of ways) {
      let cost = byOut * out * out + byAhead * ahead * ahead + byAside * aside * aside;
      if (others) cost += CROWDED.changes * ((out - wanted.x) ** 2 + (ahead - wanted.y) ** 2 + (aside - wanted.z) ** 2);
      if (cost >= least) continue;
      turnArm(out, ahead, aside);
      way.copy(forearm).applyQuaternion(q2);
      v1.copy(arm).applyQuaternion(q1).add(shoulder).addScaledVector(way, part);
      const foot = v1.y + HANGS.thick - HANG;
      outline.between(foot, foot + BASKET.h);
      const facing = Math.atan2(way.x, way.z);
      const lacks = Math.max(0, ROOMY.spare - outline.roomFor(v1.x, v1.z, facing, BASKET.w / 2, BASKET.d / 2));
      cost += lacks * lacks * ROOMY.inside;
      if (cost >= least) continue;
      tried.out = out;
      tried.ahead = ahead;
      tried.aside = aside;
      lay(tried, v1.x * size, v1.z * size, Math.sin(facing), Math.cos(facing), foot * size);
      v1.addScaledVector(way, 1 - part);
      lay(tried.hand, v1.x * size, v1.z * size, 0, 1, (v1.y - FINGERS) * size);
      if (others) cost += mindedAt(others, tried);
      if (cost >= least) continue;
      least = cost;
      keep(found, tried);
    }
    return least;
  }

  /** Where a basket hangs from the hand of a straight arm, as far out as the knee will push it. */
  private besideLeg(puppet: Puppet): Spot {
    const { roomy: { shoulder, arm, forearm }, size } = this;
    const { body: { places }, index, wide } = puppet;
    const x = Math.max(shoulder.x + 0.05, HIPS_OUT * wide.x + THICK, (places[index.calf_l as number] as Vector3).x + KNEE * wide.x + BASKET.d / 2);
    return { x: x * size, z: shoulder.z * size, sin: 1, cos: 0, low: (shoulder.y - arm.length() - forearm.length() - CROWDED.back - HANG) * size };
  }

  /** How far ahead of there it is least in the way: how much one minds that, and `hung` is where it hangs then. */
  private findSide(others: Room, { x, z, sin, cos, low }: Spot, begins: number): number {
    let least = Infinity;
    for (const ahead of CROWDED.hangs) {
      tried.ahead = ahead;
      lay(tried, x, z + ahead * SWINGS_BY * this.size, sin, cos, low);
      lay(tried.hand, x, z + ahead * this.size, 0, 1, low + HANG);
      const cost = begins + ahead * ahead * 4 + mindedAt(others, tried);
      if (cost >= least) continue;
      least = cost;
      keep(hung, tried);
    }
    return least;
  }

  private hangsAt(others: Room): void {
    keep(this.taken, hung);
    this.sinks.wanted = hung.ahead;
    others.plan(hung);
  }

  /** A bag in the hand goes a little ahead or behind, out of the way of whoever comes past, and stays there until they are gone. */
  private swingAside(): void {
    const { room, roomy, sinks, yields, size } = this;
    if (!room || roomy.looked < ROOMY.looks) return;
    roomy.looked = 0;
    if (yields.is && yields.since < CROWDED.holds) return;
    if (room.count === 0 || !room.hasBasket) {
      yields.is = sinks.is = false;
      return;
    }
    const { x, z, sin, cos, low } = room.basket;
    this.findSide(room, { x, z: z - sinks.ahead.is * SWINGS_BY * size, sin, cos, low }, 0);
    if (hung.ahead === (sinks.is ? sinks.wanted : 0)) return;
    Object.assign(yields, { is: true, since: 0 });
    sinks.is = hung.ahead !== 0;
    this.hangsAt(room);
  }

  /** What hangs on the forearm hangs outside of the coat: the arm goes as far from the body as that needs. If it `minds`, it looks how far that is, else it is where it was. */
  private makeRoom(puppet: Puppet, amount: number, minds: boolean): void {
    const { roomy } = this;
    const { is, wanted } = roomy;
    const { upper, lower, hand: wrist } = puppet.arms.l;
    const { places } = puppet.body;
    const { arm, forearm } = roomy;
    roomy.shoulder.copy(places[upper] as Vector3);
    arm.copy(places[lower] as Vector3).sub(roomy.shoulder);
    forearm.copy(places[wrist] as Vector3).sub(places[lower] as Vector3);
    if (minds) this.findRoom(puppet);
    if (minds && roomy.looked < Infinity) {
      const { goes, passed } = roomy;
      const makesWay = this.yields.is || this.yields.since < CROWDED.holds;
      v3.copy(is);
      for (const axis of ['x', 'y', 'z'] as const) {
        axisOf.is = is[axis];
        axisOf.goes = goes[axis];
        goSoftly(axisOf, wanted[axis], passed, makesWay ? CROWDED.quick : ROOMY.quick);
        is[axis] = axisOf.is;
        goes[axis] = axisOf.goes;
      }
      const speed = goes.length();
      if (makesWay && speed > CROWDED.fastest) is.copy(v3).addScaledVector(goes.multiplyScalar(CROWDED.fastest / speed), passed);
      roomy.passed = 0;
    }
    turnArm(is.x * amount, is.y * amount, is.z * amount);
    q3.copy(q1).invert().premultiply(q2);
    puppet.turnAll(upper, q1);
    puppet.turnAll(lower, q3);
  }

  /** Whoever bends over a counter has the hand of a bent arm before the mouth, unless it goes down. */
  private underChin(puppet: Puppet, amount: number): void {
    const { places, turns } = puppet.body;
    const { upper, lower, hand: wrist } = puppet.arms.l;
    puppet.gripOf('l', goal);
    const over = overChin(puppet, goal);
    if (over <= 0) return;
    goal.y -= over;
    elbow.copy(places[lower] as Vector3).addScaledVector(places[upper] as Vector3, -0.5).addScaledVector(places[wrist] as Vector3, -0.5);
    puppet.reach('l', goal, q3.copy(turns[wrist] as Quaternion), elbow, amount);
  }

  /** An arm with a weight in its hand is all but straight, far enough from the leg, and swings a little with the steps. */
  private hangDown(puppet: Puppet, amount: number): void {
    const { places } = puppet.body;
    const { upper, hand: wrist } = puppet.arms.l;
    const shoulder = places[upper] as Vector3;
    const swings = Math.max(-0.12, Math.min(0.12, ((places[wrist] as Vector3).z - shoulder.z) * 0.3));
    const { x: wide } = puppet.wide;
    way.set(Math.max(0.05, HIPS_OUT * wide + THICK - shoulder.x), -0.52, 0.02 + swings + this.sinks.ahead.is).normalize();
    puppet.handTurn('l', fingers.set(0.04, -1, 0.06), palm.set(-1, 0, 0), turn);
    goal.copy(shoulder).addScaledVector(way, 0.9);
    const short = puppet.missing('l', goal, turn);
    puppet.reach('l', goal.addScaledVector(way, -short - 0.006), turn, elbow.set(0.4, 0, -1), amount);
  }

  /** The grips lie on the forearm, and the basket swings below; or it hangs from the hand, as a bag does. */
  private hang(puppet: Puppet, place: Matrix4, heading: number, kind: VesselKind): void {
    const { places } = puppet.body;
    const { lower, hand: wrist } = puppet.arms.l;
    if (kind === 'bag') {
      frameOf(puppet, 'grip_l', place, this.left);
      this.fromHand(puppet, place, heading, BAG_HANG, BAG.d / 2, this.basket);
      return;
    }
    way.copy(places[wrist] as Vector3).sub(places[lower] as Vector3);
    v1.copy(places[lower] as Vector3).addScaledVector(way, Math.min(0.98, HANGS.from / way.length()));
    v1.y += HANGS.thick;
    v1.applyMatrix4(place);
    const facing = heading + Math.atan2(way.x, way.z);
    const { ahead, aside } = this.swing;
    // Swings about the arm, and with it a little.
    const turned = facing - heading;
    q1.setFromAxisAngle(UP, facing);
    q2.setFromAxisAngle(LEFT, -(ahead * Math.cos(turned) + aside * Math.sin(turned)));
    q1.multiply(q2).multiply(q2.setFromAxisAngle(AHEAD, (aside * Math.cos(turned) - ahead * Math.sin(turned)) * 0.6));
    v2.set(0, -HANG, 0).applyQuaternion(q1).add(v1);
    // On one knee it stands on the floor.
    v2.y = Math.max(v2.y, (place.elements[13] as number) + 0.004);
    this.basket.compose(v2, q1, ONE);
    if (this.low <= 0) return;
    frameOf(puppet, 'grip_l', place, this.left);
    this.fromHand(puppet, place, heading, HANG, BASKET.d / 2, hand);
    blend(this.basket, hand, soft(this.low));
  }

  /** Beside the leg, its long side along it: so many metres below the left hand, and half as thick as `half`. */
  private fromHand(puppet: Puppet, place: Matrix4, heading: number, hangs: number, half: number, target: Matrix4): void {
    const { ahead, aside } = this.swing;
    // The knee pushes it out of its way, unless the hand is nearly as low as that.
    v1.setFromMatrixPosition(this.left);
    v2.copy(puppet.body.places[puppet.index.calf_l as number] as Vector3).applyMatrix4(place).sub(v1);
    const near = v2.x * Math.cos(heading) - v2.z * Math.sin(heading) + KNEE * puppet.wide.x + half;
    const below = -v2.y;
    const pushed = below > KNEE_BELOW ? Math.asin(Math.max(-0.5, Math.min(0.5, near / below))) * soft(Math.min(1, below / KNEE_BELOW - 1)) : 0;
    q1.setFromAxisAngle(UP, heading + Math.PI / 2);
    q1.multiply(q2.setFromAxisAngle(LEFT, -Math.max(aside * 0.6, pushed))).multiply(q2.setFromAxisAngle(AHEAD, -ahead));
    v1.setFromMatrixPosition(this.left);
    v2.set(0, -hangs, 0).applyQuaternion(q1).add(v1);
    v2.y = Math.max(v2.y, (place.elements[13] as number) + 0.004);
    target.compose(v2, q1, ONE);
  }
}

/** The upper arm turned like that is `q1`, and the forearm `q2`. */
function turnArm(out: number, ahead: number, aside: number): void {
  q1.setFromAxisAngle(AHEAD, aside).multiply(q2.setFromAxisAngle(LEFT, -ahead));
  q2.setFromAxisAngle(UP, out);
}

/** Turns a part of the back, but not where the head looks. */
function turnBy(puppet: Puppet, joint: number, by: Quaternion): void {
  puppet.turnAll(joint, by);
  puppet.turnAll(puppet.index.head as number, q2.copy(by).invert());
}

/** Place and turn of a socket in the room, without the size of the person. */
function frameOf(puppet: Puppet, name: string, place: Matrix4, target: Matrix4): void {
  puppet.socket(name, target).premultiply(place).decompose(v1, q1, v2);
  target.compose(v1, q1, ONE);
}

/** `past`: on its way it comes by this turn, seen from where it sets off. */
function blend(target: Matrix4, to: Matrix4, much: number, past?: Quaternion): void {
  target.decompose(v1, q1, v3);
  to.decompose(v2, q2, v3);
  if (past) {
    q3.copy(q1).multiply(past);
    q1.slerp(q3, much);
    q2.copy(q3.slerp(q2, much));
  }
  target.compose(v1.lerp(v2, much), q1.slerp(q2, much), ONE);
}

/** Metres by which a hand that is there, in the space of the person, is over the chin for whoever looks down on both a little from the other side of a counter. */
function overChin({ index, body: { places } }: Puppet, { y, z }: Vector3): number {
  const face = places[index.head as number] as Vector3;
  return z > face.z ? y - FACE.slope * (z - face.z) - face.y + FACE.under : -1;
}

/** For somebody small the place on a counter nearest to it that is not before the face: the hand goes up and down on the right of that. */
function besideChin({ x: toX, y, z: toZ }: Point, x: number, z: number, heading: number, most: number): Point {
  const [dx, dz] = [toX - x, toZ - z];
  const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
  const aside = Math.max(-most, Math.min(BESIDE_CHIN, dx * cos - dz * sin));
  const ahead = Math.min(dx * sin + dz * cos, Math.sqrt(Math.max(0, most * most - aside * aside)));
  return { x: x + aside * cos + ahead * sin, y, z: z - aside * sin + ahead * cos };
}

const turnTo = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

const UP = new Vector3(0, 1, 0);
const LEFT = new Vector3(1, 0, 0);
const AHEAD = new Vector3(0, 0, 1);
const ONE = new Vector3(1, 1, 1);
const axisOf: Moving = { is: 0, goes: 0 };
const [v1, v2, v3, goal, outward, way, fingers, palm, elbow, from, is, ends] = Array.from({ length: 12 }, () => new Vector3()) as [Vector3, Vector3, Vector3, Vector3, Vector3, Vector3, Vector3, Vector3, Vector3, Vector3, Vector3, Vector3];
const [q1, q2, q3, turn, usually, turnBack, thumbUp] = Array.from({ length: 7 }, () => new Quaternion()) as [Quaternion, Quaternion, Quaternion, Quaternion, Quaternion, Quaternion, Quaternion];
const v4 = new Vector4();
const step = new Vector3();
const grips = new Vector3();
const hangsTo = new Vector3();
const [toPerson, toRoom, hand, own, whole] = [new Matrix4(), new Matrix4(), new Matrix4(), new Matrix4(), new Matrix4()];
/** Back to front, and halfway there on the left. */
const ROUND = new Matrix4().makeRotationY(Math.PI);
const NO_TURN = new Quaternion();
const QUARTER = new Quaternion().setFromAxisAngle(UP, -Math.PI / 2);
