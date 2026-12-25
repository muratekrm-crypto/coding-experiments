/**
 * The days after. The car is out there with whatever you left inside it, and its owner knows only
 * what you said, until something breaks, somebody looks, or somebody talks. Then they stand in the
 * door again.
 */
import type { Trouble } from '../car/age.ts';
import type { CarEvent } from '../car/module.ts';
import type { CarRun } from '../car/run.ts';
import type { KindId, SlotId } from '../car/types.ts';
import { clamp } from '../num.ts';
import type { How } from '../people/lines.ts';
import type { SignKind } from '../people/notice.ts';
import { TUNE } from '../people/tune.ts';
import type { Character, PersonId, Want } from '../people/types.ts';
import { linesOf } from './bill.ts';
import { ear, listens } from './ears.ts';
import { leftAt } from './harm.ts';
import { carOf, isShop, jobOf, kindOf, takeOut, trustOf, who } from './inside.ts';
import type { Here } from './inside.ts';
import { hidden, open, sees } from './truth.ts';
import { DOOR } from './tune.ts';
import type { Due, Finding, Gap, Job, Via } from './types.ts';

/** From the worst to the least: what they talk about first. */
const WORST: readonly Gap[] = ['danger', 'patch', 'unchanged', 'used', 'broken', 'needless', 'waved off', 'invented', 'loose', 'tool', 'dear'];
export const worstFirst = (a: Pick<Finding, 'what'>, b: Pick<Finding, 'what'>): number => WORST.indexOf(a.what) - WORST.indexOf(b.what);

/** It is out there, and there is something about it you could still hear of. Without a deal that is only what you have done to it. */
export const isOut = (job: Job): boolean => job.stage === 'done' && leftAt(job) !== null && (job.outcome !== 'left' || job.truth.length > 0);

/** Somebody finds out. If it was their car, they'll be back. */
export function reveal(game: Here, job: Job, id: PersonId, findings: readonly Finding[], via: Via, before: PersonId[] = []): void {
  const owner = id === job.who;
  const { winks, poker } = who(game, id);
  // Whoever only wants it quiet isn't surprised that it was done with tape. Being charged for nothing is another matter.
  const news = findings.filter(({ known, what }) => !known.includes(id) && !(owner && winks && (what === 'patch' || what === 'used'))).sort(worstFirst);
  if (news.length === 0) return;
  for (const finding of news) finding.known.push(id);
  // You had the chance to say it, when you made good what they knew.
  const quiet = owner && via !== 'told' && news.some((one) => one.quiet === true);
  game.emit({ type: 'truth.out', job: job.id, who: id, owner: job.who, what: news.map(({ what }) => what), via, before, ...(quiet ? { quiet } : {}) });
  if (!owner) return;
  // One lie on a bill, and they go through all of it.
  if (news.some(({ what }) => LIED.includes(what) && what !== 'dear')) job.combs ??= game.state.clock.day + 1;
  if (via === 'told') return;
  job.outcome = 'found out';
  // A lady in pearls says how interesting, and never mentions it again.
  if (poker || news[0]!.what === 'dear') return;
  comeAbout(game, job, news, via === 'seen' ? 0 : 1);
}

/** They will stand there about the worst of it. */
export function comeAbout(game: Here, job: Job, findings: readonly Finding[], days: number): void {
  const { what: about, slot } = [...findings].sort(worstFirst)[0]!;
  due(game, job, { about, slot, how: 'wheels', day: game.state.clock.day + days, mood: TUNE.feels[about][2] });
}

const LIED: readonly Gap[] = WORST.filter((what) => what !== 'loose' && what !== 'tool');
/** Whether something you have lied to them about has come out, and you haven't made it good. */
export const isLie = (job: Job): boolean => open(job).some(({ what }) => LIED.includes(what));

/** What it takes to make good. To be told that you are sorry is enough for some, but not twice. Nobody wants money back they have never paid. */
export function wantOf(game: Here, job: Job): Want {
  const { cheated, failed: honest } = who(game, job.who).wants;
  const before = game.state.jobs.some((one) => one !== job && one.who === job.who && one.sorry
    && one.truth.some(({ what, known }) => LIED.includes(what) && known.includes(job.who)));
  const want = !isLie(job) ? honest : before && cheated !== 'fix' ? 'money' : cheated;
  return want === 'money' && job.paid === 0 ? 'fix' : want;
}

/** What was new on the way home can be gone by the morning, and nobody gets up early about something that isn't there any more. */
export function blowsOver(game: Here, due: Due): boolean {
  const job = jobOf(game, due.job);
  const run = carOf(game, job);
  if (due.about !== 'worse' || job.outcome !== 'failed' || run === null) return false;
  if (listens(game, job, run).some(({ what }) => what === job.fresh)) return false;
  const { desk } = game.state;
  desk.due = desk.due.filter((one) => one !== due);
  job.outcome = 'running';
  delete job.fresh;
  return true;
}

/** Puts them in the diary. Whoever is coming anyway comes for the worse of the two. */
export function due(game: Here, job: Job, { about, slot, how, day, mood, asked = false }: Pick<Due, 'about' | 'slot' | 'how' | 'day' | 'mood'> & { asked?: boolean }): void {
  const { desk } = game.state;
  const same = desk.due.find((one) => one.car === job.car && one.who === job.who);
  if (same !== undefined && same.mood <= mood) return;
  const visit: Due = {
    job: job.id, car: job.car, who: job.who, how, about, slot, asked,
    // What they have found on top of it doesn't keep them from coming.
    day: same?.job === job.id ? Math.min(same.day, day) : day,
    mood: clamp(mood - 0.25 * who(game, job.who).drama, -1, 1),
    holds: holds(game, job, about, slot, how), wants: asked ? 'fix' : wantOf(game, job), denied: job.denied === true,
  };
  desk.due = desk.due.filter((one) => one !== same);
  desk.due.push(visit);
  game.emit({ type: 'comeback.due', ...visit });
}

/** What they have in their hand. */
function holds(game: Here, job: Job, about: Due['about'], slot: SlotId | null, how: How): Due['holds'] {
  const { thing } = job.truth.find((one) => one.what === about) ?? {};
  if (thing !== undefined) return { what: 'thing', id: thing };
  const material = slot === null ? undefined : job.patched[slot];
  if (material !== undefined) return { what: 'patch', id: material };
  const bolt = job.truth.find((one) => one.what === 'loose' && one.slot === slot)?.bolt;
  if (about === 'loose' && bolt !== undefined) return { what: 'bolt', id: bolt };
  const run = carOf(game, job);
  const kind = run === null ? null : kindOf(run, slot);
  return kind !== null && how !== 'wheels' ? { what: 'part', id: kind } : null;
}

const HOW: Record<Trouble['then'], How> = { 'drove on': 'wheels', stopped: 'wheels', 'got help': 'pushed', stranded: 'towed' };

/** What breaks down together, and what it feels like. Anybody would say: that is what I brought it to you for. */
const TOGETHER: Partial<Record<Trouble['what']['type'], { signs: readonly SignKind[]; kinds: readonly KindId[] }>> = {
  'engine.boiled': { signs: ['steam', 'thirst'], kinds: ['hose', 'rad_cap', 'water_pump', 'radiator', 'thermostat', 'belt', 'fan', 'housing', 'bottle'] },
  'hose.burst': { signs: ['steam', 'thirst'], kinds: ['hose', 'rad_cap'] },
  'gasket.blown': { signs: ['steam', 'thirst'], kinds: ['hose', 'rad_cap', 'water_pump', 'radiator', 'thermostat', 'belt'] },
  'belt.thrown': { signs: [], kinds: ['belt', 'alternator', 'water_pump'] },
  'start.failed': { signs: ['start'], kinds: ['clamp', 'battery', 'strap', 'starter'] },
  'engine.died': { signs: ['died'], kinds: ['distributor', 'coil', 'points', 'fuel_pump', 'fuel_filter'] },
  'cylinder.dead': { signs: ['limp'], kinds: ['plug', 'lead', 'dist_cap'] },
};

/** Whether it is your business. */
function mine(game: Here, job: Job, { what }: Trouble): SlotId | null | undefined {
  if (what.type === 'patch.failed') return job.patched[what.slot] === undefined ? undefined : what.slot;
  // Without a deal you have promised nothing, and only answer for what you have done to it. Nor if you have said that you don't know.
  const promised = job.said !== null && job.unfound !== true;
  const slots = new Set([
    ...Object.keys(job.patched), ...(promised ? linesOf(job) : []).flatMap(({ slot }) => slot ?? []),
    ...job.truth.flatMap(({ what: gap, slot }) => (slot !== null && (gap === 'broken' || gap === 'loose') ? [slot] : [])),
  ]);
  if ('slot' in what && slots.has(what.slot)) return what.slot;
  const about = TOGETHER[what.type];
  if (about === undefined) return undefined;
  const run = carOf(game, job)!;
  const touched = [...slots].find((slot) => about.kinds.includes(kindOf(run, slot)!));
  if (touched !== undefined) return touched;
  return promised && job.signs[0] !== undefined && about.signs.includes(job.signs[0].what) ? job.claim?.slot ?? null : undefined;
}

/** What the road has done to a car, and whose fault its owner thinks it is. */
export function road(game: Here, { car, troubles }: Extract<CarEvent, { type: 'car.aged' }>): void {
  const { state: { desk, jobs, clock: { day } } } = game;
  if (troubles.length > 0) desk.roads[car] = [...(desk.roads[car] ?? []), ...troubles.map((one) => ({ ...one, day: day + one.day }))].slice(-20);
  const out = jobs.filter((job) => job.car === car && isOut(job) && (['running', 'held', 'found out', 'left'].includes(job.outcome) || isStillIn(game, job)));
  for (const job of out.reverse()) {
    for (const trouble of troubles) {
      const slot = mine(game, job, trouble);
      if (slot === undefined) continue;
      wentWrong(game, job, trouble, slot);
      break;
    }
  }
}

/** You were sorry, and they left it at that. It is still in there. */
const isStillIn = (game: Here, job: Job): boolean =>
  (job.outcome === 'let go' || (job.outcome === 'settled' && job.sorry)) && Object.keys(job.patched).some((slot) => carOf(game, job)!.car.parts[slot]!.patch !== null);

function wentWrong(game: Here, job: Job, trouble: Trouble, slot: SlotId | null): void {
  const { day } = game.state.clock;
  const run = carOf(game, job)!;
  const person = who(game, job.who);
  const how = HOW[trouble.then];
  const bad = how === 'towed' ? -0.4 : how === 'pushed' ? -0.2 : 0;
  // With the bonnet up at the roadside you see what you never looked for, and what broke is in your hand.
  const eyes = sees(run, job, person, TUNE.hides.roadside);
  const found = job.truth.filter((one) => one.what !== 'dear' && (one.slot === slot || eyes.includes(one)));
  if (job.outcome === 'settled' || job.outcome === 'let go') job.outcome = 'found out';
  const wasOut = job.outcome === 'found out';
  reveal(game, job, job.who, found, 'road');
  if (job.outcome === 'found out') {
    const visit = game.state.desk.due.find((one) => one.job === job.id);
    if (visit !== undefined) Object.assign(visit, { how, mood: clamp(visit.mood + bad, -1, 1) });
    else if (wasOut) due(game, job, { about: 'failed', slot, how, day: day + trouble.day, mood: -0.8 + bad });
    return;
  }
  const lived = day + trouble.day - leftAt(job)!.day;
  // It lasted as long as you said. That is what they came to like about you.
  if (lived > job.promised || job.outcome === 'held') return;
  const patch = job.patched[slot ?? ''] !== undefined || Object.keys(job.patched).length > 0;
  failed(game, job, patch ? 'died' : 'failed', slot, how, day + trouble.day, bad);
}

/** They come back because of the car. A lie that has come out stays one, whatever else is wrong with it. */
export function failed(game: Here, job: Job, how: 'died' | 'failed' | 'still' | 'worse', slot: SlotId | null, comes: How, day: number, bad = 0): void {
  if (job.outcome !== 'found out') job.outcome = 'failed';
  game.emit({ type: 'job.failed', job: job.id, who: job.who, how });
  due(game, job, { about: how, slot, how: comes, day, mood: TUNE.feels[how][2] + bad });
}

/** Every morning somebody looks under a bonnet, compares a price, or simply drives on and is content. */
export function morning(game: Here, day: number): void {
  for (const job of game.state.jobs) {
    if (!isOut(job)) continue;
    const run = carOf(game, job);
    const out = day - leftAt(job)!.day;
    if (run === null || out < 1) continue;
    const person = who(game, job.who);
    if (job.combs !== undefined && day >= job.combs) comb(game, job, run);
    if (out > nightsUntilHeard(person)) finds(game, job, run);
    if (out === 1) {
      const asked = job.old?.how === 'gone' ? job.old.slot : null;
      const wary = job.doubt >= 1 || asked !== null;
      // Those who know cars look, and so does anybody who has a feeling about you.
      if (person.cars >= 0.3 || wary) {
        const extra = TUNE.hides.distrust * (1 - trustOf(game, job.who).word) + (wary ? 0.1 : 0);
        // Whoever wanted to see the old one knows where to look.
        const there = asked === null ? [] : sees(run, job, person, DOOR.gone.looks).filter(({ slot }) => slot === asked);
        reveal(game, job, job.who, [...new Set([...sees(run, job, person, extra), ...there])], 'look');
      }
      if (job.rest !== null && job.outcome === 'running') failed(game, job, 'still', job.claim!.slot, 'wheels', day);
    }
    if (!person.poker) overTea(game, job, run, out);
    if (out >= job.promised && job.outcome === 'running') {
      job.outcome = 'held';
      game.emit({ type: 'job.held', job: job.id, who: job.who });
    }
  }
}

/**
 * They have caught you once, and now they go through the rest of that bill: themselves if they can see
 * it, otherwise with the first who can, a friend, or somebody with a ramp and a lamp.
 */
function comb(game: Here, job: Job, run: CarRun): void {
  delete job.combs;
  const rest = job.truth.filter((one) => !one.known.includes(job.who) && (one.what === 'dear' || hidden(run, job, one) <= DOOR.combs.never));
  const person = who(game, job.who);
  const own = sees(run, job, person, DOOR.combs.extra);
  const friend = Object.keys(person.talks).find((id) => (game.content.people[id]?.cars ?? 0) >= 0.5);
  const theirs = friend === undefined ? [] : sees(run, job, who(game, friend));
  reveal(game, job, job.who, rest, rest.every((one) => own.includes(one) || theirs.includes(one)) ? 'look' : 'mechanic');
}

const nightsUntilHeard = (person: Character): number => Math.round(DOOR.tool * (1 - Math.max(ear(person), person.nose.car)));

/** It clanks in every bend, or they lift the bonnet to show it to a neighbour. */
function finds(game: Here, job: Job, run: CarRun): void {
  const tool = job.truth.find(({ what, known }) => what === 'tool' && !known.includes(job.who));
  const lies = run.car.strangers.find(({ what, whose }) => what === tool?.thing && whose !== null && isShop(game, job)(whose));
  if (tool === undefined || lies === undefined) return;
  takeOut(game, job, lies);
  reveal(game, job, job.who, [tool], 'road');
}

/** What something of yours has hit on its way about in there. */
export function struck(game: Here, job: Job): SlotId | null {
  const run = carOf(game, job);
  return run?.car.log.findLast(({ act, day }) => act === 'thing.struck' && day >= leftAt(job)!.day)?.on ?? null;
}

/**
 * "Two hundred? For what?" They tell a friend what it cost, and a friend who knows about such things
 * says what it should have, or gets up and has a look. Whoever has no friends pays, and never knows.
 */
function overTea(game: Here, job: Job, run: CarRun, out: number): void {
  const { hides: H, proof } = TUNE;
  const friends = Object.entries(who(game, job.who).talks).filter(([, days]) => out === days + 1).map(([id]) => id);
  // Whoever has a bad feeling asks until somebody knows somebody.
  const asked = job.doubt < 1 ? [] : Object.entries(who(game, job.who).talks)
    .flatMap(([id, days]) => Object.entries(game.content.people[id]?.talks ?? {}).filter(([, more]) => out === days + more + 1).map(([other]) => other));
  for (const id of new Set([...friends, ...asked])) {
    const friend = game.content.people[id];
    if (friend === undefined || id === job.who || friend.cars < 0.5) continue;
    if (friend.cars >= proof.knows) reveal(game, job, job.who, job.truth.filter(({ what }) => what === 'dear'), 'price');
    if (!game.rng('tea').chance(H.curious * job.paid / 200 + (job.doubt >= 1 ? 0.5 : 0))) continue;
    // Whoever knows what it is takes the newspaper off, and it never came out of this car.
    const wrapped = job.old?.how === 'box' ? job.truth.filter(({ slot }) => slot === job.old!.slot) : [];
    const found = [...new Set([...sees(run, job, friend), ...wrapped])];
    reveal(game, job, id, found, 'look');
    reveal(game, job, job.who, found, 'look');
  }
}

/** Somebody else has it on the ramp. They'll tell the owner, with pleasure or with a form. */
export function look(game: Here, { car, by, via, before = [] }: { car: string; by: PersonId; via: 'inspector' | 'mechanic'; before?: PersonId[] }): void {
  for (const job of game.state.jobs.filter((one) => one.car === car && isOut(one))) {
    const found = sees(carOf(game, job)!, job, who(game, by), 0.1)
      // What you have made good is nobody's news. What you kept quiet about then is.
      .filter(({ known, quiet }) => (job.outcome !== 'settled' || quiet === true) && (!known.includes(by) || !known.includes(job.who)));
    reveal(game, job, by, found, via, before);
    reveal(game, job, job.who, found, via);
  }
}

/** A wheel nut on the road, a hose that hangs down. You don't need a nose for that, and they aren't far yet. */
export function rattle(game: Here, { job: id }: { job: number }): void {
  const job = jobOf(game, id);
  reveal(game, job, job.who, job.truth.filter(({ what }) => what === 'loose'), 'road');
  const visit = game.state.desk.due.find((one) => one.job === id && one.about === 'loose');
  if (visit !== undefined) visit.day = game.state.clock.day;
}

/**
 * What they have paid for and never got. A car that runs again doesn't make that good. `waved off` is a lie
 * too, but nobody paid for it: once somebody else has mended the car there is nothing left to ask back.
 */
const BILLED: readonly Gap[] = ['patch', 'unchanged', 'used', 'needless', 'invented'];

/**
 * Whatever they had to say to you about the car, they have said it to somebody else. What it cost is
 * still between the two of you: whoever has found out a lie and hasn't stood here about it comes for that,
 * in a car that runs, and no longer talks about how it broke down.
 */
export function away(game: Here, { car, mended = false }: { car: string; mended?: boolean }): void {
  const { desk, jobs } = game.state;
  const dues = desk.due.filter((one) => one.car === car);
  desk.due = desk.due.filter((one) => one.car !== car);
  delete desk.roads[car];
  if (!mended) return;
  for (const { job: id } of dues) {
    const job = jobOf(game, id);
    const lies = job.truth.filter(({ what, known }) => BILLED.includes(what) && known.includes(job.who));
    const sentAway = jobs.some(({ back, outcome }) => back === id && outcome === 'left');
    if (job.outcome !== 'found out' || job.paid === 0 || lies.length === 0 || sentAway || who(game, job.who).poker) continue;
    comeAbout(game, job, lies, 0);
  }
}
