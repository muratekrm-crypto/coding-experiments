/**
 * What the player does behind a counter. Every press is answered in the same picture: it becomes a move of the rules, or, if it
 * comes too early, a wish that comes true as soon as it can. The parts that nobody has to decide go on by themselves.
 */
import type { Ctx } from '../../app';
import { products } from '../../data/index';
import { PIECES, type Piece as Money } from '../../shared/coins';
import { missingChange, operatedBy, servedAt, type OnBelt, type TillState, type Visit } from '../../sim/state/tills';
import type { CommandOf } from '../../sim/types';
import type { Target } from '../interact/things';
import type { Grip } from '../interact/verbs';
import { partly } from '../player';
import type { Counter } from './counter';
import { PICTURES } from './pictures';
import type { Work } from './seat';
import { createStroke } from './stroke';
import { createTyping, type Typing } from './typing';
import { createWeighing, type Weighing } from './weighing';

export interface Serving {
  /** The counter the player stands behind, and who is served there. */
  readonly counter: Counter | null;
  readonly till: TillState | null;
  readonly visit: Visit | null;
  /** Nothing goes on before the player does something. */
  readonly isAwaited: boolean;
  /** From the money to the bag there is something in both of them. */
  readonly areHandsFull: boolean;
  readonly typing: Typing;
  readonly weighing: Weighing;
  /** The next right thing, as far as nobody has to think about it: goods over the glass, the card, a hand with the right change. */
  next(): void;
  /** Goods one points at, or all that come while the button is held. `points`: it is a button of the mouse, and so what lies in its way is meant. */
  sweep(target: Target | null, grip: Grip, points: boolean): void;
  /** One of the keys from 1 to 0: money, a figure where a price is typed, or a picture while something lies on the scale. */
  key(place: number): void;
  give(piece: Money): void;
  /** This piece, or the last one. */
  takeBack(piece: Money | null): void;
  /** Whatever is in the hand goes over the counter. */
  handOver(): void;
  frame(dt: number): void;
  /** Another world, or another counter. */
  forget(): void;
}

type Wish = { does: 'next' } | { does: 'give'; piece: Money } | { does: 'handOver' } | { does: 'press'; press: () => void };

/** From the left to the right as they lie in the drawer. */
const DRAWER_KEYS = PIECES.toReversed();
/** Presses that come too early: so many are kept, for so many seconds, and come true no closer to each other than this. */
const WISHES = { most: 3, lasts: 1.3, apart: 0.07 };
/** Seconds from the card in the imprinter until the same hand has the lever. */
const TO_LEVER = 0.24;
/** Sweeping: a hand that is moved takes what it comes across, no faster than this; one that rests takes the next thing on the beat. */
const SWEEP = { still: 0.15, apart: 0.1, onBeat: 0.19, without: 0.3 };
/** Where the finger taps while there is nothing to do: in front of the glass, in metres of the counter. */
const TAPS = { x: -0.02, y: 0.9215, z: -0.41 };

/** Change, or a receipt for whoever has paid exactly. */
export const hasInHand = (visit: Visit): boolean => visit.given.length > 0 || missingChange(visit) === 0;
const isLoose = ({ unit: { product } }: OnBelt): boolean => products.get(product).loose === true;

/** Told when something is different that no event of the rules tells about: what stands there, a second thing for one press, and where the work is. */
export interface Hears {
  changed(): void;
  swept(): void;
  turnTo(work: Work): void;
}

export function createServing(ctx: Ctx, counters: ReadonlyMap<number, Counter>, { changed, swept, turnTo }: Hears): Serving {
  const wishes: { wish: Wish; left: number }[] = [];
  let pause = 0;
  /** Seconds until the lever is pulled; null if nobody is about to. */
  let lever: number | null = null;
  let since = Infinity;
  /** The press that is being held, the same object until it goes up. Its seconds do not tell: there are pictures without time. */
  let held: Grip | null = null;
  let hasSwept = false;
  const stroke = createStroke(ctx);
  /** Goods the hand has come across, by their number: it takes them one after the other, also when the button is up again. */
  const crossed: number[] = [];
  let eighth = 0;
  let tapped = 0;

  const act = (command: CommandOf<'till.scan' | 'till.putAside' | 'till.give' | 'till.takeBack' | 'till.handOver' | 'till.layCard' | 'till.pullLever' | 'till.tearSlip'>): boolean =>
    ctx.player.act(command).ok;

  /** Nobody waits for an answer: the finger taps on the counter, and what was wanted is remembered. */
  function wait(wish: Wish | null): void {
    if (wish && wishes.length < WISHES.most) wishes.push({ wish, left: WISHES.lasts });
    const { counter } = serving;
    if (!counter) return;
    const { hands } = partly(ctx).view ?? {};
    // Never twice on the same spot.
    tapped = (tapped + 1) % 3;
    const at = counter.desk.spotAt(TAPS.x + tapped * 0.012, TAPS.y, TAPS.z);
    if (hands?.doing('right') === null) hands.play('tap', { target: at });
    partly(ctx).audio?.play('tag_down', { at, pitch: -6, db: -5, apart: 0.05 }, 'a finger taps on the counter');
  }

  /** The opera glasses are before the eyes, or on their way there or back. */
  const hasGlasses = (): boolean => (partly(ctx).glasses?.raised ?? 0) > 0;

  /** Whoever wants something of the counter takes them down with that press, and it counts as soon as the hands are free. */
  function takesDown(press: () => void): boolean {
    if (!hasGlasses()) return false;
    ctx.glasses.lower();
    if (wishes.length < WISHES.most) wishes.push({ wish: { does: 'press', press }, left: WISHES.lasts });
    return true;
  }

  /** From the left end of the queue on the belt, as it comes. What lies on the scale is waiting for its picture, and nothing else fits on that meanwhile. */
  function first(): OnBelt | null {
    const { till, visit } = serving;
    if (!till || !visit) return null;
    let best: OnBelt | null = null;
    for (const thing of till.belt) {
      if (thing.customer !== visit.customer || (weighing.product !== null && !thing.unwanted && isLoose(thing))) continue;
      if (!best || Number(thing.unwanted) > Number(best.unwanted) || (thing.unwanted === best.unwanted && thing.at < best.at)) best = thing;
    }
    return best;
  }

  /** Something the customer does not want any more can be in the bag already. */
  const unwantedInBag = (): number | null => serving.visit?.rung.find(({ unwanted }) => unwanted)?.id ?? null;

  function ring(thing: OnBelt): boolean {
    const { id, unwanted, torn } = thing;
    since = 0;
    if (unwanted) return act({ type: 'till.putAside', unit: id });
    if (torn) return typing.begin(id);
    if (isLoose(thing)) return weighing.begin(thing) || askForPicture();
    return act({ type: 'till.scan', unit: id });
  }

  const onBelt = (unit: number): OnBelt | undefined => serving.till?.belt.find(({ id }) => id === unit);
  /** What has to be typed or weighed is worth a press of its own. */
  const isPlain = (thing: OnBelt | null | undefined): thing is OnBelt => Boolean(thing && !thing.torn && !isLoose(thing));

  function ringSwept(thing: OnBelt): void {
    if (!ring(thing) || hasSwept) return;
    hasSwept = true;
    swept();
  }

  function takeCrossed(): void {
    while (crossed.length > 0 && since >= SWEEP.apart) {
      const thing = onBelt(crossed.shift() as number);
      if (isPlain(thing)) ringSwept(thing);
    }
  }

  /** The keys light up. Which of them it is only whoever stands there can say. */
  function askForPicture(): boolean {
    weighing.ask();
    wait(null);
    return true;
  }

  function goOn(): boolean {
    const { visit } = serving;
    if (typing.unit !== null) return typing.confirm();
    switch (visit?.stage) {
      case 'goods': {
        const inBag = unwantedInBag();
        if (inBag !== null) return act({ type: 'till.putAside', unit: inBag });
        const thing = first();
        if (thing) return ring(thing);
        return weighing.product !== null && askForPicture();
      }
      case 'cash': return missingChange(visit) === 0 && act({ type: 'till.handOver' });
      case 'card': return layCard();
      case 'laid': return pullLever();
      default: return false;
    }
  }

  function layCard(): boolean {
    if (!act({ type: 'till.layCard' })) return false;
    lever = TO_LEVER;
    return true;
  }

  function pullLever(): boolean {
    lever = null;
    return act({ type: 'till.pullLever' });
  }

  function comeTrue({ wish }: (typeof wishes)[number]): boolean {
    const { stage } = serving.visit ?? {};
    if (wish.does === 'press') {
      wish.press();
      return true;
    }
    if (wish.does === 'next') return goOn();
    if (stage !== 'cash') return false;
    if (wish.does === 'give') return act({ type: 'till.give', piece: wish.piece });
    // Nobody asked for too little to be handed over.
    return missingChange(serving.visit as Visit) <= 0 && act({ type: 'till.handOver' });
  }

  /** What was wanted can no longer be meant: the money is there, but there is change to be counted. */
  const isStale = ({ wish: { does } }: (typeof wishes)[number]): boolean => serving.visit?.stage === 'cash' && (does === 'next' || does === 'handOver') && missingChange(serving.visit) !== 0;

  const isOnBeat = (): boolean => {
    const song = partly(ctx).audio?.song.now;
    if (!song) return since >= SWEEP.without;
    const now = Math.floor(song.beat * 2);
    const isNew = now !== eighth && since >= SWEEP.onBeat;
    if (isNew) eighth = now;
    return isNew || since > 0.6;
  };

  const here = {
    get till() { return operatedBy(ctx.sim.state, 0); },
    get counter() { return counters.get(here.till?.id ?? 0) ?? null; },
  };
  const typing = createTyping(ctx, here, changed, (isTyping) => turnTo(isTyping ? 'keys' : 'goods'));
  const weighing = createWeighing(ctx, here, changed, (isWeighing) => turnTo(isWeighing ? 'scale' : 'goods'));
  const serving: Serving = {
    typing, weighing,
    get till() { return here.till; },
    get counter() { return here.counter; },
    get visit() {
      const { till } = serving;
      return till && servedAt(till);
    },
    get isAwaited() {
      const { stage } = serving.visit ?? {};
      if (stage === 'goods') return typing.unit !== null || weighing.product !== null || first() !== null || unwantedInBag() !== null;
      return stage === 'cash' || stage === 'card';
    },
    get areHandsFull() { return serving.till?.visits.some(({ stage }) => stage !== 'goods' && stage !== 'purse') ?? false; },
    next() {
      if (!takesDown(serving.next) && !goOn()) wait({ does: 'next' });
    },
    sweep(target, grip, points) {
      const { visit, till } = serving;
      const isNew = grip !== held;
      held = grip;
      if (!visit || !till || visit.stage !== 'goods' || (isNew ? takesDown(serving.next) : hasGlasses())) return;
      const aimed = target?.kind === 'ware' ? onBelt(target.unit) : undefined;
      if (isNew) {
        stroke.begins();
        hasSwept = false;
        // A price that is being typed comes first, wherever one presses.
        if (aimed && typing.unit === null) ring(aimed);
        else serving.next();
        since = 0;
        return;
      }
      if (typing.unit !== null) return;
      if (points && ctx.player.mouseStillFor < SWEEP.still) {
        for (const unit of stroke.across(aimed?.id)) if (isPlain(onBelt(unit)) && !crossed.includes(unit)) crossed.push(unit);
      } else stroke.begins();
      if (crossed.length > 0) return takeCrossed();
      if (!isOnBeat()) return;
      const thing = aimed ?? first();
      if (isPlain(thing)) ringSwept(thing);
    },
    key(place) {
      if (takesDown(() => serving.key(place))) return;
      const piece = DRAWER_KEYS[place];
      if (typing.unit !== null) typing.figure((place + 1) % 10);
      else if (weighing.product !== null) {
        if (place < PICTURES) weighing.press(place);
        else askForPicture();
      } else if (piece !== undefined) serving.give(piece);
    },
    give(piece) {
      const { stage } = serving.visit ?? {};
      if (stage === 'cash') act({ type: 'till.give', piece });
      else wait(stage === 'purse' ? { does: 'give', piece } : null);
    },
    takeBack(piece) {
      if (takesDown(() => serving.takeBack(piece))) return;
      const { visit } = serving;
      if (typing.unit !== null) {
        typing.back();
        return;
      }
      const last = piece ?? visit?.given.at(-1);
      if (visit?.stage === 'cash' && last !== undefined) act({ type: 'till.takeBack', piece: last });
      else wait(null);
    },
    handOver() {
      if (takesDown(serving.handOver)) return;
      const { visit } = serving;
      // An empty hand is one press too many, and no mistake.
      if (visit?.stage === 'cash') void (hasInHand(visit) ? act({ type: 'till.handOver' }) : wait(null));
      else if (visit?.stage === 'purse' && visit.payer.way !== 'card') wait({ does: 'handOver' });
      else serving.next();
    },
    frame(dt) {
      since += dt;
      pause -= dt;
      const { visit, till } = serving;
      typing.frame();
      weighing.frame();
      if (!till) {
        wishes.length = crossed.length = 0;
        lever = null;
        return;
      }
      if (visit?.stage !== 'goods' || typing.unit !== null || hasGlasses()) crossed.length = 0;
      else takeCrossed();
      if (visit?.stage === 'laid' && lever !== null && (lever -= dt) <= 0) pullLever();
      if (visit?.stage === 'signed') act({ type: 'till.tearSlip' });
      for (const one of wishes) one.left -= dt;
      while (wishes[0] && (wishes[0].left <= 0 || isStale(wishes[0]))) wishes.shift();
      if (pause > 0 || !wishes[0] || hasGlasses() || !comeTrue(wishes[0])) return;
      wishes.shift();
      pause = WISHES.apart;
    },
    forget() {
      wishes.length = crossed.length = 0;
      lever = null;
      typing.forget();
      weighing.forget();
    },
  };
  return serving;
}
