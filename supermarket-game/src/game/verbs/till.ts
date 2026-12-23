/** Behind the counter: stepping up and away, and serving in the plainest way, one right move after the other. */
import type { Ctx } from '../../app';
import { tillRules } from '../../data/tills';
import { nextMove } from '../../sim/till/clerk';
import { operatedBy, standAt, tillSpecOf, type TillState } from '../../sim/state/tills';
import { areHandsFree } from '../../sim/systems/cartons';
import type { CommandType } from '../../sim/types';
import type { Target } from '../interact/things';
import type { Grip, Verb } from '../interact/verbs';
import { inTurn } from './turns';

/** Seconds from one move to the next while the button is held. */
const PACE = 0.4;

const tillAt = (ctx: Ctx, { piece }: Target<'furniture'>): TillState | undefined => ctx.sim.state.tills[piece];

const stepUp: Verb<'furniture'> = {
  id: 'till.enter', on: 'furniture', by: 'use',
  says: (ctx, target) => (tillAt(ctx, target)?.operator === 0 ? 'Step away' : 'Serve here'),
  when(ctx, target) {
    const piece = ctx.sim.state.shop.furniture[target.piece];
    if (!piece || !tillSpecOf(piece)) return false;
    if (tillAt(ctx, target)?.operator === 0) return true;
    const post = standAt(piece, 'operator');
    if (Math.hypot(post.x - ctx.player.pose.x, post.z - ctx.player.pose.z) > tillRules.reach.stepsIn) return 'From behind the counter';
    return areHandsFree(ctx.sim.state.player.hands) || 'hands_full';
  },
  press(ctx, target) {
    if (tillAt(ctx, target)?.operator === 0) {
      ctx.player.act({ type: 'till.leave' });
      return;
    }
    const piece = ctx.sim.state.shop.furniture[target.piece];
    if (piece && ctx.player.act({ type: 'till.enter', till: target.piece }).ok) ctx.player.glideTo(standAt(piece, 'operator'), 0.4);
  },
};

const MOVES: Partial<Record<CommandType, string>> = {
  'till.scan': 'Scan', 'till.weigh': 'Weigh', 'till.type': 'Type the price', 'till.putAside': 'Put aside', 'till.give': 'Give change',
  'till.takeBack': 'Take back', 'till.handOver': 'Hand over', 'till.layCard': 'Lay the card', 'till.pullLever': 'Pull the lever', 'till.tearSlip': 'Tear the slip',
};

const moveOf = (ctx: Ctx) => {
  const till = operatedBy(ctx.sim.state, 0);
  return till && nextMove(ctx.sim.state, till);
};

/** Until the till has hands of its own, every press is the next right move. */
const serve: Verb<'furniture'> = {
  id: 'till.serve', on: 'furniture', by: 'take', chain: 'serve',
  says(ctx) {
    const move = moveOf(ctx);
    return (move && MOVES[move.type]) ?? 'Serve';
  },
  when: (ctx, target) => tillAt(ctx, target)?.operator === 0 && moveOf(ctx) !== null,
  press: (ctx, _, grip) => serveNext(ctx, grip),
  hold: (ctx, _, grip) => serveNext(ctx, grip),
};

function serveNext(ctx: Ctx, grip: Grip): void {
  inTurn(grip, PACE, () => {
    const move = moveOf(ctx);
    return !!move && ctx.player.act(move).ok;
  });
}

/** What nobody wanted in the end: it goes back to the shelves, or stays for later. */
const collect: Verb<'furniture'> = {
  id: 'till.collect', on: 'furniture', by: 'take', says: 'Take the basket',
  when(ctx, target) {
    const { left, right } = ctx.sim.state.player.hands;
    if ((tillAt(ctx, target)?.returns.length ?? 0) === 0) return false;
    return (left === null && right?.kind !== 'carton') || 'hands_full';
  },
  press: (ctx, { piece }) => void ctx.player.act({ type: 'till.collect', till: piece }),
};

const deposit: Verb<'furniture'> = {
  id: 'till.deposit', on: 'furniture', by: 'take_back', says: 'Leave the basket',
  when: (ctx, target) => tillAt(ctx, target) !== undefined && ctx.sim.state.player.hands.left?.kind === 'basket',
  press: (ctx, { piece }) => void ctx.player.act({ type: 'till.deposit', till: piece }),
};

export const tillVerbs = [stepUp, serve, collect, deposit];
