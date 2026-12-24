// Public face of the simulation core. Nothing in here touches the DOM, three.js,
// the wall clock or Math.random.

export * from './state.ts';
export * from './step.ts';
export { hashState } from './digest.ts';
export { generateWorld, worldSummary, isCandyCell, candySlot, distFromPass, WORLD_GEN_VERSION, type World, type FindPlacement } from './worldgen.ts';
export { removeBits, removeBitsFx, canWorkCell, refreshValues, pay, sweepTile } from './removal.ts';
export { findPluckTargets, variantAt, selectTool, toolReach, pluckCatchment, pouchRoom, hopperRoom, vacNozzle, deckCentre } from './tools.ts';
export { inletInReach, inletRange, pourRange, hookupReach, pourSpeed, hookupInlet, unloadTarget } from './inlets.ts';
export { travelling, boardingInlet, zipAnchor, zipAnchorInReach } from './travel.ts';
export { movementOptions, pushOutOfProps, insideProps, propAt, resolvePropStep } from './player.ts';
export { buy, buyRefusal, boughtOut, itemState, nextPrice, atCatalog, atPass, requirementsMet, missingNeed, shareReached, topCertified, colonyCap, botCap, postCap, deriveStats, checkCredit, SHOP_RANGE, type ItemState } from './catalog.ts';
export { achievementMet, achievementOpen, checkAchievements, earnAchievements, findsTaken, ticketsDone, zonesDone } from './achieve.ts';
export { updateParty } from './party.ts';
export { secondHelping, secondHelpingFrom, secondsOpen } from './seconds.ts';
export { CREW_BRANCH, MODES, rowOffered } from './modes.ts';
export { place, pickup, move, spotRefusal, freeToPlace, placedInlets, placedPosts, type PlaceKind } from './place.ts';
export { creditAway, awayCapTicks, AWAY_STEP } from './away.ts';
export { MILESTONE_ORDER, addStars, checkMilestones, starsEarned, starsFree, starsSpent, type MilestoneStep } from './stars.ts';
export { perkOffered, perkRefusal, setPerk } from './perks.ts';
export { pieceInPlace, plannedCells, setsOff } from './fuse.ts';
export { updateChains } from './candy.ts';
export { coverClear, checkUncover, COVER } from './uncover.ts';
export { findDist, findInReach, findRefusal, findU, findV, forkFull, recentIncome, takeFind, updateFinds } from './finds.ts';
export { forkFeels, forkHeld, forkRange, updateFork, candyByTile, type CandyTiles } from './fork.ts';
export { RAIL_MAX, SWAP_TICKS, chainParts, chainPossible, counterIn, deckDone, nextInDeck, noteChain, retargeted, swapRefusal, swapTicket, swapWait, ticketCounter, ticketProgress, ticketSlots, ticketStars, ticketToCome, updateTickets } from './tickets.ts';
export { TICKET_VARIANT, zoneColours } from './colours.ts';
export { DRIP_FALL_TICKS, MOMENT_FLY, MOMENT_MUG, MOMENT_RUSH, momentLeftMax, rushMult, updateMoments } from './moments.ts';
export { updateCrew, crewWork, crewHasWork, colonyIdle, postIdle, tilesInRange, CREW_EVERY, BLOCKS, BLOCKS_U, BLOCKS_V, BLOCK_CELLS, blockOfTile, blockCenterU, blockCenterV, botCellOf, blockWorkable, botDuty, botRate, botTripSecs, nextBlock, nearestInletDist, assignBot, syncBots, colonySpot, playerBlock, botFollows, COLONY_MOVE_EVERY, flagIdle, retargeting } from './crew.ts';
export { callGust, fanEye, fanReady, gustAsked, gustHeading, newGustPlan, planGust, planGustAt, updateFan, type GustPlan } from './fan.ts';
export { flagRate, flagShare, followShare, hasSwarm, swarmFollow, swarmParked } from './swarm.ts';
export { amendReview, atBell, endgameStopped, ended, lastCallAt, lastCallOn, lastSprinkleAt, ringBell, rideHome, updateEndgame } from './endgame.ts';
export { playWindow, recent, fillCounters, type Window } from './history.ts';
export { estimateGain, paybackSeconds, savedPerMinute, playShare, rawRate, workRate, PAYBACK_WINDOW, PAYBACK_MIN_SECS } from './econ.ts';
export { SAVE_FORMAT, REGIONS, REGION_BYTES, SaveError, encodeRegion, encodeRegionCells, regionCells, makeHeader, migrateHeader, restoreState, regionOfTile, unreadable, type SaveHeader } from './serialize.ts';
export * as geom from './geom.ts';
export * as dmath from './dmath.ts';
