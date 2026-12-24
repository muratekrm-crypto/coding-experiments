/**
 * The interface (T15), painted into the picture. See `Hud` for how it is wired up; places where other tasks attach are marked ATTACH.
 * T19 (menu) hangs on `HudCalls.pause`.
 */
export { Hud, HUD_PIECES, type HudCalls, type HudPiece, type HudPlaces, type HudSpot } from './hud.ts';
export { emptyModel, modelOf, type AboveView, type GoalView, type HudModel, type OfferView } from './model.ts';
export { SIGNS, type ChalkOpts } from './chalk.ts';
export { type SayOpts } from './bubbles.ts';
export { anchorOf, boltOf, DRAWN, PartsOnBus } from './parts/index.ts';
