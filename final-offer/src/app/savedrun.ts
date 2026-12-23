import { legal, type Action, type RunSetup, type RunState } from '../core/index.ts'
import type { Kind } from './document.ts'

/** A run as it is kept. `state` is where it stands; setup and actions tell how it came there. */
export interface SavedRun {
  setup: RunSetup
  actions: Action[]
  state: RunState
}

/** Raise the version and add a step whenever a run of the last released game could not be played on. */
export const savedRun: Kind<SavedRun> = {
  key: 'fo.run',
  version: 1,
  check(data): data is SavedRun {
    const { setup, actions, state } = data as SavedRun
    // Asking for the next moves walks through tricks, customer and rules: if something is unknown here, it throws.
    return Array.isArray(setup.deck) && Array.isArray(actions) && (state.phase === 'end' || legal(state).length > 0)
  },
}
