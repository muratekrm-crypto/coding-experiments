/** Turns presses, holds and the wheel into verbs. */
import type { Ctx } from '../../app';
import type { ActionId } from '../input/actions';
import type { Change } from '../input/input';
import { isSame, type Target } from './things';
import type { Choice, Grip, Listed, Verbs } from './verbs';

interface Running {
  verb: Listed;
  target: Target | null;
  grip: Grip;
  /** `press` was called. Before that it waits for `takes`. */
  hasBegun: boolean;
}

export interface Acts {
  /**
   * One picture. Returns the buttons that found nothing to do. `begin` is called before the first command: the rules
   * have to know where the player stands.
   */
  frame(ctx: Ctx, target: Target | null, changes: readonly Change[], steps: number, dt: number, begin: () => void): readonly ActionId[];
  /** Everything held ends without doing anything. */
  drop(ctx: Ctx): void;
  /** 0 to 1 of whatever is being held; 0 if nothing is. */
  readonly share: number;
  /** True while a verb is running for this button. */
  isBusy(by: ActionId): boolean;
  /** The chain that is being held: then only what goes on with it is of interest. */
  readonly chain: { by: ActionId; name: string; kind: Target['kind'] } | null;
}

/** Something goes on while its button is held. */
const lasts = ({ hold, takes, chain, mustHold }: Listed) => !mustHold && (hold !== undefined || takes !== undefined || chain !== undefined);

/** `refuse` tells the player why not. */
export function createActs(verbs: Verbs, refuse: (ctx: Ctx, why: string) => void): Acts {
  const running = new Map<ActionId, Running>();
  const unused: ActionId[] = [];

  function start(ctx: Ctx, by: ActionId, { verb, target }: Choice, grip: Grip): void {
    const run: Running = { verb, target, grip, hasBegun: !verb.takes };
    running.set(by, run);
    if (run.hasBegun) verb.press?.(ctx, target, grip);
  }

  function end(ctx: Ctx, by: ActionId, isLost: boolean): void {
    const run = running.get(by);
    if (!run) return;
    running.delete(by);
    run.grip.isLost = isLost;
    if (run.hasBegun) run.verb.release?.(ctx, run.target, run.grip);
  }

  function press(ctx: Ctx, by: ActionId, target: Target | null, begin: () => void): void {
    // With holds by one press, the next one ends them.
    if (running.has(by)) {
      end(ctx, by, false);
      return;
    }
    const choice = verbs.choose(ctx, target, by);
    if (!choice) {
      unused.push(by);
      return;
    }
    begin();
    if (choice.why !== null) refuse(ctx, choice.why);
    else start(ctx, by, choice, { by, seconds: 0, dt: 0, wait: 0, share: 0, isLost: false });
  }

  /** Goes on with what is held. */
  function hold(ctx: Ctx, by: ActionId, run: Running, target: Target | null, dt: number, begin: () => void): void {
    const { grip } = run;
    grip.dt = dt;
    grip.seconds += dt;
    if (!run.hasBegun) {
      const { takes = 0 } = run.verb;
      const now = verbs.choose(ctx, target, by);
      if (now?.verb !== run.verb || now.why !== null || !isSame(now.target, run.target)) {
        running.delete(by);
        return;
      }
      grip.share = Math.min(1, grip.seconds / takes);
      if (grip.share < 1) return;
      run.hasBegun = true;
      grip.share = 0;
      begin();
      run.verb.press?.(ctx, run.target, grip);
      return;
    }
    if (grip.wait > 0) {
      grip.wait -= dt;
      if (grip.wait > 0) return;
      // What is left of this picture counts.
      grip.dt = -grip.wait;
      grip.wait = 0;
    }
    const { chain } = run.verb;
    if (chain) {
      const next = verbs.choose(ctx, target, by);
      if (!next || next.why !== null || next.verb.chain !== chain) return;
      if (next.verb !== run.verb || !isSame(run.target, next.target)) {
        begin();
        run.verb.release?.(ctx, run.target, grip);
        start(ctx, by, next, grip);
        return;
      }
    }
    if (!run.verb.hold) return;
    begin();
    run.verb.hold(ctx, run.target, grip);
  }

  return {
    frame(ctx, target, changes, steps, dt, begin) {
      unused.length = 0;
      const wasRunning = [...running];
      const stays = ctx.settings.get('toggleHolds');
      for (const { action, isDown, isLost } of changes) {
        const run = running.get(action);
        if (isDown) press(ctx, action, target, begin);
        else if (run && (isLost || !stays || !lasts(run.verb))) end(ctx, action, isLost);
      }
      for (const [by, run] of wasRunning) if (running.get(by) === run) hold(ctx, by, run, target, dt, begin);
      if (steps !== 0) {
        const choice = verbs.choose(ctx, target, 'wheel');
        if (choice) begin();
        if (choice?.why) refuse(ctx, choice.why);
        else choice?.verb.turn?.(ctx, choice.target, steps);
      }
      return unused;
    },
    drop(ctx) {
      for (const by of running.keys()) end(ctx, by, true);
    },
    get share() {
      let most = 0;
      for (const { grip } of running.values()) most = Math.max(most, grip.share);
      return most;
    },
    isBusy: (by) => running.has(by),
    get chain() {
      for (const [by, { verb, target }] of running) if (verb.chain && target) return { by, name: verb.chain, kind: target.kind };
      return null;
    },
  };
}
