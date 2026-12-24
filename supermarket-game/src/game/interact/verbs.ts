/**
 * What hands can do, as a list of verbs: for one kind of thing, for one button, when it is possible and why not, and what
 * happens then. A verb with the same id takes the place of the earlier one, so whoever makes stocking or the till better
 * replaces it from a file of their own. docs/architecture.md 7.12 shows how.
 */
import type { Ctx } from '../../app';
import type { ReasonCode } from '../../sim/types';
import type { ActionId } from '../input/actions';
import type { Target, TargetKind } from './things';

/** The button: one of the actions, or the wheel. */
export type By = ActionId | 'wheel';

/** Why not: a code of the rules, or words of one's own. */
export type Why = ReasonCode | (string & {});

/** One press, from the button going down to its release. */
export interface Grip {
  readonly by: By;
  /** Seconds since the press. */
  seconds: number;
  /** Seconds since the last picture; 0 in the picture of the press. */
  dt: number;
  /** Set it to let the hands rest for so many seconds before `hold` or the next verb of the chain is called. */
  wait: number;
  /** 0 to 1: a ring round the aim shows it. */
  share: number;
  /** The page lost the keyboard, a page came up, or another shop was loaded. Nothing should happen for that. */
  isLost: boolean;
}

type On = TargetKind | 'anywhere';
type TargetOf<K extends On> = K extends TargetKind ? Target<K> : Target | null;

export interface Verb<K extends On = On> {
  id: string;
  /** 'anywhere' counts where the thing aimed at has no verb for this button, and where nothing is aimed at. */
  on: K;
  by: By;
  /** One or two words for the prompt: "Pour", "Take back". */
  says: string | ((ctx: Ctx, target: TargetOf<K>) => string);
  /** Asked in every picture: true if it can be done, false if it is no question here, or why it cannot be done. */
  when(ctx: Ctx, target: TargetOf<K>): boolean | Why;
  /** The button goes down. */
  press?(ctx: Ctx, target: TargetOf<K>, grip: Grip): void;
  /** In every picture while it is held, from the one after the press on. */
  hold?(ctx: Ctx, target: TargetOf<K>, grip: Grip): void;
  /** It goes up again, or the hold ends for another reason: see `grip.isLost`. */
  release?(ctx: Ctx, target: TargetOf<K>, grip: Grip): void;
  /** The wheel was turned by so many steps; up is positive. Only for `by: 'wheel'`. */
  turn?(ctx: Ctx, target: TargetOf<K>, steps: number): void;
  /** Seconds the button has to be held before `press` is called. A ring shows how far it is. */
  takes?: number;
  /**
   * While the button is held, verbs of the same chain follow each other without another press: from slot to slot, and
   * from opening a carton to pouring out of it.
   */
  chain?: string;
  /** A tap does something else than a hold, so it has to be held also by those who have chosen that one press starts and one ends. */
  mustHold?: true;
  /** Whether the prompt says that it is held, where that does not follow from the rest: a short press has an answer of its own, too. */
  isHeld?: boolean;
  /** Where the prompt names it: always, only with one way of looking, or never. */
  shown?: 'locked' | 'free' | 'never';
}

export type AnyVerb = { [K in On]: Verb<K> }[On];
/** A verb as the lists use it: they only ever give it a target of its own kind. */
export type Listed = Verb<'anywhere'>;

export interface Choice {
  verb: Listed;
  /** What it is done with: the thing aimed at, or what lies behind it. */
  target: Target | null;
  /** null if it can be done. */
  why: string | null;
}

export interface Verbs {
  /** Returns a function that takes it away. `first` puts a new one before all others for the same thing and button. */
  add<K extends On>(verb: Verb<K>, first?: boolean): () => void;
  remove(id: string): void;
  /** What this button would do now. null if nothing. */
  choose(ctx: Ctx, target: Target | null, by: By): Choice | null;
  /** The same without what counts anywhere. */
  chooseFor(ctx: Ctx, target: Target, by: By): Choice | null;
}

/** `behind` names a second thing for buttons the first one has no verb for: the slot behind its price tag. */
export function createVerbs(behind: (target: Target) => Target | null = () => null): Verbs {
  let all: Listed[] = [];
  /** By kind and button, made when it is first asked for. */
  let sorted = new Map<string, Listed[]>();

  function change(next: Listed[]): void {
    all = next;
    sorted = new Map();
  }

  function listFor(on: On, by: By): Listed[] {
    const key = `${on} ${by}`;
    let list = sorted.get(key);
    if (!list) sorted.set(key, (list = all.filter((verb) => (verb.on as On) === on && verb.by === by)));
    return list;
  }

  /** The first one that can be done; if none can, the first one that says why. */
  function pick(ctx: Ctx, list: readonly Listed[], target: Target | null): Choice | null {
    let refused: Choice | null = null;
    for (const verb of list) {
      const answer = verb.when(ctx, target);
      if (answer === true) return { verb, target, why: null };
      if (answer !== false) refused ??= { verb, target, why: answer };
    }
    return refused;
  }

  const verbs: Verbs = {
    add(verb, first = false) {
      const listed = verb as unknown as Listed;
      const at = all.findIndex(({ id }) => id === verb.id);
      change(at >= 0 ? all.with(at, listed) : first ? [listed, ...all] : [...all, listed]);
      return () => change(all.filter((other) => other !== listed));
    },
    remove: (id) => change(all.filter((verb) => verb.id !== id)),
    chooseFor(ctx, target, by) {
      const own = pick(ctx, listFor(target.kind, by), target);
      const next = own ? null : behind(target);
      return next ? pick(ctx, listFor(next.kind, by), next) : own;
    },
    choose(ctx, target, by) {
      const own = target && verbs.chooseFor(ctx, target, by);
      if (own && own.why === null) return own;
      const anywhere = pick(ctx, listFor('anywhere', by), target);
      return anywhere && anywhere.why === null ? anywhere : (own ?? anywhere);
    },
  };
  return verbs;
}
