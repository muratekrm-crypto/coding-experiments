/**
 * The checkout. Everything sounds from its place on the counter, whoever does it. What the player does is in front; staff
 * and customers do the same more softly, and a till that somebody else serves at sings lower and a melody of its own.
 */
import { isNote, PIECES, type Piece as Money } from '../../shared/coins';
import type { Piece } from '../../sim/state/shop';
import { placeAtTill, pointOnBelt, type Mistake } from '../../sim/state/tills';
import type { WorldState } from '../../sim/types';
import type { Range } from '../notes';
import type { Ears, Hit, Loop, SoundMap } from '../rules';
import { spotOfBody } from '../places';
import type { Spot } from '../space';
import { rangeOf } from '../takes';
import { touchOf } from './stock';
import { groundAt } from './walking';

/** Decibels by which staff and customers are softer than the player. */
const OTHERS = 5;
/** Seconds between two notes of the scanner if several things go over it at once, and from the note to the bag. */
const SCANS_APART = 0.075;
const TO_BAG = 0.16;
/** Of many things or coins at once so many are heard; more are only longer and not richer. */
const MOST_IN_BAG = 3;
const MOST_COINS = 9;
/** Seconds from one coin to the next: as they are laid down, and as they slide from the hand all together. */
const LAID = 0.085;
const POURED = 0.05;
/** The motor runs on for so many ticks: a belt that stops for the blink of an eye is not heard to stop. */
const RUNS_ON = 3;

const [LOW, HIGH] = rangeOf('scan');
/** Staff keep to the lower octave, so that two tills at once are two voices. */
const SCANNERS: Readonly<Record<'own' | 'other', Range>> = { own: [LOW, HIGH], other: [LOW, LOW + 13] };
/** The drawer's bell, as a MIDI number. */
const DRAWER_BELL = 91;

/** The largest first, and it sounds lowest. */
const COINS = PIECES.filter((piece) => !isNote(piece));
const NOTES = PIECES.filter(isNote);

/** By the number of the counter: how far its belt had run, and the tick at which it last moved. */
const belts = new Map<number, { run: number; moved: number }>();

/* ------------------------------------------------------------------ places and people */

const counterOf = ({ shop }: WorldState, till: number): Piece | null => shop.furniture[till] ?? null;

const scannerOf = (counter: Piece): Spot => pointOnBelt(counter, { at: 0, side: 0 });

/** Somebody at the counter, or their place at it if they are gone already. */
const personAt = (state: WorldState, body: number, counter: Piece): Spot => spotOfBody(state, body) ?? placeAtTill(counter, 'tray');

/** Whether what a customer does concerns the player: at the own till, or at one where nobody serves. */
const isOurs = ({ tills }: WorldState, till: number): boolean => !tills[till]?.operator;

/**
 * All sounds of one move. Each till is a line of its own and the player another one, so that nobody's sounds swallow
 * those of somebody else. Those of the player are the last to give way when too much sounds at once.
 */
function moved(by: number, till: number, hits: readonly Hit[]): Hit[] {
  return hits.map((hit) => ({ ...hit, line: by === 0 ? 'own' : `${till}`, db: (hit.db ?? 0) - (by === 0 ? 0 : OTHERS), weight: hit.weight ?? (by === 0 ? 2 : 0) }));
}

/* ------------------------------------------------------------------ money */

/** One coin or note. `coin` is wood and hand, `coin_tray` the brass bowl. */
function money(piece: Money, sound: 'coin' | 'coin_tray', ears: Ears): Hit {
  if (isNote(piece)) return { sound: 'note', pitch: NOTES.indexOf(piece) - 1 };
  return { sound, note: ears.rank(rangeOf(sound), COINS.indexOf(piece), COINS.length) };
}

/** Several of them, one after the other. */
function pile(pieces: readonly Money[], ears: Ears, { at, delay = 0, every }: { at: Spot; delay?: number; every: number }): Hit[] {
  const count = Math.min(pieces.length, MOST_COINS);
  return Array.from({ length: count }, (_, i) => ({
    ...money(pieces[Math.floor((i * pieces.length) / count)] as Money, 'coin_tray', ears), at, delay: delay + i * every, gap: 0, db: i === 0 ? 0 : -1.5,
  }));
}

/* ------------------------------------------------------------------ what is not said aloud yet */

/** `over_kept` is known to nobody but the customer. */
const MISTAKES: Readonly<Partial<Record<Mistake, string>>> = {
  wrong_key: 'A low note: the wrong picture',
  price_high: 'A low note: the price is too high',
  price_low: 'A low note: the price is too low',
  short: 'A low note: too little change',
};

export const till: SoundMap = {
  reset: () => belts.clear(),

  tick({ sim }) {
    const { tills, tick } = sim.state;
    for (const { id, run } of Object.values(tills)) {
      const before = belts.get(id);
      if (!before) belts.set(id, { run, moved: -Infinity });
      else if (before.run !== run) belts.set(id, { run, moved: tick });
    }
    return [];
  },

  loops({ sim: { state } }) {
    return [...belts].flatMap(([id, belt]): Loop[] => {
      const counter = counterOf(state, id);
      if (!counter || state.tick - belt.moved >= RUNS_ON) return [];
      return [{ key: `belt ${id}`, sound: 'belt', at: pointOnBelt(counter, { at: 0.5, side: 0 }), db: -10, fade: 0.12 }];
    });
  },

  events: {
    /* -------------------------------------------------------------- goods */

    'till.laid': ({ till: id, customer, unit, product, point }, _, ears) => {
      const sound = `pour_${touchOf(product)}` as const;
      return moved(customer, id, [{ sound, at: point, note: ears.rank(rangeOf(sound), unit % 3, 8), db: -2 }]);
    },

    // A bar of wood.
    'till.divided': ({ till: id, customer, point }) => moved(customer, id, [{ sound: 'furniture_put', at: point, pitch: 9, db: -5 }]),
    'till.undivided': ({ till: id, point }) => moved(-1, id, [{ sound: 'furniture_put', at: point, pitch: 11, db: -7 }]),

    'till.rung'({ till: id, by, how, units, left }, { sim }, ears) {
      const counter = counterOf(sim.state, id);
      if (!counter) return null;
      const who = by === 0 ? 'own' : 'other';
      const note = ears.next(by === 0 ? 'scan' : `scan ${id}`, SCANNERS[who], left === 0);
      const at = scannerOf(counter);
      const bag = placeAtTill(counter, 'bag');
      return moved(by, id, [
        { sound: 'scan', at, note, apart: SCANS_APART },
        // The key with the picture. Typed prices click on the page.
        ...(how === 'weigh' ? [{ sound: 'switch_on' as const, at, db: -5 }] : []),
        ...units.slice(0, MOST_IN_BAG).map((_, i): Hit => ({ sound: 'into_bag', at: bag, delay: TO_BAG + i * 0.13, apart: SCANS_APART, db: -5, weight: 1 })),
      ]);
    },

    'till.declined': ({ till: id, customer }, { sim: { state } }) => {
      const counter = counterOf(state, id);
      return counter && moved(customer, id, [{ sound: 'rustle', at: personAt(state, customer, counter), db: 9, weight: 2, ...(isOurs(state, id) && { caption: 'Not that one after all' }) }]);
    },

    'till.setAside': ({ till: id, by, product, point }, _, ears) => {
      const touch = touchOf(product);
      return moved(by, id, [
        { sound: `take_${touch}`, at: point },
        { sound: `pour_${touch}`, at: point, note: ears.rank(rangeOf(`pour_${touch}`), 0, 8), delay: 0.3, db: -3 },
      ]);
    },

    /* -------------------------------------------------------------- money and cards */

    'till.tendered'({ till: id, customer, way, pieces, point }, { sim }, ears) {
      const counter = counterOf(sim.state, id);
      if (!counter) return null;
      if (way === 'card') return moved(customer, id, [{ sound: 'tag_down', at: point, db: 1 }]);
      const drawer: Hit = { sound: 'drawer_open', at: scannerOf(counter), bell: DRAWER_BELL, delay: 0.15 };
      // The bell is for whoever serves: at the own till it is as loud as all that one does.
      return [...moved(customer, id, pile(pieces, ears, { at: point, every: LAID })), ...moved(isOurs(sim.state, id) ? 0 : customer, id, [drawer])];
    },

    'till.given': ({ till: id, by, piece }, { sim }, ears) => {
      const counter = counterOf(sim.state, id);
      return counter && moved(by, id, [{ ...money(piece, 'coin', ears), at: scannerOf(counter), apart: POURED }]);
    },
    // Back among the others.
    'till.takenBack': ({ till: id, by, piece }, { sim }, ears) => {
      const counter = counterOf(sim.state, id);
      return counter && moved(by, id, [{ ...money(piece, 'coin_tray', ears), at: scannerOf(counter), apart: POURED, db: -3 }]);
    },

    'till.cardLaid': ({ till: id, by }, { sim }) => {
      const counter = counterOf(sim.state, id);
      return counter && moved(by, id, [{ sound: 'tag_down', at: scannerOf(counter), pitch: -3 }]);
    },
    // Ka-chunk; and then the customer signs.
    'till.leverPulled'({ till: id, customer, by }, { sim }) {
      const counter = counterOf(sim.state, id);
      if (!counter) return null;
      const at = scannerOf(counter);
      return [
        ...moved(by, id, [{ sound: 'imprint_there', at }, { sound: 'imprint_back', at, delay: 0.32 }]),
        ...moved(customer, id, [{ sound: 'ui_write', bus: 'hands', at: placeAtTill(counter, 'tray'), delay: 0.62, db: 9 }]),
      ];
    },
    // The pen is laid down: now the slip can be torn off.
    'till.signed': ({ till: id, customer }, { sim }) => {
      const counter = counterOf(sim.state, id);
      return counter && moved(customer, id, [{ sound: 'tag_up', at: placeAtTill(counter, 'tray'), pitch: 2, db: 1 }]);
    },
    'till.slipTorn': ({ till: id, by }, { sim }) => {
      const counter = counterOf(sim.state, id);
      return counter && moved(by, id, [{ sound: 'slip_torn', at: scannerOf(counter) }]);
    },

    'till.paid'({ till: id, customer, by, way, change, returned, instead }, { sim }, ears) {
      const counter = counterOf(sim.state, id);
      if (!counter) return null;
      const [at, tray] = [scannerOf(counter), placeAtTill(counter, 'tray')];
      // Out of the hand all together, then the drawer. With nothing to give the drawer is all there is.
      const given = pile(change, ears, { at: tray, every: POURED });
      const isCash = way !== 'card';
      const shut = change.length === 0 ? 0 : 0.18 + given.length * POURED;
      const receipt = isCash ? shut + 0.25 : 0.3;
      return [
        ...moved(by, id, [
          ...given,
          ...(isCash ? [{ sound: 'drawer_close' as const, at, delay: shut }] : []),
          ...[0, 1, 2].map((i): Hit => ({ sound: 'ui_print', bus: 'hands', at, delay: receipt + i * 0.12, gap: 0, weight: 0 })),
        ]),
        // "That is too much."
        ...moved(customer, id, [...pile(returned, ears, { at: tray, every: LAID, delay: 0.9 }), ...pile(instead, ears, { at: tray, every: LAID, delay: 1.7 })]),
      ];
    },

    'till.tipped': ({ till: id, customer, by, pieces }, { sim }, ears) => {
      const counter = counterOf(sim.state, id);
      if (!counter) return null;
      const [first, ...others] = pile(pieces, ears, { at: placeAtTill(counter, 'tray'), every: LAID, delay: 0.75 });
      return first ? moved(by === 0 ? 0 : customer, id, [{ ...first, weight: 1, ...(by === 0 && { caption: 'A coin for you' }) }, ...others]) : null;
    },

    /* -------------------------------------------------------------- when it does not go smoothly */

    'till.mistaken': ({ till: id, by, mistake }, { sim }) => {
      const counter = counterOf(sim.state, id);
      const caption = MISTAKES[mistake];
      return counter && caption ? moved(by, id, [{ sound: 'scan_miss', at: scannerOf(counter), ...(by === 0 && { caption }) }]) : null;
    },

    'till.waited'(event, ctx) {
      const { till: id, customer, sign } = event;
      const { state } = ctx.sim;
      const counter = counterOf(state, id);
      if (!counter) return null;
      const at = personAt(state, customer, counter);
      const caption = isOurs(state, id) ? { caption: sign < 3 ? 'Somebody at the counter shifts their weight' : 'A foot taps at the counter' } : {};
      if (sign < 3) return moved(customer, id, [{ sound: 'rustle', at, db: 5 + 3 * sign, weight: 1, ...caption }]);
      return moved(customer, id, [0, 1, 2].map((i) => ({ sound: groundAt(ctx, at.x, at.z), at: { ...at, y: 0.1 }, pitch: 3, db: 8, delay: i * 0.21, gap: 0, weight: 1 as const, ...caption })));
    },

    // The basket is put down harder than it had to be, and the money goes back into the purse.
    'till.abandoned'({ till: id, customer, pieces, units }, { sim: { state } }, ears) {
      const counter = counterOf(state, id);
      if (!counter) return null;
      const at = placeAtTill(counter, 'bag');
      return [
        ...moved(customer, id, [
          ...(units.length > 0 ? [{ sound: 'carton_put' as const, at, pitch: 3, db: 4, weight: 1 as const, caption: 'A basket is left on the counter' }] : []),
          ...pile(pieces, ears, { at: placeAtTill(counter, 'tray'), every: POURED, delay: 0.25 }),
        ]),
        ...(pieces.length > 0 ? moved(isOurs(state, id) ? 0 : customer, id, [{ sound: 'drawer_close', at: scannerOf(counter), delay: 0.6 }]) : []),
      ];
    },

    'till.leftBehind': ({ till: id, customer, point }) => moved(customer, id, [{ sound: 'carton_put', at: point, pitch: 4, db: -1, delay: 0.3 }]),

    /* -------------------------------------------------------------- bags and baskets */

    'till.bagTaken': ({ till: id, customer, point }) => moved(customer, id, [{ sound: 'into_bag', at: point, pitch: -2 }]),
    'till.collected': ({ till: id, by, point }) => moved(by, id, [{ sound: 'carton_take', at: point, pitch: 4 }]),
    'till.deposited': ({ till: id, by, point }) => moved(by, id, [{ sound: 'carton_put', at: point, pitch: 4, db: -2 }]),
    'basket.discarded': ({ by }, { sim }) => ({ sound: 'throw', ...(by !== 0 && { at: spotOfBody(sim.state, by), db: -OTHERS }) }),
    // Into the stack with the others.
    'basket.emptied': ({ by }, { sim }) => ({ sound: 'carton_put', pitch: 6, delay: 0.2, db: -6, ...(by !== 0 && { at: spotOfBody(sim.state, by), db: -6 - OTHERS }) }),

    // An apron, and a step up to the counter.
    'till.entered': ({ till: id, by }, { sim }) => {
      const counter = counterOf(sim.state, id);
      return counter && moved(by, id, [{ sound: 'rustle', at: by === 0 ? undefined : personAt(sim.state, by, counter), db: 7 }]);
    },
    'till.left': ({ till: id, by, why }, { sim }) => {
      const counter = counterOf(sim.state, id);
      return counter && why === 'left' ? moved(by, id, [{ sound: 'rustle', at: by === 0 ? undefined : personAt(sim.state, by, counter), db: 5, pitch: -2 }]) : null;
    },
  },

  silent: {
    'till.joined': 'the first thing on the belt is heard at once: till.laid',
    'till.totalled': 'the melody of the scanner has come to rest: till.rung',
    'till.done': 'the bag, the steps and the bell over the door are heard',
    'till.called': 'the steps of the next one are heard',
  },
};
