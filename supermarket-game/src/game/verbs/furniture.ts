/** Lamps, the cage for cardboard, the radio, and the sign and stairs of the house. */
import type { Ctx } from '../../app';
import { furniture as specs } from '../../data/index';
import { carriedBy } from '../../sim/systems/cartons';
import type { Target } from '../interact/things';
import type { Verb } from '../interact/verbs';
import { STAIRS } from '../things/house';

const pieceOf = (ctx: Ctx, { piece }: Target<'furniture'>) => ctx.sim.state.shop.furniture[piece];

/** Lamps and signs with light; machines have to run. */
const lamp: Verb<'furniture'> = {
  id: 'lamp.switch', on: 'furniture', by: 'use',
  says: (ctx, target) => (pieceOf(ctx, target)?.on ? 'Switch off' : 'Switch on'),
  when(ctx, target) {
    const piece = pieceOf(ctx, target);
    return piece !== undefined && specs.get(piece.kind).lamp !== undefined;
  },
  press: (ctx, target) => void ctx.player.act({ type: 'furniture.switch', piece: target.piece, on: !pieceOf(ctx, target)?.on }),
};

const roomIn = (ctx: Ctx, target: Target<'furniture'>) => {
  const piece = pieceOf(ctx, target);
  return ((piece && specs.get(piece.kind).cards) ?? 0) - (ctx.sim.state.shop.cages[target.piece] ?? 0);
};
const cardsUnderArm = ({ sim }: Ctx) => {
  const { left } = sim.state.player.hands;
  return left?.kind === 'cards' ? left.count : 0;
};

/** The empty carton in the hands goes in with those under the arm, if there is room for all of them. */
const flattenIntoCage: Verb<'furniture'> = {
  id: 'cards.drop.all', on: 'furniture', by: 'take',
  says: (ctx) => (cardsUnderArm(ctx) > 0 ? 'Flatten, put all in' : 'Flatten, put it in'),
  when: (ctx, target) => carriedBy(ctx.sim.state, 0)?.count === 0 && roomIn(ctx, target) > cardsUnderArm(ctx),
  press: (ctx, { piece }) => ctx.player.carry.letGoOfAll(piece),
};

const cage: Verb<'furniture'> = {
  id: 'cards.drop', on: 'furniture', by: 'take', says: 'Put cardboard in',
  when(ctx, target) {
    const piece = pieceOf(ctx, target);
    const room = piece ? (specs.get(piece.kind).cards ?? 0) : 0;
    if (room === 0 || ctx.sim.state.player.hands.left?.kind !== 'cards') return false;
    return room > (ctx.sim.state.shop.cages[target.piece] ?? 0) || 'cage_full';
  },
  press: (ctx, { piece }) => void ctx.player.act({ type: 'cards.drop', piece }),
};

const radioSwitch: Verb<'radio'> = {
  id: 'radio.switch', on: 'radio', by: 'take',
  says: ({ sim }) => (sim.state.radio.on ? 'Switch off' : 'Switch on'),
  when: () => true,
  press: (ctx) => void ctx.player.act({ type: 'radio.switch', on: !ctx.sim.state.radio.on }),
};

/** Notches from silent to as loud as it goes. */
const NOTCHES = 20;
const radioTurn: Verb<'radio'> = {
  id: 'radio.turn', on: 'radio', by: 'wheel', says: 'Volume',
  when: ({ sim }) => sim.state.radio.on,
  turn(ctx, _, steps) {
    const now = ctx.sim.state.radio.volume;
    const volume = Math.min(NOTCHES, Math.max(0, Math.round(now * NOTCHES) + steps)) / NOTCHES;
    if (volume !== now) ctx.player.act({ type: 'radio.turn', volume });
  },
};

const phase = ({ sim }: Ctx) => sim.state.clock.phase;

/** Whoever comes through the door with a carton opens that, and not the shop. */
const hasHand = (ctx: Ctx) => {
  const carton = carriedBy(ctx.sim.state, 0);
  return carton === null || (carton.kind === 'tray' ? 'Put the tray down first' : 'Put the carton down first');
};

const open: Verb<'sign'> = {
  id: 'sign.open', on: 'sign', by: 'take', says: 'Open the shop',
  when: (ctx) => phase(ctx) === 'morning' && hasHand(ctx),
  press: (ctx) => ctx.player.shutDoorFor(() => ctx.player.act({ type: 'shop.open' })),
};

/** Seconds: a double click must not end the day that has just begun. */
const CLOSES = 0.5;
const close: Verb<'sign'> = {
  id: 'sign.close', on: 'sign', by: 'take', says: 'Close the shop', takes: CLOSES, mustHold: true,
  when: (ctx) => phase(ctx) === 'open' && hasHand(ctx),
  press: (ctx) => ctx.player.shutDoorFor(() => ctx.player.act({ type: 'shop.close' })),
};

/** Until the evening has pages of its own. */
const bed: Verb<'door'> = {
  id: 'door.bed', on: 'door', by: 'use', says: 'Go up to bed', takes: 0.8,
  when: (ctx, { door }) => door === STAIRS && (phase(ctx) === 'evening' || 'Not before the evening'),
  press: (ctx) => void ctx.player.act({ type: 'day.end' }),
};

export const furnitureVerbs = [lamp, flattenIntoCage, cage];
export const radioVerbs = [radioSwitch, radioTurn];
export const doorVerbs = [bed];
export const signVerbs = [open, close];
