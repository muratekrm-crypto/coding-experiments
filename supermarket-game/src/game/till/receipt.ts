/**
 * The receipt: for everything that is rung up one more line comes out of the till, and at the end the sum and a word of
 * thanks. Then it lies in the palm under the change, and goes over the counter with it.
 */
import { Matrix4, Vector3 } from 'three';
import type { Ctx } from '../../app';
import { formatMoney } from '../../shared/money';
import { secondsTo } from '../../render/hands/timing';
import type { Solid } from '../../render/solids/solids';
import { spotOf, type Desk } from './desk';
import type { Mine } from './mine';
import { createMover, type Mover } from './mover';
import { PRINTS } from './pace';
import { addPiece } from './piece';
import { ASIDE, slipInPalm } from './places';
import type { Leaving } from './theirs';

export interface Line {
  what: string;
  cents: number;
}

export interface Receipt {
  /** One more line. */
  line(line: Line): void;
  /** The sum, and thanks. */
  finish(total: number): void;
  /** Torn off. The left hand of the player does it and has it in its palm then. */
  tear(isMine: boolean): void;
  /** Torn off already, it lies on the counter while the player is away, and comes back into the palm. */
  layAside(): void;
  takeUp(): void;
  /** In so many seconds it leaves the palm for the hand of the customer. */
  handOver(customer: number, after: number): void;
  /** Without a movement: these lines are out already, and with a sum it is finished. */
  reset(lines: readonly Line[], total: number | null, lies: 'slot' | 'palm' | 'counter'): void;
  frame(dt: number): void;
}

/** Metres: one line of paper, its letters, and the edges of what is printed. */
const LINE = 0.0056;
const LETTER = { height: 0.0023, below: 0.0011, side: 0.0262, most: 0.036 };
const LOUD = 1.35;
/** The paper leans back and curls: radians at the slot, for each metre of it, and at most. Torn off it is nearly flat, and one end looks up; in the hand, under the change, that hardly shows. */
const CURL = { first: 0.1, more: 17, most: 2.1, torn: -0.22, held: -0.02, seconds: 0.2 };
/** More lines than these hang down behind the till, and nobody sees them. */
const MOST = 22;
/** What always looks out of the slot. */
const STUB = 2;
/** Seconds from the slot, or the counter, into the palm. */
const TORN = 0.24;
/** Metres over the slot where one grips it, and what falls from the edge where it is torn. */
const GRIPPED = 0.03;
const CRUMBS = { count: 2, size: 0.011, up: 0.5 };

/** A strip of paper: its rows from the last one, at the slot, to the first. */
interface Strip {
  rows: Solid[];
  /** Rows that are still inside. */
  inside: number;
  /** Like something flat that lies there: its top points away from whoever reads it. */
  mover: Mover;
  curl: number;
  /** Seconds until a hand has it. */
  waits: number;
  /** Takes it out of the palm. */
  letGo: (() => void) | null;
}

const X = new Vector3(1, 0, 0);
const UPRIGHT = new Matrix4().makeRotationX(-Math.PI / 2);
const [matrix, turn, step, whole] = [new Matrix4(), new Matrix4(), new Matrix4(), new Matrix4()];
const at = new Vector3();

export function createReceipt(ctx: Ctx, desk: Desk, leaving: Leaving, mine: Mine): Receipt & { remove(): void } {
  const { solids, writing } = ctx.view;
  const slot = slotOf(desk);
  const before = desk.lay(ASIDE.slip.x, ASIDE.slip.y, ASIDE.slip.z, Math.PI, new Matrix4());
  /** What wants to come out and has to wait for its turn. */
  const waiting: (() => Solid)[] = [];
  let strip = newStrip();
  /** Torn off, on its way or in the palm. */
  let torn: Strip | null = null;
  /** Given to somebody who has not put it away yet. */
  const given = new Set<Strip>();
  let hasHead = false;

  function newStrip(): Strip {
    const made: Strip = { rows: Array.from({ length: STUB }, blank), inside: 0, curl: 1, waits: 0, letGo: null, mover: createMover((place) => lay(made, place)) };
    made.mover.put(slot);
    return made;
  }

  function blank(): Solid {
    return addPiece(solids, 'receipt_line', slot);
  }

  function print(left: string, right = '', size = 1): Solid {
    const row = blank();
    const write = (text: string, align: 'left' | 'right' | 'middle', x: number, most?: number) =>
      writing.writeOn(row, { text, face: 'courier', height: LETTER.height * size, align, most }, 'soot', step.makeTranslation(x, LINE / 2 - LETTER.below * size, 0.0003));
    if (right) {
      write(left, 'left', -LETTER.side, LETTER.most);
      write(right, 'right', LETTER.side);
    } else write(left, 'middle', 0, LETTER.side * 2);
    return row;
  }

  /** Row by row up the curl. */
  function lay({ rows, inside, curl }: Strip, place: Matrix4): void {
    whole.multiplyMatrices(place, UPRIGHT);
    at.set(0, -inside * LINE, 0);
    for (const [i, row] of rows.entries()) {
      const angle = Math.min(CURL.most, CURL.first + CURL.more * Math.max(0, (i - inside) * LINE)) * curl;
      row.moveTo(matrix.multiplyMatrices(whole, turn.makeRotationAxis(X, -angle).setPosition(at)));
      at.y += Math.cos(angle) * LINE;
      at.z -= Math.sin(angle) * LINE;
    }
  }

  function drop(one: Strip | null): void {
    if (!one) return;
    release(one);
    for (const row of one.rows.splice(0)) row.remove();
  }

  function release(one: Strip): void {
    one.letGo?.();
    one.letGo = null;
  }

  /** Once it is off it becomes nearly flat. */
  function relax(one: Strip, dt: number, goal = CURL.torn): void {
    one.waits = Math.max(0, one.waits - dt);
    if (one.waits > 0) return;
    const most = (dt / CURL.seconds) * (1 - CURL.torn);
    one.curl += Math.min(most, Math.max(-most, goal - one.curl));
  }

  function comeOut(make: () => Solid): void {
    strip.rows.unshift(make());
    strip.inside++;
    while (strip.rows.length > MOST) strip.rows.pop()?.remove();
  }

  function head(): void {
    if (hasHead) return;
    hasHead = true;
    waiting.push(() => print('D. QUILL · PROVISIONS', '', LOUD), () => print('Lantern Street'));
  }

  function takeOff(): Strip {
    for (const make of waiting.splice(0)) comeOut(make);
    strip.inside = 0;
    drop(torn);
    const off = strip;
    torn = off;
    hasHead = false;
    strip = newStrip();
    return off;
  }

  /** The left hand goes up to it, and it moves with the fingers until they open. */
  function fetch(off: Strip): void {
    const [grips, lands] = [secondsTo('tear', 'grips'), secondsTo('tear', 'lands')];
    const target = spotOf(slot, GRIPPED);
    const hangs = new Matrix4().makeRotationY(target.heading ?? 0).setPosition(target.x, target.y, target.z).invert().multiply(slot);
    off.waits = grips;
    goIn(off, grips, lands - grips);
    mine.play('tear', {
      hand: 'left', target,
      thing: { moveTo: (place) => off.mover.moveTo(matrix.multiplyMatrices(place, hangs)) },
      at(moment) {
        // The hand is in the middle of its way: whatever went after it by itself would hang in the air behind it.
        if (moment === 'slides' && torn === off) hold(off);
        if (moment !== 'tears') return;
        at.setFromMatrixPosition(slot);
        ctx.view.fx?.scraps(at, { of: 'paper', count: CRUMBS.count, size: CRUMBS.size, out: { x: 0, y: CRUMBS.up, z: 0 }, floor: ASIDE.slip.y });
      },
    });
  }

  /** From where it is it comes to lie well in the palm, and goes with it. */
  function hold(off: Strip): void {
    release(off);
    off.mover.put(off.mover.place);
    off.letGo = mine.hands?.keep(off.mover, 'left', 'palm', slipInPalm(step)) ?? null;
  }

  /** Into the open hand of the player, or without one onto the counter. */
  function goIn(off: Strip, after = 0, seconds = TORN): void {
    release(off);
    off.mover.go({
      to(into) {
        const { hands } = mine;
        if (hands) hands.placeOf('left', 'palm', into).multiply(slipInPalm(step));
        else into.copy(before);
      },
      after, seconds, high: 0.05,
      lands: () => hold(off),
    });
  }

  const receipt: Receipt & { remove(): void } = {
    line({ what, cents }) {
      head();
      waiting.push(() => print(what, formatMoney(cents)));
    },
    finish(total) {
      head();
      waiting.push(() => print('----------------------'), () => print('TOTAL', formatMoney(total), LOUD), () => print('Thank you.'), () => print('Mind the step.'), blank);
    },
    tear(isMine) {
      if (!hasHead) return;
      const off = takeOff();
      if (isMine) fetch(off);
    },
    layAside: () => void (torn && goIn(torn)),
    takeUp: () => void (torn && goIn(torn)),
    handOver(customer, after) {
      const off = torn ?? (hasHead ? takeOff() : null);
      if (!off) return;
      torn = null;
      given.add(off);
      leaving.add(off.mover, customer, after, () => (given.delete(off), drop(off)), () => release(off));
    },
    reset(lines, total, lies) {
      drop(torn);
      drop(strip);
      torn = null;
      waiting.length = 0;
      hasHead = false;
      strip = newStrip();
      for (const line of lines) receipt.line(line);
      if (total !== null) receipt.finish(total);
      for (const make of waiting.splice(0)) comeOut(make);
      strip.inside = 0;
      strip.mover.put(slot);
      if (lies === 'slot') return;
      const off = takeOff();
      if (lies === 'palm') goIn(off, 0, 0);
      else off.mover.put(before);
    },
    frame(dt) {
      for (const one of given) relax(one, dt);
      if (torn) {
        relax(torn, dt, mine.hands ? CURL.held : CURL.torn);
        torn.mover.frame(dt);
      }
      if (strip.inside <= 0 && waiting.length === 0) return;
      let left = dt / PRINTS;
      while (left > 0) {
        if (strip.inside <= 0) {
          const next = waiting.shift();
          if (!next) break;
          comeOut(next);
        }
        const out = Math.min(strip.inside, left);
        strip.inside -= out;
        left -= out;
      }
      strip.mover.put(slot);
    },
    remove() {
      drop(torn);
      drop(strip);
    },
  };
  return receipt;
}

/** Where the paper comes out: it goes up, and one reads it from where one serves. */
function slotOf(desk: Desk): Matrix4 {
  const { heading = 0 } = desk.solid.shape.sockets.receipt as { heading?: number };
  at.setFromMatrixPosition(desk.socket('receipt', matrix));
  return new Matrix4().makeRotationY(desk.heading + heading).multiply(UPRIGHT.clone().invert()).setPosition(at);
}
