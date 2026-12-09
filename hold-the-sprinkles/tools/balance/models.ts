// The three model players of docs/SPEC.md ("Pacing and balance bands"). Every
// band is measured against one of them, so these numbers are part of the
// specification: change one only to correct a plain error, and record it.

export type PolicyId = 'steady' | 'expert' | 'casual';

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
}

export const MODELS: Record<PolicyId, ModelPlayer> = {
  steady: { id: 'steady', label: 'Steady active (the reference)', share: 0.75, overlap: 0.15, extraWalk: 0.1, visitBase: 5, visitPer: 3, readPause: 15, idle: 0.05, policy: 'steady' },
  expert: { id: 'expert', label: 'Fast expert', share: 0.95, overlap: 0.05, extraWalk: 0, visitBase: 2, visitPer: 1, readPause: 5, idle: 0, policy: 'expert' },
  casual: { id: 'casual', label: 'Casual', share: 0.6, overlap: 0.25, extraWalk: 0.25, visitBase: 10, visitPer: 5, readPause: 30, idle: 0.15, policy: 'casual' },
};

/** Idle time comes in blocks: this share of every minute, taken in one go. */
export const IDLE_PERIOD = 60;
