/**
 * Everything that has to be fetched. You go yourself, and nobody is in the shop; somebody goes for you,
 * and doesn't see what you do meanwhile; or you ring up, and it comes with whoever comes this way next.
 */
import { characterOf } from '../people/opinion.ts';
import type { PersonId } from '../people/types.ts';
import { deliver, paysFor } from './nurten.ts';
import { tradeOf } from './things.ts';
import { TRADE } from './tune.ts';
import type { Here, On } from './inside.ts';
import type { Errand, Neighbour, Runner, Wish } from './types.ts';

/** On which working day of the plan something happens. 0 if it doesn't, or if there is no plan. */
const dayOf = ({ content: { plan } }: Here, scene: string): number => (plan?.days.findIndex(({ scenes }) => scenes.includes(scene)) ?? -1) + 1;
const today = ({ state: { days } }: Here): number => days?.number ?? 0;

/** Whether a neighbour has opened today. */
export const isOpen = (game: Here, who: Neighbour): boolean => !(game.content.trade.stock.shut[who] ?? []).some((scene) => today(game) > 0 && dayOf(game, scene) === today(game));

/** Owners who are in the shop beside a car that is still yours to work on. */
const beside = ({ state: { jobs } }: Here) => jobs.filter(({ stage, near, who }) => stage !== 'done' && near.includes(who));

export function go(game: Here, { to }: On<'trade.go'>): void {
  const trade = tradeOf(game);
  const from = trade.out?.to ?? null;
  if (from === to) throw new Error(to === null ? 'You are in your shop' : `You are with ${to}`);
  const minutes = TRADE.steps;
  // It is written on the door, but one has to go there to read it.
  if (to !== null && !isOpen(game, to)) return game.emit({ type: 'trade.shut', who: to, minutes: from === null ? 2 * minutes : minutes });
  const { day, minute } = game.state.clock;
  const since = trade.out?.since ?? day * 24 * 60 + minute;
  trade.out = to === null ? null : { to, asked: false, since };
  game.emit({ type: 'trade.went', to, from, alone: beside(game).map(({ who }) => who), minutes });
  if (to === null) peek(game);
}

/** Whoever has waited beside their own car, and knows a little about cars, has had a look. */
function peek(game: Here): void {
  const { state, content } = game;
  for (const job of beside(game)) {
    if (job.stage !== 'work') continue;
    const { cars, nose } = characterOf(state, content, job.who);
    if (game.rng('alone').chance(TRADE.peeks * Math.max(cars, nose.car))) game.emit({ type: 'shop.peeked', job: job.id, who: job.who, car: job.car });
  }
}

/** Whether somebody could go for you now. */
export function free(game: Here, who: Runner): boolean {
  const { since } = game.content.trade.stock.runners[who];
  return (since === undefined || dayOf(game, since) <= today(game)) && !tradeOf(game).errands.some((one) => one.who === who);
}

export function send(game: Here, { who, what, book = false }: On<'trade.send'>): void {
  const { state: { clock: { day, minute } }, content: { trade: { stock: { runners } } } } = game;
  if (!free(game, who)) throw new Error(`${who} isn't here`);
  const { coin, minutes } = runners[who];
  if (!isOpen(game, 'nurten')) return game.emit({ type: 'trade.shut', who: 'nurten', minutes: 0 });
  const all = paysFor(game, what, book, coin);
  if (all === null) return;
  if (coin > 0) game.send({ type: 'money.move', amount: -coin, what: 'errand' });
  // Whoever is on the road sees nothing of what is done to a car.
  const missed = game.state.jobs.filter((job) => job.stage !== 'done' && job.near.includes(who)).map(({ id }) => id);
  for (const job of missed) game.send({ type: 'job.near', job, who, here: false });
  const back = minute + minutes;
  tradeOf(game).errands.push({ who, what: all, left: { day, minute }, back: { day: day + Math.floor(back / (24 * 60)), minute: back % (24 * 60) }, missed });
  game.emit({ type: 'errand.gone', by: who, what: [...what] });
}

export function order(game: Here, { what, book = false }: On<'trade.order'>): void {
  const { day, minute } = game.state.clock;
  if (!isOpen(game, 'nurten')) return game.emit({ type: 'trade.shut', who: 'nurten', minutes: 0 });
  const all = paysFor(game, what, book);
  if (all === null) return;
  tradeOf(game).errands.push({ who: null, what: all, left: { day, minute }, back: null, missed: [] });
  game.emit({ type: 'errand.gone', by: null, what: [...what] });
}

function arrives(game: Here, errand: Errand, by: PersonId | Runner | null): void {
  const trade = tradeOf(game);
  trade.errands = trade.errands.filter((one) => one !== errand);
  const wishes: Wish[] = errand.what.map(({ wish }) => wish);
  game.emit({ type: 'errand.back', by, what: wishes, missed: errand.missed });
  for (const one of errand.what) deliver(game, one, true);
  for (const job of errand.missed) {
    if (game.state.jobs.some(({ id, stage }) => id === job && stage !== 'done')) game.send({ type: 'job.near', job, who: errand.who!, here: true });
  }
}

/** The clock has moved, and whoever has had enough time is back. */
export function comeBack(game: Here): void {
  const { day, minute } = game.state.clock;
  for (const errand of [...tradeOf(game).errands]) {
    if (errand.back !== null && (errand.back.day < day || (errand.back.day === day && errand.back.minute <= minute))) arrives(game, errand, errand.who);
  }
}

/** Somebody comes in and has a parcel under their arm. In the morning whoever it is that opens the street: `null`. */
export function bring(game: Here, who: PersonId | null): void {
  for (const errand of [...tradeOf(game).errands]) if (errand.who === null) arrives(game, errand, who);
}

/** What somebody gives you or lends you. */
export function give(game: Here, { tool, who }: On<'tool.give'>): void {
  const trade = tradeOf(game);
  if (game.content.trade.tools[tool] === undefined) throw new Error(`Nobody knows a tool '${tool}'`);
  if (trade.tools.includes(tool)) return;
  trade.tools.push(tool);
  game.emit({ type: 'trade.tool', tool, from: who, paid: 0, book: false });
}

/** The scene in which somebody gives it to you has been, whether anybody has seen it or not. */
export function given(game: Here): void {
  for (const [tool, { scene, from }] of Object.entries(game.content.trade.tools)) {
    if (scene === undefined || from === undefined) continue;
    const day = dayOf(game, scene);
    if (day > 0 && day <= today(game)) give(game, { type: 'tool.give', tool, who: from });
  }
}
