// Cockpit interiors (agent G2).
//   createCockpit(typeId, def, engine, model) -> { group, update(state, dt, t, view), setView(mode), dispose() } | null
// The group is added to the aircraft model group (body frame). Interiors stay visible in
// external view where they can be seen through glass (C172 / F-18), with a distance LOD.
import { createC172Cockpit } from './c172.js';
import { createA320Cockpit } from './a320.js';
import { createF18Cockpit } from './f18.js';

const FACTORIES = { c172: createC172Cockpit, a320: createA320Cockpit, f18: createF18Cockpit };

export function createCockpit(typeId, def, engine, model) {
  const f = FACTORIES[typeId];
  if (!f) return null;
  return f(def, engine, model);
}
