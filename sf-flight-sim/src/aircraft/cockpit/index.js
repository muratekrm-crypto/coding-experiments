// Cockpit interiors (agent G2).
//   createCockpit(typeId, def, engine, model) -> { group, update(state, dt, t, view), setView(mode), dispose() } | null
// The group is added to the aircraft model group (body frame). Interiors stay visible in
// external view where they can be seen through glass (C172 / F-18), with a distance LOD.
import { createC172Cockpit } from './c172.js';

const FACTORIES = { c172: createC172Cockpit };
const lazy = {
  a320: () => import('./a320.js').then((m) => { FACTORIES.a320 = m.createA320Cockpit; }),
  f18: () => import('./f18.js').then((m) => { FACTORIES.f18 = m.createF18Cockpit; }),
};
for (const k in lazy) lazy[k]().catch(() => { /* optional */ });

export function createCockpit(typeId, def, engine, model) {
  const f = FACTORIES[typeId];
  if (!f) return null;
  return f(def, engine, model);
}
