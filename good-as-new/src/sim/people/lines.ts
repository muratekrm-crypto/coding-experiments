/**
 * Everything anybody can say, as an id and the facts it carries. The words are written in
 * `src/content/words`. When each line is said, and by whom, is in docs/people-logic.md, and a test
 * holds the two together.
 *
 * Parts are named by their kind (`belt`), so a line knows no more than the person who says it.
 */
import type { Grade, KindId, MaterialId, RegionId, ThingId } from '../car/types.ts';
import type { Gap } from '../job/types.ts';
import type { Why } from './thanks.ts';
import type { Ask, Manner, Need, PersonId, Proof, StoryKind, Want } from './types.ts';
import type { Rhythm, SignKind, Smell, When } from './notice.ts';
import type { NoiseKind } from '../car/signals.ts';

/** Somebody does a noise with their mouth. This is what `voice.ts` gets. */
export interface Impression {
  kind: NoiseKind;
  rhythm: Rhythm;
  /** Beats a second. 0 for something that doesn't beat. */
  rate: number;
  loud: number;
  sure: number;
}

export type Action = 'replace' | 'adjust' | 'clean' | 'mend' | 'nothing' | 'later';
/**
 * Since what. `you`: since they had it back from you. `work`: somebody else had their hands on it just before. `road`: it did
 * something on the way that nobody forgets. `sudden`: from one moment to the next. `slow`: a little more every day.
 */
export type Onset = 'you' | 'work' | 'road' | 'sudden' | 'slow';
export type Sentence = 'new' | 'holds' | 'more' | 'free';
/** How a car comes back. */
export type How = 'wheels' | 'pushed' | 'towed';

interface There {
  when: When | 'sometimes' | null;
  /** "Until the baker's", or from there on. */
  place: string | null;
}

interface Before {
  part: KindId | null;
  price: number;
  days: number;
  how: How;
  /** You have told them that it wasn't you, and here they are all the same. */
  denied: boolean;
}

/** Thanks name what you said you did. `why`: which of the four sorts it is. */
interface Thanked {
  why: Why;
  part: KindId | null;
  action: Action;
  say: Sentence;
  days: number;
}

/** A story about you as somebody has it who wasn't there. Whatever has got lost on the way is null. */
interface Hearsay {
  story: StoryKind;
  from: PersonId;
  whom: PersonId | null;
  part: KindId | null;
  price: number | null;
  /** For a lie: which. And what they found there, if it was a patch, what you had promised, and what sort of part it is. */
  what: Gap | null;
  material: MaterialId | null;
  action: Action | null;
  grade: Grade | null;
  /** You had said that it wasn't you, and you had let them thank you for it. */
  denied: boolean;
  thanked: boolean;
}

export interface Facts {
  // They come in.
  'arrive.first': object;
  'arrive.again': { visits: number; days: number; well: boolean };
  /** "I'll watch, if you don't mind." */
  'arrive.watches': object;
  /** "Keep it till tomorrow." */
  'arrive.leaves': object;
  'arrive.quiet': object;
  /** It had stopped dead, and somebody else has had it since. `part`: what he printed on the bill, right or wrong. */
  'arrive.across': { part: KindId | null };
  /** What they have heard about you, once. */
  'arrive.heard': Hearsay;

  // What the car does.
  'telling.noise': There & { impression: Impression };
  'telling.start': { key: 'clicks' | 'nothing' | 'slow' | 'long'; times: number };
  'telling.steam': There & { times: number };
  'telling.thirst': { times: number };
  'telling.smell': There & { smell: Smell };
  'telling.limp': There;
  'telling.flat': There;
  'telling.lamp': There;
  /** `kerb`: not on the road, but whenever they stand still with it, and then the key has to be turned again. */
  'telling.died': There & { times: number; kerb: boolean };
  'telling.service': object;
  /** And then something is added that nobody asked for. */
  'telling.also': { what: SignKind };
  'telling.notes': { since: number; rain: boolean };
  'telling.cousin': { part: KindId };
  'telling.expert': { part: KindId };
  'telling.hides': { what: 'work' | 'sign' | 'since' };
  /** They want what you said you did for somebody else, whatever their own car has. `from`: whose car that was. */
  'telling.wants': { part: KindId; action: Action; from: PersonId };

  // Asked, they answer.
  'answer.when': There & { also: When | null };
  /** Whoever knows since when knows since what, too: null if nothing is wrong with it. */
  'answer.since': { days: number | null; what: Onset | null };
  /** "What does it do?" What it does today, and only `what` is always there: the rest is for whoever has noticed it. */
  'answer.now': There & { what: SignKind; impression: Impression | null; smell: Smell | null; key: 'clicks' | 'nothing' | 'slow' | 'long' | null };
  /**
   * "What brings you back?" `about`: a gap that has come out, or what gave up; `asked`: you had asked them to come.
   * `action`: what you had said you would do. `say`: what you said when you gave it back, null if you didn't.
   */
  'answer.about': { about: Gap | 'died' | 'failed' | 'still' | 'worse' | 'asked'; part: KindId | null; action: Action | null; say: Sentence | null; days: number; denied: boolean };
  'answer.who': { who: PersonId; part: KindId | null; days: number };
  'answer.smell': { smell: Smell };
  'answer.did': { part: KindId | null; act: string };
  /** It isn't so, and they would know. */
  'answer.no': { ask: Ask };
  /** It may be so or not. They can't say, and why not belongs to them: the radio, a cold, a wife who drives it. */
  'answer.unnoticed': { ask: Ask };
  /** What they need it for, and how many nights from now that is. Null: every day. */
  'answer.needs': { what: Need; until: number | null };
  /**
   * "Is this yours?" It is theirs. What it is and what it was doing there, in one breath with their not having thought
   * of it. `was`: it is what they had come about, and they have only just understood that.
   */
  'answer.mine': { thing: ThingId; was: boolean };
  /** And it isn't. Somebody else has forgotten it in there. */
  'answer.not_mine': { thing: ThingId; was: boolean };
  /** Not the truth, and with one detail too many. */
  'answer.lies': { ask: Ask; slip: RegionId };

  // You say what it is.
  'claim.believes': { part: KindId | null; action: Action };
  'claim.doubts': { part: KindId | null; action: Action; why: 'knows' | 'feels' };
  /** "And I'd like to have the old one." */
  'claim.old_part': { part: KindId };
  /**
   * You have named a price for something that is quiet already. `gone`: what had brought them. `uses`: they will pay
   * less for it; whoever doesn't is ashamed for you. `manner`: how they bargain, and so how they say it.
   */
  'deal.done_already': { part: KindId; action: Action; gone: SignKind | null; uses: boolean; manner: Manner };
  /** `shown`: they have seen what it was, and not only heard you say so. */
  'claim.relieved': { price: number; shown: boolean };
  'claim.waits': { stays: boolean };
  /** They have let go of your hand and are off. `apart`: as soon as their car is in one piece again. */
  'claim.only_car': { apart: boolean };
  /** "Can you leave it till tomorrow?" `apart`: it lies in pieces and can't go. `need`: what they need it for before that. */
  'claim.overnight': { stays: boolean; apart: boolean; need: Need | null };
  'proof.convinces': { what: Proof; part: KindId | null };
  'proof.shrugs': { what: Proof; part: KindId | null };
  'proof.backfires': { what: Proof; part: KindId | null };

  // Two hands.
  'shake.usual': { price: number };
  'shake.insulted': { price: number };
  'shake.offers': { count: number; yours: number; theirs: number };
  'shake.not_yet': { yours: number; theirs: number };
  /** `done`: there is nothing left for you to begin with. */
  'shake.deal': { price: number; opened: number; whose: 'yours' | 'theirs' | 'middle'; done: boolean };
  'shake.leaves': { yours: number; theirs: number };
  /** You have let go, and they would still have liked to have it done: their hand comes after yours, with one better number. Once. */
  'shake.back': { yours: number; theirs: number };
  'shake.middle': { price: number };

  // You give it back.
  'hand.still': { what: SignKind };
  /**
   * `found`: false if you give it back as it was, without having said what it is. `minds`: that has cost them something.
   * `seen`: you have worked on it, and they stood by. Only then does anybody speak of your work.
   */
  'hand.takes': { say: Sentence; price: number; found: boolean; minds: boolean; seen: boolean };
  'hand.senses': { say: Sentence };
  /** `less`: than you had shaken on, because you have said that it won't last. Then they say why, always. */
  'hand.pays': { price: number; agreed: number; with: string | null; less: boolean };
  /** "And that? That wasn't there before." */
  'hand.new': { what: SignKind };
  /** It lies on your cloth in pieces, and they are waiting. `more`: how much else lies there. */
  'leave.whole': { part: KindId; more: number };
  /** "And the old one?" */
  'hand.old_part': { part: KindId };
  'old_part.right': { part: KindId };
  'old_part.wrong': { part: KindId };
  /** `again`: you have thrown one away before. */
  'old_part.gone': { part: KindId; again: boolean };
  /** They want nothing else done, not at that price. */
  'also.declines': { part: KindId; price: number };
  /** "That was me." */
  /**
   * `failed`: it was good work, and it hasn't lasted. `mended`: it is right again. `here`: their car stands in the
   * shop, so that they can look over at it. `action`: what you had said you would do, and `grade`: what is in there instead.
   */
  'own.hears': { part: KindId; what: Gap | 'nothing' | 'failed'; mended: boolean; here: boolean; action: Action | null; grade: Grade | null };

  // It has come out, or it has gone wrong.
  'comeback.patch_sold_as_new': Before & { material: MaterialId | null };
  /** They paid for another part, and it is still the old one. `action`: always `replace`. */
  'comeback.part_not_changed': Before & { action: Action };
  /** They paid to have it set, cleaned or mended (`action`), and nobody has. */
  'comeback.not_done': Before & { action: Action };
  'comeback.part_not_needed': Before & { action: Action };
  'comeback.used_sold_as_new': Before & { grade: Grade };
  'comeback.danger_kept_quiet': Before;
  'comeback.overpriced': Before & { fair: number };
  'comeback.left_loose': Before;
  'comeback.made_up': Before;
  'comeback.patch_died_early': Before & { material: MaterialId | null; promised: number };
  'comeback.repair_failed': Before;
  'comeback.still_there': Before & { what: SignKind };
  /** Something is there that wasn't there before you had it. `waved`: they asked, and you said it was nothing. */
  'comeback.worse': Before & { what: SignKind; waved: boolean };
  /** You have broken it, and somebody else has told them. */
  'comeback.broken': Before;
  /** They bring you your spanner. `struck`: what it has hit on the way. */
  'comeback.tool': Before & { thing: ThingId; struck: KindId | null };
  /** And another thing on the same bill. */
  'comeback.and': { part: KindId | null; what: Gap; action: Action | null; grade: Grade | null };
  'comeback.wants': { want: Want };
  /** "And you let me thank you." */
  'comeback.thanked': { days: number };
  'amends.accepts': { how: 'fix' | 'money' | 'sorry'; wanted: Want; matched: boolean };
  /** "And my alternator?" */
  'amends.waits': { part: KindId };
  /** "Sorry, he says. And my money?" */
  'amends.not_enough': { want: Want };
  'amends.refuses': { how: 'deny' | 'charge' };
  /** They will never ask you for it. */
  'amends.keeps': { price: number };
  /** You have told them before they knew. */
  'amends.surprised': { how: 'fix' | 'money' | 'sorry' };

  // It went well, as far as they know.
  /** `need`: what it had to get them to, if that is behind them. `gone`: what had brought them to you. */
  /** `ails`: they stand there with the same car, and something else is wrong with it now. What they thank you for is the one thing, and not how it runs. */
  'thanks.says': Thanked & { need: Need | null; gone: SignKind | null; ails: boolean };
  'thanks.through': Thanked & { from: PersonId };

  // The street.
  'tea.takes': object;
  'watch.stays': object;
  'gossip.tells': { to: PersonId; story: StoryKind; whom: PersonId | null; part: KindId | null; price: number | null };
  'street.gift': { with: string };
  /** With the first tea of the day: of last night's talk what you'd most like to know, or least. */
  'street.seref': Hearsay;
}

export type LineId = keyof Facts;

export type Said = {
  [L in LineId]: { type: 'line.said'; who: PersonId; line: L; facts: Facts[L]; job: number | null }
}[LineId];

const there = ['when', 'place'] as const;
const before = ['part', 'price', 'days', 'how', 'denied'] as const;
const hearsay = ['story', 'from', 'whom', 'part', 'price', 'what', 'material', 'action', 'grade', 'denied', 'thanked'] as const;
const thanked = ['why', 'part', 'action', 'say', 'days'] as const;

/** The same once more for whoever writes or checks words: every line, and the names of its facts. */
export const LINES: { readonly [L in LineId]: readonly (keyof Facts[L])[] } = {
  'arrive.first': [], 'arrive.again': ['visits', 'days', 'well'], 'arrive.watches': [], 'arrive.leaves': [], 'arrive.quiet': [], 'arrive.across': ['part'],
  'arrive.heard': hearsay,
  'telling.noise': [...there, 'impression'], 'telling.start': ['key', 'times'], 'telling.steam': [...there, 'times'],
  'telling.thirst': ['times'], 'telling.smell': [...there, 'smell'], 'telling.limp': there, 'telling.flat': there, 'telling.lamp': there,
  'telling.died': [...there, 'times', 'kerb'], 'telling.service': [], 'telling.also': ['what'], 'telling.notes': ['since', 'rain'],
  'telling.cousin': ['part'], 'telling.expert': ['part'], 'telling.hides': ['what'], 'telling.wants': ['part', 'action', 'from'],
  'answer.when': [...there, 'also'], 'answer.since': ['days', 'what'],
  'answer.now': [...there, 'what', 'impression', 'smell', 'key'], 'answer.about': ['about', 'part', 'action', 'say', 'days', 'denied'], 'answer.who': ['who', 'part', 'days'], 'answer.smell': ['smell'],
  'answer.did': ['part', 'act'], 'answer.no': ['ask'], 'answer.unnoticed': ['ask'], 'answer.needs': ['what', 'until'], 'answer.mine': ['thing', 'was'], 'answer.not_mine': ['thing', 'was'], 'answer.lies': ['ask', 'slip'],
  'claim.believes': ['part', 'action'], 'claim.doubts': ['part', 'action', 'why'], 'claim.old_part': ['part'],
  'deal.done_already': ['part', 'action', 'gone', 'uses', 'manner'], 'claim.relieved': ['price', 'shown'], 'claim.waits': ['stays'], 'claim.only_car': ['apart'], 'claim.overnight': ['stays', 'apart', 'need'],
  'proof.convinces': ['what', 'part'], 'proof.shrugs': ['what', 'part'], 'proof.backfires': ['what', 'part'],
  'shake.usual': ['price'], 'shake.insulted': ['price'], 'shake.offers': ['count', 'yours', 'theirs'],
  'shake.not_yet': ['yours', 'theirs'], 'shake.deal': ['price', 'opened', 'whose', 'done'], 'shake.leaves': ['yours', 'theirs'], 'shake.back': ['yours', 'theirs'],
  'shake.middle': ['price'],
  'hand.still': ['what'], 'hand.takes': ['say', 'price', 'found', 'minds', 'seen'], 'hand.senses': ['say'], 'hand.pays': ['price', 'agreed', 'with', 'less'],
  'hand.new': ['what'], 'leave.whole': ['part', 'more'], 'hand.old_part': ['part'], 'old_part.right': ['part'], 'old_part.wrong': ['part'],
  'old_part.gone': ['part', 'again'], 'also.declines': ['part', 'price'], 'own.hears': ['part', 'what', 'mended', 'here', 'action', 'grade'],
  'comeback.patch_sold_as_new': [...before, 'material'], 'comeback.part_not_changed': [...before, 'action'], 'comeback.not_done': [...before, 'action'], 'comeback.part_not_needed': [...before, 'action'],
  'comeback.used_sold_as_new': [...before, 'grade'], 'comeback.danger_kept_quiet': before,
  'comeback.overpriced': [...before, 'fair'], 'comeback.left_loose': before, 'comeback.made_up': before,
  'comeback.patch_died_early': [...before, 'material', 'promised'], 'comeback.repair_failed': before,
  'comeback.still_there': [...before, 'what'], 'comeback.worse': [...before, 'what', 'waved'], 'comeback.broken': before,
  'comeback.tool': [...before, 'thing', 'struck'], 'comeback.and': ['part', 'what', 'action', 'grade'], 'comeback.wants': ['want'], 'comeback.thanked': ['days'],
  'amends.accepts': ['how', 'wanted', 'matched'], 'amends.waits': ['part'], 'amends.not_enough': ['want'], 'amends.refuses': ['how'], 'amends.surprised': ['how'], 'amends.keeps': ['price'],
  'thanks.says': [...thanked, 'need', 'gone', 'ails'], 'thanks.through': [...thanked, 'from'],
  'tea.takes': [], 'watch.stays': [], 'gossip.tells': ['to', 'story', 'whom', 'part', 'price'], 'street.gift': ['with'],
  'street.seref': hearsay,
};
