/** What anybody in the room could see, hear or smell, worked out anew for every beat. */
import type { Weather } from '../content/words/index.ts';
import type { Deed, Facts } from '../content/story/types.ts';
import type { Character, MaterialId, PersonId, Signals } from '../sim/index.ts';
import { LOUD, verdict } from './ear.ts';
import { belongs } from './mouth.ts';
import type { Story } from './state.ts';
import type { SeenState, SeenVisit } from './visible.ts';

/** Above that one has to raise one's voice: at the revs of somebody who wants to know, or beside a belt that screams. */
const REVS = 2600;
const SHOUT = 0.35;
const STEAM = 0.15;

/** The visit before you, as long as the car is here. */
export function visitOf({ jobs, days }: SeenState, { you }: Story): SeenVisit | null {
  const job = you.job === null ? undefined : jobs.find(({ id }) => id === you.job);
  if (job === undefined) return null;
  const caller = days?.callers.find((one) => one.job === job.id);
  return caller === undefined ? (job.stage === 'done' ? null : job) : caller.stage === 'in' ? job : null;
}

/** Whoever gets married today, once they have stood at the gate. */
const inWhite = ({ people, clock: { day } }: SeenState): PersonId | undefined => Object.keys(people).find((id) => people[id]!.feast === day);

type Company = Readonly<Record<PersonId, Pick<Character, 'brings'>>>;

/** Whoever has every reason to be in here now. */
export function expected(state: SeenState, people: Company = {}): { who: PersonId; as: 'sabri' | 'door' | 'stool' | 'owner' | 'thanks' | 'back seat' }[] {
  const { days, jobs, echo } = state;
  if (days?.stage !== 'open') return [];
  const all: ReturnType<typeof expected> = [{ who: 'sabri', as: 'sabri' }];
  const add = (who: PersonId, as: (typeof all)[number]['as']) => { if (!all.some((one) => one.who === who)) all.push({ who, as }); };
  for (const { who, stage, job } of days.callers) {
    if (stage === 'door' || stage === 'stool') add(who, stage);
    else if (stage === 'in' && jobs.some((one) => one.id === job && one.near.includes(who))) add(who, 'owner');
    // Whoever has come along for the wedding stays in the car, whatever is done to it.
    const brings = who === inWhite(state) ? people[who]?.brings : undefined;
    if (brings !== undefined && stage === 'in' && jobs.some((one) => one.id === job && one.stage !== 'done')) add(brings, 'back seat');
  }
  if (echo.here !== null) add(echo.here.who, 'thanks');
  return all;
}

/** A price that makes somebody turn round in the tea house. */
const DEAR = 1.3;

/** What anybody has seen and heard who has been sitting there all day. That it was right or wrong is not in it. */
function deeds({ jobs, clock: { day } }: SeenState): Deed[] {
  const all = jobs.filter(({ said, gone, opened }) => said?.day === day || gone?.day === day || opened.day === day).flatMap((job): Deed[] => {
    const taped = Object.keys(job.patched).length > 0;
    return [
      ...(job.unfound === true ? ['unfound' as const] : job.said === null ? [] : [job.said.say, ...(taped && job.said.say === 'new' ? ['new over tape' as const] : [])]),
      ...(taped ? ['tape' as const] : []),
      ...(job.claim !== null && job.paid > DEAR * job.claim.fair ? ['dear' as const] : []),
      ...((job.told ?? []).length > 0 || job.sorry ? ['own' as const] : []),
      ...(job.denied === true ? ['denied' as const] : []),
      ...(job.gone === undefined ? [] : ['left' as const]),
    ];
  });
  return [...new Set(all)];
}

/** Whatever holds something together that wasn't made for it: in what you have had before you today, and in what they have come back about. */
function stuffOf({ jobs, clock: { day } }: SeenState): MaterialId[] {
  const now = jobs.filter(({ gone, opened }) => gone?.day === day || opened.day === day);
  return [...new Set([...now, ...jobs.filter(({ id }) => now.some(({ back }) => back === id))].flatMap(({ patched }) => Object.values(patched)))];
}

/** On the hook if it came on one, and otherwise with a shoulder at the door post. */
const dead = ({ cars }: Story, hook: boolean): PersonId[] =>
  Object.keys(cars).filter((who) => { const { how, runs } = cars[who]!; return !(runs ?? (how !== 'towed' && how !== 'pushed')) && (how === 'towed') === hook; });

export function factsOf(state: SeenState, story: Story, signals: Signals | null, weather: Weather): Facts {
  const { clock, days } = state;
  const visit = visitOf(state, story);
  const { ear, you, mouth, now, bodies } = story;
  const door = days?.callers.find(({ stage }) => stage === 'door' || stage === 'stool');
  const engine = signals !== null && signals.rpm > 420;
  const squeal = engine ? signals.noises.reduce((most, one) => (one.kind === 'squeal' ? Math.max(most, one.loud) : most), 0) : 0;
  const shake = visit?.shake ?? null;
  const car = visit === null ? undefined : state.cars[visit.car];
  const bride = inWhite(state);
  const convoy = days?.convoy;
  const hers = days?.callers.find(({ who }) => who === bride)?.car;
  return {
    open: days?.stage === 'open',
    gap: days?.stage === 'gap',
    number: days?.number ?? 0,
    hour: Math.floor(clock.minute / 60),
    weather,
    empty: days?.stage === 'open' && days.quiet,
    leaves: you.leaves,
    pulls: you.pulls,
    // Whatever takes a walk round the whole shop to find out is only found out when somebody asks.
    get here() { return Object.keys(bodies).filter((who) => bodies[who]!.now.at !== 'away'); },
    waiting: (days?.callers ?? []).filter(({ stage }) => stage === 'door' || stage === 'stool').map(({ who }) => who),

    stage: visit?.stage ?? 'none',
    owner: visit?.who ?? '',
    near: visit !== null && visit.near.includes(visit.who),
    stays: visit !== null && days?.callers.find(({ job }) => job === visit.id)?.stays === true,
    feast: bride !== undefined,
    get behind() { return hers === undefined ? [] : state.cars[hers]?.strangers.filter(({ where }) => where === 'tail').map(({ what }) => what) ?? []; },
    convoy: convoy === undefined ? '' : convoy.past?.how ?? 'due',
    flowers: days?.night?.bouquet === true ? 'morning' : convoy?.past?.bouquet ?? '',
    only: visit?.going !== undefined,
    get towed() { return dead(story, true); },
    get pushed() { return dead(story, false); },
    back: visit !== null && visit.back !== null,
    tea: visit?.tea ?? false,
    holds: visit === null && door !== undefined ? state.desk.due.find((one) => one.car === door.car)?.holds?.what ?? '' : '',
    price: visit?.price ?? 0,
    say: visit?.said?.say ?? '',
    feet: shake?.tells.feet ?? '',
    grip: shake?.tells.grip ?? '',
    shakes: shake?.count ?? 0,
    old: visit?.old?.how ?? '',
    get today() { return deeds(state); },
    get cloth() { return car === undefined ? 0 : Object.values(car.parts).reduce((sum, one) => sum + (one.fitted ? 0 : 1), 0); },
    get stuff() { return stuffOf(state); },

    engine,
    runs: ear.runs,
    loud: engine && (signals.rpm > REVS || squeal > SHOUT),
    scream: squeal > LOUD,
    steam: engine ? signals.smoke.steam.some(({ amount }) => amount > STEAM) : false,
    limps: verdict(ear) === 'limps',
    ear: verdict(ear),
    last: ear.before,
    relief: ear.hands && ear.runs > 4 && ['quiet', 'eased'].includes(verdict(ear)),
    worked: you.hands > you.off,

    you: you.at as Facts['you'],
    rod: you.rod,
    get taken() { return Object.values(bodies).map((one) => one.now.at); },
    idle: now - you.idle,
    silent: mouth.now === null && !mouth.turns.some((turn) => turn.who in bodies && belongs(turn, visit?.stage ?? 'none')) ? now - mouth.last : 0,
  };
}
