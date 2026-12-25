import { Rng } from '../engine/rng.ts';
import { tellGone } from './boarding.ts';
import { meets, type MoodDef } from './content.ts';
import type { Own, Rules } from './effects.ts';
import type { Antic } from './events.ts';
import { comes, news } from './goals.ts';
import { fromActs, makeParty } from './queue.ts';
import type { Bus, Party, Turn } from './state.ts';
import { bump, calm } from './strain.ts';
import type { World } from './world.ts';

// Stops with a mood: when one comes along, and what it does. What there is to win is always a share of the stake, which is what a
// comfortable full bus pays, so that it is worth the same in every act.

/** `share` = coins to win, in stakes. Bars are counted from the moment the door opens. */
export type MoodEffect =
  /** A tip that melts: `keep` of it is left after each honk, and they honk on this beat of every so many bars. */
  | { type: 'hurry'; share: number; keep: number; every: number; beat: number; shock: number }
  /** Who is pressed for longer than `after` seconds opens the umbrella. The others slide in, with this share of the shock, and tip. */
  | { type: 'umbrella'; after: number; slip: number; share: number; most: number }
  /** To be won by leaving with exactly so many people: somewhere between these shares of the room that is left for the hand. */
  | { type: 'exactly'; from: number; to: number; share: number }
  /** Coins on the ground. Each bar on this beat one bite of so many is gone, unless they have been chased away for the next `rest` bars. */
  | { type: 'thieves'; share: number; bites: number; beat: number; rest: number }
  /**
   * Another bus fills up like ours, from one share of the room that is left for the hand to the other, and leaves. With a `pace` above 1 it
   * is slow at first and hurries in the end. Whoever leaves before it, and fuller, gets its fares.
   */
  | { type: 'rival'; from: number; to: number; bars: number; pace: number; fares: number }
  /** Only this kind is waiting, behind their teacher if that kind is known. After `first` seconds of pressing one more hangs on, and another one after `each`. */
  | { type: 'chain'; kind: string; teacher: string; first: number; each: number; most: number; shock: number; share: number }
  /** A bet that doubles at each of these fills. A scream, and it is lost. */
  | { type: 'double'; marks: readonly number[]; share: number }
  /**
   * Somebody looks at the door, from the first of these beats to the second or from the second to the first of the next bar; `off` is the
   * share of bars in which they do not look at all. Unseen shoves are worth something, seen ones cost it.
   */
  | { type: 'watch'; turns: readonly [number, number]; off: number; share: number; fine: number; most: number }
  /** One in the queue who waits to be asked. Each shove before that adds to what she brings, up to so many. */
  | { type: 'bride'; kind: string; guests: number; share: number }
  /** At this fill somebody wants to get off again. They can if the door is left alone for one breath out within so many bars. */
  | { type: 'getOff'; after: number; bars: number; share: number };

/** What one sees at a glance, for the picture and for bots. */
export interface Glance {
  id: string;
  /** Coins that leaving now would bring besides the fares, and what a full stake is. */
  pot: number;
  stake: number;
  /** Coins that are in sight, but not won if the bus leaves now. */
  prize?: number;
  /** Bars until it is over. */
  left?: number;
  /** Leave with exactly so many, give or take `slack`; or with more than so many. */
  exactly?: number;
  slack?: number;
  above?: number;
  /** The pot gets smaller by the bar. */
  melts?: true;
  /** Share of it that is still there. */
  rest?: number;
  /** Reach for it: thieves are at the coins. */
  shoo?: boolean;
  /** Seconds of pressing: let go before this, or go on for that long. */
  tap?: number;
  hold?: number;
  /** Somebody looks at the door. */
  watched?: boolean;
  /** So many more people, and the pot doubles; how often it has, and whether it is lost. */
  more?: number;
  done?: number;
  lost?: boolean;
  /** Somebody in the queue who comes only if taken by hand, and has to be aboard. */
  guest?: number;
  /** Somebody aboard wants to get off: leave the door alone. */
  asks?: number;

  // Act II
  /** Something sits there, in parts of the belly; and as long as it says `press` the hand has to go there. */
  at?: { x: number; y: number };
  press?: { x: number; y: number };
  /** All air has to be out before the bus leaves: `rest` tells how flat it is, 1 = as flat as can be. */
  flat?: true;
  /** Your shoves come again at these places (bars, with the phase after the point), the next one first. */
  echoes?: number[];

  // Act III
  /** Something lies in the door: reach for it before the next shove. */
  pick?: boolean;
  /** Not through this opening. */
  taken?: string;
  /** One sees nothing: until the next perfect shove, or for a while after it. */
  dark?: boolean;
}

const get = (bus: Bus, own: Own, what = ''): number => bus.trip.used[own.key + what] ?? 0;
const set = (bus: Bus, own: Own, what: string, n: number): number => (bus.trip.used[own.key + what] = n);
const add = (bus: Bus, own: Own, what = '', n = 1): number => set(bus, own, what, get(bus, own, what) + n);
/** The same stop is always the same: chance, but none that anybody could try again. */
export const lot = (w: World, bus: Bus, what: string | number): number => new Rng(`${w.state.seed} ${bus.place} ${what}`).next();
/** What a comfortable full bus pays, in regular fares, and as many times of that as the act says. */
export const stake = (w: World, bus: Bus): number => w.live(bus).sheet.room * w.live(bus).sheet.stake;
const antic = (w: World, bus: Bus, own: Own, what: Antic, n = 0, party?: Party): void =>
  w.emit({ type: 'antic', level: bus.level, mood: own.from, what, n, ...(party && { party }) });

export const MOOD_RULES: Rules<MoodEffect> = {
  hurry: {
    beat(e, own, w, bus, beat) {
      if (beat !== e.beat || add(bus, own, '.bars') % e.every !== 0) return;
      bump(w, bus, own.from, e.shock * (0.4 + w.live(bus).fill));
      antic(w, bus, own, 'honk', add(bus, own));
    },
    pay: (e, own, w, bus, bill) => void (bill.tips += e.share * stake(w, bus) * e.keep ** get(bus, own)),
    tell: (e, own, _w, bus) => ({ melts: true, rest: e.keep ** get(bus, own) }),
  },

  umbrella: {
    judge(e, _own, _w, _bus, push) {
      if (push.by === 'you' && push.held <= e.after) push.rough *= e.slip;
    },
    step(e, own, w, bus) {
      const { hand } = bus;
      if (!hand || hand.held <= e.after || get(bus, own, '.open') === hand.party.id) return;
      set(bus, own, '.open', hand.party.id);
      antic(w, bus, own, 'umbrella', 0, hand.party);
    },
    shoved(e, own, w, bus, shove) {
      const [party] = shove.parties;
      if (shove.by !== 'you' || get(bus, own, '.open') === party!.id) return;
      set(bus, own, '', Math.min(e.most, get(bus, own) + e.share));
      antic(w, bus, own, 'dry', get(bus, own) / e.most, party);
    },
    pay: (_e, own, w, bus, bill) => void (bill.tips += get(bus, own) * stake(w, bus)),
    tell: (e) => ({ tap: e.after }),
  },

  exactly: {
    // Fixed when the door opens. At least a few shoves away, so that nobody has it for nothing.
    ready(e, own, w, bus) {
      const [have, unit] = [seated(w, bus), Math.max(1, Math.round(w.live(bus).unit))];
      const n = Math.round(filled(w, bus, e.from + (e.to - e.from) * lot(w, bus, own.key)));
      // It can be had by whole shoves: whoever has two hands need not know how to let in just one.
      set(bus, own, '', have + unit * Math.max(3, Math.round((n - have) / unit)));
    },
    pay(e, own, w, bus, bill) {
      if (Math.abs(bill.people - get(bus, own)) <= slack(w, bus)) bill.tips += e.share * stake(w, bus);
    },
    tell: (e, own, w, bus) => ({ exactly: get(bus, own), slack: slack(w, bus), prize: e.share * stake(w, bus) }),
  },

  thieves: {
    beat(e, own, w, bus, beat) {
      if (beat !== e.beat || get(bus, own) >= e.bites) return;
      if (get(bus, own, '.away') > 0) {
        if (add(bus, own, '.away', -1) === 0) antic(w, bus, own, 'land', 1 - get(bus, own) / e.bites);
      } else antic(w, bus, own, 'steal', 1 - add(bus, own) / e.bites);
    },
    use(e, own, w, bus) {
      if (bus.phase !== 'board') return 'not-now';
      if (bus.hand) return 'hand-full';
      if (get(bus, own, '.away') === e.rest || get(bus, own) >= e.bites) return 'nothing-to-use';
      set(bus, own, '.away', e.rest);
      antic(w, bus, own, 'shoo', 1 - get(bus, own) / e.bites);
      return null;
    },
    pay: (e, own, w, bus, bill) => void (bill.tips += e.share * stake(w, bus) * (1 - get(bus, own) / e.bites)),
    tell: (e, own, _w, bus) => ({ melts: true, rest: 1 - get(bus, own) / e.bites, shoo: get(bus, own, '.away') === 0 && get(bus, own) < e.bites }),
  },

  rival: {
    ready(e, own, w, bus) {
      set(bus, own, '', Math.round(filled(w, bus, e.from)));
      set(bus, own, '.from', get(bus, own));
      set(bus, own, '.to', Math.round(filled(w, bus, e.to)));
    },
    beat(e, own, w, bus, beat) {
      const bars = get(bus, own, '.bars');
      if (bars >= e.bars) return;
      const now = beat === 0 ? add(bus, own, '.bars') : bars;
      if (now >= e.bars) return antic(w, bus, own, 'gone', get(bus, own));
      const [from, to] = [get(bus, own, '.from'), get(bus, own, '.to')];
      const n = Math.min(to, Math.round(from + (to - from) * ((now + beat / 9) / (e.bars - 0.5)) ** e.pace));
      // They get in on the beats, like everybody.
      if ((beat === 2 || beat === 6 || beat === 8) && n > get(bus, own)) antic(w, bus, own, 'boards', set(bus, own, '', n));
    },
    pay(e, own, _w, bus, bill) {
      if (get(bus, own, '.bars') < e.bars && bill.people > get(bus, own)) bill.tips += e.fares * get(bus, own);
    },
    tell: (e, own, w, bus) => ({ prize: e.fares * get(bus, own), above: get(bus, own), left: Math.max(0, e.bars - get(bus, own, '.bars') - w.state.breath.phase) }),
  },

  chain: {
    comes: (e, _own, w, bus) => void (w.state.met.includes(e.teacher) && brings(w, bus, e.teacher)),
    // From Act II on others wait between them: a stop without a single family or team would be a poor one.
    who: (e, w) => (w.acts.length > 1 && w.state.nextId % 2 === 0 ? undefined : e.kind),
    along: (e, _own, w, bus, held) => links(e, w, bus, held),
    judge(e, _own, w, bus, push) {
      const more = push.parties.length - w.live(bus).sheet.hands;
      if (push.by === 'you' && more > 0) push.rough *= 1 + e.shock * more;
    },
    step(e, own, w, bus) {
      const n = bus.hand ? Math.min(bus.queue.length, links(e, w, bus, bus.hand.held)) : 0;
      if (n > get(bus, own, '.now')) antic(w, bus, own, 'chain', n, bus.hand!.party);
      set(bus, own, '.now', n);
    },
    shoved(_e, own, w, bus, shove) {
      if (shove.by === 'you') add(bus, own, '', Math.max(0, shove.parties.length - w.live(bus).sheet.hands));
    },
    pay: (e, own, w, bus, bill) => void (bill.tips += Math.min(1.4, e.share * get(bus, own)) * stake(w, bus)),
    tell: (e) => ({ hold: e.first + e.each * (e.most - 1) }),
  },

  double: {
    shoved(e, own, w, bus) {
      if (get(bus, own, '.lost')) return;
      const n = e.marks.filter((m) => w.live(bus).packed >= m).length;
      if (n > get(bus, own)) antic(w, bus, own, 'double', set(bus, own, '', n));
    },
    step(_e, own, w, bus) {
      if (bus.scream === null || get(bus, own, '.lost')) return;
      set(bus, own, '.lost', 1);
      antic(w, bus, own, 'lost', get(bus, own));
    },
    pay(e, own, w, bus, bill) {
      const n = get(bus, own);
      if (n > 0 && !get(bus, own, '.lost')) bill.tips += e.share * stake(w, bus) * 2 ** (n - e.marks.length);
    },
    tell(e, own, w, bus) {
      const { sheet, packed } = w.live(bus);
      const [done, mark] = [get(bus, own), e.marks[get(bus, own)]];
      // Those who wait are counted as they are, the others behind them as one seat each.
      let [need, more] = [((mark ?? 0) - packed) * sheet.room - 1e-6, 0];
      for (const p of bus.queue) if (need > 0) [need, more] = [need - p.load, more + p.people];
      const first = done === 0 ? { prize: e.share * stake(w, bus) * 2 ** (1 - e.marks.length) } : {};
      return { done, lost: get(bus, own, '.lost') > 0, ...first, ...(mark !== undefined && { more: more + Math.max(0, Math.ceil(need)) }) };
    },
  },

  watch: {
    beat(e, own, w, bus, beat) {
      const turn = e.turns.indexOf(beat);
      if (turn < 0) return;
      const x = lot(w, bus, w.state.breath.bar);
      const looks = x >= e.off && x >= (1 + e.off) / 2 === (turn === 0) ? 1 : 0;
      if (looks === get(bus, own, '.looks')) return;
      set(bus, own, '.looks', looks);
      antic(w, bus, own, looks ? 'looks' : 'looksAway');
    },
    shoved(e, own, w, bus, shove) {
      if (shove.by !== 'you') return;
      const seen = get(bus, own, '.looks') > 0;
      set(bus, own, '', Math.min(e.most, Math.max(0, get(bus, own) + (seen ? -e.fine : e.share))));
      antic(w, bus, own, seen ? 'seen' : 'unseen', get(bus, own) / e.most, shove.parties[0]);
    },
    pay: (_e, own, w, bus, bill) => void (bill.tips += get(bus, own) * stake(w, bus)),
    tell: (_e, own, _w, bus) => ({ watched: get(bus, own, '.looks') > 0 }),
  },

  bride: {
    comes: (e, _own, w, bus) => brings(w, bus, e.kind),
    stays: (e, party) => party.kind === e.kind,
    shoved(e, own, w, bus, shove) {
      const her = shove.parties.find((p) => p.kind === e.kind);
      if (her) antic(w, bus, own, 'bride', get(bus, own) / e.guests, her);
      else if (shove.by === 'you' && get(bus, own) < e.guests && bus.queue.some((p) => p.kind === e.kind)) antic(w, bus, own, 'gold', add(bus, own) / e.guests, shove.parties[0]);
    },
    pay(e, own, w, bus, bill) {
      if (bus.riders.some((p) => p.kind === e.kind)) bill.tips += (e.share * stake(w, bus) * get(bus, own)) / e.guests;
    },
    tell(e, own, w, bus) {
      const her = bus.queue.find((p) => p.kind === e.kind);
      return { rest: get(bus, own) / e.guests, prize: (e.share * stake(w, bus) * get(bus, own)) / e.guests, ...(her && { guest: her.id }) };
    },
  },

  getOff: {
    beat(e, own, w, bus, beat) {
      const who = bus.riders.find((p) => p.id === get(bus, own, '.who'));
      if (!who) {
        const first = bus.riders.find((p) => !p.season && p.people > 0);
        if (get(bus, own, '.who') || beat !== 1 || w.live(bus).fill < e.after || !first) return;
        set(bus, own, '.who', first.id);
        return antic(w, bus, own, 'asks', 0, first);
      }
      if (get(bus, own, '.bars') > e.bars) return;
      if (beat === 6) set(bus, own, '.quiet', bus.hand ? 0 : 1);
      if (beat !== 0) return;
      if (get(bus, own, '.quiet')) {
        bus.riders = bus.riders.filter((p) => p !== who);
        w.touch(bus);
        calm(bus, 1);
        set(bus, own, '', 1);
        tellGone(w, bus, [who], 'spilled');
        antic(w, bus, own, 'off', 1, who);
      } else if (add(bus, own, '.bars') > e.bars) antic(w, bus, own, 'stays', 0, who);
    },
    shoved: (_e, own, _w, bus) => void set(bus, own, '.quiet', 0),
    pay: (e, own, w, bus, bill) => void (bill.tips += e.share * stake(w, bus) * get(bus, own)),
    tell(e, own, w, bus) {
      const who = get(bus, own, '.who');
      return who && !get(bus, own) && get(bus, own, '.bars') <= e.bars ? { asks: who, left: e.bars + 1 - get(bus, own, '.bars'), prize: e.share * stake(w, bus) } : {};
    },
  },
};

/** One of this kind is already waiting as the stop comes into sight. */
function brings(w: World, bus: Bus, id: string): void {
  const kind = w.book.kinds.get(id)!;
  const { bundle, groups } = w.live(bus).sheet;
  // Where every head counts it is one of those who are there.
  const theirs = fromActs(w, bus, bundle, false);
  if (theirs === null) return;
  const party = theirs ? { ...theirs, kind: kind.id } : makeParty(w, kind, bundle, groups);
  bus.queue.push(party);
  w.emit({ type: 'joined', level: bus.level, party });
}

/** Who is in before the first shove. */
const seated = (w: World, bus: Bus): number => w.live(bus).people + bus.trip.walkOns;
/** People, when the hand has filled this share of what they leave free. */
const filled = (w: World, bus: Bus, share: number): number => seated(w, bus) + share * Math.max(0, w.live(bus).sheet.room - w.live(bus).load - bus.trip.walkOns);

/** So many more or less still look right when they come by the dozen: whoever shoves with all hands can always hit it. */
function slack(w: World, bus: Bus): number {
  const { sheet, unit } = w.live(bus);
  return unit > sheet.hands ? Math.ceil(0.55 * unit) : 0;
}

/** Somebody counts heads, and wants so many. Whoever helps at the door leaves the last ones to the player. */
export const wanted = (w: World, bus: Bus): number | null => {
  const x = w.live(bus).effects.find((y) => y.effect.type === 'exactly');
  return x ? get(bus, x) : null;
};

/** How many hang on. Where there is no room left they let go of each other: nobody bursts because they did not know. */
function links(e: Extract<MoodEffect, { type: 'chain' }>, w: World, bus: Bus, held: number): number {
  const { load, sheet, unit } = w.live(bus);
  const fit = Math.floor(((0.72 * sheet.room - load) * sheet.hands) / unit) - sheet.hands;
  return held < e.first ? 0 : Math.max(0, Math.min(e.most, fit, 1 + Math.floor((held - e.first) / e.each)));
}

// When

/** Between two of them there is a plain stop, or two. */
const PLAIN = [1, 2] as const;

/** A stop comes into sight. Is anything going on there? New ones come in the order of the data, one at a time; after that, any but the last. */
export function pickMood(w: World, bus: Bus): string | null {
  const { state } = w;
  const { moods } = state;
  const turn = turnOf(w, bus);
  if (!turn) return null;
  if (turn.wait > 0) {
    turn.wait--;
    return null;
  }
  // Somebody new has the stop to themselves.
  if (bus.trip.debut !== null) return null;
  const may = (m: MoodDef): boolean =>
    (m.inside ?? false) === bus.level > 0 && state.stats.trips >= (m.after ?? 0) && meets(state, { ...m.meet, best: 0 }) && (moods.seen[m.id] !== undefined || comes(w, m.meet?.best)) && !(m.until && meets(state, m.until)) &&
    (moods.seen[m.id] ?? 0) < (m.most ?? Infinity) && m.id !== turn.last;
  const due = [...w.book.moods.values()].filter(may);
  const next = due.find((m) => !moods.seen[m.id]) ?? (due.length > 0 ? w.random((r) => r.weighted(due, (m) => 1 / moods.seen[m.id]! ** 2)) : null);
  if (!next) return null;
  moods.seen[next.id] = (moods.seen[next.id] ?? 0) + 1;
  turn.last = next.id;
  turn.wait = w.random((r) => r.pick(PLAIN));
  news(w, 'mood', next.id);
  w.emit({ type: 'mood', level: bus.level, id: next.id });
  return next.id;
}

/** The street has its own list, and an act may keep one for its buses. */
function turnOf(w: World, bus: Bus): Turn | null {
  if (bus.level === 0) return w.state.moods;
  for (const act of w.acts) {
    const turn = act.turn?.(w, w.layer(act), bus);
    if (turn) return turn;
  }
  return null;
}

/** What is going on, as one sees it. */
export function glanceAt(w: World, bus: Bus, pot: number): Glance | null {
  const id = bus.trip.mood;
  if (id === null) return null;
  const glance: Glance = { id, pot, stake: Math.round(stake(w, bus) * w.live(bus).sheet.fare) };
  for (const x of w.live(bus).effects) if (x.from === id) Object.assign(glance, x.rule.tell?.(x.effect, x, w, bus));
  if (glance.prize !== undefined) glance.prize = Math.round(glance.prize * w.live(bus).sheet.fare);
  return glance;
}
