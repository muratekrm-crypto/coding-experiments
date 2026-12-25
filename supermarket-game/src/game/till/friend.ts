/**
 * The card of somebody who comes again, with a field for each good visit: they lay it down with their money. If this was
 * one, the stamp comes down on it, and it goes home in the bag.
 */
import { Matrix4 } from 'three';
import type { Ctx } from '../../app';
import { secondsTo } from '../../render/hands/timing';
import type { Solid } from '../../render/solids/solids';
import { tillCard } from '../../ui/till/till';
import { spotOf, type Desk } from './desk';
import { fix } from './fix';
import type { Mine } from './mine';
import { createMover, type Mover } from './mover';
import { DROPS_IN, FRIEND } from './pace';
import { addPiece } from './piece';
import { askew } from './places';
import { FIELDS, sunsBefore } from './sun';
import { inTheirHand, type Leaving } from './theirs';

export interface Friend {
  readonly isThere: boolean;
  /** In so many seconds the customer lays it down. */
  lay(customer: number, after: number): void;
  /** In so many seconds the stamp hits it, for that: sun.ts. */
  stamp(after: number, isMine: boolean, why: string): void;
  /** In so many seconds it drops into a bag, and goes where that goes, until it is `gone` with it. */
  send(after: number, to: (into: Matrix4) => void): void;
  gone(): void;
  /** They take it away again; `why`: without a new sun, because of that. */
  withdraw(customer: number, why?: string): void;
  reset(customer: number | null): void;
  frame(dt: number): void;
  remove(): void;
}

/** On the counter before the tray, for the right hand: the card, beside it the ink, and the stamp on that. */
const CARD = { x: 0.13, y: 0.9207, z: 0.112, turn: Math.PI + 0.07 };
const INK = { x: 0.232, y: 0.9205, z: 0.114, turn: Math.PI - 0.12 };
/** Metres from one field to the next. */
const APART = 0.015;
/** Seconds until they take it back. */
const BACK = 0.17;

const matrix = new Matrix4();

export function createFriend(ctx: Ctx, desk: Desk, leaving: Leaving, mine: Mine): Friend {
  const { solids } = ctx.view;
  const lies = desk.lay(CARD.x, CARD.y, CARD.z, CARD.turn, new Matrix4());
  const pad = addPiece(solids, 'ink_pad', desk.lay(INK.x, INK.y, INK.z, INK.turn, matrix), true);
  const stands = new Matrix4();
  pad.socket('felt', stands);
  const tool = addPiece(solids, 'rubber_stamp', stands, true);
  const stamp = createMover((place) => tool.moveTo(place));
  stamp.put(stands);
  /** The middle of the row of fields on such a card. */
  const row = new Matrix4();
  let card: { solid: Solid; mover: Mover; full: number; isSent: boolean; rides: ((into: Matrix4) => void) | null } | null = null;
  const due: { left: number; run(): void }[] = [];

  function make(customer: number, start: Matrix4): NonNullable<typeof card> {
    drop();
    const solid = addPiece(solids, 'friend_card', start);
    solid.socket('fields', row);
    row.premultiply(matrix.copy(solid.matrix).invert());
    const made = { solid, mover: createMover((place) => solid.moveTo(place)), full: sunsBefore(customer, ctx.sim.state.clock.day), isSent: false, rides: null };
    made.mover.put(solid.matrix);
    card = made;
    for (let i = 0; i < made.full; i++) mark(i, customer);
    return made;
  }

  function drop(): void {
    card?.solid.remove();
    card = null;
  }

  /** Where on the card field number `i` is hit, never quite straight. */
  function field(i: number, luck: number, into: Matrix4): Matrix4 {
    return into
      .makeRotationY(askew(luck, i) * 0.7)
      .setPosition((i - (FIELDS - 1) / 2) * APART + askew(luck, i + FIELDS) * 0.0022, 0, askew(luck, i + 2 * FIELDS) * 0.0018)
      .premultiply(row);
  }

  function mark(i: number, luck: number): void {
    if (card) fix(addPiece(solids, 'stamp_mark', lies), card.solid, field(i, luck, matrix));
  }

  return {
    get isThere() { return card !== null; },
    lay(customer, after) {
      const made = make(customer, inTheirHand(ctx, desk, customer, 2, matrix));
      made.solid.show(false);
      due.push({ left: after, run() {
        if (card !== made) return;
        made.mover.put(inTheirHand(ctx, desk, customer, 2, matrix));
        made.solid.show(true);
        made.mover.go({ to: (into) => void into.copy(lies), seconds: FRIEND.falls, high: 0.03 });
      } });
    },
    stamp(after, isMine, why) {
      const made = card;
      if (!made) return;
      // Whoever serves faster than people lay down their cards does not stamp the counter.
      for (const one of due) one.left = 0;
      const { full } = made;
      if (isMine) tillCard.value = { full, fields: FIELDS, mark: 'comes', why };
      const luck = Math.floor(ctx.sim.state.tick);
      const hits = new Matrix4();
      const [grips, down, back] = [secondsTo('stamp', 'grips'), secondsTo('stamp', 'hits'), secondsTo('stamp', 'lands')];
      due.push({ left: after - down, run() {
        if (card !== made) return;
        field(full, luck, hits).premultiply(lies);
        stamp.go({ to: (into) => void into.copy(hits), after: grips, seconds: down - grips, high: 0.045, lands: () => stamp.go({ to: (into) => void into.copy(stands), after: 0.04, seconds: back - down - 0.04, high: 0.04 }) });
        // With the next customer already, it does without the hand.
        if (isMine && mine.hands?.doing('right') !== 'scan') mine.play('stamp', { target: spotOf(stands), over: spotOf(hits), thing: stamp });
      } });
      due.push({ left: after, run() {
        if (card === made) mark(full, luck);
        if (isMine) tillCard.value = { full, fields: FIELDS, mark: 'lands', why };
      } });
    },
    send(after, to) {
      const made = card;
      if (!made) return;
      made.isSent = true;
      due.push({ left: after, run: () => made.mover.go({ to, seconds: DROPS_IN, high: 0.1, lands: () => void (made.rides = to) }) });
    },
    gone: () => void (card?.isSent && drop()),
    withdraw(customer, why) {
      if (!card) return;
      const { solid, mover, full } = card;
      if (why) tillCard.value = { full, fields: FIELDS, mark: 'none', why };
      card = null;
      leaving.add(mover, customer, BACK, () => solid.remove());
    },
    reset(customer) {
      due.length = 0;
      tillCard.value = null;
      stamp.put(stands);
      if (customer === null) drop();
      else make(customer, lies);
    },
    frame(dt) {
      for (let i = due.length - 1; i >= 0; i--) {
        const one = due[i] as (typeof due)[number];
        if ((one.left -= dt) > 0) continue;
        due.splice(i, 1);
        one.run();
      }
      stamp.frame(dt);
      if (card?.rides) {
        card.rides(matrix);
        card.mover.put(matrix);
      } else card?.mover.frame(dt);
    },
    remove() {
      drop();
      tool.remove();
      pad.remove();
    },
  };
}
