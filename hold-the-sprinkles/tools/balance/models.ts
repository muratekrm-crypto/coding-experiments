// The three model players of docs/SPEC.md ("Pacing and balance bands"). Every
// band is measured against one of them, so these numbers are part of the
// specification: change one only to correct a plain error, and record it.
//
// The rest of the brief's policy matrix ("Verification", balance) has the
// reference player's hands and differs only in what it buys and where it
// works: best payback, cheapest first, random purchases, the saver (hoards for
// the next tool), the far-zone rusher (each certificate as soon as it can, and
// the newest zone), no crew, the crew manager (no hand tools after 1:00), and
// the completionist (every ticket and every find).
//
// Tickets and finds (the brief's table): the reference keeps the tickets that
// lie in the area it works and swaps the rest, and uses the fork when a find is
// within about 60 m; the expert keeps only those that pay for their time, which
// for a player who takes no detours are the same ones; the casual player takes
// every ticket offered and picks up finds as they turn up; the completionist
// works every ticket and goes after every find the fork feels.

/** The three model players. */
export type ModelId = 'steady' | 'expert' | 'casual';
/** Every player the simulator runs: the model players and the policy matrix. */
export type PolicyId = ModelId | 'best' | 'cheapest' | 'random' | 'saver' | 'rusher' | 'nocrew' | 'manager' | 'completionist';

/**
 * Tickets: keep those that lie in the area being worked and swap the rest
 * ('area'), the same for the expert, whose rule is that a ticket pays for its
 * time ('pays'), or take every ticket and work towards it ('all').
 */
export type TicketHabit = 'area' | 'pays' | 'all';
/**
 * Finds: picked up as they turn up ('seen'); also looked for with the fork,
 * gone after when one is within about 60 m ('fork'); or every one the fork
 * feels, however far ('all').
 */
export type FindHabit = 'seen' | 'fork' | 'all';

export interface ModelPlayer {
  id: PolicyId;
  label: string;
  /** Share of a tool's raw rate actually achieved (aim, reach, moving between patches). */
  share: number;
  /** Width lost to overlap between lanes and strokes. */
  overlap: number;
  /** Extra distance walked over the shortest path. */
  extraWalk: number;
  /** A visit to the catalog: seconds, plus seconds per purchase. */
  visitBase: number;
  visitPer: number;
  /** Pause to read at the first sight of a new tool, crew type or system, seconds. */
  readPause: number;
  /** Share of the time spent idle. */
  idle: number;
  /** What it buys (see policies.ts). */
  policy: PolicyId;
  /** Which certified zone it works first: the oldest with work left (default) or the newest. */
  work?: 'oldest' | 'newest';
  /** From this minute on it uses no hand tools (the crew manager). */
  handsUntil?: number;
  tickets: TicketHabit;
  finds: FindHabit;
}

const STEADY: ModelPlayer = {
  id: 'steady',
  label: 'Steady active (the reference)',
  share: 0.75,
  overlap: 0.15,
  extraWalk: 0.1,
  visitBase: 5,
  visitPer: 3,
  readPause: 15,
  idle: 0.05,
  policy: 'steady',
  tickets: 'area',
  finds: 'fork',
};

/** A policy of the matrix: the reference player's hands, its own buying (and working) rule. */
function withSteadyHands(id: PolicyId, label: string, extra: Partial<ModelPlayer> = {}): ModelPlayer {
  return { ...STEADY, id, label, policy: id, ...extra };
}

export const MODELS: Record<PolicyId, ModelPlayer> = {
  steady: STEADY,
  expert: { id: 'expert', label: 'Fast expert', share: 0.95, overlap: 0.05, extraWalk: 0, visitBase: 2, visitPer: 1, readPause: 5, idle: 0, policy: 'expert', tickets: 'pays', finds: 'fork' },
  casual: { id: 'casual', label: 'Casual', share: 0.6, overlap: 0.25, extraWalk: 0.25, visitBase: 10, visitPer: 5, readPause: 30, idle: 0.15, policy: 'casual', tickets: 'all', finds: 'seen' },
  best: withSteadyHands('best', 'Best payback'),
  cheapest: withSteadyHands('cheapest', 'Cheapest first'),
  random: withSteadyHands('random', 'Random purchases'),
  saver: withSteadyHands('saver', 'Saver (hoards for the next tool)'),
  rusher: withSteadyHands('rusher', 'Far-zone rusher', { work: 'newest' }),
  nocrew: withSteadyHands('nocrew', 'No crew'),
  manager: withSteadyHands('manager', 'Crew manager (no hand tools after 1:00)', { handsUntil: 60 }),
  completionist: withSteadyHands('completionist', 'Completionist (every ticket and find)', { tickets: 'all', finds: 'all' }),
};

/** The policy matrix besides the three model players, in report order. */
export const MATRIX_POLICIES: readonly PolicyId[] = ['best', 'cheapest', 'random', 'saver', 'rusher', 'nocrew', 'manager', 'completionist'];

/** Idle time comes in blocks: this share of every minute, taken in one go. */
export const IDLE_PERIOD = 60;
