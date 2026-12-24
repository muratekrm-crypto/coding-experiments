/**
 * Paying by card: it lies on the tray, then under the slip in the imprinter; the lever prints its number through, the
 * customer signs, and the slip goes with them. The next slip lies below it, like on a pad.
 */
import { Matrix4, Vector3 } from 'three';
import type { Ctx } from '../../app';
import { tillRules } from '../../data/tills';
import type { Ink } from '../../data/types';
import { MOMENTS, secondsTo } from '../../render/hands/timing';
import type { Solid } from '../../render/solids/solids';
import type { Written } from '../../render/writing/lines';
import { spotOf, type Desk } from './desk';
import { fix } from './fix';
import type { Mine } from './mine';
import { createMover, type Mover } from './mover';
import { addPiece } from './piece';
import { onTray } from './places';
import { inTheirHand, type Leaving } from './theirs';

export type CardStep = 'none' | 'hand' | 'tray' | 'laid' | 'printed' | 'signed';

export interface CardPay {
  /** The customer has found it: in so many seconds it will lie on the tray. */
  find(customer: number, seconds: number): void;
  tender(customer: number): void;
  /** Into the imprinter. */
  lay(isMine: boolean): void;
  /** Lever across and back. */
  pull(isMine: boolean): void;
  /** The customer writes for so many seconds. */
  sign(customer: number, name: string, seconds: number): void;
  signed(): void;
  /** Slip and card are theirs. */
  tear(customer: number, isMine: boolean): void;
  withdraw(customer: number): void;
  reset(step: CardStep, customer: number, name: string): void;
  frame(dt: number): void;
  remove(): void;
}

/** Metres the lever slides over the card. */
const SLIDES = 0.2;
/** The card is in the hand that pays so long before it lies on the tray. */
const FOUND = 0.35;
const FALLS = 0.12;
/** What a hand has let go of lies there so much later. */
const LIES = 0.05;
/** The hand of the customer comes by the jar with the pen: seconds after the lever is pulled, and after the signature. Then it is on the paper, and the pen in the jar. */
const PEN = { taken: tillRules.customer.signsAfter + 0.19, writes: tillRules.customer.signsAfter + 0.32, returned: 0.13, goes: 0.08, falls: 0.16 };
/** Metres: letters of the name, and how long it may be. */
const NAME = { height: 0.0075, most: 0.062 };
/** Metres from the underside of a slip to what is printed on it. */
const ON_PAPER = 0.0012;
/** From the middle of the slip to the middle of the name, on its paper; customers read it from the other side. */
const FIELD = { x: 0.0605, y: 0.0014, z: -0.0325 };
/** The edge at which the slip is gripped. */
const EDGE = new Vector3(-0.1, 0.001, 0.02);
const COLOURS: readonly (readonly [Ink, Ink])[] = [['bottle', 'lamp'], ['navy', 'coral'], ['plum', 'butter'], ['teal', 'milk'], ['tomato', 'butter']];

const [matrix, own] = [new Matrix4(), new Matrix4()];
const point = new Vector3();
const flat = new Matrix4().makeRotationX(-Math.PI / 2);

export function createCardPay(ctx: Ctx, desk: Desk, leaving: Leaving, mine: Mine): CardPay {
  const { solids, writing } = ctx.view;
  const dish = desk.socket('tray', new Matrix4());
  const pad = desk.socket('slip', new Matrix4());
  const under = desk.socket('card', new Matrix4());
  /** Below the slip that is written on lies the next one. */
  const next = addPiece(solids, 'card_slip', new Matrix4().copy(pad).setPosition(point.setFromMatrixPosition(pad).setY(point.y - 0.0008)));
  let card: { solid: Solid; mover: Mover } | null = null;
  let slip: { solid: Solid; mover: Mover; print: Solid | null; name: Written | null } | null = null;
  let held = { left: 0, customer: 0 };
  let lever: { passed: number; isOwn: boolean } | null = null;
  let writes: { customer: number; name: string; passed: number; seconds: number; shown: number } | null = null;
  /** It stands in a jar, or comes out of the pocket of the customer where there is none. */
  const jar = new Matrix4();
  const hasJar = desk.solid.socket('pen', jar);
  const stick = addPiece(solids, 'counter_pen', jar);
  const pen = createMover((place) => stick.moveTo(place));
  pen.put(jar);
  stick.show(hasJar);
  /** Who has it, and for so many seconds more. */
  let writer: { customer: number; left: number } | null = null;

  function makeCard(customer: number, start: Matrix4): NonNullable<typeof card> {
    dropCard();
    const [first, second] = COLOURS[customer % COLOURS.length] as readonly [Ink, Ink];
    const solid = solids.add('pay_card', start, { shadow: false, inks: [first, second, 'milk'] });
    const mover = createMover((place) => solid.moveTo(place));
    mover.put(start);
    return (card = { solid, mover });
  }

  function dropCard(): void {
    card?.solid.remove();
    card = null;
  }

  function newSlip(): NonNullable<typeof slip> {
    dropSlip();
    const solid = addPiece(solids, 'card_slip', pad);
    const mover = createMover((place) => solid.moveTo(place));
    mover.put(pad);
    return (slip = { solid, mover, print: null, name: null });
  }

  /** Print and name go where the slip goes, and with it. */
  function dropSlip(): void {
    slip?.name?.remove();
    slip?.solid.remove();
    slip = null;
  }

  function print(): void {
    if (!slip || slip.print) return;
    slip.print = fix(addPiece(solids, 'slip_print', pad), slip.solid, own.makeTranslation(0, ON_PAPER, 0));
  }

  /** So much of the name as is written already. */
  function write(name: string): void {
    if (!slip) return;
    slip.name?.remove();
    const at = own.makeRotationY(Math.PI).setPosition(FIELD.x, FIELD.y, FIELD.z).multiply(flat);
    slip.name = name ? writing.writeOn(slip.solid, { text: name, face: 'hand', height: NAME.height, most: NAME.most, align: 'middle' }, 'navy', at) : null;
  }

  const onTheTray = (into: Matrix4) => void onTray([500], 0, into).premultiply(dish);

  return {
    find(customer, seconds) {
      makeCard(customer, inTheirHand(ctx, desk, customer, 0, matrix)).solid.show(seconds <= FOUND);
      held = { left: seconds, customer };
      newSlip();
    },
    tender(customer) {
      const found = card ?? makeCard(customer, inTheirHand(ctx, desk, customer, 0, matrix));
      found.solid.show(true);
      held.left = 0;
      found.mover.go({ to: onTheTray, seconds: FALLS, high: 0.01 });
      if (!slip) newSlip();
    },
    lay(isMine) {
      if (!card) return;
      const { mover } = card;
      const [grips, lands] = [secondsTo('card', 'grips'), secondsTo('card', 'lands')];
      mover.go({ to: (into) => void into.copy(under), ...(isMine ? { after: grips, seconds: lands - grips + LIES } : { seconds: lands }), high: 0.05 });
      // Whoever is quick reaches for it while it still falls onto the tray.
      if (isMine) mine.play('card', { target: () => spotOf(mover.place), to: spotOf(under), thing: mover });
    },
    pull(isMine) {
      lever = { passed: 0, isOwn: !isMine || !mine.hands };
      mine.play('pull', { target: () => desk.spot('lever'), moves: (share) => desk.solid.move('lever', SLIDES * share) });
    },
    sign(customer, name, seconds) {
      writes = { customer, name, seconds, passed: 0, shown: 0 };
    },
    signed() {
      if (writes) write(writes.name);
      writes = null;
      if (writer) writer.left = PEN.returned;
    },
    tear(customer, isMine) {
      const lands = secondsTo('tear', 'lands');
      const [paper, paid] = [slip, card];
      slip = card = null;
      if (paper) {
        leaving.add(paper.mover, customer, lands, () => {
          paper.name?.remove();
          paper.solid.remove();
        });
      }
      if (paid) leaving.add(paid.mover, customer, lands, () => paid.solid.remove());
      if (!paper || !isMine) return;
      // The hand grips the slip at its left edge and not in the middle. The card lies under it and comes along.
      const edge = (place: Matrix4) => spotOf(own.copy(place).setPosition(point.copy(EDGE).applyMatrix4(place)));
      const below = paper.mover.place.clone().invert().multiply(under);
      mine.play('tear', {
        target: edge(paper.mover.place), to: () => edge(inTheirHand(ctx, desk, customer, 0, matrix, true)),
        thing: {
          moveTo(place) {
            matrix.copy(place).setPosition(point.copy(EDGE).negate().applyMatrix4(place));
            paper.mover.moveTo(matrix);
            paid?.mover.moveTo(matrix.multiply(below));
          },
        },
      });
    },
    withdraw(customer) {
      dropSlip();
      if (!card) return;
      const { mover, solid } = card;
      card = null;
      leaving.add(mover, customer, 0.3, () => solid.remove());
    },
    reset(step, customer, name) {
      dropCard();
      dropSlip();
      [lever, writes, writer] = [null, null, null];
      pen.put(jar);
      stick.show(hasJar);
      desk.solid.move('lever', 0);
      if (step === 'none') return;
      newSlip();
      if (step === 'hand') this.find(customer, 0.2);
      else makeCard(customer, step === 'tray' ? onTray([500], 0, matrix).premultiply(dish) : under);
      if (step === 'printed' || step === 'signed') print();
      if (step === 'signed') write(name);
    },
    frame(dt) {
      if (card) {
        if (held.left > 0) {
          held.left -= dt;
          if (held.left <= FOUND) card.solid.show(true);
          card.mover.moveTo(inTheirHand(ctx, desk, held.customer, 0, matrix));
        }
        card.mover.frame(dt);
      }
      if (lever) {
        const { grips, lands } = MOMENTS.pull;
        lever.passed += dt;
        const part = (lever.passed * 1000 - grips) / (lands - grips);
        if (lever.isOwn) desk.solid.move('lever', SLIDES * Math.max(0, 1 - Math.abs(part - 1)));
        if (part >= 1) print();
        if (part >= 2) lever = null;
      }
      if (writes) sign(writes, dt);
      if (writer && ((writer.left -= dt) <= 0 || !inTheirs(writer.customer, matrix))) giveBack();
      else if (writer && !pen.isMoving) pen.put(matrix);
      pen.frame(dt);
      slip?.mover.frame(dt);
    },
    remove() {
      this.reset('none', 0, '');
      next.remove();
      stick.remove();
    },
  };

  function inTheirs(customer: number, into: Matrix4): boolean {
    return ctx.view.people?.socket(customer, 'pen', into) ?? false;
  }

  function giveBack(): void {
    writer = null;
    if (hasJar) pen.go({ to: (into) => void into.copy(jar), seconds: PEN.falls, clears: 0.02 });
    else stick.show(false);
  }

  function sign(now: NonNullable<typeof writes>, dt: number): void {
    now.passed += dt;
    const { customer } = now;
    if (now.passed >= PEN.taken && !writer && inTheirs(customer, matrix)) {
      writer = { customer, left: Infinity };
      if (!hasJar) pen.put(matrix);
      stick.show(true);
      pen.go({ to: (into) => void inTheirs(customer, into), seconds: PEN.goes });
    }
    const share = Math.min(1, Math.max(0, (now.passed - PEN.writes) / Math.max(0.1, now.seconds - PEN.writes)));
    const shown = Math.floor(share * now.name.length + 0.2);
    if (shown === now.shown) return;
    now.shown = shown;
    write(now.name.slice(0, shown));
  }
}
