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
import type { PersonId, Want } from '../people/types.ts';
import { carOf, jobOf, kindOf, pay, said, trustOf, who } from './inside.ts';
import type { Amends, Here } from './inside.ts';
import { sees } from './truth.ts';
import type { Due, Finding, Gap, Job, Via } from './types.ts';

/** From the worst to the least: what they talk about first. */
const WORST: readonly Gap[] = ['danger', 'patch', 'unchanged', 'used', 'needless', 'invented', 'loose', 'dear'];

const isOut = ({ stage, outcome, said: words }: Job): boolean => stage === 'done' && words !== null && outcome !== 'left';

/** Somebody finds out. If it was their car, they'll be back. */
export function reveal(game: Here, job: Job, id: PersonId, findings: readonly Finding[], via: Via, before: PersonId[] = []): void {
  const owner = id === job.who;
  const { winks, poker } = who(game, id);
  // Whoever only wants it quiet isn't surprised that it was done with tape. Being charged for nothing is another matter.
  const news = findings.filter(({ known, what }) => !known.includes(id) && !(owner && winks && (what === 'patch' || what === 'used')));
  if (news.length === 0) return;
  for (const finding of news) finding.known.push(id);
  const what = news.map((one) => one.what).sort((a, b) => WORST.indexOf(a) - WORST.indexOf(b));
  game.emit({ type: 'truth.out', job: job.id, who: id, owner: job.who, what, via, before });
  if (!owner || via === 'told') return;
  job.outcome = 'found out';
  // A lady in pearls says how interesting, and never mentions it again.
  if (poker || what[0] === 'dear') return;
  comeAbout(game, job, news, via === 'seen' ? 0 : 1);
}

/** They will stand there about the worst of it. */
function comeAbout(game: Here, job: Job, findings: readonly Finding[], days: number): void {
  const { what: about, slot } = findings.reduce((a, b) => (WORST.indexOf(b.what) < WORST.indexOf(a.what) ? b : a));
  due(game, job, { about, slot, how: 'wheels', day: game.state.clock.day + days, mood: TUNE.feels[about][2] });
}

const LIED: readonly Gap[] = WORST.filter((what) => what !== 'loose');
const isLie = ({ truth }: Job, id: PersonId): boolean => truth.some(({ what, known }) => LIED.includes(what) && known.includes(id));

/** What it takes to make good. To be told that you are sorry is enough for some, but not twice. */
function wantOf(game: Here, job: Job): Want {
  const { cheated, failed: honest } = who(game, job.who).wants;
  if (!isLie(job, job.who)) return honest;
  const before = game.state.jobs.some((one) => one !== job && one.who === job.who && one.sorry && isLie(one, job.who));
  return before && cheated !== 'fix' ? 'money' : cheated;
}

/** Puts them in the diary. Whoever is coming anyway comes for the worse of the two. */
function due(game: Here, job: Job, { about, slot, how, day, mood, asked = false }: Pick<Due, 'about' | 'slot' | 'how' | 'day' | 'mood'> & { asked?: boolean }): void {
  const { desk } = game.state;
  const same = desk.due.find((one) => one.car === job.car && one.who === job.who);
  if (same !== undefined && same.mood <= mood) return;
  const material = slot === null ? undefined : job.patched[slot];
  const run = carOf(game, job);
  const kind = run === null ? null : kindOf(run, slot);
  const bolt = job.truth.find((one) => one.what === 'loose' && one.slot === slot)?.bolt;
  const visit: Due = {
    job: job.id, car: job.car, who: job.who, day, how, mood: clamp(mood - 0.25 * who(game, job.who).drama, -1, 1), about, slot, asked,
    holds: material !== undefined ? { what: 'patch', id: material } : about === 'loose' && bolt !== undefined ? { what: 'bolt', id: bolt }
      : kind !== null && how !== 'wheels' ? { what: 'part', id: kind } : null,
    wants: asked ? 'fix' : wantOf(game, job),
  };
  desk.due = desk.due.filter((one) => one !== same);
  desk.due.push(visit);
  game.emit({ type: 'comeback.due', ...visit });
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
  const slots = new Set([...Object.keys(job.patched), ...(job.claim?.slot == null ? [] : [job.claim.slot])]);
  if ('slot' in what && slots.has(what.slot)) return what.slot;
  const about = TOGETHER[what.type];
  if (about === undefined) return undefined;
  const run = carOf(game, job)!;
  const touched = [...slots].find((slot) => about.kinds.includes(kindOf(run, slot)!));
  if (touched !== undefined) return touched;
  return job.signs[0] !== undefined && about.signs.includes(job.signs[0].what) ? job.claim?.slot ?? null : undefined;
}

/** What the road has done to a car, and whose fault its owner thinks it is. */
export function road(game: Here, { car, troubles }: Extract<CarEvent, { type: 'car.aged' }>): void {
  const { state: { desk, jobs, clock: { day } } } = game;
  if (troubles.length > 0) desk.roads[car] = [...(desk.roads[car] ?? []), ...troubles.map((one) => ({ ...one, day: day + one.day }))].slice(-20);
  const out = jobs.filter((job) => job.car === car && isOut(job) && (['running', 'held', 'found out'].includes(job.outcome) || isStillIn(game, job)));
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
  job.outcome === 'settled' && job.sorry && Object.keys(job.patched).some((slot) => carOf(game, job)!.car.parts[slot]!.patch !== null);

function wentWrong(game: Here, job: Job, trouble: Trouble, slot: SlotId | null): void {
  const { day } = game.state.clock;
  const run = carOf(game, job)!;
  const person = who(game, job.who);
  const how = HOW[trouble.then];
  const bad = how === 'towed' ? -0.4 : how === 'pushed' ? -0.2 : 0;
  // With the bonnet up at the roadside you see what you never looked for, and what broke is in your hand.
  const eyes = sees(run, job, person, TUNE.hides.roadside);
  const found = job.truth.filter((one) => one.what !== 'dear' && (one.slot === slot || eyes.includes(one)));
  if (job.outcome === 'settled') job.outcome = 'found out';
  const wasOut = job.outcome === 'found out';
  reveal(game, job, job.who, found, 'road');
  if (job.outcome === 'found out') {
    const visit = game.state.desk.due.find((one) => one.job === job.id);
    if (visit !== undefined) Object.assign(visit, { how, mood: clamp(visit.mood + bad, -1, 1) });
    else if (wasOut) due(game, job, { about: 'failed', slot, how, day: day + trouble.day, mood: -0.8 + bad });
    return;
  }
  const lived = day + trouble.day - job.said!.day;
  // It lasted as long as you said. That is what they came to like about you.
  if (lived > job.promised || job.outcome === 'held') return;
  const patch = job.patched[slot ?? ''] !== undefined || Object.keys(job.patched).length > 0;
  failed(game, job, patch ? 'died' : 'failed', slot, how, day + trouble.day, bad);
}

function failed(game: Here, job: Job, how: 'died' | 'failed' | 'still', slot: SlotId | null, comes: How, day: number, bad = 0): void {
  job.outcome = 'failed';
  game.emit({ type: 'job.failed', job: job.id, who: job.who, how });
  due(game, job, { about: how, slot, how: comes, day, mood: TUNE.feels[how][2] + bad });
}

/** Every morning somebody looks under a bonnet, compares a price, or simply drives on and is content. */
export function morning(game: Here, day: number): void {
  for (const job of game.state.jobs) {
    if (!isOut(job)) continue;
    const run = carOf(game, job);
    const out = day - job.said!.day;
    if (run === null || out < 1) continue;
    const person = who(game, job.who);
    if (out === 1) {
      // Those who know cars look, and so does anybody who has a feeling about you.
      if (person.cars >= 0.3 || job.doubt >= 1) {
        const extra = TUNE.hides.distrust * (1 - trustOf(game, job.who).word) + (job.doubt >= 1 ? 0.1 : 0);
        reveal(game, job, job.who, sees(run, job, person, extra), 'look');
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
    const found = sees(run, job, friend);
    reveal(game, job, id, found, 'look');
    reveal(game, job, job.who, found, 'look');
  }
}

/** Somebody else has it on the ramp. They'll tell the owner, with pleasure or with a form. */
export function look(game: Here, { car, by, via, before = [] }: { car: string; by: PersonId; via: 'inspector' | 'mechanic'; before?: PersonId[] }): void {
  for (const job of game.state.jobs.filter((one) => one.car === car && isOut(one) && one.outcome !== 'settled')) {
    const found = sees(carOf(game, job)!, job, who(game, by), 0.1).filter(({ known }) => !known.includes(by) || !known.includes(job.who));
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

/** What they have paid for and never got. A car that runs again doesn't make that good. */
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

const before = (game: Here, old: Job, slot: SlotId | null, how: How) => ({
  part: kindOf(carOf(game, old)!, slot), price: old.paid, days: Math.max(1, game.state.clock.day - old.said!.day), how,
});

/** They have come about something else, and there is still last time's bill. False if there was nothing wrong with it. */
export function grumble(game: Here, job: Job, old: Job): boolean {
  if (who(game, job.who).poker || !old.truth.some(({ what, known }) => what === 'dear' && known.includes(job.who))) return false;
  const { slot, fair } = old.claim!;
  said(game, job.who, 'comeback.overpriced', { ...before(game, old, slot, 'wheels'), fair }, job.id);
  return true;
}

/** What they say when they stand there again. */
export function complain(game: Here, job: Job, visit: Due): void {
  const old = jobOf(game, visit.job);
  const { about, slot, how } = visit;
  const facts = before(game, old, slot, how);
  const material = slot === null ? null : old.patched[slot] ?? null;
  const say = <L extends Parameters<typeof said>[2]>(line: L, facts: Parameters<typeof said<L>>[3]) => said(game, job.who, line, facts, job.id);
  switch (about) {
    case 'patch': say('comeback.patch_sold_as_new', { ...facts, material }); break;
    case 'unchanged': say('comeback.part_not_changed', facts); break;
    case 'needless': say('comeback.part_not_needed', facts); break;
    case 'used': say('comeback.used_sold_as_new', { ...facts, grade: old.truth.find(({ what }) => what === 'used')?.grade ?? 'used' }); break;
    case 'danger': say('comeback.danger_kept_quiet', facts); break;
    case 'loose': say('comeback.left_loose', facts); break;
    case 'invented': say('comeback.made_up', facts); break;
    case 'died': say('comeback.patch_died_early', { ...facts, material, promised: old.promised }); break;
    case 'failed': say('comeback.repair_failed', facts); break;
    case 'still': say('comeback.still_there', { ...facts, what: old.rest ?? old.signs[0]?.what ?? 'noise' }); break;
  }
  say('comeback.wants', { want: visit.wants });
}

export function owe({ content }: Here, visit: Job): void {
  const claim = { slot: null, part: null, action: 'nothing', grade: 'original', price: 0, fair: content.prices.look } as const;
  Object.assign(visit, { claim, price: 0, stage: 'work', owed: true, stayed: visit.near.includes(visit.who) });
}

/** Whoever wants nothing from you would like to hear that you are sorry. */
const same = (want: Want, how: Amends): boolean => want === how || (want === 'heart' && how === 'sorry');

/** Making good. It is always possible, whether they stand in front of you or haven't noticed yet. */
export function amends(game: Here, { job: id, how }: { job: number; how: Amends }): void {
  const job = jobOf(game, id);
  if (!isOut(job) || job.outcome === 'settled') throw new Error(`There is nothing to make good about job ${id}`);
  const visit = game.state.jobs.find((one) => one.back === id && one.stage !== 'done');
  if (how === 'deny' || how === 'charge') {
    if (job.outcome === 'running' || job.outcome === 'held') throw new Error('Nobody has said anything');
    said(game, job.who, 'amends.refuses', { how }, id);
    game.emit({ type: 'job.denied', job: id, who: job.who, how });
    if (how === 'deny' && visit !== undefined) {
      Object.assign(visit, { stage: 'done', outcome: 'left', near: [] });
      game.emit({ type: 'job.left', job: visit.id, who: visit.who });
    }
    return;
  }
  const secret = job.truth.filter(({ known }) => !known.includes(job.who));
  if (secret.length > 0 && (job.outcome === 'running' || job.outcome === 'held')) {
    said(game, job.who, 'amends.surprised', { how }, id);
    reveal(game, job, job.who, secret, 'told');
  }
  if (how === 'fix') {
    if (visit === undefined) return due(game, job, { about: 'still', slot: job.claim!.slot, how: 'wheels', day: game.state.clock.day, mood: 0, asked: true });
    // No new claim and no price: put it right, whatever it is. It is settled when they have it back.
    return owe(game, visit);
  }
  // Whoever only asked too much gives back what was too much.
  const only = job.truth.length > 0 && job.truth.every(({ what }) => what === 'dear');
  if (how === 'money') pay(game, -(only ? Math.max(0, job.paid - job.claim!.fair) : job.paid), 'back');
  if (how === 'sorry') {
    if (job.sorry) throw new Error('They have heard that you are sorry');
    const want = wantOf(game, job);
    job.sorry = true;
    if (isLie(job, job.who) && !same(want, how)) {
      job.outcome = 'found out';
      said(game, job.who, 'amends.not_enough', { want }, id);
      game.emit({ type: 'job.sorry', job: id, who: job.who });
      if (visit === undefined && !who(game, job.who).poker) comeAbout(game, job, job.truth.filter(({ known }) => known.includes(job.who)), 1);
      return;
    }
  }
  settle(game, job, how);
}

/** It is made good now, and they will say so. */
export function settle(game: Here, job: Job, how: 'fix' | 'money' | 'sorry'): void {
  if (job.outcome === 'settled') return;
  const lied = isLie(job, job.who);
  const wanted = wantOf(game, job);
  const matched = same(wanted, how);
  job.outcome = 'settled';
  game.state.desk.due = game.state.desk.due.filter((one) => one.job !== job.id);
  said(game, job.who, 'amends.accepts', { how, wanted, matched }, job.id);
  game.emit({ type: 'job.settled', job: job.id, who: job.who, how, matched, lied });
}
