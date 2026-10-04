// Generates the audio system's procedural source material off the main thread (see buffers.js
// pregenerate()): one message per buffer, channel data transferred (zero copy).
import { RECIPES } from './buffers.js';

self.onmessage = (e) => {
  for (const key of e.data?.keys ?? []) {
    const make = RECIPES[key];
    if (!make) continue;
    const data = make();
    self.postMessage({ key, data }, data.ch.map((c) => c.buffer));
  }
  self.postMessage({ done: true });
};
