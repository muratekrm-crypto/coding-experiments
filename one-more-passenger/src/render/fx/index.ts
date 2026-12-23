/**
 * Effects (T16). All of them follow `update(dt)`; the same seed and calls give the same pictures.
 *
 *   const fx = new FxLayer({ seed });                 // after the fonts are loaded
 *   scene.addChild(bus…, fx.scene, fx.over);
 *   const shake = new Shake(); fx.onShake = (t) => shake.add(t);
 *   const print = new PrintFilter(); print.attach(app.stage, app.visible);
 *   onFrame((dt) => { fx.breathe(vents, flow); fx.update(dt * warp.speed); shake.update(dt); shake.apply(scene); print.update(app.visible, app.scale); });
 */
export { FxLayer, WORDS, type BurstOpts, type FxOpts, type PopQuality, type Vent } from './fx.ts';
export { type Plate, type WordStyle } from './art.ts';
export { type PayOpts } from './fares.ts';
export { planFares, type FarePlan, type FlyingFare, type Tier } from './plan.ts';
export { LooseProps, PROPS, type LooseProp, type PropKind } from './loose.ts';
export { PrintFilter } from './print.ts';
export { Shake } from './shake.ts';
export { TimeWarp } from './warp.ts';
