// Web Worker: computes the grass-verge fade fields + overlay mesh arrays (vergeField.js) off the
// main thread. Message in: { id, inputs: [vergeInput…], opts }; out: { id, result } | { id, error }.
import { computeVergeField, vergeMeshArrays, vergeTransferables } from './vergeField.js';

self.onmessage = (e) => {
  const { id, inputs, opts } = e.data ?? {};
  try {
    const result = vergeMeshArrays(
      inputs.map((input) => computeVergeField(input, opts)),
      opts,
    );
    self.postMessage({ id, result }, vergeTransferables(result));
  } catch (err) {
    self.postMessage({ id, error: String(err?.stack ?? err) });
  }
};
