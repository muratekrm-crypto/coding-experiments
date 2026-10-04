// Model registry: buildModel(id, opts) -> model { group, body, info, lights, anchors, wheelContacts,
// animate(vs, dt), setView(view), buildCockpit(opts), dispose() }.
import * as c172 from './c172.js';
import * as b737 from './b737.js';
import * as fa18 from './fa18.js';

const BUILDERS = { c172, b737, fa18 };

export const MODEL_IDS = Object.keys(BUILDERS);

/** Builds the visual model for an aircraft id (falls back to the C172). */
export function buildModel(id, opts = {}) {
  const b = BUILDERS[id] ?? BUILDERS.c172;
  return b.build(opts);
}

export function designOf(id) {
  return (BUILDERS[id] ?? BUILDERS.c172).DESIGN;
}
