/** Weeks nobody has written: who comes, what they are told, and what becomes of it is thrown with dice. */
import { choices, words } from '../../src/content/words/index.ts';
import { STREET } from '../../src/content/words/pick.ts';
import type { SceneId, Told } from '../../src/content/words/index.ts';
import type { Amends, Ask, CauseId, LineId, PersonId, Proof, Sentence, Visit } from '../../src/sim/index.ts';
import { stream } from '../../src/sim/rng.ts';
import { reader } from '../people/haggle.ts';
import type { Player } from '../people/haggle.ts';
import { FAULTS } from '../people/shop.ts';
import { ABOUT, said } from './cases.ts';
import { autumn, Play, WET } from './play.ts';
import type { Heard } from './play.ts';

const CAUSES = Object.keys(FAULTS) as CauseId[];
const ASKS: readonly Ask[] = ['when', 'since', 'who', 'smell', 'did'];
const PROOFS: readonly Proof[] = ['part', 'strip', 'rag', 'rod', 'box'];
const row = (group: string, count: number): SceneId[] => Array.from({ length: count }, (_, i) => `${group}.${i + 1}` as SceneId);

/** Hayri Bey and Fikret by turns, so many visits each, in one shop. */
export function weeks(seed: number, visits = 4): Heard[] {
  const roll = stream({ weeks: seed }, 'weeks');
  const own = autumn();
  const play = new Play(seed, own);
  const { state } = play.own.game;
  const mixed = <T>(all: readonly T[]): T[] => all.map((one) => [roll.next(), one] as const).sort(([a], [b]) => a - b).map(([, one]) => one);
  /** Somebody who doesn't look at the hand they are holding. */
  const deaf: Player = ({ middle }, n) => (middle !== null || n > 7 ? { move: 'clap', on: 'yours' } : roll.chance(0.5) ? { move: 'hold' } : { move: 'give' });

  /** What was wrong last time. */
  const causes: Record<PersonId, CauseId> = {};

  /** For nothing. A clamp that has been done up once isn't worth undoing here. */
  const properly = (job: Visit, cause: CauseId | undefined): void => {
    if (cause === undefined || cause === 'clamp_dirty') return;
    play.work(job, cause, 'mend');
    play.hand(job, 'free');
  };

  /** They may have a question on their way out, and it gets no answer. */
  const leave = (job: Visit): void => {
    while (job.stage !== 'done') play.do({ type: 'job.off', job: job.id });
  };

  const settle = (who: PersonId, job: Visit): void => {
    const old = state.jobs.find(({ id }) => id === job.back)!;
    const how = roll.pick<Amends>([...(old.sorry ? [] : ['sorry', 'sorry'] as const), 'money', 'deny', 'charge']);
    // Nobody wants money back that they never paid.
    play.amends(old.id, how === 'money' && old.paid === 0 ? 'deny' : how);
    if (roll.chance(0.5)) play.scene(...mixed(row('sabri.after', 6)));
    if (old.outcome !== 'settled' && job.stage === 'talk') {
      play.amends(old.id, 'fix');
      properly(job, causes[who]);
    }
    leave(job);
  };

  const visit = (who: PersonId): void => {
    play.weather = roll.chance(0.3) ? 'rain' : 'sun';
    if (state.desk.due.some((one) => one.who === who)) return settle(who, play.returns(who));
    const cause = who === 'hayri' && roll.chance(0.2) ? null : roll.pick(CAUSES);
    if (cause !== null) causes[who] = cause;
    const job = play.arrives(who, cause, 1 + roll.int(3));
    if (roll.chance(0.4)) play.scene(...mixed(row(`${who}.waits`, 7)));
    for (const ask of mixed(ASKS).slice(0, roll.int(4))) play.ask(job, ask);
    if (roll.chance(0.5)) play.tea(job);
    if (roll.chance(0.3)) play.scene(...mixed(row(`${who}.watches`, 5)));
    if (cause === null || roll.chance(0.05)) {
      play.claim(job, null, 'nothing', 0);
      if (roll.chance(0.5)) for (const id of ['sabri.aloud.1', 'hayri.overhears.1'] as const) if (who === 'hayri') play.scene(id);
    } else {
      const slot = roll.chance(0.8) ? play.slot(job, cause) : 'alternator';
      if (roll.chance(0.8)) play.look(job, slot);
      play.claim(job, slot, roll.chance(0.8) ? 'replace' : 'mend', 5 * roll.int(11) + 45);
      if (roll.chance(0.6)) play.show(job, roll.pick(PROOFS));
      const scenes: SceneId[] = who === 'fikret' && roll.chance(0.4) ? ['sabri.aloud.2', 'fikret.overhears.1'] : [];
      play.haggle(job, { shout: { after: 1, scenes }, player: roll.chance(0.5) ? reader : deaf });
    }
    if (job.stage !== 'work') return;
    for (let n = roll.int(3); n > 0; n--) play.scene(...mixed([...row(`${who}.talks`, 8), ...row(`${who}.asides`, 8)]));
    if (roll.chance(0.3)) play.scene(...mixed<SceneId>(['sabri.aloud.5', 'sabri.aloud.6', 'sabri.aloud.7', ...row('sabri.shouts', 8)]));
    if (cause !== null) play.work(job, cause, roll.chance(0.6) ? 'mend' : 'botch');
    // Whoever has heard that nothing is wrong with it doesn't stand about while you work.
    if (job.stage !== 'work') return;
    const say = roll.pick<Sentence>(['new', 'new', 'holds', 'more', 'free']);
    play.hand(job, say, say === 'more' ? 'alternator' : undefined);
    // It is still there. So once more, and properly.
    if (job.stage === 'work' && cause !== null) properly(job, cause);
    if (job.stage === 'work') return leave(job);
    if (roll.chance(0.5)) play.scene(...mixed(row(`${who}.leaves`, 4)));
    const evening: Partial<Record<Sentence, SceneId>> = { new: 'sabri.evening.4', holds: 'sabri.evening.2', free: 'sabri.evening.3' };
    if (roll.chance(0.6)) play.scene(evening[say] ?? 'sabri.evening.6', ...mixed([...row('sabri.quiet', 9), ...row('sabri.shouts', 8)]));
    if (roll.chance(0.7)) play.scene(...mixed(row('sabri.plain', 9)));
  };

  for (let n = 0; n < visits; n++) for (const who of ['hayri', 'fikret'] as const) {
    visit(who);
    play.nights(1 + roll.int(3), roll.chance(0.4) ? WET : undefined);
  }
  return play.script;
}

/** Only what somebody says, one list for each visit. */
export function visitsIn(script: readonly Heard[]): Heard[][] {
  const all = new Map<number, Heard[]>();
  for (const one of script) if (one.line !== null) all.set(one.visit, [...(all.get(one.visit) ?? []), one]);
  return [...all.values()];
}

export const winks = (all: readonly Heard[], who: (id: PersonId) => boolean): number =>
  all.filter((one) => who(one.who!) && one.tags.includes('joke')).length;

/** So many of their own visits back nobody should hear them say it again. */
export const WITHIN = 6;
/** Shorter than this and anybody says it every day. */
const WORDS = 3;

/** The sentences of a line, slots left open. */
export const sentences = (way: string): string[] => way.replaceAll('{noise}', '').split(/ \| |(?<=[.!?…])\s+/)
  .map((one) => one.replace(/\{[^}]+\}/g, '…').trim())
  .filter((one) => one.split(/\s+/).filter((word) => /[\p{L}\d]/u.test(word)).length >= WORDS);

/** What somebody says that they have said within their last six visits, and how often, but for what they are supposed to say every time. Give it one game. */
export function twice(script: readonly Heard[]): Map<string, number> {
  const all = new Map<string, number>();
  for (const who of new Set(script.map((one) => one.who))) {
    const theirs = script.filter((one) => one.who === who && !one.tags.includes('runner'));
    let at = 0;
    let now = 0;
    const last = new Map<string, number>();
    for (const { way, seen, visit } of theirs) {
      // The night after a visit still belongs to it.
      if (visit !== 0 && visit !== now) [at, now] = [at + 1, visit];
      for (const one of way === '' && seen !== null ? [`(${seen})`] : sentences(way)) {
        const before = last.get(one);
        if (before !== undefined && at - before < WITHIN) all.set(`${who}: ${one}`, (all.get(`${who}: ${one}`) ?? 0) + 1);
        last.set(one, at);
      }
    }
  }
  return all;
}

/** What everybody says who is only here once, with facts that suit everybody. */
const ONCE_HERE: readonly (readonly [LineId, Record<string, unknown>])[] = [
  ['arrive.first', {}], ['claim.believes', { part: 'belt', action: 'replace' }], ['shake.deal', { price: 60, opened: 80, whose: 'yours' }],
  ['hand.takes', { say: 'new', price: 60, found: true, minds: false }], ['hand.pays', { price: 60, agreed: 60, with: null, less: false }],
];

/** Three strangers a day for four weeks: what one of them says that another has said in the days before, although there was something else to say. */
export function borrowed(seed: number): string[] {
  const told: Told = {};
  const last = new Map<string, number>();
  const all: string[] = [];
  for (let day = 1; day <= 24; day++) for (const n of [1, 2, 3]) for (const [line, facts] of ONCE_HERE) {
    const who = `stranger ${3 * day + n}`;
    const about = { ...ABOUT, seed, day, visit: 3 * day + n };
    const event = said(who, line, facts);
    // What has a part or a price in it doesn't come twice in a row either, and that goes first.
    const could = choices(event, about).all.filter(({ say }) => !say.includes('{')).map(({ bubbles }) => bubbles.join(' '));
    const isNew = (one: string): boolean => day - (last.get(`${line} ${one}`) ?? -Infinity) > STREET;
    const one = words(event, about, told).bubbles.join(' ');
    if (!isNew(one) && could.some(isNew)) all.push(`${line}: ${one}`);
    last.set(`${line} ${one}`, day);
  }
  return all;
}
