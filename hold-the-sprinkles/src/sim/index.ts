// Public face of the simulation core. Nothing in here touches the DOM, three.js,
// the wall clock or Math.random.

export * from './state.ts';
export * from './step.ts';
export { hashState } from './digest.ts';
export { generateWorld, worldSummary, isCandyCell, candySlot, distFromPass, WORLD_GEN_VERSION, type World, type FindPlacement } from './worldgen.ts';
export { removeBits, removeBitsFx, canWorkCell, refreshValues, pay } from './removal.ts';
export { findPluckTargets, variantAt, selectTool } from './tools.ts';
export { inletInReach } from './inlets.ts';
export { movementOptions, pushOutOfProps, insideProps, resolvePropStep } from './player.ts';
export { SAVE_FORMAT, REGIONS, REGION_BYTES, SaveError, encodeRegion, makeHeader, restoreState, regionOfTile, type SaveHeader } from './serialize.ts';
export * as geom from './geom.ts';
export * as dmath from './dmath.ts';
