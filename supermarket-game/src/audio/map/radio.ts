/** The radio as a thing: its button and its knob. And the sea that belongs to the title song. What it plays: ../music.ts */
import { radioSpot } from '../radio';
import type { SoundMap } from '../rules';

export const radio: SoundMap = {
  events: {
    'radio.switched': ({ on }, { sim }) => ({ sound: on ? 'switch_on' : 'switch_off', at: radioSpot(sim.state), pitch: 3, db: -3, caption: on ? 'The radio is on' : 'The radio is off', weight: 1 }),
    'radio.turned': (_, { sim }) => ({ sound: 'ui_step', at: radioSpot(sim.state), gap: 0.05 }),
  },

  loops(ctx) {
    // From ../music.ts, which is not there on every stage.
    const sea = (ctx as { music?: { sea: number } }).music?.sea ?? 0;
    return sea > 0.01 ? [{ key: 'sea of the title', sound: 'sea', db: 6 + 20 * Math.log10(sea), fade: 2 }] : [];
  },
};
