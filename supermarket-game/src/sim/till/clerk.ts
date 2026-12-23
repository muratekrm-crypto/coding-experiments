/** Serving by oneself: what comes next at a till, for staff, for scripts, and for whoever wants to show the player. */
import { economy } from '../../data/economy';
import { products } from '../../data/index';
import { tillRules } from '../../data/tills';
import { PIECES, smallestChange, type Piece as Money } from '../../shared/coins';
import { chance, pick } from '../../shared/rng';
import { priceAtTill } from '../state/prices';
import { changeDue, missingChange, pointOnBelt, servedAt, type ClerkState, type TillState } from '../state/tills';
import type { Command, SimContext, WorldState } from '../types';
import { makeGesture, ticks } from './customer';

/**
 * The next move of somebody who makes no mistakes, or null while the customer is busy or nobody is there. `by` is added
 * by whoever gives the command.
 */
export function nextMove(state: WorldState, till: TillState): Command | null {
  const visit = servedAt(till);
  if (!visit) return null;
  if (visit.stage === 'goods') {
    const own = till.belt.filter(({ customer }) => customer === visit.customer);
    const unwanted = [...own, ...visit.rung].find((thing) => thing.unwanted);
    if (unwanted) return { type: 'till.putAside', unit: unwanted.id };
    const first = own.toSorted((a, b) => a.at - b.at || a.id - b.id)[0];
    if (!first) return null;
    const { id: unit, torn } = first;
    if (products.get(first.unit.product).loose) return { type: 'till.weigh', unit, as: first.unit.product };
    return torn ? { type: 'till.type', unit, price: priceAtTill(state, first.unit) } : { type: 'till.scan', unit };
  }
  if (visit.stage === 'cash') {
    const missing = missingChange(visit);
    if (missing < 0) return { type: 'till.takeBack', piece: visit.given.at(-1) as Money };
    if (missing === 0) return { type: 'till.handOver' };
    const [next, ...others] = smallestChange(missing) as [Money, ...Money[]];
    // A hand full of the smallest coins has to be emptied first.
    if (visit.given.length + 1 + others.length > tillRules.mostPieces) return { type: 'till.takeBack', piece: Math.min(...visit.given) as Money };
    return { type: 'till.give', piece: next };
  }
  if (visit.stage === 'card') return { type: 'till.layCard' };
  if (visit.stage === 'laid') return { type: 'till.pullLever' };
  return visit.stage === 'signed' ? { type: 'till.tearSlip' } : null;
}

/** The same, with the mistakes this clerk makes. */
function humanMove(c: SimContext, till: TillState, clerk: ClerkState): Command | null {
  const right = nextMove(c.state, till);
  const visit = servedAt(till);
  if (!right || !visit) return right;
  const dice = c.rng('clerks');
  if (right.type === 'till.weigh' && chance(dice, clerk.mistakes)) {
    const others = products.all.filter(({ loose, id }) => loose && id !== right.as);
    return others.length > 0 ? { ...right, as: pick(dice, others).id } : right;
  }
  if (right.type === 'till.type' && chance(dice, clerk.mistakes)) {
    const price = right.price + pick(dice, [-100, -10, 10, 100]);
    return price >= 5 && price <= economy.prices.highestTagCents ? { ...right, price } : right;
  }
  if (visit.stage !== 'cash' || changeDue(visit) === 0) return right;

  clerk.slip ??= chance(dice, clerk.mistakes) ? (chance(dice, 0.5) ? 'short' : 'over') : chance(dice, clerk.neat) ? 'none' : 'untidy';
  const missing = missingChange(visit);
  if (clerk.slip === 'untidy' && right.type === 'till.give') {
    const smaller = PIECES[PIECES.indexOf(right.piece) + 1];
    if (smaller) clerk.slip = 'done';
    return smaller ? { ...right, piece: smaller } : right;
  }
  // One piece too few, or one too many, and it goes over the counter like that.
  if (clerk.slip === 'short' && right.type === 'till.give' && right.piece === missing) {
    clerk.slip = 'done';
    return { type: 'till.handOver' };
  }
  if (clerk.slip === 'over' && missing <= 0) {
    if (missing < 0) clerk.slip = 'done';
    return missing < 0 ? { type: 'till.handOver' } : { type: 'till.give', piece: pick(dice, [10, 20, 50, 100, 500] as const) };
  }
  return right;
}

/** One tick of an operator who works by themselves. */
export function serve(c: SimContext, till: TillState): void {
  const { clerk, operator } = till;
  const { tick } = c.state;
  if (!clerk || operator === null || tick < clerk.ready) return;
  const move = humanMove(c, till, clerk);
  if (!move) return;
  const piece = c.state.shop.furniture[till.id];
  const body = c.state.bodies[operator];
  const thing = 'unit' in move ? till.belt.find(({ id }) => id === move.unit) : undefined;
  if (body && piece && thing) makeGesture(c, body, 'reach', clerk.secondsPerUnit, pointOnBelt(piece, thing));
  c.do({ ...move, ...(operator === 0 ? {} : { by: operator }) });
  clerk.ready = tick + Math.max(1, ticks('unit' in move ? clerk.secondsPerUnit : clerk.secondsPerPiece));
}
