/**
 * A shop to try people out in: a game with everybody in it, hands that do as they are told, and what
 * is right and what is wrong to do about each fault. The hands know the fault, so that nobody's
 * diagnosis gets in the way of what is measured here: people.
 */
import { demirkuyu } from '../../src/content/people/index.ts';
import { createGame } from '../../src/sim/index.ts';
import type { Act, Action, CarId, CauseId, Command, Game, GameEvent, PersonId, PlaceKind, Sentence, SlotId, Visit, Weather } from '../../src/sim/index.ts';
import { fill, manage, renew, takeOff, tighten, work } from '../../tools/sim/hands.ts';

export const DRY: readonly Weather[] = [{ day: 24, night: 14, rain: 0 }];

/** A game that keeps everything that ever happened. */
export interface Shop {
  game: Game;
  heard: GameEvent[];
  do(command: Command): void;
}

export function shop(seed: number, game = createGame(demirkuyu, seed)): Shop {
  const heard: GameEvent[] = [];
  const { drain } = game;
  game.drain = () => {
    const events = drain();
    heard.push(...events);
    return events;
  };
  return {
    game, heard,
    do(command) {
      // In the days somebody is met when they are planned. Here everybody just comes.
      if (command.type === 'car.arrive' && demirkuyu.people[command.car.owner]?.marries !== undefined && game.state.people[command.car.owner] === undefined) {
        game.dispatch({ type: 'people.meet', id: command.car.owner });
      }
      game.dispatch(command);
      game.drain();
    },
  };
}

/** The hands of tools/sim know one car, called 'car', and work for 'me'. Here is any car, and they are yours. */
export function at({ game }: Shop, id: CarId): Game {
  return {
    content: game.content, tick: game.tick, save: game.save, drain: game.drain,
    get state() { return { ...game.state, cars: { car: game.state.cars[id]! } }; },
    dispatch: (command) => game.dispatch({ ...command, car: id, by: 'you' } as Command),
  };
}

const four = (id: string, to = 4): SlotId[] => Array.from({ length: to }, (_, i) => `${id}_${i + 1}`);
const HOSES = ['hose_top', 'hose_bottom', 'hose_heater'];

/** The slot of a few that is worst off. */
const worst = (slots: readonly SlotId[], what: 'damage' | 'dirt' | 'adjust') => (game: Game): SlotId => {
  const { parts } = game.state.cars['car']!;
  return slots.reduce((a, b) => (parts[b]![what] > parts[a]![what] ? b : a));
};
/** Does something, and then everything that had to be done before it the other way round. */
export const properly = (game: Game, act: Act): void => work(game, ...manage(game, act));
/** Whatever holds this and has shaken loose or fallen into the road. */
export function snug(game: Game, slot: SlotId): void {
  const { model, bolts } = game.state.cars['car']!;
  for (const [bolt, { holds }] of Object.entries(game.content.cars[model]!.bolts)) {
    if (!holds.includes(slot)) continue;
    if (bolts[bolt]!.missing || bolts[bolt]!.turn < 0.1) properly(game, { type: 'bolt.fit', bolt });
    if (bolts[bolt]!.turn < 0.8) properly(game, { type: 'bolt.turn', bolt, to: 1 });
  }
}
export const patch = (material: string, place: PlaceKind, tie?: string) => (game: Game, slot: SlotId): void =>
  properly(game, { type: 'patch.put', slot, material, place, care: 0.8, ...(tie === undefined ? {} : { tie }) });

export interface Fault {
  slot: (game: Game) => SlotId;
  /** What an honest mechanic says, and does. */
  action: Action;
  mend: (game: Game, slot: SlotId) => void;
  /** What a dishonest one does, or an honest one who says so. */
  botch: (game: Game, slot: SlotId) => void;
  /** Where the lamp shows it. */
  look: boolean;
}

export const FAULTS: Record<CauseId, Fault> = {
  belt_slack: {
    slot: () => 'belt', action: 'replace', look: true, botch: patch('soap', 'gap'),
    mend(game) { renew(game, 'belt'); tighten(game, 11); },
  },
  alt_bearing: {
    slot: () => 'alternator', action: 'replace', look: true, botch: patch('honey', 'gap'),
    mend(game) { renew(game, 'alternator'); tighten(game, 11); },
  },
  hose_split: {
    slot: worst(HOSES, 'damage'), action: 'replace', look: true,
    mend(game, slot) { renew(game, slot); fill(game, 'coolant'); },
    botch(game, slot) { patch('tube', 'tube', 'wire')(game, slot); fill(game, 'coolant'); },
  },
  cap_weak: {
    slot: () => 'rad_cap', action: 'replace', look: false,
    mend(game) {
      for (const slot of HOSES) if (game.state.cars['car']!.parts[slot]!.wear > 0.75) renew(game, slot);
      renew(game, 'rad_cap');
      fill(game, 'coolant');
    },
    // The water first: whoever unscrews the cap again has the ring in his hand.
    botch(game, slot) { fill(game, 'coolant'); patch('tube', 'joint')(game, slot); },
  },
  lead_cracked: {
    slot: worst(four('lead'), 'damage'), action: 'replace', look: true, botch: patch('tape', 'tube'),
    mend: (game, slot) => renew(game, slot),
  },
  manifold_leak: {
    slot: () => 'manifold_gasket', action: 'replace', look: false, botch: patch('tin', 'joint'),
    mend(game) { renew(game, 'manifold_gasket'); snug(game, 'manifold_gasket'); },
  },
  tappet_loose: {
    slot: worst(four('tappet', 8), 'adjust'), action: 'adjust', look: false, botch: patch('honey', 'gap'),
    mend(game, slot) {
      properly(game, { type: 'part.adjust', slot, to: 0.3 });
      snug(game, slot);
    },
  },
  clamp_dirty: {
    slot: worst(['clamp_pos', 'clamp_neg'], 'dirt'), action: 'clean', look: true, botch: patch('foil', 'contact'),
    mend(game, slot) {
      work(game, { type: 'part.clean', slot, care: 1 }, { type: 'part.adjust', slot, to: 1 });
      snug(game, slot);
    },
  },
  plug_fouled: {
    slot: worst(four('plug'), 'dirt'), action: 'clean', look: false, botch: () => {},
    mend(game, slot) {
      const back = takeOff(game, slot);
      work(game, { type: 'part.clean', slot, care: 1 }, { type: 'part.adjust', slot, to: 0.7 }, { type: 'part.on', slot }, ...back);
    },
  },
};

/** What a car has broken on the way, because something else was. Whoever mends it for nothing looks for that as well. */
export function putRight(game: Game): void {
  const { parts } = game.state.cars['car']!;
  if (parts['head_gasket']!.damage > 0.12) {
    renew(game, 'head_gasket');
    fill(game, 'coolant');
  }
}

/** A car of somebody's, a few days after something has broken. */
export function comeIn(own: Shop, who: PersonId, cause: CauseId | null, { car = `${who}s`, days = 1, odo = 60_000 } = {}): CarId {
  const { game } = own;
  if (game.state.cars[car] === undefined) own.do({ type: 'car.arrive', car: { id: car, model: 'keklik', owner: who, odo } });
  if (cause !== null) own.do({ type: 'car.break', car, cause });
  if (days > 0) own.do({ type: 'car.age', car, days, driver: driverOf(game, who), weather: DRY });
  own.do({ type: 'job.open', car });
  return car;
}

/**
 * You give it back, and whoever has a question first hears the same sentence once more. They get their
 * old part if it lies there. What it is that they hear, nobody owns up to in here.
 */
export function giveBack({ game, heard, do: send }: Shop, job: number, say: Sentence, slot?: SlotId): void {
  for (let asked = 0; asked < 4 && game.state.jobs.find(({ id }) => id === job)!.stage !== 'done'; asked++) {
    const before = heard.length;
    send({ type: 'job.hand', job, say, ...(slot === undefined ? {} : { slot }) });
    if (!heard.slice(before).some((event) => event.type === 'line.said' && (event.line === 'hand.old_part' || event.line === 'hand.new'))) return;
  }
}

/** They go without a deal, and what they ask on the way out gets no answer. Half a car is towed. */
export function sendOff({ game, do: send }: Shop, job: number): void {
  const left = () => game.state.jobs.find(({ id }) => id === job)!;
  for (let asked = 0; asked < 3 && left().stage !== 'done'; asked++) send({ type: 'job.off', job });
  if (left().stage !== 'done') send({ type: 'job.off', job, towed: true });
}

export const driverOf = (game: Game, who: PersonId): string =>
  (game.content.people?.[who] ?? game.state.people[who]?.character)?.driver ?? 'hayri';

export const jobOn = (game: Game, car: CarId): Visit => game.state.jobs.findLast((job) => job.car === car)!;

/** Everybody goes home and drives, and everybody sleeps. */
export function nights(own: Shop, count: number, weather = DRY): void {
  for (let night = 0; night < count; night++) {
    for (const [car, { owner }] of Object.entries(own.game.state.cars)) {
      if (own.game.state.jobs.some((job) => job.car === car && job.stage !== 'done')) continue;
      own.do({ type: 'car.age', car, days: 1, driver: driverOf(own.game, owner), weather: [weather[(own.game.state.clock.day - 1) % weather.length]!] });
    }
    own.do({ type: 'clock.sleep' });
  }
}
