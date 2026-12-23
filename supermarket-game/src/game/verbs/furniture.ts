/** Lamps, the cage for cardboard, the radio, and the sign and stairs of the house. */
import type { Ctx } from '../../app';
import { furniture as specs } from '../../data/index';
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

const sign: Verb<'door'> = {
  id: 'door.sign', on: 'door', by: 'take',
  says: (ctx) => (phase(ctx) === 'morning' ? 'Open the shop' : 'Close the shop'),
  when: (ctx, { part }) => part === 'sign' && (phase(ctx) === 'morning' || phase(ctx) === 'open'),
  press: (ctx) => void ctx.player.act({ type: phase(ctx) === 'morning' ? 'shop.open' : 'shop.close' }),
};

/** Until the evening has pages of its own. */
const bed: Verb<'door'> = {
  id: 'door.bed', on: 'door', by: 'use', says: 'Go up to bed', takes: 0.8,
  when: (ctx, { door }) => door === STAIRS && (phase(ctx) === 'evening' || 'Not before the evening'),
  press: (ctx) => void ctx.player.act({ type: 'day.end' }),
};

export const furnitureVerbs = [lamp, cage];
export const radioVerbs = [radioSwitch, radioTurn];
export const doorVerbs = [sign, bed];
