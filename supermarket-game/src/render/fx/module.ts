/** Offers `ctx.view.fx`: dust, scraps of paper and of cardboard, for everybody who stirs something up. */
import type { Module, Ctx } from '../../app';
import { createFx, type AllFx } from './fx';

let all: AllFx | null = null;

export const fx: Module = {
  id: 'fx',
  needsView: true,
  init({ view, settings }: Ctx) {
    all = createFx({ world: view.world, uniforms: view.materials.uniforms, passes: view.passes });
    view.fx = all;
    settings.watch('lessMotion', (isOn) => all?.setCalm(isOn));
  },
  reset() {
    all?.reset();
  },
  frame({ view }, dt) {
    all?.setShapes(view.look.silhouettes ?? false);
    all?.frame(dt);
  },
};
