// What the board of commendations at the Pass says (docs/SPEC.md,
// "Achievements"): every plaque in the table's order with its name and, in
// plain words, how it is earned; once it is up, its one dry line and when it
// went up on the shift clock, or that it came along from an earlier shift; and,
// apart from them, the Second Helping badges. A plaque this kind of shift
// cannot earn (a crew plaque on a No Crew shift) says so rather than leave the
// player to wonder. No DOM here.

import { ACHIEVEMENTS } from '../content/achievements.ts';
import { achKey, t } from '../i18n/index.ts';
import { fmtClock } from '../i18n/format.ts';
import { achievementOpen } from '../sim/achieve.ts';
import { ACH_KEPT, TICK_HZ, type Sim } from '../sim/state.ts';

/** Up on this shift, brought along from an earlier one, still to come, or not on this kind of shift. */
export type PlaqueState = 'earned' | 'kept' | 'open' | 'closed';

export interface PlaqueEntry {
  index: number;
  badge: boolean;
  state: PlaqueState;
  name: string;
  /** How it is earned, in plain words; shown whatever its state. */
  how: string;
  /** Its one dry line, once it is up; null before. */
  line: string | null;
  /** "Earned 1:02:33 into the shift" (the shift clock), "Earned on an earlier shift", "Not yet", "No crew on this shift". */
  note: string;
}

export interface PlaqueView {
  /** "12 of 33 on the board" (plaques only; the badges are apart). */
  count: string;
  held: number;
  total: number;
  plaques: PlaqueEntry[];
  badges: PlaqueEntry[];
}

export function plaqueState(sim: Sim, i: number): PlaqueState {
  const v = sim.s.ach[i];
  if (v === ACH_KEPT) return 'kept';
  if (v > 0) return 'earned';
  return achievementOpen(sim.s, i) ? 'open' : 'closed';
}

function entry(sim: Sim, i: number): PlaqueEntry {
  const state = plaqueState(sim, i);
  const up = state === 'earned' || state === 'kept';
  let note: string;
  if (state === 'earned') note = t('plq.at', { time: fmtClock(Math.floor((sim.s.ach[i] - 1) / TICK_HZ)) });
  else if (state === 'kept') note = t('plq.kept');
  else if (state === 'closed') note = t('plq.closed');
  else note = t('plq.open');
  return {
    index: i,
    badge: ACHIEVEMENTS[i].badge === true,
    state,
    name: t(achKey(i, 'name')),
    how: t(achKey(i, 'how')),
    line: up ? t(achKey(i, 'line')) : null,
    note,
  };
}

export function plaqueView(sim: Sim): PlaqueView {
  const plaques: PlaqueEntry[] = [];
  const badges: PlaqueEntry[] = [];
  for (let i = 0; i < ACHIEVEMENTS.length; i++) (ACHIEVEMENTS[i].badge ? badges : plaques).push(entry(sim, i));
  const held = plaques.filter((p) => p.state === 'earned' || p.state === 'kept').length;
  return { count: t('plq.count', { n: held, total: plaques.length }), held, total: plaques.length, plaques, badges };
}

/** What the board was drawn from: every plaque's state and the kind of shift. */
export function plaqueKeyOf(sim: Sim): string {
  return `${sim.s.mode}|${sim.s.ach.join(',')}`;
}
