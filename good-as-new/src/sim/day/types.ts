/**
 * The calendar as it is written down (`Plan`, `Town`, from `src/content`), and what has become of it
 * (`Days`, saved). A working day is one of twenty; `clock.day` goes on counting nights. Minutes are
 * minutes since midnight, money is in lira.
 */
import type { Mishap, Reaction } from '../car/age.ts';
import type { CarContent, CarId, CauseId, ModelId, SlotId, Weather, KindId } from '../car/types.ts';
import type { ClockState } from '../clock.ts';
import type { Base, Inside } from '../game.ts';
import type { JobCommand, JobEvent, JobState } from '../job/inside.ts';
import type { Prices } from '../job/types.ts';
import type { CarCommand, CarEvent, CarsState } from '../car/module.ts';
import type { ClockCommand, ClockEvent } from '../clock.ts';
import type { How } from '../people/lines.ts';
import type { PeopleCommand, PeopleEvent } from '../people/module.ts';
import type { Sign } from '../people/notice.ts';
import type { Signs } from '../people/opinion.ts';
import type { PeopleContent, PeopleState, PersonId } from '../people/types.ts';

export type PartOfDay = 'morning' | 'noon' | 'afternoon' | 'evening';

/** What the sky looks like. The rules only know its numbers. */
export type Look = 'sun' | 'grey' | 'rain' | 'fog' | 'snow';

export type Sky = Weather & { look: Look };

export interface PlannedVisit {
  id: string;
  /** Null: somebody nobody here knows. */
  who: PersonId | null;
  car: CarId | null;
  at: PartOfDay;
  /** What is wrong with it. Some of these nobody can build yet: see `instead`. Empty: nothing at all. */
  causes: readonly CauseId[];
  /** Days they have been driving about with it. */
  since: number;
  /** And what has only just happened, on the way to you. */
  just?: readonly CauseId[];
  /** What nobody could have found this morning: it breaks a street away from your door, in the weather of that hour. */
  corner?: readonly CauseId[];
  /** If it isn't left to the road. */
  how?: Comes;
  /** On this day and no other. Everybody else may well come a day later than they meant to. */
  sure?: true;
  /** `ill`: only if something you or the road did to the car gives them a reason. `calm`: only if nobody else has a story today. */
  only?: 'ill' | 'calm';
  /** To the minute, for whoever has looked at the clock. */
  clock?: number;
}

export interface PlannedDay {
  /** Which morning, counted in nights from the first. */
  on: number;
  visits: readonly PlannedVisit[];
  /** How many can come at most. */
  room: number;
  /** Names for whoever builds the scenes. They mean nothing to the rules. */
  scenes: readonly string[];
  /** Has a table at the end of the street, and everybody you have worked for stands in the queue. */
  inspector?: PersonId;
  /** What has to be on the table this evening. */
  rent?: number;
}

export interface Plan {
  /** The first morning, a Monday. */
  begins: { day: number; month: number };
  /** What is in the tin on that morning. */
  tin: number;
  /** What Sabri asks for the shop on the last evening. */
  price: number;
  days: readonly PlannedDay[];
  /** One for each night, from the first day on. */
  sky: readonly Sky[];
  /** What to break instead of what nobody can build yet, the best first. */
  instead: Readonly<Record<CauseId, readonly CauseId[]>>;
  /** What is wrong with the cars of people nobody knows. */
  passing: readonly CauseId[];
  /** Comes on one of these working days, whichever it turns out to be, and only once. */
  once?: readonly { visit: PlannedVisit; days: readonly [first: number, last: number] }[];
  /** Across the street. Whoever doesn't come to you goes to him. */
  rival: PersonId;
  /** What Doktor Cengiz doesn't want to do himself: which part is changed, what makes it due, and what he lets them pay you. */
  errand: { cause: CauseId; slot: SlotId; price: number };
}

/** A car that belongs here. There is one of each, and it remembers everything. */
export interface TownCar {
  model: ModelId;
  owner: PersonId;
  /** Who sits at the wheel, if it isn't the owner. */
  driver?: PersonId;
  colour: string;
  plate: string;
  odo: number;
  /** What the years have done to it before anybody brings it to you. */
  worn?: CauseId;
  /** What its owner has put on it, by the names in the model (`wear:`). Only to be seen. */
  wears?: readonly string[];
}

/** Somebody who comes once, with the car they come in. */
export interface Passer {
  name: PersonId;
  /** Who that is, for a caption. */
  as: string;
  colour: string;
  plate: string;
  odo: number;
}

export interface Town {
  cars: Readonly<Record<CarId, TownCar>>;
  /** What to build instead of a model that doesn't exist yet. */
  model: ModelId;
  passers: readonly Passer[];
}

export interface DayContent {
  plan: Plan;
  town: Town;
}

/** `foot`: the car stands at home and won't. `here`: it has never left. */
export type Comes = How | 'foot' | 'here';

/** What brings somebody to your door. */
export type Why =
  /** Their car has something, and you had nothing to do with it. */
  | 'plan'
  /** About what you did. `desk.due` knows more. */
  | 'back'
  /** Something else has broken since they were here. */
  | 'again'
  /** You have asked them to come. */
  | 'asked'
  /** You didn't finish yesterday. */
  | 'unfinished'
  /** Somebody told them about you. */
  | 'heard'
  /** Was driving past. */
  | 'lost'
  /** Doktor Cengiz doesn't want to do it. */
  | 'sent'
  /** Instead of rent. */
  | 'rent';

/** Why somebody goes away without having been helped. */
export type Gone =
  /** You have asked them to come tomorrow, and they will. */
  | 'tomorrow'
  /** They have sat there long enough. */
  | 'tired'
  /** You asked, and tomorrow is no use to them. */
  | 'no'
  /** It was past six, or the shutter was down. */
  | 'late' | 'shut'
  /** No deal, or no more to say to each other. */
  | 'left';

export interface Caller {
  /** Counts through the whole game. */
  id: number;
  who: PersonId;
  car: CarId;
  why: Why;
  how: Comes;
  /** Days it has been like this, as far as anybody knows. */
  since: number;
  /** When they mean to come, or came. */
  at: number;
  /** `expected`: hasn't come yet. `door`: stands there and hasn't been spoken to. `in`: there is a job. */
  stage: 'expected' | 'door' | 'stool' | 'in' | 'gone';
  /** When they have had enough of sitting there. */
  until: number;
  /** The job that was opened for them. */
  job: number | null;
  /** The line of the plan this is. */
  plan: string | null;
  /** Who told them about you. */
  from: PersonId | null;
  /** They have been sent away once already. */
  put: boolean;
  /** Not by you: it had got too late that day. */
  late?: true;
  /** You have asked whether you may keep the car until tomorrow, and this is what they said. */
  stays?: boolean;
  /** Breaks on the way here, so that it has been like that since today. */
  corner?: readonly CauseId[];
  /** What they have noticed about their car. It is thought over while they are still on their way, and gone once it has been said. */
  signs?: Sign[];
}

/** What somebody did about their car when it wasn't you. */
export type Elsewhere =
  /** Your word or your hands aren't good enough for them. */
  | 'trust'
  /** They stood in your shop first. */
  | Exclude<Gone, 'tomorrow' | 'late'>
  /** You had no room for them this week. */
  | 'full';

export interface Ill {
  /** Since which night. */
  day: number;
  what: Mishap['type'];
  slot: SlotId | null;
  then: Reaction;
}

/** What the calendar knows about a car. What is wrong with it only the car knows. */
export interface Garage {
  /** Faults it was given, so that nobody has the same one twice if it can be helped. */
  had: CauseId[];
  /** Something has happened on the road, and it isn't about your work. */
  ill: Ill | null;
  /** Can't be driven, or its owner won't. Until somebody has looked at it it doesn't move. */
  stands: boolean;
  /** Stays in the shop tonight. */
  here: boolean;
  /** Is on its way to the other side of the street. */
  across: Elsewhere | null;
  /** The night he last had it on the ramp over there. */
  over: number | null;
  /** It had stopped dead, and he has mended it: the dearest thing on what he printed. Until its owner has told you. */
  bill?: { part: KindId | null };
}

/** What lies at the door in the morning. */
export type Night = Signs & {
  shoeWas: 'thrown' | 'gone' | null;
  gift: { who: PersonId; with: string } | null;
  /** Whoever has something on their mind that has to do with you. */
  badly: PersonId[];
  /** Somebody had no hand free for it yesterday. */
  bouquet?: true;
};

export interface Days {
  /** 1 to 20, 0 before the first morning. While the shutter is down it is the day that was. */
  number: number;
  /** `shut`: the next thing is a morning. `gap`: weeks go by, a day at a time. */
  stage: 'shut' | 'open' | 'gap' | 'over';
  callers: Caller[];
  next: number;
  /** Nobody else is coming today, and you have been told. */
  quiet: boolean;
  /** Lines of the plan that have had their turn, one way or another. */
  done: string[];
  /** Lines of the plan whose fault is in the car already. */
  begun: string[];
  /** Who has promised to come back tomorrow, and with what. */
  tomorrow: Pick<Caller, 'who' | 'car' | 'why' | 'plan' | 'from' | 'late'>[];
  /** Jobs that weren't finished. */
  /** `asked`: you had asked them whether it could stay. */
  unfinished: { job: number; who: PersonId; car: CarId; asked?: true }[];
  cars: Record<CarId, Garage>;
  night: Night | null;
  /** Today: what came into the tin and what went out. */
  took: number;
  gave: number;
  /**
   * `today`: hasn't been paid yet. `owed`: Saturdays that weren't, because it wasn't there. `oil`: you'll do one of
   * his instead. `takes`: it was there, and tomorrow it won't be.
   */
  rent: { today: number; owed: number[]; oil: number; takes?: number };
  /** The inspector's queue. */
  queue: CarId[];
  /** What was wrong with the last few strangers. */
  lately: CauseId[];
  /** From which day on somebody comes who comes once. */
  once?: Record<string, number>;
  convoy?: Convoy;
}

/** What it was like when they came past. */
export interface Passed {
  /** `steams`: it has boiled, and is being pushed. `stands`: pushed as well, and for another reason. */
  how: 'runs' | 'steams' | 'stands';
  /** The furthest the needle got. */
  needle: number;
  /** They still hop along behind it. */
  tins: boolean;
  /** What you had tied or taped was still doing what it should at the end. Null: there was nothing. */
  patch: 'holds' | 'gone' | null;
  /** You had told them that there was something with the water. */
  warned: boolean;
  /** Lands in front of your door as they come past, or lies there in the morning, or never comes. */
  bouquet: 'now' | 'morning' | null;
}

/** A wedding on its way to your door. */
export interface Convoy {
  who: PersonId;
  car: CarId;
  job: number | null;
  /** Minutes since midnight. */
  at: number;
  past: Passed | null;
}

export interface DaysState {
  days: Days;
}

/** Something that happened to a car out there. */
export interface Happened {
  car: CarId;
  who: PersonId;
  what: Mishap;
  then: Reaction;
  km: number;
  /** What they were passing. */
  place: string | null;
  /** It is about your work. */
  yours: boolean;
}

/** And how it ended, if they didn't wait for you. */
export interface Ended {
  car: CarId;
  who: PersonId;
  /** `you`: when nobody was looking, on a Sunday, and what the part cost you. Otherwise the rival. */
  by: 'you' | PersonId;
  cost: number;
}

/** A fault or a model of the plan that nobody can build yet, and what stands in for it. */
export interface Swap {
  want: string;
  got: string;
}

export type DayCommand =
  /** The shutter goes up. */
  | { type: 'day.begin' }
  /** You turn round to somebody. If there is no room they sit down. */
  | { type: 'day.greet'; visit: number }
  /** "One moment." They sit down. */
  | { type: 'day.wait'; visit: number }
  /** "Could you come tomorrow?" */
  | { type: 'day.later'; visit: number }
  /** "This will take longer. Can you leave it till tomorrow?" To whoever has been let in, as long as they haven't got it back. */
  | { type: 'day.overnight'; visit: number }
  /** You drink tea until the next one comes. */
  | { type: 'day.rest' }
  /** Somebody has got married, and all of them come past. It is as late as it has to be for that. */
  | { type: 'day.convoy' }
  /** The inspector's table: the next bonnet goes up. */
  | { type: 'day.inspect'; car: CarId }
  /** The shutter comes down, whatever is still open. What follows is a morning, or the first day of some weeks. */
  | { type: 'day.end' }
  /** One day between the weeks. */
  | { type: 'day.pass' }
  /** One Saturday's worth, the oldest first. */
  | { type: 'rent.pay' }
  /** Or something for it: a night of sorting bolts, or an oil change next time. */
  | { type: 'rent.work'; what: 'bolts' | 'oil' };

export interface DateOf {
  day: number;
  month: number;
  /** 0 is Monday. */
  weekday: number;
}

export type DayEvent =
  | { type: 'day.began'; number: number; date: DateOf; weather: Sky; night: Night | null; scenes: readonly string[] }
  /** Something of the plan can't be built yet. For whoever tests the days, not for the player. */
  | { type: 'day.swapped'; car: CarId; swaps: Swap[] }
  /** `late`: it had got too late for them that day. Nobody has agreed on anything. */
  | { type: 'day.arrives'; visit: number; who: PersonId; car: CarId; why: Why; how: Comes; from: PersonId | null; late?: true }
  /** They sit on a stool. `until`: how long they mean to. */
  | { type: 'day.waits'; visit: number; who: PersonId; until: number }
  /** `how`: a car that doesn't start leaves pushed, or on the hook. `late`: they never got as far as your gate. */
  | { type: 'day.gone'; visit: number; who: PersonId; car: CarId; why: Gone; late: boolean; how: Comes }
  /** They have been asked whether it can stay until tomorrow. If not, they fetch it when the shutter comes down, finished or not. */
  | { type: 'day.overnight'; visit: number; who: PersonId; car: CarId; stays: boolean }
  /** You see them turn in at the glass door. */
  | { type: 'day.across'; who: PersonId; car: CarId; why: Elsewhere }
  /** What he did over there, and what he'll tell them. */
  | { type: 'day.mended'; who: PersonId; car: CarId; by: 'you' | PersonId; parts: SlotId[]; cost: number }
  /** Nobody else is coming. */
  | { type: 'day.quiet' }
  | ({ type: 'convoy.passed'; who: PersonId; car: CarId } & Passed)
  | { type: 'day.inspected'; car: CarId; who: PersonId; left: number }
  /** A car that isn't finished: `here` over night, or home with its owner as it is. */
  | { type: 'day.stays'; car: CarId; who: PersonId; here: boolean }
  | { type: 'day.closed'; number: number; took: number; gave: number; left: number }
  | { type: 'gap.day'; date: DateOf; weather: Sky; left: number; happened: Happened[]; ended: Ended[] }
  | { type: 'rent.due'; amount: number; owed: number }
  | { type: 'rent.paid'; amount: number; owed: number }
  | { type: 'rent.owed'; amount: number; owed: number }
  /** It lay in the tin and not under the glass, and he can count. Nobody says anything about it. */
  | { type: 'rent.taken'; amount: number; owed: number }
  /** You did something for it. It takes a night. */
  | { type: 'rent.worked'; what: 'bolts' | 'oil'; owed: number; minutes?: number }
  /** The last evening. `short`: what is missing to Sabri's price. */
  | { type: 'days.over'; tin: number; short: number; way: 'paid' | 'envelope' | 'partner' };

export interface DayShape {
  state: DaysState & ClockState & CarsState & JobState & PeopleState & Pick<Base, 'rng'>;
  command: DayCommand | ClockCommand | CarCommand | JobCommand | PeopleCommand;
  event: DayEvent | ClockEvent | CarEvent | JobEvent | PeopleEvent;
  content: CarContent & PeopleContent & { prices: Prices } & DayContent;
}

export type Here = Inside<DayShape>;
