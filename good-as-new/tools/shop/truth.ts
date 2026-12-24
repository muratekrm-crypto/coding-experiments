/**
 * "That was me", in all the ways in which people say it. There are two kinds: something you have
 * broken, and something on the bill that wasn't so. Both are about a part, and which one is in the
 * sentence, or in what has just happened before your eyes.
 */
import type { SlotId } from '../../src/sim/index.ts';
import type { Line } from './line.ts';
import { Which } from './names.ts';
import { copy } from './reading.ts';
import type { Shopful } from './reading.ts';

/** You did something to it. */
const DID = /\b(was me|(was|is|its|entirely|all) my (own )?(fault|mistake|doing)|my (fault|mistake)|blame me|because of me|i (have |ve |had )?(broke|broken|boiled|cracked|burnt|burned|ruined|wrecked|blew|blown|cooked|overheated|killed|damaged|let it (boil|run|overheat|cook)|forgot|forgotten|overtightened|stripped|tore|dropped|did (it|that|this)|made (it|a mistake)|messed)|(boiled|broke|cracked|burst|happened|overheated|blew) (while|when) i (was|tested|tried|ran|had)|while i was (testing|trying|working|at it))\b/;
/** It wasn't what you said it was. */
const SAID = /\b((was|were|is|are) (perfectly |really |actually |quite )?(fine|ok|okay|good|healthy|alright|sound)\b.*\b(it was|was only|only|was just)|(it|that|this|there) (was|is) (really |actually )?(only|just) |only (meant|a patch|a bit of|put|taped|cleaned|tightened|did up|wrapped|patched)|just (put|taped|cleaned|tightened|did up|wrapped|patched)|(was|is) (only |just )?meant to|never (changed|replaced|fitted|did|touched|put)|(didnt|did not|havent|have not) (change|changed|replace|replaced|fit|fitted|do|touch|really)|(isnt|is not|wasnt|was not) (new|a new|needed|necessary|broken)|(is|was) (a )?(used|second hand|old) one|(didnt|did not) need)\b/;
const TRUTH = /\b(the truth|be honest|to be honest|own up|confess|admit|honestly)\b/;
/** Whoever says it to somebody. */
const SAYS = /^(please )?(i )?(want to |have to |must |should |will |ll )?(tell|say|sorry|im sorry|i am sorry|admit|confess|own|be honest|to be honest|that|it|this|the|i|there|honestly|call|write)\b/;

/** Null: no confession. */
export function confession(line: Line, shop: Shopful): string | null {
  const { bench, visits } = shop;
  const { said } = line;
  if (!SAYS.test(said) || /\b(if|whether|how much|what|why|who|when)\b/.test(said)) return null;
  const [did, bill, truth] = [DID, SAID, TRUTH].map((words) => words.test(said)) as [boolean, boolean, boolean];
  if (!did && !bill && !truth) return null;
  // A price at the end of it makes it an offer, unless there is something to own up to in it.
  if (!did && !truth && copy(line).number() !== null) return null;
  // Before anything has been said about it there is nothing to take back.
  if (!did && bench.job?.stage === 'talk' && bench.job.claim === null && bench.game.state.echo.here === null) return null;
  if (bench.visit === null || (bench.job === null && bench.game.state.echo.here === null)) return visits.own(null);
  const named = namesIn(line, shop);
  if (did) return visits.own(broken(named, shop));
  const patched = bill ? patchIn(line, shop) : null;
  if (patched !== null) return visits.own(patched);
  return visits.own(onTheBill(named, shop) ?? broken(named, shop));
}

function namesIn(line: Line, { bench }: Shopful): SlotId[] {
  // "It" was the engine, and "the engine" is no part anybody could point at.
  const probe = copy(line);
  // "I'll do it properly" doesn't say what "it" is.
  probe.take(/\b(i |ill |and )*(do|make|put|sort|fix|get) (it|that|this)\b.*$/);
  try {
    return bench.names.all(probe, bench.book.it).filter((slot) => slot !== 'block');
  } catch (error) {
    if (!(error instanceof Which)) throw error;
    return error.slots.filter((slot) => bench.book.it.includes(slot));
  }
}

/** What they are standing there about again, or else what has given way in front of you: the worst of it, if nobody says which. */
function broken([slot]: readonly SlotId[], { bench }: Shopful): SlotId | null {
  if (slot !== undefined) return slot;
  if (bench.job?.stage === 'talk' && bench.job.came?.slot != null) return bench.job.came.slot;
  const mine = bench.book.mishaps.filter(({ car }) => car === bench.visit?.car);
  return mine.toSorted((a, b) => b.bad - a.bad)[0]?.slot ?? null;
}

/** "It was only plug lead 2" is about whatever you had said it was instead. */
function onTheBill(named: readonly SlotId[], { bench }: Shopful): SlotId | null {
  const { job } = bench;
  const lines = [job?.claim, ...(job?.also ?? [])].flatMap((one) => one?.slot ?? []);
  if (lines.length === 0) return named[0] ?? null;
  return lines.find((slot) => named.includes(slot)) ?? lines[0]!;
}

/** "The tape was only meant to get him home": the part it is wrapped round. */
function patchIn(line: Line, { bench }: Shopful): SlotId | null {
  if (!bench.hasCar) return null;
  const material = bench.names.material(copy(line));
  const wrapped = Object.keys(bench.car.parts).filter((slot) => bench.car.parts[slot]!.patch !== null);
  return wrapped.find((slot) => bench.car.parts[slot]!.patch!.material === material) ?? (/\bpatch(ed)?\b/.test(line.said) ? wrapped[0] : undefined) ?? null;
}
