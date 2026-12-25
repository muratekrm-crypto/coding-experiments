/** What stands beside the aim: the thing, and at most two things the hands could do with it now. */
import type { Ctx } from '../app';
import type { Offer, Prompt } from '../ui/ui';
import type { Bindings } from './input/actions';
import type { PointerMode } from './input/pointer';
import type { Target, Things } from './interact/things';
import type { By, Choice, Verbs } from './interact/verbs';
import { wordsFor } from './interact/words';

/** In the order in which they stand on the prompt. */
export const BUTTONS: readonly By[] = ['take', 'take_back', 'glasses', 'use', 'wheel', 'put_down'];
const MOST = 2;

/** A refusal that came as an answer to a press, and not from the verb itself. */
export interface Said {
  by: By | null;
  words: string;
  /** Counts the refusals. */
  times: number;
}

export interface PromptOptions {
  things: Things;
  verbs: Verbs;
  bindings: Bindings;
  mode: PointerMode;
  said: Said | null;
  /** Something goes on at what one points at: no more is said than how far it is. */
  isAtWork?: boolean;
  /** Nobody has dragged the view yet: input/lesson.ts. */
  isLearning?: boolean;
}

const LOOK: Prompt = { offers: [{ key: 'MouseLeft', verb: 'Look around' }] };
const drag = (bindings: Bindings): Prompt => ({ offers: [{ key: bindings.codeOf('take_back'), verb: 'Look around', hold: true }] });

/** With nothing to point at there is still a reason. */
const only = ({ words, times }: Said): Prompt => ({ offers: [], reason: words, refused: times });

export function promptFor(ctx: Ctx, target: Target | null, { things, verbs, bindings, mode, said, isAtWork = false, isLearning = false }: PromptOptions): Prompt | null {
  // While the opera glasses are at the eyes the hands have nothing else to offer: their own ticket hangs in the same place.
  const isLooking = ctx.player.lens?.isUp ?? false;
  if (mode === 'waiting') return isLooking ? null : LOOK;
  if (mode === 'away') return null;
  if (!target) return isLooking ? null : said ? only(said) : mode === 'free' && isLearning ? drag(bindings) : null;
  const { title, detail, brief, isShy } = things.of(target.kind)?.describe?.(ctx, target as never) ?? {};
  const chosen: { by: By; choice: Choice }[] = [];
  for (const by of BUTTONS) {
    const choice = verbs.choose(ctx, target, by);
    if (!choice || (isLooking && !choice.verb.id.startsWith('glasses.'))) continue;
    const { shown } = choice.verb;
    if (choice.why !== null && isShy && said?.by !== by) continue;
    if (shown === 'never' || (shown && shown !== mode)) continue;
    chosen.push({ by, choice });
  }
  // What can be done comes before what cannot; among the rest the order of the buttons stays.
  const kept = new Set([...chosen.filter(({ choice }) => choice.why === null), ...chosen.filter(({ choice }) => choice.why !== null)].slice(0, MOST));
  const offers: Offer[] = [];
  for (const each of chosen) {
    if (!kept.has(each)) continue;
    const { by, choice: { verb, target: own, why } } = each;
    const unless = said && said.by === by ? said.words : why === null ? null : wordsFor(ctx, why, own);
    const key = by === 'wheel' ? 'MouseWheel' : bindings.codeOf(by);
    const holds = verb.isHeld ?? (verb.takes !== undefined || verb.mustHold !== undefined || (verb.hold !== undefined && verb.chain !== undefined));
    offers.push({ key, verb: typeof verb.says === 'string' ? verb.says : verb.says(ctx, own), hold: holds, unless });
  }
  if (offers.length === 0 && (!said || isLooking)) return null;
  const isTold = !said || offers.some(({ unless }) => unless === said.words);
  return {
    ...(title !== undefined && { title }), ...(detail !== undefined && { detail }), offers,
    ...(said && { refused: said.times }), ...(!isTold && { reason: said.words }), ...(isAtWork && !said && brief !== undefined && offers.some(({ unless }) => unless === null) && { brief }),
  };
}
