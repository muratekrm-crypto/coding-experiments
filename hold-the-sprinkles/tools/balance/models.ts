// The three model players of docs/SPEC.md ("Pacing and balance bands"). Every
// band is measured against one of them, so these numbers are part of the
// specification: change one only to correct a plain error, and record it.
//
// The rest of the brief's policy matrix ("Verification", balance) has the
// reference player's hands and differs only in what it buys and where it
// works: best payback, cheapest first, random purchases, the saver (hoards for
// the next tool), the far-zone rusher (each certificate as soon as it can, and
// the newest zone), no crew, and the crew manager (no hand tools after 1:00).
// The completionist (every ticket and find) comes with tickets and finds (M4).

/** The three model players. */
export type ModelId = 'steady' | 'expert' | 'casual';
/** Every player the simulator runs: the model players and the policy matrix. */
export type PolicyId = ModelId | 'best' | 'cheapest' | 'random' | 'saver' | 'rusher' | 'nocrew' | 'manager';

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
}

const STEADY: ModelPlayer = { id: 'steady', label: 'Steady active (the reference)', share: 0.75, overlap: 0.15, extraWalk: 0.1, visitBase: 5, visitPer: 3, readPause: 15, idle: 0.05, policy: 'steady' };

/** A policy of the matrix: the reference player's hands, its own buying (and working) rule. */
function withSteadyHands(id: PolicyId, label: string, extra: Partial<ModelPlayer> = {}): ModelPlayer {
  return { ...STEADY, id, label, policy: id, ...extra };
}

export const MODELS: Record<PolicyId, ModelPlayer> = {
  steady: STEADY,
  expert: { id: 'expert', label: 'Fast expert', share: 0.95, overlap: 0.05, extraWalk: 0, visitBase: 2, visitPer: 1, readPause: 5, idle: 0, policy: 'expert' },
  casual: { id: 'casual', label: 'Casual', share: 0.6, overlap: 0.25, extraWalk: 0.25, visitBase: 10, visitPer: 5, readPause: 30, idle: 0.15, policy: 'casual' },
  best: withSteadyHands('best', 'Best payback'),
  cheapest: withSteadyHands('cheapest', 'Cheapest first'),
  random: withSteadyHands('random', 'Random purchases'),
  saver: withSteadyHands('saver', 'Saver (hoards for the next tool)'),
  rusher: withSteadyHands('rusher', 'Far-zone rusher', { work: 'newest' }),
  nocrew: withSteadyHands('nocrew', 'No crew'),
  manager: withSteadyHands('manager', 'Crew manager (no hand tools after 1:00)', { handsUntil: 60 }),
};

/** The policy matrix besides the three model players, in report order. */
export const MATRIX_POLICIES: readonly PolicyId[] = ['best', 'cheapest', 'random', 'saver', 'rusher', 'nocrew', 'manager'];

/** Idle time comes in blocks: this share of every minute, taken in one go. */
export const IDLE_PERIOD = 60;
