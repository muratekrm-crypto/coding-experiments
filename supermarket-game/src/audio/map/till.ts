/**
 * The checkout. Everything sounds from its place on the counter, whoever does it. What the player does is in front; staff
 * and customers do the same more softly, and a till that somebody else serves at sings lower and a melody of its own.
 */
import { tillRules } from '../../data/tills';
import { DRAWER, DROPPED, FALLS, FRIEND, GIVEN, goodbyeOf, LAID, MOST_COINS, POURED, pouredAfter, PRINTS, quickAfter, SETTLES, TIP, WEIGHED, weighedAfter } from '../../game/till/pace';
import { secondsTo } from '../../render/hands/timing';
import { isNote, PIECES, type Piece as Money } from '../../shared/coins';
import { toWorld } from '../../shared/grid';
import type { Piece } from '../../sim/state/shop';
import { placeAtTill, pointOnBelt, type Mistake } from '../../sim/state/tills';
import type { WorldState } from '../../sim/types';
import type { Range } from '../notes';
import type { Ears, Hit, Loop, SoundMap } from '../rules';
import { groundAt, spotOfBody } from '../places';
import type { Spot } from '../space';
import { rangeOf } from '../takes';
import { touchOf } from './stock';

/** Decibels by which staff and customers are softer than the player. */
const OTHERS = 5;
/** Seconds between two notes of the scanner if several things go over it at once. */
const SCANS_APART = 0.075;
/** Of many things or coins at once so many are heard; more are only longer and not richer. */
const MOST_IN_BAG = 3;
const MOST_SWEPT = 3;
/** Seconds after the lever is pulled until the pen is on the paper, and how long it takes to write a name. */
const WRITES = tillRules.customer.signsAfter + 0.32;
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
/** And the tick at which the last thing was rung up there. */
const rings = new Map<number, number>();

/* ------------------------------------------------------------------ places and people */

const counterOf = ({ shop }: WorldState, till: number): Piece | null => shop.furniture[till] ?? null;

const scannerOf = (counter: Piece): Spot => pointOnBelt(counter, { at: 0, side: 0 });
/** The till itself, with drawer and receipt. */
const tillOf = (counter: Piece): Spot => ({ ...toWorld(TILL, counter), y: TILL.y });
const picturesOf = (counter: Piece): Spot => ({ ...toWorld(PICTURES, counter), y: PICTURES.y });
const panOf = (counter: Piece): Spot => ({ ...toWorld(PAN, counter), y: PAN.y });
/** On the counter, in metres of its own: the till, the keys with pictures, the pan of the scale. */
const TILL = { x: 0.96, y: 1.05, z: 0.18 };
const PICTURES = { x: -0.375, y: 0.95, z: -0.397 };
const PAN = { x: -0.49, y: 1.05, z: 0.205 };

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

interface Pile {
  at: Spot;
  /** Seconds until the first one, and from one to the next. */
  delay?: number;
  every: number;
  most?: number;
  sound?: 'coin' | 'coin_tray';
}

/** Several of them, one after the other. */
function pile(pieces: readonly Money[], ears: Ears, { at, delay = 0, every, most = MOST_COINS, sound = 'coin_tray' }: Pile): Hit[] {
  const count = Math.min(pieces.length, most);
  return Array.from({ length: count }, (_, i) => ({
    ...money(pieces[Math.floor((i * pieces.length) / count)] as Money, sound, ears), at, delay: delay + i * every, gap: 0, db: i === 0 ? 0 : -1.5,
  }));
}

/** Lines of the receipt that come out of the slot one after the other. */
const lines = (at: Spot, count: number, delay = 0): Hit[] =>
  Array.from({ length: count }, (_, i) => ({ sound: 'ui_print', bus: 'hands', at, delay: delay + i * PRINTS * 1.6, gap: 0, db: -3, weight: 0 }));

/** The receipt is torn off its roll, by the left hand of the player as soon as that is there. */
const torn = (at: Spot, isMine: boolean): Hit => ({ sound: 'ui_tear', bus: 'hands', at, db: -2, delay: isMine ? secondsTo('tear', 'grips') : 0.02, weight: 0 });

/** Goods, one after the other, and under them brass. */
export function intoPan(counter: Piece, product: string, count: number, delay: number): Hit[] {
  const at = panOf(counter);
  return Array.from({ length: Math.min(count, MOST_IN_BAG) }, (_, i) => delay + i * WEIGHED.apart).flatMap((then, i): Hit[] => [
    { sound: `pour_${touchOf(product)}`, at, delay: then, gap: 0, db: -2 - i }, { sound: 'coin_tray', at, delay: then, gap: 0, pitch: -7 + i, db: -9 - i },
  ]);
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
  reset() {
    belts.clear();
    rings.clear();
  },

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

    'till.laid': ({ till: id, customer, unit, product, point, after }) => {
      // Rubber takes the note out of them, so they do not sing like a carton that is poured. No two units are quite the same.
      return moved(customer, id, [{ sound: `belt_${touchOf(product)}`, at: point, pitch: 0.8 * ((unit % 3) - 1), delay: after, db: 4 }]);
    },

    // A bar of wood.
    'till.divided': ({ till: id, customer, point }) => moved(customer, id, [{ sound: 'furniture_put', at: point, pitch: 9, db: -5 }]),
    'till.undivided': ({ till: id, point }) => moved(-1, id, [{ sound: 'furniture_put', at: point, pitch: 11, db: -7 }]),

    'till.rung'({ till: id, by, how, units, product, left }, { sim }, ears) {
      const counter = counterOf(sim.state, id);
      if (!counter) return null;
      const who = by === 0 ? 'own' : 'other';
      const note = ears.next(by === 0 ? 'scan' : `scan ${id}`, SCANNERS[who], left === 0);
      const isWeighed = how === 'weigh';
      // Without bars the glass has nothing to say: what was typed sings at the till.
      const at = isWeighed ? picturesOf(counter) : how === 'type' ? tillOf(counter) : scannerOf(counter);
      const bag = placeAtTill(counter, 'bag');
      // As quick as the hand: src/game/till/counter.ts.
      const quick = quickAfter((sim.state.tick - (rings.get(id) ?? -Infinity)) / 10);
      const lands = secondsTo('scan', 'lands') * quick + SETTLES + (isWeighed ? weighedAfter(by === 0) : 0);
      rings.set(id, sim.state.tick);
      return moved(by, id, [
        { sound: 'scan', at, note, apart: SCANS_APART },
        // The key with the picture. Whoever works by themselves has put the goods into the pan only now.
        ...(isWeighed ? [{ sound: 'switch_on' as const, at, db: -5, gap: 0 }] : []),
        ...(isWeighed && by !== 0 ? intoPan(counter, product, units.length, WEIGHED.lands) : []),
        ...lines(tillOf(counter), 1),
        ...units.slice(0, MOST_IN_BAG).map((_, i): Hit => ({ sound: 'into_bag', at: bag, delay: lands + i * 0.11, apart: SCANS_APART, db: -5, weight: 1 })),
      ]);
    },

    // The key with the red letters, and the last lines of the receipt. The purse: people.ts.
    'till.totalled'({ till: id }, { sim }) {
      const counter = counterOf(sim.state, id);
      return counter && moved(sim.state.tills[id]?.operator ?? -1, id, [{ sound: 'switch_on', at: tillOf(counter), db: -3, pitch: -2 }, ...lines(tillOf(counter), 3, 0.08)]);
    },

    'till.declined': ({ till: id, customer }, { sim: { state } }) => {
      const counter = counterOf(state, id);
      return counter && moved(customer, id, [{ sound: 'rustle', at: personAt(state, customer, counter), db: 9, weight: 2, ...(isOurs(state, id) && { caption: 'Not that one after all' }) }]);
    },

    // A fingertip on it: this one? And the wheels of the till roll to what they say.
    'till.asked'({ till: id, by, product, point }, { sim }) {
      const counter = counterOf(sim.state, id);
      if (!counter) return null;
      return moved(by, id, [
        { sound: `touch_${touchOf(product)}`, at: point, db: 9, gap: 0 },
        ...[0, 1, 2].map((i): Hit => ({ sound: 'ui_step', bus: 'hands', at: tillOf(counter), delay: 0.04 + i * 0.045, gap: 0, pitch: -3, db: 3 })),
      ]);
    },

    'till.setAside': ({ till: id, by, product, point }, _, ears) => {
      const touch = touchOf(product);
      return moved(by, id, [
        { sound: `take_${touch}`, at: point },
        { sound: `pour_${touch}`, at: point, note: ears.rank(rangeOf(`pour_${touch}`), 0, 8), delay: secondsTo('scan', 'lands') + DROPPED, db: -3 },
      ]);
    },

    /* -------------------------------------------------------------- money and cards */

    'till.tendered'({ till: id, customer, way, pieces, point }, { sim }, ears) {
      const counter = counterOf(sim.state, id);
      if (!counter) return null;
      const friend: Hit = { sound: 'tag_down', at: point, db: -3, pitch: 2, delay: FRIEND.leaves + FRIEND.falls };
      if (way === 'card') return moved(customer, id, [{ sound: 'tag_down', at: point, db: 1, delay: FALLS }, friend]);
      const drawer: Hit = { sound: 'drawer_open', at: tillOf(counter), bell: DRAWER_BELL, delay: DRAWER };
      const isMine = isOurs(sim.state, id);
      return [
        ...moved(customer, id, [...pile(pieces, ears, { at: point, every: LAID, delay: FALLS }), friend]),
        // The bell is for whoever serves: at the own till it is as loud as all that one does.
        ...moved(isMine ? 0 : customer, id, [drawer, torn(tillOf(counter), isMine)]),
      ];
    },

    'till.given': ({ till: id, by, piece }, { sim }, ears) => {
      const counter = counterOf(sim.state, id);
      return counter && moved(by, id, [{ ...money(piece, 'coin', ears), at: tillOf(counter), apart: POURED }]);
    },
    // Back among the others.
    'till.takenBack': ({ till: id, by, piece }, { sim }, ears) => {
      const counter = counterOf(sim.state, id);
      return counter && moved(by, id, [{ ...money(piece, 'coin_tray', ears), at: tillOf(counter), apart: POURED, db: -3 }]);
    },

    // Up from the tray, and under the slip.
    'till.cardLaid': ({ till: id, by }, { sim }) => {
      const counter = counterOf(sim.state, id);
      if (!counter) return null;
      const at = placeAtTill(counter, 'sign');
      return moved(by, id, [{ sound: 'tag_up', at, pitch: -1 }, { sound: 'tag_down', at, pitch: -3, delay: secondsTo('card', 'lands') }]);
    },
    // Ka-chunk, and the other hand has the receipt; and then the customer signs.
    'till.leverPulled'({ till: id, customer, by }, { sim }) {
      const counter = counterOf(sim.state, id);
      if (!counter) return null;
      const at = placeAtTill(counter, 'sign');
      const [grips, lands] = [secondsTo('pull', 'grips'), secondsTo('pull', 'lands')];
      return [
        ...moved(by, id, [{ sound: 'imprint_there', at, delay: by === 0 ? 0 : grips }, { sound: 'imprint_back', at, delay: lands }, torn(tillOf(counter), by === 0)]),
        ...moved(customer, id, [{ sound: 'ui_write', bus: 'hands', at, delay: WRITES, db: 9 }]),
      ];
    },
    // The pen is laid down: now the slip can be torn off.
    'till.signed': ({ till: id, customer }, { sim }) => {
      const counter = counterOf(sim.state, id);
      return counter && moved(customer, id, [{ sound: 'tag_up', at: placeAtTill(counter, 'sign'), pitch: 2, db: 1 }]);
    },
    'till.slipTorn': ({ till: id, by }, { sim }) => {
      const counter = counterOf(sim.state, id);
      return counter && moved(by, id, [{ sound: 'slip_torn', at: placeAtTill(counter, 'sign') }]);
    },

    'till.paid'({ till: id, customer, by, way, change, tendered, returned, instead, service }, { sim }, ears) {
      const counter = counterOf(sim.state, id);
      if (!counter) return null;
      const [at, tray, hands] = [tillOf(counter), placeAtTill(counter, 'tray'), placeAtTill(counter, 'hands')];
      const times = goodbyeOf({ way, isPleased: service >= tillRules.customer.pleasedFrom, returned: returned.length, instead: instead.length });
      const isCash = way !== 'card';
      // From one hand into another there is no brass. The receipt goes along, and is heard where there is nothing else.
      const given: Hit[] = change.length > 0
        ? pile(change, ears, { at: hands, every: pouredAfter(1, change.length), delay: GIVEN, sound: 'coin' })
        : isCash ? [{ sound: 'note', at: hands, delay: GIVEN, pitch: 3, db: -5 }] : [];
      return [
        ...moved(by, id, [
          // Whoever hands over hears that at once: the hand closes round it.
          ...(isCash ? [{ sound: 'rustle' as const, at: hands, db: 6, gap: 0 }] : []),
          ...given,
          ...(times.stamp === null ? [] : [{ sound: 'ui_stamp' as const, bus: 'hands' as const, at: tray, delay: times.stamp, db: 5, weight: 2 as const, ...(by === 0 && { caption: 'A stamp comes down' }) }]),
          ...(times.sweep === null ? [] : pile(tendered, ears, { at: tray, every: POURED, delay: times.sweep - secondsTo('gather', 'lands') + secondsTo('gather', 'grips'), most: MOST_SWEPT }).map((hit) => ({ ...hit, db: -5, weight: 0 as const }))),
          ...(times.shut === null ? [] : [{ sound: 'drawer_close' as const, at, delay: times.shut }]),
        ]),
        // "That is too much."
        ...moved(customer, id, [...pile(returned, ears, { at: tray, every: LAID, delay: times.returned }), ...pile(instead, ears, { at: hands, every: pouredAfter(1, instead.length), delay: times.instead, sound: 'coin' })]),
      ];
    },

    'till.tipped': ({ till: id, customer, by, pieces }, { sim }, ears) => {
      const counter = counterOf(sim.state, id);
      if (!counter) return null;
      const [first, ...others] = pile(pieces, ears, { at: placeAtTill(counter, 'tray'), every: LAID, delay: TIP.leaves + TIP.falls });
      return first ? moved(by === 0 ? 0 : customer, id, [{ ...first, weight: 1, ...(by === 0 && { caption: 'A coin for you' }) }, ...others]) : null;
    },

    /* -------------------------------------------------------------- when it does not go smoothly */

    'till.mistaken': ({ till: id, by, mistake }, { sim }) => {
      const counter = counterOf(sim.state, id);
      const caption = MISTAKES[mistake];
      if (!counter || !caption) return null;
      const isKey = mistake === 'wrong_key';
      const at = isKey ? picturesOf(counter) : tillOf(counter);
      return moved(by, id, [{ sound: 'scan_miss', at, ...(by === 0 && { caption }) }, ...(isKey ? [{ sound: 'switch_on' as const, at, db: -5, gap: 0 }] : [])]);
    },

    'till.waited'(event, ctx) {
      const { till: id, customer, sign } = event;
      const { state } = ctx.sim;
      const counter = counterOf(state, id);
      if (!counter) return null;
      const at = personAt(state, customer, counter);
      const caption = isOurs(state, id) ? { caption: sign < 3 ? 'Somebody at the counter shifts their weight' : 'A foot taps at the counter' } : {};
      if (sign < 3) return moved(customer, id, [{ sound: 'rustle', at, db: 5 + 3 * sign, weight: 1, ...caption }]);
      return moved(customer, id, [0, 1, 2].map((i) => ({ sound: `tread_leather_${groundAt(state, at.x, at.z)}`, at: { ...at, y: 0.1 }, pitch: 3, db: 8, delay: i * 0.21, gap: 0, weight: 1 as const, ...caption })));
    },

    // The basket is put down harder than it had to be, and the money goes back into the purse.
    'till.abandoned'({ till: id, customer, pieces, units }, { sim: { state } }, ears) {
      const counter = counterOf(state, id);
      if (!counter) return null;
      const at = placeAtTill(counter, 'bag');
      return [
        ...moved(customer, id, [
          ...(units.length > 0 ? [{ sound: 'basket_slam' as const, at, db: 9, weight: 1 as const, caption: 'A basket is slammed on the counter' }] : []),
          ...pile(pieces, ears, { at: placeAtTill(counter, 'tray'), every: POURED, delay: 0.25 }),
        ]),
        ...(pieces.length > 0 ? moved(isOurs(state, id) ? 0 : customer, id, [{ sound: 'drawer_close', at: tillOf(counter), delay: 0.5 }]) : []),
      ];
    },

    /** Whoever stands at the till has only had second thoughts. Whoever comes out of the line has had enough of it. */
    'till.leftBehind'({ till: id, customer, point }, { sim: { state } }) {
      const isServed = state.tills[id]?.visits.some((visit) => visit.customer === customer);
      return moved(customer, id, [isServed ? { sound: 'basket_down', at: point, db: 5, delay: 0.3 } : { sound: 'basket_slam', at: point, db: 7, delay: 0.3 }]);
    },

    /* -------------------------------------------------------------- bags and baskets */

    'till.bagTaken': ({ till: id, customer, point }) => moved(customer, id, [{ sound: 'bag_up', at: point, db: 6 }]),
    'till.collected': ({ till: id, by, point }) => moved(by, id, [{ sound: 'basket_take', at: point, db: 5 }]),
    'till.deposited': ({ till: id, by, point }) => moved(by, id, [{ sound: 'basket_down', at: point, db: 5 }]),
    'basket.discarded': ({ by }, { sim }) => ({ sound: 'throw', ...(by !== 0 && { at: spotOfBody(sim.state, by), db: -OTHERS }) }),
    // Into the stack with the others.
    'basket.emptied': ({ by }, { sim }) => ({ sound: 'basket_down', pitch: 1, delay: 0.2, db: 4, ...(by !== 0 && { at: spotOfBody(sim.state, by), db: 4 - OTHERS }) }),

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
    'till.done': 'the bag, the steps and the bell over the door are heard',
    'till.called': 'the steps of the next one are heard',
  },
};
