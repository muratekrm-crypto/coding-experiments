/** One sound for each cue of src/ui/cues.ts. Quick ones are thinned out and never twice the same. */
import type { SoundMap } from '../rules';

export const interfaceSounds: SoundMap = {
  cues: {
    press: (cue) => ({ sound: cue.value === 1 ? 'ui_press_main' : 'ui_press', pan: cue.pan }),
    refuse: (cue) => ({ sound: 'ui_refuse', pan: cue.pan, gap: 0.25 }),
    flip: (cue) => ({ sound: cue.value === 1 ? 'ui_flip_on' : 'ui_flip_off', pan: cue.pan }),
    // A slider climbs: one hears where it is.
    step: (cue) => ({ sound: 'ui_step', pan: cue.pan, pitch: -4 + 8 * cue.value, gap: 0.05 }),
    type: (cue) => ({ sound: 'ui_type', pan: cue.pan, gap: 0.05 }),
    pick: (cue) => ({ sound: 'ui_pick', pan: cue.pan, gap: 0.06 }),
    'page.open': (cue) => ({ sound: 'ui_open', pan: cue.pan, gap: 0.12 }),
    'page.close': (cue) => ({ sound: 'ui_close', pan: cue.pan, gap: 0.12 }),
    slip: (cue) => ({ sound: 'ui_slip', pan: cue.pan, gap: 0.2 }),
    stamp: (cue) => ({ sound: 'ui_stamp', pan: cue.pan }),
    tear: (cue) => ({ sound: 'ui_tear', pan: cue.pan, gap: 0.15 }),
    print: (cue) => ({ sound: 'ui_print', pan: cue.pan, gap: 0.08 }),
  },
};
