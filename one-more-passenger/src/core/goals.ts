import { meets, type Milestone } from './content.ts';
import type { Bus } from './state.ts';
import { calm } from './strain.ts';
import type { World } from './world.ts';

/** What the road sign shows. */
export interface Goal {
  milestone: Milestone;
  /** The most people so far, and how far that is from the last milestone to this one, 0..1. */
  best: number;
  share: number;
  /** What waits there: kinds and parts, by id, and whether the act ends. */
  kinds: string[];
  parts: string[];
  endsAct: boolean;
}

/** Null when everything there is has been reached. */
export function goalOf(w: World): Goal | null {
  const { best } = w.state;
  const all = w.acts.flatMap((a) => a.content.milestones);
  const i = all.findIndex((m) => m.at > best);
  if (i < 0) return null;
  const milestone = all[i]!;
  const from = all[i - 1]?.at ?? 0;
  // Whatever the present state is short of, and would no longer be with that many people.
  const then = { ...w.state, best: milestone.at };
  const waits = (c?: Parameters<typeof meets>[1]): boolean => c?.best !== undefined && !meets(w.state, c) && meets(then, c);
  return {
    milestone, best, share: Math.max(0, (best - from) / (milestone.at - from)),
    kinds: w.acts.flatMap((a) => a.content.kinds.filter((k) => waits(k.meet)).map((k) => k.id)),
    parts: w.acts.flatMap((a) => a.content.parts.filter((p) => waits(p.shown)).map((p) => p.id)),
    endsAct: i === all.length - 1,
  };
}

/** Somebody has come aboard: is that a record? */
export function countHeads(w: World, bus: Bus): void {
  const { state } = w;
  const { people } = w.live(bus);
  if (bus.level !== 0 || people <= state.best) return;
  const before = state.best;
  state.best = people;
  w.emit({ type: 'record', people });
  for (const act of w.acts) {
    for (const m of act.content.milestones) {
      if (m.at <= before || m.at > people) continue;
      if (m.room) {
        calm(bus, 1);
        w.touch(bus);
      }
      w.emit({ type: 'milestone', id: m.id, at: m.at });
      news(w, 'milestone', m.id);
    }
  }
}

/** Something the player has not seen before. Returns false if it is old. The balance bots read the list for dead stretches. */
export function news(w: World, what: string, id: string): boolean {
  const { news: list, time } = w.state;
  if (list.some((n) => n.what === what && n.id === id)) return false;
  list.push({ at: time, what, id });
  w.emit({ type: 'news', what, id });
  return true;
}
