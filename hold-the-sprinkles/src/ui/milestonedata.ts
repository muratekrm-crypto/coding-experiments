// What the interface says when the counter passes a milestone: the title (how
// many removed, what share of the donut, or how many are left), its one-line
// flavour and the stars it pays; and how big a ceremony it gets. The brief:
// "Each pays stars and gets a short ceremony, shrinking to a flourish on the
// counter when two land within a minute of each other." No DOM here.

import { MILESTONES } from '../content/milestones.ts';
import { UNIT_KEYS, fmtInt, milestoneLineKey, t } from '../i18n/index.ts';
import { TICK_HZ } from '../sim/state.ts';
import { fmtNum } from './values.ts';

export interface MilestoneText {
  /** "Milestone". */
  head: string;
  /** "1,000 removed", "10% of the donut", "100 to go". */
  title: string;
  /** The one-line flavour. */
  line: string;
  stars: number;
}

export function milestoneText(index: number): MilestoneText {
  const m = MILESTONES[index];
  let title: string;
  if (m.kind === 'ladder') title = t('milestone.removed', { n: fmtInt(m.n) });
  else if (m.kind === 'share') title = t('milestone.share', { p: t(UNIT_KEYS.pct!, { v: fmtNum(m.n * 100, 1) }) });
  else title = t('milestone.left', { n: fmtInt(m.n) });
  return { head: t('milestone.head'), title, line: t(milestoneLineKey(index)), stars: m.stars };
}

/** The whole ceremony (banner, fanfare, hit-pause), or only a flourish on the counter. */
export type CeremonyKind = 'full' | 'flourish';

/** A milestone this soon after the one before it, in ticks of play, gets only the flourish. */
export const FLOURISH_TICKS = 60 * TICK_HZ;

/**
 * Decides each milestone's ceremony as it comes, by play time (simulation
 * ticks, so a break or a slow frame does not count): the full one, unless the
 * last milestone came less than a minute before. Several at once (a chain, a
 * long absence) get one ceremony and flourishes for the rest.
 */
export class Ceremonies {
  private last = -Infinity;

  next(tick: number): CeremonyKind {
    const kind: CeremonyKind = tick - this.last < FLOURISH_TICKS ? 'flourish' : 'full';
    this.last = tick;
    return kind;
  }

  /** Another game is on screen (a new shift, a loaded save). */
  reset(): void {
    this.last = -Infinity;
  }
}
