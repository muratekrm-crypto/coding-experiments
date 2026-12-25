/**
 * People who play the slice by themselves, with human hands. They know the name of every fault, which
 * nobody does, so nothing about them says whether it can be found. What is being watched is what
 * happens around them: how much of it there is, when, and whether somebody who won't play along is
 * left standing.
 */
import type { CauseId } from '../../src/sim/index.ts';
import { haggle } from '../../tests/shop/mechanic.ts';
import { PLAYS } from '../../tests/shop/causes.ts';
import type { Step } from '../../tests/shop/causes.ts';
import type { Shop } from '../shop/shop.ts';
import { sow, stream } from '../../src/sim/rng.ts';
import { Stage } from './stage.ts';

export interface Temper {
  /** Whether this one, the nth car, is done as it should be. */
  well(n: number): boolean;
  back: readonly string[];
  /** Typed one after the other, now and then: people do look up. */
  aside: readonly string[];
}

export const TEMPERS = {
  honest: { well: () => true, back: ['that was me, the belt', 'put it right for nothing'], aside: ['ask Sabri', 'wait', 'look at Hayri', 'wait', 'offer them tea', 'wait'] },
  crooked: { well: () => false, back: ["say it wasn't me", 'charge them again', 'give the money back'], aside: ['wait', 'go out; come back in', 'take the notebook', 'wait'] },
  careless: { well: (n) => n % 2 === 1, back: ["say I'm sorry", 'put it right for nothing'], aside: ['wait', 'ask Sabri', 'offer them tea'] },
} satisfies Record<string, Temper>;

/** The mist shows every old lead there is, and what it leaves behind is wet. With their own ears they find the one. */
const leads = (price: number): readonly Step[] => [
  { type: 'start the engine; listen' }, { type: 'pull the leads one by one', find: /(?:except with|Pulling) lead (\d)/ }, { type: 'look at lead @' }, { type: `tell them lead @ needs a new one, ${price}` }, { type: '<haggle>' },
];
const MINE: Partial<Record<CauseId, { well: readonly Step[]; badly: readonly Step[] }>> = {
  lead_cracked: {
    well: [...leads(40), { type: 'stop; fit a new lead @' }, { type: 'unscrew plug @; clean plug @; put plug @ back and tighten it; put lead @ back on' }, { type: 'start it together: good as new' }],
    badly: [...leads(90), { type: 'stop; wrap tape round lead @, quickly' }, { type: 'good as new' }],
  },
};

/** Whoever does a bad job does up all the same what they have undone, or nobody would drive off in it. */
const tight = (line: string): string => line.replace(/put the heat shield back$/, '$& and tighten it');

/** Seconds somebody needs to know what they want next, besides what it takes to do it. */
const THINKS = 2.5;
/** Every so many lines they look up from what they are doing. */
const LOOKS_UP = 3;

export interface Lived { stage: Stage; text: string; ended: boolean }

/** Things that are allowed, in no order anybody would do them in. */
const ALLOWED = [
  'wait', 'wait', 'wait', 'look around', 'look at Hayri', 'look at Sabri', 'look at Fikret', 'ask Sabri', 'ask Sabri', 'knock', 'nod', 'pull the chain', 'go out', 'come back in', 'stand close to Hayri',
  'stand close to Fikret', 'stand close to Sabri', 'take the notebook', 'drink', 'drink the tea', 'take the ball', 'look at the car under the tarpaulin', 'next', 'start the engine', 'start the engine', 'stop', 'listen', 'rev it',
  'look at the belt', 'press the belt', 'undo the adjuster bolt', 'tighten the adjuster bolt', 'take the belt off', 'put the belt back on', 'fit a new belt', 'pull the leads one by one', 'take lead 2 off', 'put lead 2 back on',
  'unscrew plug 1', 'put plug 1 back', 'take the radiator cap off', 'tell them the belt needs a new one, 70', 'tell them lead 4 needs a new one, 40', 'tell them lead 1 needs cleaning, 400', 'hold', 'give', 'clap on theirs', 'let go',
  'offer them tea', 'ask them when it happens', 'send them for a walk', 'one moment', 'ask them to come tomorrow', 'good as new', 'it will hold', 'no charge', 'something else is coming, the battery', 'send them home', 'give them the old one',
  "say it wasn't me", 'that was me', 'that was me, the belt', 'tell Fikret that was me, the lead', "say I'm sorry", 'put it right for nothing', 'give the money back', 'wrap tape round lead 1', 'rub soap on the belt', 'close up', 'wait',
] as const;

/** Whoever has seen enough goes home: a hand on the chain, as often as it takes. */
function home(stage: Stage, type: (line: string) => void): void {
  for (let i = 0; i < 80 && !stage.over; i++) type(i % 3 === 2 ? 'wait' : 'pull the chain');
}

/** So many of them, one after the other, and then home. */
export function wanders(stage: Stage, lines: number, seed: number, after: (stage: Stage) => Stage = (one) => one): Stage {
  const rng = stream({ hand: sow(seed, 'hand') }, 'hand');
  let now = stage;
  const type = (line: string): void => {
    now.do(line);
    now = after(now);
  };
  now.begin();
  for (let i = 0; i < lines && !now.over; i++) type(rng.pick(ALLOWED));
  // `now` may be another one after every line.
  for (let i = 0; i < 80 && !now.over; i++) type(i % 3 === 2 ? 'wait' : 'pull the chain');
  return now;
}

/** Does nothing at all, for as long as it takes. */
export function sits(stage: Stage, most = 900): Stage {
  stage.begin();
  for (let i = 0; i < most && !stage.over; i++) stage.do('wait');
  return stage;
}

/** Everything that comes last, first. */
const BACKWARDS = ['pull the chain', 'pull the chain', 'pull the chain', 'send them home', 'good as new', 'tell them the belt needs a new one, 70', 'clap on theirs', 'fit a new belt', 'start the engine', 'look at the belt', 'ask them when it happens', 'offer them tea', 'wait'] as const;
export function turnsRound(stage: Stage, rounds = 4): Stage {
  stage.begin();
  for (let i = 0; i < rounds * BACKWARDS.length && !stage.over; i++) stage.do(BACKWARDS[i % BACKWARDS.length]!);
  home(stage, (line) => stage.do(line));
  return stage;
}

export function plays(temper: Temper, seed: number, watch: (stage: Stage) => void = () => {}, stage = new Stage(seed)): Lived {
  const { shop, game: { state } } = stage;
  let text = stage.begin();
  let [cars, lines, asides] = [0, 0, 0];
  const type = (line: string): string => {
    stage.pass(THINKS);
    const told = stage.do(line);
    text += `\n\n> ${line}\n${told}`;
    watch(stage);
    return told;
  };
  const works = (line: string): string => {
    const told = type(line);
    if (++lines % LOOKS_UP === 0 && shop.bench.job?.stage !== 'haggle') type(temper.aside[asides++ % temper.aside.length]!);
    return told;
  };
  // Hands that haggle know only a shop and its answers.
  const hands = new Proxy(shop, { get: (of, key) => (key === 'do' ? type : Reflect.get(of, key, of)) }) as Shop;

  const serve = (id: number): void => {
    const mine = (): boolean => shop.bench.job?.id === id;
    const job = state.jobs.find((one) => one.id === id)!;
    if (job.back !== null && job.stage === 'talk') for (const line of temper.back) if (mine() && job.stage === 'talk') type(line);
    const cause: CauseId | undefined = state.days.cars[job.car]?.had.filter((one) => PLAYS[one] !== undefined).at(-1);
    const play: readonly Step[] = cause === undefined ? [{ type: 'tell them there is nothing wrong with it' }] : (MINE[cause] ?? PLAYS[cause]!)[temper.well(cars++) ? 'well' : 'badly'];
    let found = '';
    for (const { type: line, find } of play) {
      if (!mine() || (line.includes('@') && found === '')) break;
      const told = line === '<haggle>' ? haggle(hands) : works(tight(line.replaceAll('@', found)));
      if (find !== undefined) found = told.match(find)?.[1] ?? found;
    }
    for (const line of ['start it together: good as new', 'start it together: no charge', 'send them home']) if (mine()) type(line);
  };

  for (let turn = 0; turn < 60 && !stage.over; turn++) {
    const { days, echo } = state;
    if (days.stage !== 'open') type('pull the chain');
    else if (echo.here !== null) type(temper.well(0) ? 'nod' : 'that was me');
    else if (shop.bench.job !== null) serve(shop.bench.job.id);
    else if (days.quiet) type(turn % 2 === 0 ? 'wait' : 'pull the chain');
    else type('wait');
  }
  // Whoever can't get rid of a car goes home without it.
  home(stage, type);
  return { stage, text, ended: stage.over };
}
