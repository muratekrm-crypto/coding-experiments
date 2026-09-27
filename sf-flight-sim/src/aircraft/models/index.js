// Model registry. createModel(id, renderer) -> model object:
//   { id, group, meshes {ext, glass?, int?}, bones, skeleton, materials, info, designGearHeight,
//     triangles, animate(state, dt, t), setCockpitView(on), dispose() }
// info (body frame, metres, relative to the model's CG with the design gear height):
//   cockpitEye, cockpitFov, chase {distance, height}, radius, span, length, wingtips[2],
//   wheels[], mainWheels[], exhausts[{pos, dir, radius, afterburner?}], landingLights[{pos, dir}],
//   lights[{kind:'nav'|'strobe'|'beacon'|'landing', side?, pos, color}], engine
import { buildC172 } from './c172.js';
import { buildB737 } from './b737.js';
import { buildFA18 } from './fa18.js';

const BUILDERS = {
  c172: buildC172,
  b737: buildB737,
  fa18: buildFA18,
};

export const MODEL_IDS = Object.keys(BUILDERS);

export function createModel(id, renderer) {
  const build = BUILDERS[id] || BUILDERS.c172;
  return build(renderer);
}
