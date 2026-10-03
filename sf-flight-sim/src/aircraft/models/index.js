// Model registry: buildModel(id, opts) -> model (see c172.js for the model object shape).
import * as c172 from './c172.js';

const BUILDERS = { c172 };

export const MODEL_IDS = Object.keys(BUILDERS);

/** Builds the visual model for an aircraft id (falls back to the C172). */
export function buildModel(id, opts = {}) {
  const b = BUILDERS[id] ?? BUILDERS.c172;
  return b.build(opts);
}

export function designOf(id) {
  return (BUILDERS[id] ?? BUILDERS.c172).DESIGN;
}
