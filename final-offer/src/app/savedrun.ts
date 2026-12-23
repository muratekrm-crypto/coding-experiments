import { legal, type Action, type RunState, type WeekSetup } from '../core/index.ts'
import type { Kind } from './document.ts'

/** A run as it is kept. `state` is where it stands; setup and actions tell how it came there. */
export interface SavedRun {
  setup: WeekSetup
  actions: Action[]
  state: RunState
}

/** Raise the version and add a step whenever a run of the last released game could not be played on. */
export const savedRun: Kind<SavedRun> = {
  key: 'fo.run',
  version: 1,
  accept(data) {
    const saved = data as SavedRun
    const { setup, actions, state } = saved
    // Asking for the next moves walks through tricks, customer and rules: if something is unknown here, it throws.
    const goesOn = state.phase === 'end' || legal(state).length > 0
    if (!goesOn || !Array.isArray(setup.themes) || !Array.isArray(actions)) throw new Error('not a run')
    return saved
  },
}
