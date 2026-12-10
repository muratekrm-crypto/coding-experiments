// The Time Clock's efficiency report: one plain suggestion, picked from what the
// last few minutes were spent on. Rows are tried in order for each activity,
// biggest friction first (see ui/clockdata.ts); the first whose share is at
// least `min` and whose condition holds is the one shown.

export type HintAct = 'walk' | 'pour' | 'full' | 'work' | 'idle';

/** Conditions on what the player owns or how the pour is going. */
export type HintWhen = 'always' | 'noPermit' | 'freePermit' | 'havePermit' | 'legsLeft' | 'funnelLeft' | 'intakeLeft' | 'pouchLeft';

export interface HintRow {
  act: HintAct;
  /** Share of recent time spent on the activity at which the hint applies. */
  min: number;
  when: HintWhen;
  key:
    | 'hint.walk.permit'
    | 'hint.walk.place'
    | 'hint.walk.move'
    | 'hint.walk.legs'
    | 'hint.pour.intake'
    | 'hint.pour.funnel'
    | 'hint.full.pouch'
    | 'hint.full.inlet'
    | 'hint.idle'
    | 'hint.work.tool';
}

export const EFFICIENCY_HINTS: readonly HintRow[] = [
  { act: 'walk', min: 0.3, when: 'noPermit', key: 'hint.walk.permit' },
  { act: 'walk', min: 0.3, when: 'freePermit', key: 'hint.walk.place' },
  { act: 'walk', min: 0.3, when: 'havePermit', key: 'hint.walk.move' },
  { act: 'walk', min: 0.3, when: 'legsLeft', key: 'hint.walk.legs' },
  { act: 'pour', min: 0.15, when: 'funnelLeft', key: 'hint.pour.funnel' },
  { act: 'pour', min: 0.15, when: 'intakeLeft', key: 'hint.pour.intake' },
  { act: 'full', min: 0.1, when: 'pouchLeft', key: 'hint.full.pouch' },
  { act: 'full', min: 0.1, when: 'always', key: 'hint.full.inlet' },
  { act: 'idle', min: 0.4, when: 'always', key: 'hint.idle' },
  { act: 'work', min: 0.6, when: 'always', key: 'hint.work.tool' },
];
