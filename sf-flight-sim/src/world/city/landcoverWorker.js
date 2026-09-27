// One-shot worker: decodes landcover.png (alpha carries data, so no canvas) off the main thread.
//   ← { bytes: ArrayBuffer }   → { width, height, data: Uint8Array (RGBA) } | { error }
import { decodePNG } from '../../data/png.js';

self.onmessage = (e) => {
  try {
    const img = decodePNG(e.data.bytes);
    self.postMessage({ width: img.width, height: img.height, data: img.data }, [img.data.buffer]);
  } catch (err) {
    self.postMessage({ error: String(err?.message ?? err) });
  }
};
