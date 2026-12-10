// Public face of the simulation core. Nothing in here touches the DOM, three.js,
// the wall clock or Math.random.

export * from './state.ts';
export * from './step.ts';
export { hashState } from './digest.ts';
export { generateWorld, worldSummary, isCandyCell, candySlot, distFromPass, WORLD_GEN_VERSION, type World, type FindPlacement } from './worldgen.ts';
export { removeBits, removeBitsFx, canWorkCell, refreshValues, pay, sweepTile } from './removal.ts';
export { findPluckTargets, variantAt, selectTool, toolReach, pluckCatchment, pouchRoom, vacNozzle } from './tools.ts';
export { inletInReach, inletRange, pourSpeed, hookupInlet } from './inlets.ts';
export { movementOptions, pushOutOfProps, insideProps, resolvePropStep } from './player.ts';
export { buy, buyRefusal, itemState, nextPrice, atCatalog, requirementsMet, topCertified, colonyCap, deriveStats, checkCredit, SHOP_RANGE, type ItemState } from './catalog.ts';
export { place, pickup, spotRefusal, freeToPlace, placedInlets, type PlaceKind } from './place.ts';
export { updateCrew, colonyIdle, tilesInRange, CREW_EVERY } from './crew.ts';
export { recent, fillCounters, type Window } from './history.ts';
export { estimateGain, paybackSeconds, rawRate, PAYBACK_WINDOW, PAYBACK_MIN_SECS } from './econ.ts';
export { SAVE_FORMAT, REGIONS, REGION_BYTES, SaveError, encodeRegion, encodeRegionCells, regionCells, makeHeader, migrateHeader, restoreState, regionOfTile, unreadable, type SaveHeader } from './serialize.ts';
export * as geom from './geom.ts';
export * as dmath from './dmath.ts';
