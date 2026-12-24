/**
 * The hands of the player while they stand behind this counter. Whoever goes away takes their hands along: what those were at
 * ends there, and what was on its way in them arrives by itself.
 */
import type { Ctx } from '../../app';
import type { Action, Hands, Order, Playing } from '../../render/hands/types';

export interface Mine {
  /** null while somebody else serves here, or nobody. */
  readonly hands: Hands | null;
  /** Without them nothing happens. */
  play(action: Action, order: Order): void;
  leave(): void;
}

export function createMine(ctx: Ctx, till: number): Mine {
  const playing: Playing[] = [];
  const mine: Mine = {
    get hands() { return (ctx.sim.state.tills[till]?.operator === 0 && ctx.view.hands) || null; },
    play(action, order) {
      const { hands } = mine;
      if (!hands) return;
      for (let i = playing.length - 1; i >= 0; i--) if (!playing[i]?.isOn) playing.splice(i, 1);
      playing.push(hands.play(action, order));
    },
    leave() {
      for (const one of playing.splice(0)) one.stop();
      ctx.view.hands?.offer(false);
    },
  };
  return mine;
}
