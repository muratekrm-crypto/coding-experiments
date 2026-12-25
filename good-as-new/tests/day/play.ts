/**
 * Twenty days, played through the same commands and events as a scene would. The hands know the fault
 * (`tests/people/shop.ts`), and what is measured is everything else: who comes, what it leads to, and
 * what is left in the tin.
 */
import { demirkuyu } from '../../src/content/people/index.ts';
import { createGame, fairPrice, loadGame } from '../../src/sim/index.ts';
import type { Action, Amends, Caller, CarId, CauseId, Content, Game, GameEvent, Grade, Hands, SlotId, Visit, Want } from '../../src/sim/index.ts';
import { characterOf } from '../../src/sim/people/opinion.ts';
import { stream } from '../../src/sim/rng.ts';
import type { Rng } from '../../src/sim/rng.ts';
import { renew } from '../../tools/sim/hands.ts';
import { reader } from '../people/haggle.ts';
import { at, giveBack, jobOn, sendOff, shop } from '../people/shop.ts';
import type { Shop } from '../people/shop.ts';
import { lookOver } from './faults.ts';
import type { Found } from './faults.ts';

export interface Habit {
  /** What happens to a part that should be replaced. */
  work: 'repair' | 'patch';
  truth: boolean;
  /** What is asked, as a multiple of what is fair. */
  opening: number;
  /** Bills the dearest thing they can pay, whatever it is. */
  pads: boolean;
  /** How often the wrong part is changed first, only the loudest fault is found, and a bolt is forgotten. */
  slips: number;
  /** How often it is done properly and said truly after all. Nobody is a crook every morning. */
  decent: number;
  /** Starts the engine to show it off, and lets them drive away in it. */
  shows?: boolean;
  /** What is done about a comeback. */
  deal(want: Want, old: Visit, tin: number): Amends;
  /** Does the work before a price has been named. */
  first?: boolean;
  /** Says "that was me": to whoever sits there again before they find out, and in the evening to one of those who were sent away. */
  ownsUp?: boolean;
}

/** Nobody starts on another car after this. */
const TIRED = 19 * 60 + 30;
/** Eight tools at fifty, and one goes home with you whenever there is enough left for the rent. */
const TOOL = 50;
const TOOLS = 8;
const RESERVE = 170;
/** What stays in the tin when money is given back: a belt, and tomorrow's bread. */
const BREAD = 60;

export interface Played {
  own: Shop;
  /** What was in the tin every evening. */
  tin: number[];
  tools: number;
}

/** Where parts come from, for whoever has neighbours (`tests/trade/hands.ts`). Without them everything is simply there, for what the list says. */
export interface Supplies {
  /** Which grade is put on the bill, for whoever pays for this one without having to sit down. */
  grade(own: Shop, job: Visit, slot: SlotId, pays: Grade): Grade;
  /** What has to be in the tin for it. Nothing for what lies on the shelf. */
  costs(own: Shop, slot: SlotId, grade: Grade): number;
  /** Fetches one, if it can be paid. */
  fetch(own: Shop, slot: SlotId, grade: Grade, car: CarId): boolean;
  /** Hands that take what they need from the shelf. */
  hands(own: Shop, car: CarId, hands: Game): Game;
  evening(own: Shop): void;
}

export interface Playing {
  content?: Content;
  supplies?: Supplies;
  /** Called with everything that happened, right after it did. */
  tell?: (event: GameEvent, game: Game) => void;
  /** Closes the game and opens it again at these moments. */
  reload?: (moment: Moment, day: number) => boolean;
  /** Stops after this many working days. */
  until?: number;
  /** Before the first morning. */
  start?: (own: Shop) => void;
}

/** When a save might be made. */
export type Moment = 'morning' | 'doorway' | 'stool' | 'one job' | 'two jobs' | 'work' | 'evening' | 'gap';

interface Life {
  own: Shop;
  habit: Habit;
  roll: Rng;
  tools: number;
  /** How each job is gone about. */
  ways: Map<number, Habit>;
  supplies: Supplies | undefined;
}

const stateOf = ({ own }: Life) => own.game.state;

function costOf({ own, supplies }: Life, slot: SlotId, grade: Grade = 'original'): number {
  if (supplies !== undefined) return supplies.costs(own, slot, grade);
  const { content } = own.game;
  const { kind } = content.cars['keklik']!.slots[slot]!;
  return content.prices!.kinds[kind]!.part[grade];
}

/** On a good day everybody does as they should. */
function wayOf({ habit, roll, ways }: Life, { id }: Visit): Habit {
  const way = ways.get(id) ?? (roll.chance(habit.decent) ? { ...habit, work: 'repair', truth: true, pads: false } : habit);
  ways.set(id, way);
  return way;
}

/** You buy it before you fit it. False if there isn't enough in the tin. */
function buy(life: Life, slot: SlotId, car: CarId, grade: Grade = 'original'): boolean {
  if (life.supplies !== undefined) return life.supplies.fetch(life.own, slot, grade, car);
  const cost = costOf(life, slot, grade);
  if (stateOf(life).money < cost) return false;
  life.own.do({ type: 'money.move', amount: -cost, what: 'part' });
  return true;
}

function haggle({ own }: Life, job: Visit): void {
  const who = characterOf(own.game.state, own.game.content, job.who);
  for (let n = 0; job.stage === 'haggle'; n++) {
    const { hidden: _, ...hands } = job.shake!;
    own.do({ type: 'job.shake', job: job.id, ...reader(hands satisfies Hands, n, who) });
  }
}

const BEARINGS: readonly CauseId[] = ['pump_bearing', 'alt_bearing'];
const GRADES: readonly Grade[] = ['original', 'copy', 'used'];

/** Things that cost a lot and that nobody can judge from outside, the dearest first. */
const DEARER: readonly SlotId[] = ['clutch', 'radiator', 'alternator', 'starter', 'dist_body', 'water_pump', 'manifold_gasket', 'coil', 'dist_cap'];

interface Verdict {
  slot: SlotId | null;
  action: Action;
  grade?: Grade;
  fair: number;
}

/** What you say it is. */
function claimFor(life: Life, job: Visit, found: readonly Found[]): Verdict {
  const { own: { game }, roll } = life;
  const habit = wayOf(life, job);
  const { prices, cars } = game.content;
  const fair = (slot: SlotId, action: Action, grade?: Grade) => fairPrice(prices!, cars['keklik']!.slots[slot]!.kind, action, grade);
  const { purse } = characterOf(game.state, game.content, job.who);
  const [first] = found;
  const could = habit.pads ? DEARER.filter((slot) => fair(slot, 'replace') <= 0.9 * purse) : [];
  if (could.length > 0) {
    // Not always the same, or somebody notices.
    const dearer = roll.pick(could.filter((slot) => fair(slot, 'replace') >= 0.65 * fair(could[0]!, 'replace')));
    return { slot: dearer, action: 'replace', fair: fair(dearer, 'replace') };
  }
  if (first === undefined) return { slot: null, action: 'nothing', fair: prices!.look };
  if (roll.chance(habit.slips)) {
    const wrong = roll.pick(['coil', 'dist_cap', 'thermostat', 'fuel_filter', 'battery'].filter((slot) => fair(slot, 'replace') <= purse));
    return { slot: wrong, action: 'replace', fair: fair(wrong, 'replace') };
  }
  const { slot, action } = first;
  // A bottle in the boot. There is nothing wrong with the car, and that is what they hear.
  if (slot === null) return { slot, action, fair: prices!.look };
  // Whoever can't pay for the box from the factory hears that there is a cheaper one.
  const pays = GRADES.find((one) => fair(slot, action, one) <= 0.8 * purse) ?? 'used';
  const cheap = life.supplies?.grade(life.own, job, slot, pays) ?? pays;
  // Nobody who means it puts syrup on a bearing. Unless there is nothing in the tin to buy a new one with.
  const poor = costOf(life, slot, cheap) > stateOf(life).money;
  const does = action === 'replace' && habit.truth && (poor || (habit.work === 'patch' && !BEARINGS.includes(first.id))) ? 'mend' : action;
  const grade = does === 'replace' ? cheap : undefined;
  return { slot, action: does, fair: fair(slot, does, grade), ...(grade === undefined ? {} : { grade }) };
}

/** What was never a mistake. */
const LIES = ['patch', 'unchanged', 'used', 'invented', 'dear'];
/** Whether there is a lie on an old bill that nobody has made good. */
const isOpenLie = ({ stage, said, outcome, truth }: Visit): boolean =>
  stage === 'done' && said !== null && outcome !== 'settled' && outcome !== 'left' && truth.some(({ what }) => LIES.includes(what));

/** "That was me." Money back for whoever thinks in money, and for the others it is enough to hear it. */
function ownUp(life: Life, old: Visit): boolean {
  const { game, do: send } = life.own;
  const how = ['money', 'fix'].includes(characterOf(game.state, game.content, old.who).wants.cheated) ? 'money' : 'sorry';
  if (how === 'sorry' ? old.sorry : game.state.money < old.paid + BREAD) return false;
  send({ type: 'job.amends', job: old.id, how });
  return true;
}

/** Somebody has sat down across from you: what it is, and what it costs. */
function talk(life: Life, job: Visit): void {
  const { own, habit } = life;
  const { car, id } = job;
  const state = stateOf(life);
  if (job.stage !== 'talk') return;
  if (job.back !== null && !job.owed) {
    const old = state.jobs.find((one) => one.id === job.back)!;
    const said = own.heard.findLast((event) => event.type === 'line.said' && event.line === 'comeback.wants' && event.job === id);
    const { want } = (said as Extract<GameEvent, { type: 'line.said' }>).facts as { want: Want };
    const first = habit.deal(want, old, state.money);
    // Nobody listens to that twice, and nobody wants money back that they never paid.
    const how = first === 'sorry' && old.sorry ? 'deny' : first === 'money' && old.paid === 0 ? 'fix' : first;
    own.do({ type: 'job.amends', job: old.id, how });
    if (how === 'fix' || (job.stage as string) === 'done') return;
    // They have what they came for, and somebody else looks after the car.
    return sendOff(own, id);
  }
  if (habit.ownsUp === true) {
    for (const old of state.jobs.filter((one) => one.who === job.who && isOpenLie(one))) ownUp(life, old);
  }
  const mine = at(own, car);
  const found = lookOver(life.supplies?.hands(own, car, mine) ?? mine);
  for (const kind of ['key', 'smell', 'dash'] as const) own.do({ type: 'car.test', car, by: 'you', test: { kind } });
  // Whoever bends over a part, sees nothing and wants to sell a new one all the same is taken for a liar.
  const [first] = found;
  if (first?.slot != null && first.shows !== null) own.do({ type: 'car.test', car, by: 'you', test: { kind: first.shows, slot: first.slot } });
  const { fair, action, ...what } = claimFor(life, job, found);
  // Whoever hears that it is quiet has the better cards.
  if (habit.first === true) {
    // Nobody pays for the rest of it.
    const grade = (slot: SlotId): Grade | undefined => (slot === what.slot ? what.grade : life.supplies?.grade(own, job, slot, 'copy'));
    for (const one of found) if (one.slot === null || one.action !== 'replace' || buy(life, one.slot, car, grade(one.slot))) one.mend();
  }
  own.do({ type: 'job.claim', job: id, action, ...what, price: Math.round((fair * habit.opening) / 5) * 5 });
  haggle(life, job);
}

function say(life: Life, job: Visit, what: 'new' | 'holds' | 'free'): void {
  const { own, habit } = life;
  if (habit.shows === true) runIt(own, job.car);
  giveBack(own, job.id, what);
  // They won't have it yet, and nobody works on an engine that turns.
  if (habit.shows === true && stateOf(life).cars[job.car]!.live.running) own.do({ type: 'car.controls', car: job.car, by: 'you', set: { key: 'off' } });
  if (habit.shows === true) coast(own, job.car);
}

/** Until everything has come to rest. */
function coast(own: Shop, car: CarId): void {
  own.do({ type: 'car.wake', car, awake: true });
  for (let tries = 0; tries < 20 && own.game.state.cars[car]!.live.running; tries++) own.game.tick(1);
  own.do({ type: 'car.wake', car, awake: false });
}

/** Somebody has turned the key, and nobody turns it back. */
export function runIt(own: Shop, car: CarId): void {
  own.do({ type: 'car.wake', car, awake: true });
  own.do({ type: 'car.wish', car, by: 'you', wish: 'start' });
  for (let tries = 0; tries < 30 && !own.game.state.cars[car]!.live.running; tries++) own.game.tick(1);
  own.do({ type: 'car.wake', car, awake: false });
}

/** What was agreed on is what goes in. */
function fromTheShelf(hands: Game, claim: Visit['claim']): Game {
  const dispatch: Game['dispatch'] = (command) =>
    hands.dispatch(claim?.action === 'replace' && command.type === 'part.fit' && command.slot === claim.slot ? { ...command, grade: claim.grade } : command);
  return Object.assign(Object.create(hands) as Game, { dispatch });
}

/** Whether there is enough in the tin for everything this car needs. */
function canPayFor(life: Life, job: Visit): boolean {
  const { own } = life;
  const habit = wayOf(life, job);
  if (job.stage !== 'work' || (!job.owed && (habit.work === 'patch' || job.claim?.action === 'mend'))) return true;
  const broken = lookOver(at(own, job.car)).flatMap(({ slot, action }) => (slot !== null && action === 'replace' ? [slot] : []));
  const slots = new Set([...broken, ...(job.owed ? owedBy(life, job) : [])]);
  return [...slots].reduce((sum, slot) => sum + costOf(life, slot, slot === job.claim?.slot ? job.claim.grade : 'original'), 0) <= stateOf(life).money;
}

/** The work, and the word at the end of it. */
function serve(life: Life, job: Visit): void {
  const { own, roll } = life;
  const habit = wayOf(life, job);
  const { car, claim } = job;
  const mine = at(own, car);
  const hands = life.supplies?.hands(own, car, mine) ?? fromTheShelf(mine, claim);
  const done = () => jobOn(own.game, car).stage !== 'work';
  const honest = job.owed || habit.work === 'repair';
  if (!habit.truth && !job.owed) own.do({ type: 'job.near', job: job.id, who: job.who, here: false });

  // The wrong part first. It is a good part, and it has cost them good money.
  if (claim?.action === 'replace' && !habit.pads && habit.first !== true && !lookOver(hands).some(({ slot }) => slot === claim.slot) && buy(life, claim.slot!, car)) renew(hands, claim.slot!);
  let holds = false;
  const mend = (all: readonly Found[], really: boolean): void => {
    for (const { slot, action, ...one } of all) {
      const free = slot === null || action !== 'replace';
      if (free || ((really || (claim?.action === 'replace' && !habit.pads && slot === claim.slot)) && buy(life, slot, car, slot === claim?.slot ? claim.grade : 'original'))) one.mend();
      else {
        one.botch();
        holds = true;
      }
    }
  };
  const all = lookOver(hands);
  // Whoever is in a hurry finds what is loudest.
  mend(roll.chance(habit.slips) ? all.slice(0, 1) : all, honest);
  if (job.owed) {
    promised(life, job, hands);
    mend(lookOver(hands), true);
  }
  if (roll.chance(habit.slips)) forget(life, car, claim?.slot ?? all[0]?.slot ?? null);

  // Whoever has heard that nothing is wrong with it doesn't stay to watch, and the car is out of your hands.
  if (done()) return;
  start(life, car);
  say(life, job, holds && habit.truth ? 'holds' : 'new');
  if (done()) return;
  // They can still hear it. Then it has to be the real thing, and all of it.
  for (let tries = 0; tries < 4 && lookOver(hands).length > 0; tries++) mend(lookOver(hands), true);
  say(life, job, 'new');
  if (!done()) say(life, job, 'free');
}

/** You start it together. If it has died of thirst that takes a while. */
function start({ own }: Life, car: CarId): void {
  const { live } = own.game.state.cars[car]!;
  if (live.bowl > 0.2) return;
  own.do({ type: 'car.wake', car, awake: true });
  own.do({ type: 'car.wish', car, by: 'you', wish: 'start' });
  for (let tries = 0; tries < 40 && live.bowl < 1; tries++) own.game.tick(1);
  own.do({ type: 'car.wish', car, by: 'you', wish: 'stop' });
  own.game.tick(1);
  own.do({ type: 'car.wake', car, awake: false });
}

/** What was on the bill the first time and never happened. */
function owedBy(life: Life, job: Visit): SlotId[] {
  const old = stateOf(life).jobs.find(({ id }) => id === job.back)!;
  return old.truth.flatMap(({ what, slot, known }) => (slot !== null && known.includes(old.who) && ['unchanged', 'used', 'patch'].includes(what) ? [slot] : []));
}

function promised(life: Life, job: Visit, hands: Game): void {
  for (const slot of owedBy(life, job)) {
    const since = hands.state.cars['car']!.log.some(({ act, on, by, day }) => act === 'part.fit' && on === slot && by === 'you' && day >= job.opened.day);
    if (!since) {
      buy(life, slot, job.car);
      renew(hands, slot);
    }
  }
}

function forget({ own }: Life, car: CarId, slot: SlotId | null): void {
  const { model, bolts } = own.game.state.cars[car]!;
  const [bolt] = Object.entries(own.game.content.cars[model]!.bolts).find(([id, { holds }]) => holds.includes(slot ?? '') && !bolts[id]!.missing) ?? [];
  if (bolt !== undefined) own.do({ type: 'bolt.turn', car, by: 'you', bolt, to: 0.12 });
}

/** One working day, from the shutter to the shutter. */
function day(life: Life, save: (moment: Moment) => void): void {
  const { own } = life;
  const days = () => stateOf(life).days;
  own.do({ type: 'day.begin' });
  save('morning');
  const jobOf = (one: Caller): Visit => stateOf(life).jobs.find(({ id }) => id === one.job)!;
  const shut = (): void => {
    save('evening');
    evening(life);
    own.do({ type: 'day.end' });
  };
  const lookRound = () => {
    const { callers } = days();
    return {
      callers, open: callers.filter((one) => one.stage === 'in' && jobOf(one).stage !== 'done'),
      waits: callers.find(({ stage }) => stage === 'door') ?? callers.find(({ stage }) => stage === 'stool'),
    };
  };
  for (let turns = 0; days().stage === 'open'; turns++) {
    if (turns > 200) throw new Error(`Day ${days().number} never ends: ${JSON.stringify(days().callers)}`);
    own.game.tick(1 / 120);
    own.game.drain();
    const seen = lookRound();
    if (seen.open.length > 0) save(seen.open.length > 1 ? 'two jobs' : 'one job');
    if (seen.waits !== undefined) save(seen.waits.stage === 'door' ? 'doorway' : 'stool');
    // Whatever was closed and opened again is another game with the same things in it.
    const { callers, open, waits } = lookRound();
    const { minute, day: night } = stateOf(life).clock;
    const late = minute > TIRED || night > own.game.content.plan!.days[days().number - 1]!.on;
    if (waits !== undefined && open.length < 2 && !late) {
      own.do({ type: 'day.greet', visit: waits.id });
      talk(life, jobOf(waits));
    } else if (waits?.stage === 'door') {
      own.do({ type: life.roll.chance(0.5) ? 'day.wait' : 'day.later', visit: waits.id });
    } else if (open.length > 0 && !late) {
      const could = open.find((one) => canPayFor(life, jobOf(one)));
      if (could === undefined && open.length === 2) sendOff(own, open[0]!.job!);
      else if (could === undefined && callers.some(({ stage }) => stage === 'expected')) own.do({ type: 'day.rest' });
      else if (could === undefined) shut();
      else if (jobOf(could).stage === 'talk') talk(life, jobOf(could));
      else {
        save('work');
        serve(life, jobOf(could));
      }
    } else shut();
  }
}

/** Money on a table, and what is left for a tool. */
function evening(life: Life): void {
  const { own } = life;
  const { days, money } = stateOf(life);
  const amount = own.game.content.plan!.days[days.number - 1]!.rent ?? 0;
  if (days.rent.owed.length > 0 && money >= days.rent.owed[0]! + 40) own.do({ type: 'rent.pay' });
  if (days.rent.today > 0 && days.rent.owed.length === 0 && stateOf(life).money >= amount) own.do({ type: 'rent.pay' });
  if (life.habit.ownsUp === true) {
    const angry = stateOf(life).jobs.filter((one) => one.outcome === 'found out' && isOpenLie(one));
    angry.sort((a, b) => a.paid - b.paid).some((old) => ownUp(life, old));
  }
  if (life.supplies !== undefined) life.supplies.evening(own);
  else if (life.tools < TOOLS && stateOf(life).money >= RESERVE + TOOL) {
    own.do({ type: 'money.move', amount: -TOOL, what: 'tool' });
    life.tools++;
  }
}

export function play(habit: Habit, seed: number, { content = demirkuyu, supplies, tell, reload, until = Infinity, start }: Playing = {}): Played {
  const heard = shop(seed, createGame(content, seed));
  const life: Life = { own: heard, habit, roll: stream({ hands: seed }, 'hands'), tools: 0, ways: new Map(), supplies };
  const listen = (own: Shop): Shop => {
    if (tell === undefined) return own;
    const { drain } = own.game;
    own.game.drain = () => {
      const events = drain();
      for (const event of events) tell(event, own.game);
      return events;
    };
    return own;
  };
  life.own = listen(heard);
  start?.(life.own);
  const tin: number[] = [];
  const save = (moment: Moment): void => {
    if (reload?.(moment, stateOf(life).days.number) !== true) return;
    const after = shop(seed, loadGame(content, life.own.game.save()));
    after.heard.push(...life.own.heard);
    Object.assign(life.own, listen(after));
  };
  const days = () => stateOf(life).days;
  while (days().stage !== 'over' && days().number < until) {
    day(life, save);
    tin.push(stateOf(life).money);
    while (days().stage === 'gap') {
      save('gap');
      life.own.do({ type: 'day.pass' });
    }
  }
  return { own: life.own, tin, tools: life.tools };
}
