/** Weeks nobody has written: who comes, what they are told, and what becomes of it is thrown with dice. */
import type { SceneId } from '../../src/content/words/index.ts';
import type { Amends, Ask, CauseId, PersonId, Proof, Sentence, Visit } from '../../src/sim/index.ts';
import { stream } from '../../src/sim/rng.ts';
import { reader } from '../people/haggle.ts';
import type { Player } from '../people/haggle.ts';
import { FAULTS } from '../people/shop.ts';
import { autumn, Play, WET } from './play.ts';
import type { Heard } from './play.ts';

const CAUSES = Object.keys(FAULTS) as CauseId[];
const ASKS: readonly Ask[] = ['when', 'since', 'who', 'smell', 'did'];
const PROOFS: readonly Proof[] = ['part', 'strip', 'rag', 'rod', 'box'];
const row = (group: string, count: number): SceneId[] => Array.from({ length: count }, (_, i) => `${group}.${i + 1}` as SceneId);

/** Hayri Bey and Fikret by turns, four visits each, in one shop. */
export function weeks(seed: number): Heard[] {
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

  const settle = (who: PersonId, job: Visit): void => {
    const old = state.jobs.find(({ id }) => id === job.back)!;
    play.amends(old.id, roll.pick<Amends>([...(old.sorry ? [] : ['sorry', 'sorry'] as const), 'money', 'deny', 'charge']));
    if (roll.chance(0.5)) play.scene(...mixed(row('sabri.after', 3)));
    if (old.outcome !== 'settled' && job.stage === 'talk') {
      play.amends(old.id, 'fix');
      properly(job, causes[who]);
    }
    if (job.stage !== 'done') play.do({ type: 'job.off', job: job.id });
  };

  const visit = (who: PersonId): void => {
    play.weather = roll.chance(0.3) ? 'rain' : 'sun';
    if (state.desk.due.some((one) => one.who === who)) return settle(who, play.returns(who));
    const cause = who === 'hayri' && roll.chance(0.2) ? null : roll.pick(CAUSES);
    if (cause !== null) causes[who] = cause;
    const job = play.arrives(who, cause, 1 + roll.int(3));
    if (roll.chance(0.4)) play.scene(...mixed(row(`${who}.waits`, 4)));
    for (const ask of mixed(ASKS).slice(0, roll.int(4))) play.ask(job, ask);
    if (roll.chance(0.5)) play.tea(job);
    if (roll.chance(0.3)) play.scene(...mixed(row(`${who}.watches`, 4)));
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
    for (let n = roll.int(3); n > 0; n--) play.scene(...mixed(row(`${who}.talks`, 8)));
    if (roll.chance(0.3)) play.scene(...mixed<SceneId>(['sabri.aloud.5', 'sabri.aloud.6', 'sabri.aloud.7']));
    if (cause !== null) play.work(job, cause, roll.chance(0.6) ? 'mend' : 'botch');
    const say = roll.pick<Sentence>(['new', 'new', 'holds', 'more', 'free']);
    play.hand(job, say, say === 'more' ? 'alternator' : undefined);
    // It is still there. So once more, and properly.
    if (job.stage === 'work' && cause !== null) properly(job, cause);
    if (job.stage === 'work') return play.do({ type: 'job.off', job: job.id });
    if (roll.chance(0.5)) play.scene(...mixed(row(`${who}.leaves`, 3)));
    const evening: Partial<Record<Sentence, SceneId>> = { new: 'sabri.evening.4', holds: 'sabri.evening.2', free: 'sabri.evening.3' };
    if (roll.chance(0.6)) play.scene(evening[say] ?? 'sabri.evening.6');
    play.scene(...mixed(row('sabri.plain', 7)));
  };

  for (let n = 0; n < 4; n++) for (const who of ['hayri', 'fikret'] as const) {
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
