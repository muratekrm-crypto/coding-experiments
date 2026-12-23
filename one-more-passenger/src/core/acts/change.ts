import { leaveBehind, lookAhead } from '../boarding.ts';
import { countHeads, news } from '../goals.ts';
import type { World } from '../world.ts';

/** Asked after each trip: is it time for the next act? */
export function actOver(w: World): boolean {
  const { act, state } = w;
  const goal = act.content.milestones[act.content.milestones.length - 1]!.at;
  if (!(act.done ? act.done(w, w.layer(act)) : state.best >= goal)) return false;
  if (news(w, 'done', act.id)) w.emit({ type: 'actDone', act: act.id });
  return w.book.acts.indexOf(act) < w.book.acts.length - 1;
}

export function nextAct(w: World): void {
  const { state, book } = w;
  const before = w.act;
  const act = book.acts[book.acts.indexOf(before) + 1]!;
  leaveBehind(w, state.bus);
  state.act = act.id;
  state.bus.patches = 0;
  state.layers[act.id] = {};
  w.sync();
  state.layers[act.id] = act.begin(w);
  w.touch();
  news(w, 'act', act.id);
  w.emit({ type: 'act', act: act.id, before: before.id });
  countHeads(w, state.bus);
  lookAhead(w, state.bus, state.bus.place);
  w.emit({ type: 'save', why: 'act' });
}
