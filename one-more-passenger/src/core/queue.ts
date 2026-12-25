import { meets, REGULAR, type KindDef } from './content.ts';
import { comes, news } from './goals.ts';
import type { Bus, Party } from './state.ts';
import type { World } from './world.ts';

/** `armful`: how many of the ordinary size, for when single people are too few to matter. Of whole teams there are `groups`; of guests there is one. */
export function makeParty(w: World, kind: KindDef, armful = 1, groups = 1): Party {
  const { people = 1, room = 1, fare = 1 } = kind;
  const times = !kind.whole ? armful : kind.weight > 0 ? groups : 1;
  return { id: w.state.nextId++, kind: kind.id, people: people * times, load: room * times, fare: fare * times, season: false };
}

/** Everybody within reach, and as many behind them as come along with one shove. */
export const queueLength = (w: World, bus: Bus): number => {
  const { reach, hands } = w.live(bus).sheet;
  return reach + hands;
};

/** New people at the end, until the queue is as long as it should be. */
export function refill(w: World, bus: Bus): void {
  while (bus.queue.length < queueLength(w, bus)) {
    const party = nextInLine(w, bus);
    if (!party) break;
    bus.queue.push(party);
    w.emit({ type: 'joined', level: bus.level, party });
  }
  // Whoever waits to be asked lets the others go first, and stays within reach.
  const at = bus.queue.findIndex((p) => w.live(bus).effects.some((x) => x.rule.stays?.(x.effect, p)));
  const place = Math.min(2, bus.queue.length - 1);
  if (at >= 0 && at !== place) bus.queue.splice(place, 0, ...bus.queue.splice(at, 1));
}

function nextInLine(w: World, bus: Bus): Party | null {
  const { bundle, groups } = w.live(bus).sheet;
  const theirs = fromActs(w, bus, bundle, false);
  return theirs === undefined ? makeParty(w, w.book.kinds.get(pickKind(w, bus))!, bundle, groups) : theirs;
}

/** What the acts say about who comes, the latest first. null = nobody is left, undefined = the usual people. */
export function fromActs(w: World, bus: Bus, heads: number, walksOn: boolean): Party | null | undefined {
  for (let i = w.acts.length - 1; i >= 0; i--) {
    const act = w.acts[i]!;
    const party = act.fetch?.(w, w.layer(act), bus, heads, walksOn);
    if (party !== undefined) return party;
  }
  return undefined;
}

/** Of what kind the next one is. `among`: those who come here at all. */
export function pickKind(w: World, bus: Bus, among: readonly string[] = w.state.met): string {
  const waiting = (id: string): number => bus.queue.reduce((n, p) => n + (p.kind === id ? 1 : 0), 0);
  for (const x of w.live(bus).effects) {
    const only = x.rule.who?.(x.effect, w, bus);
    if (only !== undefined) return only;
  }
  const { debut } = bus.trip;
  // A kind that is new has the stop to itself: always one of them among regulars, and never the first in line.
  if (debut) return bus.queue.length > 0 && waiting(debut) === 0 ? debut : REGULAR;
  // Not two of a special kind next to each other, or the choice is none.
  const weight = (id: string): number => w.book.kinds.get(id)!.weight * (id !== REGULAR && waiting(id) > 0 ? 0.15 : 1);
  return w.random((r) => r.weighted(among, weight));
}

/** A new stop: one kind that is due comes for the first time. One at a time, however many are due. */
export function introduce(w: World): string | null {
  const { state } = w;
  for (const kind of w.book.kinds.values()) {
    if (kind.weight === 0 || state.met.includes(kind.id) || !w.acts.some((a) => a.content.kinds.includes(kind)) || !meets(state, { ...kind.meet, best: 0 }) || !comes(w, kind.meet?.best)) continue;
    state.met.push(kind.id);
    news(w, 'kind', kind.id);
    return kind.id;
  }
  return null;
}
