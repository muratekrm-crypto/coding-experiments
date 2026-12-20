// The band's kit (src/audio/kit.ts) built off the page's thread: the same
// steps and the same samples as on the page, so a page whose frames are slow
// (a machine drawing in software) does not hold the first bar back while its
// frames come round. The samples go back to the jukebox (src/audio/jukebox.ts)
// as transferred buffers, not copies; the worker is ended once it has answered.

import { KitBuilder, type Kit } from './kit.ts';

/** What the worker answers: the kit, and the milliseconds its steps took (all of them, and the longest). */
export interface KitMessage {
  kit: Kit;
  ms: number;
  longest: number;
}

const b = new KitBuilder();
while (b.step());
const kit = b.kit!;
const buffers = [...kit.keys, ...kit.bass, ...kit.vibes].map((s) => s.data.buffer as ArrayBuffer);
for (const d of [kit.sweep, kit.tap, kit.kick, kit.ride]) buffers.push(d.buffer as ArrayBuffer);
const msg: KitMessage = { kit, ms: b.ms, longest: b.longest };
postMessage(msg, { transfer: buffers });
