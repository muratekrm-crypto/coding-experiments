// Test hooks: development and test builds only. vite.config.ts defines
// __TEST_HOOKS__ as false for production, so this module is never bundled
// there (tests/e2e/smoke.spec.ts proves it).
//
// The hooks observe and stage; the real-input tests do not use them to play.

import { candySlot, generateWorld, isCandyCell } from '../sim/worldgen.ts';
import { pieceInPlace } from '../sim/fuse.ts';
import { DU, DV, EYE_HEIGHT, GU, GU_MASK, GU_SHIFT, GV, R_MAJOR, R_TUBE, TILES, TOTAL_SPRINKLES, TU, TU_SHIFT, V_MAX, aimAngles, cellAt, slotHash, slotU, slotV, surfDist, tileCenterU, tileCenterV, tileOfCell } from '../sim/geom.ts';
import { findPluckTargets } from '../sim/tools.ts';
import { fanEye, newGustPlan, planGust } from '../sim/fan.ts';
import { DENSITY_LUT, cellPieces } from '../render/worldtex.ts';
import { inletInReach } from '../sim/inlets.ts';
import { hashState } from '../sim/digest.ts';
import { ACH_KEPT, DT, FIND_BURIED, FIND_OUT, FIND_TAKEN, MARK_NONE, MARK_PINNED, SRC_ANTS, SRC_TWEEZERS, TICKET_DONE, neutralInput, type InputFrame, type RailTicket, type Sim, type SimEvent } from '../sim/state.ts';
import { COVER } from '../sim/uncover.ts';
import { findU, findV } from '../sim/finds.ts';
import { removeBits, tileOriginCell } from '../sim/removal.ts';
import { lastSprinkleAt } from '../sim/endgame.ts';
import { applyCommand, step, type Command } from '../sim/step.ts';
import { printFromDeck, swapWait } from '../sim/tickets.ts';
import { passProp } from '../content/pass.ts';
import { CATALOG } from '../content/catalog.ts';
import { ACHIEVEMENTS } from '../content/achievements.ts';
import { TICKETS } from '../content/tickets.ts';
import { PERKS, STAR_SOURCES } from '../content/perks.ts';
import { PLATES } from '../content/plates.ts';
import { FINDS, HAIR_INDEX } from '../content/finds.ts';
import { starsEarned, starsFree } from '../sim/stars.ts';
import { ZONES } from '../content/zones.ts';
import { MOMENTS } from '../content/moments.ts';
import type { HandbookPeek } from '../ui/handbook.ts';
import { leftList, type LeftList } from '../ui/lastcalldata.ts';
import type { MapNewsPeek } from '../ui/mapfx.ts';
import { MOMENT_FLY, MOMENT_MUG } from '../sim/moments.ts';
import type { FlyPose } from '../render/moments.ts';
import type { Settings } from '../platform/settings.ts';
import { sightLog } from '../platform/sights.ts';
import { bandProgress, type JukeboxProbe } from '../audio/jukebox.ts';
import type { AudioProbe } from '../audio/engine.ts';
import { RENDER_RATE, STEP, busiestScene, renderMix, type RenderResult, type Scene } from '../audio/offline.ts';
import { renderBand } from '../audio/band.ts';
import { buildKit } from '../audio/kit.ts';
import { moodFor } from '../content/music.ts';
import { settleTick } from '../../tools/balance/sim-run.ts';
import { InstanceCount } from '../render/instances.ts';
import type { FieldHold, PresetId } from '../render/renderer.ts';
import { PIPE_LENGTH } from '../render/tunnel.ts';
import { fmtInt, fmtMoney, getLocale, setLocale, t, toolNameKey, type Locale } from '../i18n/index.ts';
import { Game } from '../app/game.ts';
import type { ShiftManager } from '../app/shift.ts';
import { slotKey, type Part, type Slots } from '../app/slots.ts';
import type { SaveRecord } from '../app/save.ts';
import type { OverlayMode } from '../ui/hud.ts';
import type { TitleScreen } from '../ui/title.ts';
import type { AutoQuality, Meter, QualityView } from '../app/autoquality.ts';
import type { Benchmark } from '../platform/quality.ts';
import { buildFixture, type PointName } from '../../tools/balance/fixtures.ts';
import { playedPoint } from './played.ts';
import { ACTIONS } from '../platform/input.ts';
import { inHandbook } from '../ui/handbookdata.ts';
import { allTaken, keepPhoto, photosMaking } from '../ui/photos.ts';
import { allPhotos } from '../render/photoshots.ts';
import { Bot } from '../../tools/balance/bot.ts';
import { Policy } from '../../tools/balance/policies.ts';
import { discCount, modelDowses, railTool, swapCandidates, ticketInArea, workZoneOf } from '../../tools/balance/bot.ts';
import { MODELS } from '../../tools/balance/models.ts';
import { nextPrice, refreshDerived } from '../sim/catalog.ts';

export interface TestHooks {
  /** Marker string the production-build test searches for. */
  marker: 'hts-test-hooks';
  info: Record<string, unknown>;
  ready: boolean;
  state(): Record<string, unknown>;
  describe(): string;
  hash(): string;
  /** Step the simulation directly with a given input (scripted tests only; real-input tests use the keyboard and mouse). */
  stepTicks(n: number, input?: Partial<InputFrame>): void;
  /**
   * Run the whole game for this many seconds of game time, frame by frame, without waiting for the display.
   * `drawEvery` draws the picture on one frame in that many, and on the last (all the rest of each frame
   * runs; the tiles changed meanwhile wait for the next frame drawn): a software-drawn frame of a late
   * shift costs most of a second here. `noDraw` draws none of them.
   */
  advance(seconds: number, fps?: number, opts?: { drawEvery?: number; noDraw?: boolean }): void;
  /** The same in milliseconds of game time. */
  advanceMs(ms: number, fps?: number): void;
  /** One display frame with no game time: the renderer catches up with the state, nothing ticks. */
  draw(): void;
  /**
   * The last frame's picture painted once more, just as it was set up: no frame of the game, nothing moved or eased.
   * For a page that paints only what is looked at (tests/e2e/paint.ts).
   */
  repaint(): void;
  /**
   * Staging for screenshots: tick the game with a scripted input through its own
   * path, so events reach the renderer, the sound and the HUD; then draw one
   * frame of `frameDt` seconds (effects need display time to move).
   */
  play(ticks: number, input: Partial<InputFrame>, frameDt?: number): void;
  /**
   * The whole game (docs/SPEC.md, verification layer 6): play on for up to `seconds` of display time,
   * frame by frame through the game's own loop as advance() does, with the reference player's hands
   * (tools/balance/bot.ts, the steady model, seeded like the world) giving every tick its input. Its
   * commands go through the rules' command interface as it plays. Everything else is the game's own: the
   * ticks owed each frame, the hold for a milestone and the slow-down for a find, every event to the
   * renderer, the sound, the heads-up display, the ending and the saves. Frames are `fps` a second (4 by
   * default: a quarter second, 15 ticks); only one in `drawEvery` is drawn (the last one always is): a
   * software-drawn frame of a late shift costs most of a second here, so the picture is brought up to date
   * now and then rather than every frame. Stops at the end of the frame in which `until` happened: the
   * protected sprinkle left the only one ('lastOne'), the last one plucked ('cleared') or the bell rung
   * ('bell', the default). The same hands carry on from call to call on the same shift. Returns where it
   * stopped, the state's hash just after the bell was rung (null before), and with `times` each frame's own work in
   * milliseconds, start to end, the hands' thinking left out (they are the test's, not the game's). Each frame then starts with
   * nothing left over for the graphics process to do: here it is another process on the same cores, and a page that never waits
   * for it (these frames come as fast as they are done) fills the queue to it and stands still for seconds, in whichever frame it is.
   */
  drive(seconds: number, opts?: { fps?: number; drawEvery?: number; until?: 'lastOne' | 'cleared' | 'bell'; times?: boolean }): DriveResult;
  /** The aim angles from the player's eyes to the nearest pluckable sprinkle within reach, or null. */
  nearestTarget(): { yaw: number; pitch: number } | null;
  /** The equipment stats the rules read now (the derived record), as plain numbers. */
  derived(): Record<string, number>;
  /**
   * The 64 cells of tile `t`, row by row (8 rows of 8 cells along u): each cell's bits of the sprinkles
   * still on the glaze, the protected last sprinkle left out. Read by the real-input player to choose
   * where to aim; it reads, it never acts.
   */
  tileCells(t: number): number[];
  /** Tiles' progress: one [sprinkles left, sprinkles at the start, finished (1 or 0), zone, zone certified (1 or 0)] per tile asked for. */
  tiles(list: number[]): number[][];
  /**
   * What the reference player's buying rule (tools/balance/policies.ts, 'steady') would buy next on the
   * shift as it stands, or null. Only the rule's own coin moves; the shift is not touched. The real-input
   * tests buy what it names from the Supply Locker, by real clicks (D148).
   */
  advise(): { id: string; level: number; price: number; why: string } | null;
  /** The perk the reference player would take next at the board (its id), or null. */
  advisePerk(): string | null;
  /** Would the reference player buy something, or take a perk, if it stood at the Pass with `extraMc` more (no coin is flipped)? */
  adviseWants(extraMc: number): { buy: boolean; perk: boolean };
  /**
   * What the reference player's ticket habit ('area', tools/balance/bot.ts) makes of the rail now, for a
   * player working tile `tile` (-1: none): the tool an order there asks to be worked with (-1 if none), and
   * the ticket it would swap away now if it had swapped none before (null if none).
   */
  adviseTickets(tile: number): { tool: number; swap: string | null };
  /** Sprinkles left under a disc of radius r at each point (u, v pairs), up to `stop` (the reference brush's count, whatever tile they lie in). */
  discCounts(points: number[], r: number, stop: number): number[];
  /** Where the inlets stand and what each is: [u, v, kind] (0 the chute, 1 a tube inlet, 2 a suction post). */
  inletsAt(): [number, number, number][];
  command(cmd: Command): boolean;
  /** Staging only: add money (mc) to the wallet (the Staff Party Fund once it is open), as if earned. */
  grant(mc: number): void;
  /**
   * Staging only: remove at least `n` more sprinkles as the ants would, through the rules' own
   * removal, whole cells at a time from the far tiles of the certified zones (the Pass keeps its own).
   */
  crewRemove(n: number): void;
  /** Staging only: print order ticket `id` out of the deck at rail `slot` (sim/tickets.ts printFromDeck); throws if it cannot. */
  dealTicket(id: string, slot: number): void;
  /**
   * Staging only: take sprinkles scattered over one tile, a sprinkle at a time through the rules' own
   * removal (as the ants would, or the hand with `by` 'hand': then its Clean Sweep is the player's, a tile
   * the player finished), until `share` of its starting count or less is left, short of its Clean Sweep;
   * with `share` 0, until its Clean Sweep takes the rest. With no `tile` (or -1), the open tile of a
   * certified zone nearest the player. Returns the tile, and how many it has left of how many it started with.
   */
  thinTile(share: number, tile?: number, by?: 'hand' | 'crew'): { tile: number; rem: number; start: number };
  /**
   * Staging: take every sprinkle over find `k` through the rules' removal, credited to the hand (tweezers)
   * or the crew (ants), which uncovers it as any removal would. Throws if it stays covered (an uncertified zone).
   */
  uncoverFind(k: number, by?: 'hand' | 'crew'): void;
  /** Staging only: mark find `k` on the map as if the fork had pinned it, so the fork feels past it. */
  markFind(k: number): void;
  /**
   * Staging: find `k`, if it was picked up, lies on the glaze again as if it never had been: unmarked, its stars, its
   * bonus and (the Hair's) its plaque gone with it. Whether the reference player comes across the Hair hangs on how
   * its shift went, and any change to the rules or the prices can turn it.
   */
  layBack(k: number): void;
  /**
   * The nearest piece of popping candy still in place to (u, v), in a certified
   * zone, whose fuse would pop at least `min` pieces (counted as the rules walk
   * a vein, without lighting it): its cell, slot, where it lies and that count; or null.
   */
  candyPiece(u: number, v: number, min?: number): { cell: number; slot: number; u: number; v: number; chain: number } | null;
  /** Popping candy as the renderer has drawn it: sparks, bursts and pieces blown off so far, and pieces drawn as candy now. */
  candyView(): { sparks: number; bursts: number; blasts: number; drawn: number };
  /** Whether the shaders of everything the game draws are compiled (renderer.ts compileAhead). */
  compiled(): boolean;
  /** What the renderer shows of the finds: drawn on the glaze, glints, rising, standing on the shelf; and where find `k` is drawn (world). */
  findsView(k?: number): { drawn: number; glints: number; lifting: number; shelved: number; at: [number, number, number] | null; lies: [number, number] | null };
  /**
   * Staging: bring small moment `id` ('mugDrip', 'housefly', 'lunchRush') due on the next tick, as its
   * clock running out would. Throws if its clock has not started (the counter is below its threshold), or
   * while a fly waits (for the fly) or a drip is on its way (for the drip).
   */
  momentNow(id: string): void;
  /**
   * The small moments as shown and heard: the drip (seconds since the mug was lifted, -1 for none, where it
   * lands, and
   * what the renderer drew: the mug, the drop, its shadow's darkness, how wet the puddle is, droplets in
   * the air, how much the light is dimmed), the fly (its pose, whether it is drawn flying or rubbing its
   * legs, its clock's flights and fidgets so far) and the level of its buzz.
   */
  momentsView(): {
    since: number;
    dripAt: [number, number];
    mug: boolean;
    drop: boolean;
    shade: number;
    puddle: number;
    splash: number;
    dim: number;
    fly: FlyPose;
    drawn: boolean;
    flying: boolean;
    rubbing: boolean;
    counts: { in: number; follow: number; out: number; hops: number; turns: number; rubs: number };
    buzz: number;
  };
  /**
   * The customer at Table 7 as drawn (render/customer.ts): how far the mug is on its way to the mouth (0 on the
   * table, 1 at the mouth), the mug on the table (1) or away for the drip (0), the right arm out over the counter
   * with it (1) or not (0), the customer at the table (1) or leaning in for the plate (0), and the lifts begun
   * this shift.
   */
  dinerView(): { lift: number; mug: number; out: number; figure: number; sips: number };
  /**
   * A ride down a tube as drawn (render/tunnel.ts): whether some of the pipe is seen, and nothing of the world; how far
   * in the rider is and the pipe's length, metres; how nearly the rider looks straight down it (1: just so); and the
   * zones whose frosting lies round its two mouths.
   */
  rideView(): { shown: boolean; whole: boolean; at: number; length: number; ahead: number; zones: [from: number, to: number] };
  /** Staging only: the customer at Table 7 begins to lift the mug now (unless a lift is under way). */
  sip(): void;
  /** Staging only: how much of the customer and of the mug is at the table for the next frame drawn (0..1: as they fade out and in; they ease back by themselves). */
  dinerFade(figure: number, mug: number): void;
  /** Staging only: put a debt (mc) on the shift, as if a certificate had been issued on credit. */
  owe(mc: number): void;
  /**
   * Staging only: the heads-up display puts up, as it does when they come, a plaque's card (achievement
   * `plaque`), then a find's tag (find `find`, with `stars` and `mc`), a milestone's banner (milestone
   * `milestone`), a hint (`hint`, for `secs`) and a pour's pay on the sales slip (`sale`: sprinkles, mc and what a
   * credit had of it), and money popped on the wages with its note (`drip`: mc, as the mug's drip pays it). `fit`: the
   * column at the right is measured again, as the next frames would, with the pieces as they stand.
   */
  hudShow(o: { plaque?: number; find?: number; stars?: number; mc?: number; milestone?: number; hint?: string; secs?: number; sale?: { n: number; mc: number; credit?: 'none' | 'half' | 'paid' }; drip?: number; fit?: boolean }): void;
  /** Open a screen the way the game does, or close the open one (null). */
  screen(name: ScreenName | null): void;
  /** Which screen is open, if any. */
  openScreen(): string | null;
  /** Photo mode: where its camera is, how far from the player, what it is set to and how many pictures were taken; null while it is shut. */
  photo(): PhotoPeek | null;
  /** Staging only: put photo mode's camera somewhere, past its limits too; the next step of its flight brings it back inside them. */
  photoPut(o: Partial<{ u: number; v: number; h: number; yaw: number; pitch: number; hfov: number }>): void;
  /** The map: what it is doing, where its cursor is (map pixels), what a press would do, Last Call's marks in view when they were last drawn, and the waypoint. */
  mapPeek(): { mode: string; cursor: [number, number]; hover: string | null; act: string; base: number; zoom: number; marks: number; waypoint: [number, number] | null };
  /** The map's news (mapfx.ts): outlines drawing themselves and wipes, waiting for the map or playing on it. */
  mapNews(): MapNewsPeek;
  /** Put the map's cursor on map pixel (x, y), as the stick would. */
  mapPoint(x: number, y: number): void;
  /** A thing on the map ('inlet', 'bot', ...): where it is drawn (map pixels) and where it lies, or null. */
  mapFind(kind: string, index: number): { x: number; y: number; u: number; v: number } | null;
  /** The map pixel a point of the frosting is drawn at, and the page point (CSS pixels) a map pixel is at. */
  mapPixel(u: number, v: number): [number, number];
  mapClient(x: number, y: number): [number, number];
  /** Press at the map's cursor as the pad would (A, or X with alt). */
  mapPoke(alt: boolean): void;
  /** Zoom the map to a level (1, 2, 4, 8) about its cursor. */
  mapZoom(z: number): void;
  /** The Employee Handbook: the page shown, the pages issued and not yet opened, and the index as printed. */
  handbook(): HandbookPeek;
  /** Turn the Employee Handbook to a page by id (as a click on its tab); false if it is not issued. */
  handbookTurn(id: string): boolean;
  /** Start placing a free inlet or colony (the ghost follows the aim). */
  startPlacing(kind: 'inlet' | 'colony' | 'post'): void;
  /** What the renderer shows of placed things: trails drawn and their length. */
  placed(): { trails: number; metres: number; ants: number; antsFar: number; ghost: boolean; lane: number; carried: number; carryLift: number };
  /** The busbots as the rules have them, where each is drawn, and how many are out on a trip to an inlet. */
  crew(): { bots: { block: number; k: number; fill: number; trip: number; tripLen: number; at: { u: number; v: number } | null }[]; drawn: number; onTrip: number };
  /** Point the camera (and the aim) at a heading and pitch, or at a surface point (`lift` radians above it). */
  look(yaw: number, pitch: number): void;
  lookAt(u: number, v: number, lift?: number): void;
  /** Move the player (staging only). */
  teleport(u: number, v: number): void;
  newGame(seed: number): void;
  /**
   * Load a fixture: the reference player's shift on the house seed (or `seed`) at 5 minutes, 30 minutes,
   * 2, 3 or 4 hours, just short of Last Call, or with one sprinkle left, built by playing its policy from a fresh game every time
   * (tools/balance/fixtures.ts): by this page, or once for every page of this run of the tests (played.ts), unless `here`.
   * With `ticket`, the reference player plays on until an order ticket is on the rail. The view looks where the player was
   * looking. Returns where it stopped.
   */
  fixture(name: PointName, seed?: number, opts?: { ticket?: boolean; here?: boolean }): { tick: number; remaining: number; hash: string };
  /** Staging only: serve the shift on screen as this plate (content/plates.ts, PLATES), as if it had begun on it. */
  plate(plate: number): void;
  /** In Last Call: the unfinished tiles nearest the player first, as the map lists them (empty before and after it). */
  left(max?: number): LeftList;
  settings(patch: Partial<Settings>): void;
  preset(id: PresetId): void;
  /**
   * For the look's tests: hold the post pass's tilt-shift off (false), touching nothing else, or let the
   * settings decide again (true; reduced motion turns it off).
   */
  tiltShift(on: boolean): void;
  /** Shake the view as the feedback table does (render/shake.ts): `amp` pixels of a view 800 lines tall at 100%, over `secs`, `hz` a second. */
  shake(amp: number, secs: number, hz: number): void;
  /** Draw the colour-blind palette without its patterns (false), or as the settings say (true) (M6-13). */
  patterns(on: boolean): void;
  /** Leave out the candy drawn far larger than life behind the title and in the cold open (false), or draw it (true) (M7-30, render/afar.ts). */
  larger(on: boolean): void;
  /**
   * The near field (M6-19): drawn round another point (`at`, surface u and v) and with other radii, the camera
   * where it is, or round the player with the preset's radii again (null). See renderer.holdField.
   */
  field(hold: FieldHold | null): void;
  /**
   * What the graphics' Automatic stands for (src/app/autoquality.ts; measuring only on a page opened with `&bench`):
   * the preset it draws with, whether the benchmark is running, what it chose (null: nothing yet), the costs it
   * measured (milliseconds) and the resolution's share (percent).
   */
  quality(): QualityView & { preset: PresetId; costs: Benchmark['costs'] };
  /**
   * The costs the graphics' Automatic reads in place of the measured ones (null: the measured ones again): the
   * frame's script, the picture of each preset at full resolution (it goes with the pixels), and the time between
   * frames, which is then that of a 60 Hz display waiting for both unless `frame` says otherwise. `&bench=` in the
   * address takes them from the start: `bench=script:2,medium:3,high:12`.
   */
  forceCost(cost: ForcedCost | null): void;
  /** Draw the light of a time of day (an index into content/daylight.ts), whatever the progress, or follow it again (null). */
  daylight(stage: number | null): void;
  /**
   * What the frame drawn last costs, the software rasteriser's work included: median milliseconds of `n` draws of
   * it made to finish, of the same without the frosting and without the near field (renderer.costProbe).
   */
  cost(n: number): { all: number; noDonut: number; noField: number };
  locale(loc: Locale): void;
  /**
   * The renderer's counters and what it showed in its last frame, as plain numbers. Among them: `live`, every instance
   * of every instanced draw in it (`instances` is the near field's pieces alone); `textures` and `geometries`, what three.js
   * holds on the graphics card; `glowing`, the
   * tiles the straggler glow lights; `glowPhase`, where in its swell the glow was (0 at its faintest, 0.5 at its
   * fullest; src/render/straggler.ts), and `glowSwell`, the share it was down by; `roomSteps` and `roomPictures`, the
   * steps and the whole pictures of the diner drawn so far (render/room.ts), `sevenDrawn`, those of Table 7
   * (render/seven.ts), and `roomBytes`, the graphics card's memory both hold.
   */
  render(): Record<string, number>;
  /** The menus' pictures (render/photos.ts): the addresses of those taken, by id, and how many are still to come. */
  photos(): { taken: Record<string, string>; left: number };
  /** Take these pictures now, those whose id has one of `some` in it, or all: in a test the booth waits to be asked. */
  photograph(some?: readonly string[]): number;
  feedback(): Record<string, unknown>;
  /** The jukebox's band (src/audio/jukebox.ts): the choice, the mood playing, the music bus's level, its costs. */
  music(): JukeboxProbe | null;
  /** The sound engine (src/audio/engine.ts): its context's state, the voices and merges, each bus's gain now. */
  audio(): AudioProbe;
  /**
   * Sound staging. 'suspend': the audio context is stopped as the browser would stop it (another app took the
   * device), the page still in view. 'resetPeak': the most voices seen at once is forgotten. 'burst': `n` plays
   * of the bank's short sounds, all at once, through the engine's own play().
   */
  audioDo(what: 'suspend' | 'resetPeak' | 'burst', n?: number): Promise<AudioProbe>;
  /**
   * Render the mix offline through the engine's own graph (src/audio/offline.ts): the busiest moment from the
   * state loaded now, or a minute of the late shift ('minute': the 4h fixture played on by the reference
   * player), every slider at 100% (`full`) or as set, the podcast preset on or off, the band at the jukebox's
   * level with the parts the state has in (`band`). `pcm` returns the output as 16-bit PCM in base64.
   */
  audioRender(opts: { scene: 'busiest' | 'minute'; seconds: number; podcast?: boolean; full?: boolean; band?: boolean; pcm?: boolean; seed?: number }): Promise<Omit<RenderResult, 'samples'> & { pcm?: string; bandParts?: number }>;
  save(): Promise<boolean>;
  /** Stop the display loop's own clock: frames happen only through advance(). */
  freeze(on: boolean): void;
  /**
   * Show a card over play, or none, without taking the pointer (staging). The
   * break card is a break, as in the game: the world stands still under it.
   */
  overlay(mode: OverlayMode): void;
  /**
   * Is the picture honest? Every sprinkle drawn as geometry must be a bit of the
   * grid and every bit in those tiles must be drawn; the far field's density
   * texture must hold every cell's count.
   */
  honesty(): Honesty;
  /** On the title, or at work. */
  mode(): 'title' | 'play';
  /** The open slot, or null on the title. */
  slot(): number | null;
  /** The state the open shift began with (tick and hash, before any tick was played), or null. */
  begun(): { tick: number; hash: string; fromBackup: boolean } | null;
  /** The time cards as the title last showed them. */
  cards(): CardView[];
  /** The title's reachable buttons, in focus order: data-key (cards), class name otherwise. */
  titleControls(): string[];
  /** The open shift's saving so far. */
  saving(): SavingView | null;
  /** The untouched world's save parts have been made (new shifts start from them). */
  savePartsReady(): boolean;
  /**
   * Staging: damage a stored part of a slot the way a bad disk would (one byte
   * of one region changed, the checksums left as they were). Part defaults to
   * the newest save; 'meta' loses the slot's index.
   */
  damage(slot: number, part?: Part | 'meta'): Promise<boolean>;
  /** Keys held in storage (null when storage is unavailable). */
  stored(): Promise<string[] | null>;
  /** Re-read the slots and redraw the title. */
  refresh(): Promise<void>;
}

/** Milliseconds: see TestHooks.forceCost. A preset left out costs what Medium does. */
export interface ForcedCost {
  script: number;
  medium: number;
  high?: number;
  low?: number;
  frame?: number;
}

/** Give Automatic these costs in place of the clock's (null: the clock's again). */
function forceCost(quality: AutoQuality, gm: Game, own: Meter, cost: ForcedCost | null): void {
  if (!cost) {
    quality.meter = own;
    return;
  }
  const picture = (): number => {
    const { preset, scaleInUse } = gm.parts.renderer;
    return (preset === 'test' ? cost.medium : (cost[preset] ?? cost.medium)) * (scaleInUse / 100) ** 2;
  };
  const refresh = 1000 / 60;
  quality.meter = { interval: () => cost.frame ?? refresh * Math.ceil((cost.script + picture()) / refresh), script: () => cost.script, picture };
}

export type ScreenName = 'catalog' | 'clock' | 'map' | 'tickets' | 'perks' | 'lostfound' | 'plaques' | 'handbook' | 'settings' | 'credits' | 'away' | 'ending' | 'trial' | 'photo';

export interface PhotoPeek {
  u: number;
  v: number;
  h: number;
  yaw: number;
  pitch: number;
  hfov: number;
  away: number;
  /** The figure at the Glazier's wheel is drawn. */
  driver: boolean;
  border: boolean;
  taken: number;
  busy: boolean;
}

export interface CardView {
  slot: number;
  state: 'empty' | 'ok' | 'damaged' | 'foreign';
  tick: number | null;
  remaining: number | null;
  why: string | null;
  busy: boolean;
  hasDamaged: boolean;
}

export interface DriveResult {
  tick: number;
  remaining: number;
  lastOne: number;
  endTick: number;
  bellHash: string | null;
  frames: number;
  ms: number;
  /** With `times`: each frame's work, ms. */
  work: number[];
}

export interface SavingView {
  saves: number;
  /** A save is under way, or another waits behind it. */
  busy: boolean;
  /** The longest stretch of main-thread work in the last save, and over every save of this shift since it was opened. */
  lastBlockMs: number;
  longestBlockMs: number;
  lastSavedAt: number;
  trouble: string | null;
  stored: boolean;
  ticks: { main: number | null; stage: number | null; ten: number | null; session: number | null };
  logEntries: number;
}

export interface Honesty {
  /** Tiles drawn as geometry, and the sprinkle instances in them. */
  tiles: number;
  drawn: number;
  /** All instances the field holds (must equal drawn). */
  instances: number;
  /** Bits of the grid in those tiles with no instance, instances with no bit, ids drawn twice. */
  missing: number;
  extra: number;
  twice: number;
  /** Cells whose CPU density byte is not the grid's count. */
  densityWrong: number;
  /** Cells whose far colour (the pieces texture's colour bytes) is not that of the pieces the grid holds there. */
  colourWrong: number;
  /** Cells read back from the GPU around the player, and how many disagree with the grid. */
  gpuChecked: number;
  gpuMaskWrong: number;
  gpuDensityWrong: number;
  gpuColourWrong: number;
}

declare global {
  interface Window {
    __hts?: TestHooks;
  }
}

/** Screens owned by the entry point, for staging. */
export interface ScreenHooks {
  open(name: ScreenName): void;
  close(): void;
  current(): string | null;
  mapPeek(): { mode: string; cursor: [number, number]; hover: string | null; act: string; base: number; zoom: number; marks: number };
  mapNews(): MapNewsPeek;
  mapPoint(x: number, y: number): void;
  mapFind(kind: string, index: number): { x: number; y: number; u: number; v: number } | null;
  mapPixel(u: number, v: number): [number, number];
  mapClient(x: number, y: number): [number, number];
  mapPoke(alt: boolean): void;
  mapZoom(z: number): void;
  handbookPeek(): HandbookPeek;
  handbookTurn(id: string): boolean;
  photoPeek(): { border: boolean; taken: number; busy: boolean };
}

/** The title and the shift manager, owned by the entry point. */
export interface ShiftHooks {
  mode(): 'title' | 'play';
  /** Show a card as the game does (the break card stops the world, the others do not). */
  card(mode: OverlayMode): void;
  /** On a break: the break card, or a screen opened from it. */
  onBreak(): boolean;
  shift(): ShiftManager;
  begun(): { tick: number; hash: string; fromBackup: boolean } | null;
  /** `?fresh&coldopen`: the clock-in card is up and its click will play the cold open (the world waits meanwhile). */
  coldDue(): boolean;
  slots: Slots;
  title: TitleScreen;
}

/** Where a gust would land if called now, with the aim of the last tick (sim/fan.ts planGust). */
function fanPlan(sim: Sim): { why: string; u: number; v: number; yaw: number; len: number } {
  const plan = newGustPlan();
  planGust(sim, sim.s.p.aimYaw, sim.s.p.aimPitch, plan);
  return { why: plan.why, u: plan.tu, v: plan.tv, yaw: plan.yaw, len: plan.len };
}

export function installTestHooks(info: Record<string, unknown>, game?: Game, screens?: ScreenHooks, shifts?: ShiftHooks, quality?: AutoQuality, bench?: string | null): void {
  const clockMeter = quality?.meter;
  const g = game;
  const need = (): Game => {
    if (!g) throw new Error('the game did not start');
    return g;
  };
  const needShifts = (): ShiftHooks => {
    if (!shifts) throw new Error('no shifts');
    return shifts;
  };
  // The reference player's buying rule, one per shift (a new game, a fixture or a load starts a new one),
  // seeded as the balance runs seed it, so its coin falls the same way for the same choices.
  const advisors = new WeakMap<object, Policy>();
  const advisor = (): Policy => {
    const sim = need().sim;
    let pol = advisors.get(sim);
    if (!pol) {
      pol = new Policy('steady', sim.s.seed);
      advisors.set(sim, pol);
    }
    return pol;
  };
  // The whole-game test's hands, per shift: the reference player, the events of the tick it has not read yet,
  // and the state's hash just after it rang the bell. Its events are kept by a listener (the game clears them
  // after each tick) and read at the start of the next tick, before it decides: as the balance runs read them.
  interface Hands {
    bot: Bot;
    unread: SimEvent[];
    bellHash: string | null;
  }
  const hands = new WeakMap<object, Hands>();
  g?.parts.listeners?.push((ev, sim) => {
    if (!g.autopilot) return;
    hands.get(sim)?.unread.push(ev);
  });
  // The brush's strokes as the rules report them, per shift: the real-input player tells a stroke that took
  // nothing (it moves on, as the reference does) from no stroke at all. A listener only counts.
  const strokes = new WeakMap<object, { n: number; dry: number }>();
  g?.parts.listeners?.push((ev, sim) => {
    if (ev.t !== 'stroke') return;
    let c = strokes.get(sim);
    if (!c) {
      c = { n: 0, dry: 0 };
      strokes.set(sim, c);
    }
    c.n++;
    if (ev.n === 0) c.dry++;
  });
  // Every event of the rules that reached the presentation, counted by type (the feedback table's rows: job M6-16).
  const eventsSeen = new Map<string, number>();
  const live = new InstanceCount();
  g?.parts.listeners?.push((ev) => {
    eventsSeen.set(ev.t, (eventsSeen.get(ev.t) ?? 0) + 1);
  });
  const hooks: TestHooks = {
    marker: 'hts-test-hooks',
    info,
    ready: !!g,
    state() {
      const gm = need();
      const s = gm.sim.s;
      const p = s.p;
      const chute = passProp('chute');
      return {
        tick: s.tick,
        seed: s.seed,
        remaining: s.remaining,
        removed: TOTAL_SPRINKLES - s.remaining,
        money: s.money,
        earned: s.earned,
        // tips paid (order tickets, finds that pay dollars), already in money and earned
        tipsMc: s.tipsMc,
        debt: s.debt,
        pouchN: s.pouchN,
        pouchCap: gm.sim.d.pouchCap,
        // what the pouch is worth when poured (mc), and plucks made by hand so far
        pouchMc: s.pouchMc,
        plucked: s.plucked,
        tilesDone: s.tilesDone,
        pouring: s.pourInlet >= 0,
        inlets: s.inlets.length,
        colonies: s.colonies.map((c) => ({ u: c.u, v: c.v })),
        travel: { t: p.travelT, kind: p.travelKind },
        tool: p.tool,
        player: { u: p.u, v: p.v, yaw: p.yaw, aimYaw: p.aimYaw, aimPitch: p.aimPitch, hop: p.hop, dist: p.dist, rideYaw: p.rideYaw, rideV: p.rideV },
        // the view, and Steady Hands' reticle (radians from the middle of the view, right and up) with its edge
        camera: { yaw: gm.parts.controls.yaw, pitch: gm.parts.controls.pitch, reticleX: gm.parts.controls.reticleX, reticleY: gm.parts.controls.reticleY, edgeX: gm.parts.controls.steadyLimits().x, edgeY: gm.parts.controls.steadyLimits().y },
        aim: { ok: gm.sim.aim.ok, n: gm.sim.aim.n, reach: gm.sim.aim.reach },
        atInlet: inletInReach(gm.sim),
        chuteDistance: surfDist(p.u, p.v, chute.x / R_MAJOR, chute.y / R_TUBE),
        context: gm.parts.input.context,
        locked: gm.parts.input.locked,
        // the device used last (the prompts' glyphs follow it), drag-to-look, and the one input state (TECH-015):
        // every action held now on any device together, whatever the context
        device: gm.parts.input.device,
        dragLook: gm.parts.input.dragLook,
        held: ACTIONS.filter((a) => gm.parts.input.rawDown(a)),
        overlay: gm.parts.hud.overlayShown,
        // the world is running (ticks advance); false on a break, on the title, or blurred with Pause on focus loss
        running: gm.running,
        onBreak: shifts?.onBreak() ?? false,
        removedBy: Array.from(s.removedBy),
        // owned catalog levels by item id (only those above zero)
        levels: Object.fromEntries(CATALOG.flatMap((c, i) => (s.levels[i] > 0 ? [[c.id, s.levels[i]]] : []))),
        screen: screens?.current() ?? null,
        // small moments: a fly waiting (1: yes) and the tip it carries, the lunch rush waiting (1: yes)
        fly: s.fly,
        flyMc: s.flyMc,
        flyAt: [s.flyU, s.flyV],
        strokes: strokes.get(gm.sim)?.n ?? 0,
        dryStrokes: strokes.get(gm.sim)?.dry ?? 0,
        rush: s.rush,
        // order tickets: the ids on the rail, slot by slot, and how many have been filled
        rail: s.rail.map((rt) => TICKETS[rt.k].id),
        railTips: s.rail.map((rt) => rt.tip),
        filled: s.ticketState.filter((x) => x === TICKET_DONE).length,
        // Gold Stars free to spend and earned in all, the perks held (ids), and the milestones passed
        stars: { free: starsFree(s), earned: starsEarned(s) },
        perks: PERKS.flatMap((pk, i) => (s.perks[i] === 1 ? [pk.id] : [])),
        milestones: s.milestone,
        // finds: each one's state (0 buried, 1 out, 2 taken) and mark (0 none, 1 seen, 2 pinned, 3 reported, 4 Last Call)
        finds: Array.from(s.finds),
        findMarks: Array.from(s.findMark),
        // what the dowsing fork feels this tick
        fork: { ...gm.sim.fork },
        // the Fan Remote: seconds until the fan comes round, gusts called, one on its way, and where a gust
        // would land if called now with the last tick's aim ('' or why it would be refused); the flies' flag
        fan: { cd: s.fanCd, gusts: s.gusts, going: s.gust !== null, plan: fanPlan(gm.sim) },
        flag: s.flag ? { u: s.flag.u, v: s.flag.v } : null,
        // the end: the tick Last Call began, the tick the protected sprinkle was left alone, the tick the bell rang (-1: not yet)
        lastCall: s.lastCall,
        lastOne: s.lastOne,
        endTick: s.endTick,
        // where the protected sprinkle lies (u, v), and the silence after it and the bell due (app/finale.ts)
        lastAt: [lastSprinkleAt(gm.sim.world).u, lastSprinkleAt(gm.sim.world).v],
        hush: gm.finale.hush,
        bellDue: gm.finale.bellDue,
        // the ending (app/ending.ts): seconds since the bell (-1 before it), the last ticket up, the card's stars
        ending: gm.ending.t,
        lastTicket: gm.ending.ticket,
        review: s.review,
        // the kind of shift (0 first, 1 Second Helping, 2 No Crew)
        mode: s.mode,
        plate: s.plate,
        // `?fresh&coldopen`: the clock-in card is up and its click plays the cold open
        coldDue: shifts?.coldDue() ?? false,
        // the buttons the last tick was stepped with (sim/state.ts BTN_*)
        buttons: p.prevButtons,
        // a new shift's cold open while it plays (app/coldopen.ts): seconds in, the counter's number, the fade, the beats' progress
        cold: gm.coldOpen.active ? { count: gm.coldOpen.count, fade: gm.coldOpen.fade, ...gm.coldOpen.view, end: gm.coldOpen.timeline.end } : null,
        // the plaques and badges up (ids; those brought along from an earlier shift too) and the ones brought along
        ach: ACHIEVEMENTS.flatMap((a, i) => (s.ach[i] !== 0 ? [a.id] : [])),
        achKept: ACHIEVEMENTS.flatMap((a, i) => (s.ach[i] === ACH_KEPT ? [a.id] : [])),
        // the Staff Party Fund: the tick it opened (-1: not yet), its total in mc, and the decorations up
        fundAt: s.fundAt,
        fund: s.fund,
        party: s.party,
      };
    },
    describe() {
      const gm = need();
      const s = gm.sim.s;
      const lines = [
        `${t('hud.remaining')}: ${fmtInt(s.remaining)}`,
        `${t('hud.money')}: ${fmtMoney(s.money)}`,
        `${t('hud.pouch')}: ${fmtInt(s.pouchN)} / ${fmtInt(gm.sim.d.pouchCap)}`,
        `Tool: ${t(toolNameKey(s.p.tool))}`,
        `Aim: ${gm.sim.aim.ok ? (gm.sim.aim.n > 0 ? `${gm.sim.aim.n} sprinkle(s) under the reticle` : 'glaze within reach') : 'out of reach'}`,
        `At an inlet: ${inletInReach(gm.sim) >= 0 ? 'yes' : 'no'}${s.pourInlet >= 0 ? ' (pouring)' : ''}`,
        `Overlay: ${gm.parts.hud.overlayShown}`,
        `Locale: ${getLocale()}`,
      ];
      return lines.join('\n');
    },
    hash() {
      return hashState(need().sim.s);
    },
    stepTicks(n, input) {
      const gm = need();
      const inp = { ...neutralInput(gm.sim.s.p.yaw), ...input };
      for (let i = 0; i < n; i++) {
        step(gm.sim, inp);
        gm.sim.ev.length = 0;
      }
    },
    advance(seconds, fps = 60, opts = {}) {
      const gm = need();
      const frames = Math.round(seconds * fps);
      const every = Math.max(1, Math.floor(opts.drawEvery ?? 1));
      try {
        for (let i = 0; i < frames; i++) {
          // `noDraw`: not even the last (a run of single frames, as the stub gamepad's presses are, draws at its end)
          gm.skipDraw = opts.noDraw === true || ((i + 1) % every !== 0 && i < frames - 1);
          gm.frame(1 / fps);
        }
      } finally {
        gm.skipDraw = false;
      }
    },
    advanceMs(ms, fps = 60) {
      hooks.advance(ms / 1000, fps);
    },
    draw() {
      need().frame(0);
    },
    repaint() {
      need().parts.renderer.repaint();
    },
    play(ticks, input, frameDt = 0) {
      const gm = need();
      for (let i = 0; i < ticks; i++) gm.scriptedTick({ ...neutralInput(gm.sim.s.p.yaw), ...input });
      // The display frame must not tick: a running game would add frameDt worth of
      // ticks with the (idle) controls' input, and the scripted walk would stop.
      const was = gm.running;
      gm.running = false;
      try {
        gm.frame(frameDt);
      } finally {
        gm.running = was;
      }
    },
    drive(seconds, opts = {}) {
      const { fps = 4, drawEvery = 1, until = 'bell', times = false } = opts;
      const gm = need();
      const sim = gm.sim;
      let hd = hands.get(sim);
      if (!hd) {
        hd = { bot: new Bot(sim, MODELS.steady, sim.s.seed), unread: [], bellHash: null };
        hands.set(sim, hd);
      }
      const h = hd;
      const t0 = performance.now();
      let frames = 0;
      const work: number[] = [];
      const context = gm.parts.renderer.gl.getContext();
      const pixel = new Uint8Array(4);
      let thought = 0;
      gm.autopilot = (out) => {
        if (gm.sim !== sim) throw new Error('the shift changed under the reference player');
        const from = times ? performance.now() : 0;
        h.bot.observe(h.unread);
        h.unread.length = 0;
        const inp = h.bot.tick();
        if (h.bellHash === null && sim.s.endTick >= 0) h.bellHash = hashState(sim.s);
        Object.assign(out, inp);
        // the picture looks where the hands aim
        gm.parts.controls.setView(inp.aimYaw, inp.aimPitch);
        if (times) thought += performance.now() - from;
      };
      const s = sim.s;
      const done = (): boolean => (until === 'lastOne' ? s.lastOne >= 0 : until === 'cleared' ? s.remaining === 0 : s.endTick >= 0);
      try {
        const n = Math.round(seconds * fps);
        while (frames < n && !done()) {
          frames++;
          gm.skipDraw = frames % drawEvery !== 0 && frames < n;
          thought = 0;
          const from = times ? performance.now() : 0;
          gm.frame(1 / fps);
          if (times) {
            work.push(performance.now() - from - thought);
            // (WebGL's finish() is only a flush in Chromium: a pixel read back is what waits)
            context.readPixels(0, 0, 1, 1, context.RGBA, context.UNSIGNED_BYTE, pixel);
          }
        }
        // the last frame is drawn: the picture is up to date when the drive stops
        if (gm.skipDraw) {
          gm.skipDraw = false;
          gm.frame(0);
        }
      } finally {
        gm.autopilot = null;
        gm.skipDraw = false;
      }
      return { tick: s.tick, remaining: s.remaining, lastOne: s.lastOne, endTick: s.endTick, bellHash: h.bellHash, frames, ms: performance.now() - t0, work };
    },
    nearestTarget() {
      const gm = need();
      const p = gm.sim.s.p;
      const out = [0, 0];
      for (let r = 0.8; r <= 2.2; r += 0.2) {
        for (let a = 0; a < 2 * Math.PI; a += 0.3) {
          const u = p.u + (r * Math.cos(a + p.yaw)) / R_MAJOR;
          const v = p.v + (r * Math.sin(a + p.yaw)) / R_TUBE;
          findPluckTargets(gm.sim, u, v, 0.2, 1);
          if (gm.sim.aim.n > 0) {
            const cell = gm.sim.aim.cells[0];
            const slot = gm.sim.aim.slots[0];
            const h = slotHash(cell, slot);
            aimAngles(p.u, p.v, EYE_HEIGHT + p.hop, slotU(cell, slot, h), slotV(cell, slot, h), out);
            return { yaw: out[0], pitch: out[1] };
          }
        }
      }
      return null;
    },
    derived() {
      return { ...(need().sim.d as unknown as Record<string, number>) };
    },
    tileCells(t) {
      const sim = need().sim;
      const ti = t & (TU - 1);
      const tj = t >>> TU_SHIFT;
      const out: number[] = [];
      for (let r = 0; r < 8; r++) {
        const base = ((tj * 8 + r) << GU_SHIFT) | (ti * 8);
        for (let q = 0; q < 8; q++) {
          const cell = base + q;
          let m = sim.s.rem[cell];
          if (cell === sim.world.lastCell) m &= ~(1 << sim.world.lastSlot);
          out.push(m >>> 0);
        }
      }
      return out;
    },
    tiles(list) {
      const sim = need().sim;
      const s = sim.s;
      return list.map((t) => {
        const z = sim.world.tileZone[t];
        return [s.tileRem[t], sim.world.tileStart[t], s.tileDone[t] !== 0 ? 1 : 0, z, s.zoneCert[z] === 1 ? 1 : 0];
      });
    },
    advise() {
      const sim = need().sim;
      const s = sim.s;
      // stuck: no certified zone has work left (the reference then buys the next certificate first)
      let stuck = true;
      for (let z = 1; z < s.zoneCert.length; z++) if (s.zoneCert[z] === 1 && s.zoneRem[z] > 0) stuck = false;
      const c = advisor().next(sim, 0, stuck);
      if (!c) return null;
      return { id: CATALOG[c.idx].id, level: s.levels[c.idx] + 1, price: nextPrice(sim, c.idx), why: c.why };
    },
    advisePerk() {
      const i = advisor().nextPerk(need().sim);
      return i < 0 ? null : PERKS[i].id;
    },
    inletsAt() {
      return need().sim.s.inlets.map((inl) => [inl.u, inl.v, inl.kind] as [number, number, number]);
    },
    adviseWants(extraMc) {
      const sim = need().sim;
      return { buy: advisor().peek(sim, extraMc), perk: advisor().wantsPerk(sim) };
    },
    adviseTickets(tile) {
      const sim = need().sim;
      const zone = workZoneOf(sim, tile);
      const dowses = modelDowses(sim, MODELS.steady);
      const inArea = (r: RailTicket): boolean => ticketInArea(sim, r, zone, dowses);
      const swaps = swapWait(sim) > 0 ? [] : swapCandidates(sim, inArea);
      return { tool: railTool(sim, inArea), swap: swaps.length > 0 ? TICKETS[sim.s.rail[swaps[0]].k].id : null };
    },
    discCounts(points, r, stop) {
      const sim = need().sim;
      const out: number[] = [];
      for (let i = 0; i + 1 < points.length; i += 2) out.push(discCount(sim, points[i], points[i + 1], r, stop));
      return out;
    },
    command(cmd) {
      return applyCommand(need().sim, cmd);
    },
    grant(mc) {
      const s = need().sim.s;
      const n = Math.max(0, Math.floor(mc));
      // once the catalog is bought out, money arrives in the Staff Party Fund (sim/removal.ts, pay)
      if (s.fundAt >= 0) s.fund += n;
      else s.money += n;
      s.earned += n;
    },
    crewRemove(n) {
      const sim = need().sim;
      const s = sim.s;
      const w = sim.world;
      const goal = TOTAL_SPRINKLES - s.remaining + Math.max(0, Math.floor(n));
      for (let z = ZONES.length; z >= 1; z--) {
        if (s.zoneCert[z] !== 1) continue;
        for (let i = w.zoneTileCount[z] - 1; i >= 0; i--) {
          const c0 = tileOriginCell(w.tilesByZone[w.zoneTileOffset[z] + i]);
          for (let q = 0; q < 64; q++) {
            if (TOTAL_SPRINKLES - s.remaining >= goal) return;
            const cell = c0 + ((q >> 3) << GU_SHIFT) + (q & 7);
            if (s.rem[cell] !== 0) removeBits(sim, cell, 0xffff, SRC_ANTS);
          }
        }
      }
      throw new Error('not that many sprinkles left in the certified zones');
    },
    dealTicket(id, slot) {
      const k = TICKETS.findIndex((d) => d.id === id);
      if (k < 0 || !printFromDeck(need().sim, k, slot)) throw new Error(`could not print ticket ${id} at slot ${slot}`);
    },
    thinTile(share, tile, by = 'crew') {
      const sim = need().sim;
      const s = sim.s;
      const w = sim.world;
      const src = by === 'hand' ? SRC_TWEEZERS : SRC_ANTS;
      let t = tile ?? -1;
      if (t < 0) {
        let best = Infinity;
        for (let k = 0; k < TILES; k++) {
          if (w.tileStart[k] === 0 || s.tileDone[k] !== 0 || s.zoneCert[w.tileZone[k]] !== 1) continue;
          const d = surfDist(s.p.u, s.p.v, tileCenterU(k), tileCenterV(k));
          if (d < best) {
            best = d;
            t = k;
          }
        }
        if (t < 0) throw new Error('no open tile in a certified zone');
      }
      if (s.tileDone[t] !== 0) throw new Error(`tile ${t} is already swept`);
      const goal = Math.floor(share * w.tileStart[t]);
      if (share > 0 && goal <= sim.sweepAt[t]) throw new Error(`${share} of tile ${t} is at or under its Clean Sweep`);
      const c0 = tileOriginCell(t);
      const open = (): boolean => s.tileRem[t] > goal && s.tileDone[t] === 0;
      // the cells in a scattered order (37 is odd, so this visits all 64), a different sprinkle of each per pass
      for (let pass = 0; pass < 16 && open(); pass++) {
        const bit = 1 << ((pass * 7) & 15);
        for (let q = 0; q < 64 && open(); q++) {
          const k = (q * 37) & 63;
          const cell = c0 + ((k >> 3) << GU_SHIFT) + (k & 7);
          if ((s.rem[cell] & bit) !== 0) removeBits(sim, cell, bit, src);
        }
      }
      if (s.tileRem[t] > goal) throw new Error(`tile ${t} kept ${s.tileRem[t]} of ${w.tileStart[t]}`);
      if (share === 0 && s.tileDone[t] === 0) throw new Error(`tile ${t} was not swept`);
      return { tile: t, rem: s.tileRem[t], start: w.tileStart[t] };
    },
    uncoverFind(k, by = 'hand') {
      const sim = need().sim;
      const place = sim.world.finds[k];
      if (!place) throw new Error(`no find ${k}`);
      const ci = place.cell & GU_MASK;
      const cj = place.cell >>> GU_SHIFT;
      for (let dj = -COVER; dj <= COVER; dj++) {
        for (let di = -COVER; di <= COVER; di++) {
          const cell = ((cj + dj) << GU_SHIFT) | ((ci + di) & GU_MASK);
          if (sim.s.rem[cell] !== 0) removeBits(sim, cell, 0xffff, by === 'crew' ? SRC_ANTS : SRC_TWEEZERS);
        }
      }
      if (sim.s.finds[k] === FIND_BURIED) throw new Error(`find ${k} is still covered (its zone is not certified?)`);
    },
    candyPiece(u, v, min = 1) {
      const sim = need().sim;
      const w = sim.world;
      const s = sim.s;
      const certified = (cell: number): boolean => s.zoneCert[w.tileZone[tileOfCell(cell)]] === 1;
      const found: { cell: number; d: number }[] = [];
      for (let b = 0; b < w.candy.length; b++) {
        if (w.candy[b] === 0) continue;
        for (let k = 0; k < 8; k++) {
          const cell = b * 8 + k;
          if (!isCandyCell(w, cell) || !pieceInPlace(sim, cell) || !certified(cell)) continue;
          const cu = ((cell & GU_MASK) + 0.5) * DU;
          const cv = -V_MAX + ((cell >>> GU_SHIFT) + 0.5) * DV;
          found.push({ cell, d: surfDist(u, v, cu, cv) });
        }
      }
      found.sort((a, b) => a.d - b.d);
      // the pieces a fuse lit here would plan: the rules' walk (fuse.ts), read only
      const reach = 1 + Math.max(0, Math.round(sim.d.candyGap));
      const chainFrom = (start: number): number => {
        const seen = new Set<number>([start]);
        let ring = [start];
        let n = 0;
        while (ring.length > 0) {
          n += ring.length;
          const next: number[] = [];
          for (const c of ring) {
            const ci = c & GU_MASK;
            const cj = c >>> GU_SHIFT;
            for (let dj = -reach; dj <= reach; dj++) {
              const j = cj + dj;
              if (j < 0 || j >= GV) continue;
              for (let di = -reach; di <= reach; di++) {
                const nc = (j << GU_SHIFT) | ((ci + di) & GU_MASK);
                if (seen.has(nc) || !isCandyCell(w, nc)) continue;
                seen.add(nc);
                if (pieceInPlace(sim, nc) && certified(nc)) next.push(nc);
              }
            }
          }
          ring = next;
        }
        return n;
      };
      for (const f of found.slice(0, 400)) {
        const chain = chainFrom(f.cell);
        if (chain < min) continue;
        const slot = candySlot(w, f.cell);
        const h = slotHash(f.cell, slot);
        return { cell: f.cell, slot, u: slotU(f.cell, slot, h), v: slotV(f.cell, slot, h), chain };
      }
      return null;
    },
    candyView() {
      const r = need().parts.renderer;
      return { sparks: r.fx.fired.spark, bursts: r.fx.fired.burst, blasts: r.fx.fired.blast, drawn: r.field.candyDrawn() };
    },
    markFind(k) {
      const sim = need().sim;
      if (!sim.world.finds[k]) throw new Error(`no find ${k}`);
      if (sim.s.findMark[k] === MARK_NONE) sim.s.findMark[k] = MARK_PINNED;
    },
    layBack(k) {
      const sim = need().sim;
      const s = sim.s;
      if (!sim.world.finds[k]) throw new Error(`no find ${k}`);
      if (s.finds[k] !== FIND_TAKEN) return;
      s.finds[k] = FIND_OUT;
      s.findMark[k] = MARK_NONE;
      s.findAt[k] = 0;
      s.starsBy[STAR_SOURCES.indexOf('find')] -= FINDS[k].stars;
      if (starsFree(s) < 0) throw new Error(`the stars of find ${k} are spent`);
      if (k === HAIR_INDEX) s.ach[ACHIEVEMENTS.findIndex((a) => a.when.kind === 'hair')] = 0;
      refreshDerived(sim);
    },
    compiled: () => need().parts.renderer.compiled,
    findsView(k) {
      const fv = need().parts.renderer.finds;
      const at = k === undefined ? null : fv.drawnAt(k);
      const sim = need().sim;
      const lies: [number, number] | null = k === undefined || !sim.world.finds[k] ? null : [findU(sim, k), findV(sim, k)];
      return { drawn: fv.drawn, glints: fv.glints, lifting: fv.lifting, shelved: fv.shelved, at: at ? [at.x, at.y, at.z] : null, lies };
    },
    momentNow(id) {
      const s = need().sim.s;
      const k = MOMENTS.findIndex((m) => m.id === id);
      if (k < 0) throw new Error(`no moment ${id}`);
      if (s.momentLeft[k] < 0) throw new Error(`moment ${id} has not started: fewer than ${MOMENTS[k].from} sprinkles removed`);
      if (k === MOMENT_FLY && s.fly !== 0) throw new Error('a fly is already waiting');
      if (k === MOMENT_MUG && s.dripLeft !== 0) throw new Error('a drip is already on its way');
      s.momentLeft[k] = 1;
    },
    momentsView() {
      const game = need();
      const m = game.parts.renderer.moments;
      return {
        since: game.drip.since,
        dripAt: [game.drip.u, game.drip.v],
        mug: m.seen.mug,
        drop: m.seen.drop,
        shade: m.seen.shade,
        puddle: m.seen.puddle,
        splash: m.seen.splash,
        dim: m.dim,
        fly: { ...game.fly.pose },
        drawn: m.seen.fly,
        flying: m.seen.flying,
        rubbing: m.seen.rubbing,
        counts: { ...game.fly.counts },
        buzz: game.parts.sfx.buzzLevel,
      };
    },
    dinerView() {
      const c = need().parts.renderer.customer;
      return { lift: c.lift, mug: c.mug, out: c.out, figure: c.figure, sips: c.sips };
    },
    rideView() {
      const t = need().parts.renderer.tunnel;
      return { shown: t.shown, whole: t.whole, at: t.pose.at, length: PIPE_LENGTH, ahead: t.ahead, zones: [t.zones[0], t.zones[1]] };
    },
    sip() {
      need().parts.renderer.customer.sipNow();
    },
    dinerFade(figure, mug) {
      Object.assign(need().parts.renderer.customer, { figure, mug });
    },
    owe(mc) {
      need().sim.s.debt += Math.max(0, Math.floor(mc));
    },
    hudShow(o) {
      const hud = need().parts.hud;
      if (o.plaque !== undefined) hud.plaqueCard.add(o.plaque);
      if (o.find !== undefined) hud.findCard.show(o.find, o.stars ?? 1, o.mc ?? 0);
      if (o.milestone !== undefined) hud.milestone(o.milestone, 'full', false);
      if (o.hint !== undefined) hud.showText(o.hint, o.secs ?? 5);
      // a pour's pay, as the slip over the pouch takes it (merged with the slip up, if one is)
      if (o.sale !== undefined) hud.sale(o.sale.n, o.sale.mc, o.sale.credit ?? 'none');
      // money that pops on the wages with its note, as the mug's drip pays it (`drip`, mc)
      if (o.drip !== undefined) hud.event({ t: 'drip', tiles: [], n: 0, mc: o.drip });
      // three frames' worth: it is told to make room, then a plaque gives way to a find's tag
      if (o.fit) for (let i = 0; i < 3; i++) hud.fitRight();
    },
    screen(name) {
      if (!screens) throw new Error('no screens');
      if (name) screens.open(name);
      else screens.close();
    },
    photo() {
      const c = need().photo;
      if (!c || !screens) return null;
      return { u: c.u, v: c.v, h: c.h, yaw: c.yaw, pitch: c.pitch, hfov: c.hfov, away: c.away, driver: c.driver, ...screens.photoPeek() };
    },
    photoPut(o) {
      const c = need().photo;
      if (!c) throw new Error('photo mode is not open');
      Object.assign(c, o);
    },
    openScreen() {
      return screens ? screens.current() : null;
    },
    mapPeek() {
      if (!screens) throw new Error('no screens');
      const w = need().waypoint;
      return { ...screens.mapPeek(), waypoint: w ? [w.u, w.v] : null };
    },
    mapNews() {
      if (!screens) throw new Error('no screens');
      return screens.mapNews();
    },
    mapPoint(x, y) {
      if (!screens) throw new Error('no screens');
      screens.mapPoint(x, y);
    },
    mapFind(kind, index) {
      if (!screens) throw new Error('no screens');
      return screens.mapFind(kind, index);
    },
    mapPixel(u, v) {
      if (!screens) throw new Error('no screens');
      return screens.mapPixel(u, v);
    },
    mapClient(x, y) {
      if (!screens) throw new Error('no screens');
      return screens.mapClient(x, y);
    },
    mapPoke(alt) {
      if (!screens) throw new Error('no screens');
      screens.mapPoke(alt);
    },
    mapZoom(z) {
      if (!screens) throw new Error('no screens');
      screens.mapZoom(z);
    },
    handbook() {
      if (!screens) throw new Error('no screens');
      return screens.handbookPeek();
    },
    handbookTurn(id) {
      if (!screens) throw new Error('no screens');
      return screens.handbookTurn(id);
    },
    startPlacing(kind) {
      need().interact.start(kind);
    },
    placed() {
      const gm = need();
      const pl = gm.parts.renderer.placed;
      // lane: length in metres of the last scraper run the lane guide remembers (0: none)
      // carried: colony boxes on the move (the colonyMove house rule); carryLift: how high the first rides, metres
      // ants: how many of them are drawn close by, each for itself (farther off some stand for several: antsFar)
      return { trails: pl.trails, metres: pl.trailMetres, ants: pl.antsDrawn[0] + pl.antsDrawn[1], antsFar: pl.antsDrawn[2], ghost: gm.interact.ghost.on, lane: gm.parts.renderer.lanes.prev?.len ?? 0, carried: pl.carried, carryLift: pl.carryLift };
    },
    crew() {
      const gm = need();
      const cv = gm.parts.renderer.crew;
      return {
        bots: gm.sim.s.bots.map((b, i) => ({ block: b.block, k: b.k, fill: b.fill, trip: b.trip, tripLen: b.tripLen, at: cv.botAt(i) })),
        drawn: cv.botsDrawn,
        onTrip: cv.botsOnTrip,
      };
    },
    look(yaw, pitch) {
      need().parts.controls.setView(yaw, pitch);
    },
    lookAt(u, v, lift = 0) {
      const gm = need();
      const p = gm.sim.s.p;
      const out = [0, 0];
      // from the eye on foot, from the point the camera orbits on the Glazier's seat (as the fan aims)
      aimAngles(p.u, p.v, fanEye(gm.sim), u, v, out);
      gm.parts.controls.setView(out[0], out[1] + lift);
    },
    teleport(u, v) {
      const gm = need();
      const p = gm.sim.s.p;
      p.u = u;
      p.v = v;
      p.ve = 0;
      p.vs = 0;
      // the camera interpolates from the last tick's position: start it here
      gm.syncPrev();
    },
    newGame(seed) {
      const gm = need();
      const sim = Game.newSim(generateWorld(seed));
      gm.setSim(sim, sim.s.p.yaw, -0.4);
    },
    fixture(name, seed, opts) {
      const gm = need();
      const played = opts?.here ? null : playedPoint(name, seed, opts?.ticket ?? false, (n) => (gm.sim.world.seed === n ? gm.sim.world : generateWorld(n)));
      const { sim, input } = played ?? buildFixture(name, seed, opts);
      gm.setSim(sim, input.aimYaw, input.aimPitch);
      return { tick: sim.s.tick, remaining: sim.s.remaining, hash: hashState(sim.s) };
    },
    plate(plate) {
      const gm = need();
      if (!PLATES[plate]) throw new Error(`no plate ${plate}`);
      const { sim, parts } = gm;
      sim.s.plate = plate;
      gm.setSim(sim, parts.controls.yaw, parts.controls.pitch);
    },
    left(max = 8) {
      const gm = need();
      return leftList(gm.sim, gm.sim.s.p.u, gm.sim.s.p.v, max);
    },
    settings(patch) {
      const st = need().parts.settings;
      for (const [k, v] of Object.entries(patch)) {
        if (!(k in st.s)) throw new Error(`no such setting: ${k}`);
        st.set(k as keyof Settings, v as never);
      }
    },
    preset(id) {
      need().parts.renderer.setPreset(id);
    },
    quality() {
      if (!quality) throw new Error('no quality');
      return { ...quality.view(), preset: quality.preset, costs: quality.costs };
    },
    forceCost(cost) {
      if (!quality || !clockMeter) throw new Error('no quality');
      forceCost(quality, need(), clockMeter, cost);
    },
    tiltShift(on) {
      need().parts.renderer.holdTiltOff(!on);
    },
    shake(amp, secs, hz) {
      need().parts.renderer.shake.kick(amp, secs, hz);
    },
    patterns(on) {
      need().parts.renderer.holdPatternsOff(!on);
    },
    larger(on) {
      need().parts.renderer.holdLargerOff(!on);
    },
    field(hold) {
      need().parts.renderer.holdField(hold);
    },
    daylight(stage) {
      need().parts.renderer.holdDaylight(stage);
    },
    cost(n) {
      return need().parts.renderer.costProbe(n);
    },
    locale(loc) {
      setLocale(loc);
    },
    render() {
      const r = need().parts.renderer;
      const party = r.party.probe();
      const drawnPatterns = r.patternsDrawn();
      const cm = r.camera.matrixWorld.elements;
      const cold = r.coldOpen.probe();
      live.count(r.scene, r.hand.scene);
      return { ...r.stats, live: live.n, textures: r.gl.info.memory.textures, geometries: r.gl.info.memory.geometries, patternsNear: drawnPatterns.near, patternsPainted: drawnPatterns.painted, camX: cm[12], camY: cm[13], camZ: cm[14], fwdX: -cm[8], fwdY: -cm[9], fwdZ: -cm[10], upX: cm[4], upY: cm[5], upZ: cm[6], rightX: cm[0], rightY: cm[1], rightZ: cm[2], handFov: r.hand.camera.fov, hand: r.handDrawn ? 1 : 0, coldPaper: cold.paper, coldStamp: cold.stamp, outlined: r.outlined, lampLit: r.lampLit ? 1 : 0, camAway: r.camAway, timedX: r.timedFrom.x, timedY: r.timedFrom.y, timedZ: r.timedFrom.z, staffSee: r.glazier.seeing ? 1 : 0, fov: r.camera.fov, width: r.canvas.width, height: r.canvas.height, glowing: r.tex.glowingTiles(), glowPhase: r.glowPhase, glowSwell: r.glowSwell, beacons: r.beacons.count, daylight: r.daylight.stage, spot: r.spot.share, endHand: r.ending.seen.hand ? 1 : 0, endAway: r.ending.seen.away, endLift: r.ending.seen.lift, partyShown: party.shown, plates: party.plates, confetti: party.confettiShown ? 1 : 0, confettiAloft: party.confettiAloft, ballFromPass: party.ballFromPass, ballTurn: party.ballTurn, roomSteps: r.room.stats.steps, roomPictures: r.room.stats.pictures, roomBytes: r.room.stats.bytes + r.seven.stats.bytes, sevenDrawn: r.seven.stats.drawn };
    },
    photograph(some) {
      const these = [...allPhotos()].filter(([id]) => !some || some.some((s) => id.includes(s)));
      need().parts.renderer.photograph(these, { hours: () => 'all', wanted: () => true, large: inHandbook, taken: keepPhoto });
      return these.length;
    },
    photos() {
      return { taken: Object.fromEntries(allTaken()), left: need().parts.renderer.photosLeft + photosMaking() };
    },
    feedback() {
      const gm = need();
      const r = gm.parts.renderer;
      return {
        flyers: r.fx.fired.flyer,
        shines: r.fx.fired.shine,
        pours: r.fx.fired.pour,
        // what the poured pieces stood for (sprinkles poured), and the stream's half-width as last poured (metres)
        pourFor: r.fx.fired.pourFor,
        streamWidth: r.fx.streamWidth,
        pulls: r.fx.fired.pull,
        // the feedback table's sights (render/juice.ts): pieces skittering and leaping, the puffs that stand for
        // what was over a cap (and how many pieces they stood for), confetti, the sheens over the glaze (started,
        // merged, beyond view, and in their slots now), the glossy trail, the inlets' counters drawn, the shakes
        skitter: r.fx.fired.skitter,
        leaps: r.fx.fired.leap,
        puffs: r.fx.fired.puff,
        puffFor: r.fx.fired.puffFor,
        confetti: r.fx.fired.confetti,
        // papers of confetti alive now (still to set off, falling or lying on the glaze), and everything that is, of every pool
        confettiAlive: r.fx.confettiAlive(),
        inAir: r.fx.inAir(),
        juice: { ...r.juice.seen },
        sheens: { ...r.juice.sheens.fired, now: r.juice.sheens.active() },
        trail: { laid: r.juice.trail.laid, wet: r.juice.trail.wet, k: r.juice.trail.uTrailK.value.toArray(), bound: r.juice.trail.uTrailB.value.toArray(), first: r.juice.trail.uTrail.value[0].toArray() },
        counters: r.juice.counters.drawn.map((i) => ({ inlet: i, ...r.juice.counters.peek(i) })),
        shakeKicks: r.shake.kicked,
        // the fan: pieces blown and wind streaks drawn so far, the blades' turn now (turns a second)
        gusted: r.fx.fired.gusted,
        winds: r.fx.fired.wind,
        fanSpin: r.fanSpin,
        // the Fan Remote's swath as drawn on the glaze this frame (0 none, 1 where a gust would land, 2 one landing)
        gustFoot: { ...r.gustFoot },
        // flies drawn in the cloud that follows and in the cloud at the flag
        swarm: [r.swarm.drawn[0], r.swarm.drawn[1]],
        // where each cloud is: u, v and metres over the glaze (null while it is not drawn)
        swarmAt: [r.swarm.at(0), r.swarm.at(1)],
        jabs: r.hand.jabs,
        dulls: r.hand.dulls,
        sounds: Object.fromEntries(gm.parts.audio.played),
        // the feedback table's sights by the names its rows give them (platform/sights.ts), and the events of the
        // rules that reached the presentation, by type, both counted since the page loaded (job M6-16)
        sights: Object.fromEntries(sightLog),
        events: Object.fromEntries(eventsSeen),
        // by pool, pieces written over one in the air, and spray not drawn, its pool full (render/fx.ts; M6-16)
        cutShort: r.fx.cutShort(),
        audioRunning: gm.parts.audio.running,
        counterText: gm.parts.hud.counter.text,
      };
    },
    music() {
      return need().parts.music?.probe() ?? null;
    },
    audio() {
      return need().parts.audio.probe();
    },
    async audioDo(what, n = 40) {
      const engine = need().parts.audio;
      if (what === 'suspend') await engine.musicOut()?.ctx.suspend();
      else if (what === 'resetPeak') engine.resetPeak();
      else {
        const names = ['tick0', 'tick3', 'tick7', 'pop0', 'pop1', 'pop2', 'pop3', 'tally', 'beep', 'printer', 'register', 'land', 'dull', 'tile', 'stamp', 'drawer', 'set', 'pickup', 'chalk', 'splash'] as const;
        for (let i = 0; i < n; i++) engine.play(names[i % names.length]);
      }
      return engine.probe();
    },
    async audioRender(opts) {
      const gm = need();
      const st = gm.parts.settings.s;
      const volumes = opts.full ? { master: 1, music: 1, sfx: 1, ambience: 1, ui: 1 } : { master: st.volMaster / 100, music: st.volMusic / 100, sfx: st.volSfx / 100, ambience: st.volAmbience / 100, ui: st.volUi / 100 };
      let sim = gm.sim;
      let scene: Scene;
      if (opts.scene === 'minute') {
        sim = buildFixture('4h', opts.seed).sim;
        const bot = new Bot(sim, MODELS.steady, opts.seed ?? 1);
        const ticks = Math.round(STEP * 60);
        scene = (sfx, _t, dt) => {
          for (let k = 0; k < ticks; k++) {
            step(sim, bot.tick());
            for (const ev of sim.ev) sfx.event(ev, sim);
            settleTick(sim, bot);
          }
          sfx.frame(sim, dt, true);
        };
      } else scene = busiestScene(sim);
      let band: Float32Array | undefined;
      let bandParts: number | undefined;
      if (opts.band) {
        const row = moodFor('morning')!;
        const progress = bandProgress(sim);
        const barSec = (4 * 60) / row.bpm;
        // two bars more than wanted at the front: the parts come in over the first bars, and are dropped
        const lead = 2;
        const r = renderBand(row, buildKit(), opts.seed ?? 1, RENDER_RATE, Math.ceil(opts.seconds / barSec) + lead + 1, () => progress);
        const from = Math.round(lead * barSec * RENDER_RATE);
        band = r.samples.slice(from, from + Math.round(opts.seconds * RENDER_RATE));
        bandParts = Object.values(r.scores.at(-1)!.parts).filter((x) => (x ?? 0) > 0).length;
      }
      const res = await renderMix(opts.seconds, volumes, opts.podcast ?? false, scene, band, opts.pcm ?? false);
      let pcm: string | undefined;
      if (res.samples) {
        const y = res.samples;
        const bytes = new Uint8Array(y.length * 2);
        const dv = new DataView(bytes.buffer);
        for (let i = 0; i < y.length; i++) dv.setInt16(i * 2, Math.max(-32768, Math.min(32767, Math.round(y[i] * 32767))), true);
        let bin = '';
        for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
        pcm = btoa(bin);
      }
      const { samples: _drop, ...rest } = res;
      return { ...rest, pcm, bandParts };
    },
    save() {
      return need().save();
    },
    freeze(on) {
      const gm = need();
      gm.manualClock = on;
      // What the last real frames left of a tick may be a hair under a whole one, and a hair is what the sums of a
      // long advance() are out by: now and then a tick more than asked for. From half a tick there never is.
      if (on) gm['acc'] = DT / 2;
    },
    overlay(mode) {
      if (shifts) shifts.card(mode);
      else need().parts.hud.setOverlay(mode);
    },
    honesty() {
      const gm = need();
      const r = gm.parts.renderer;
      const rem = gm.sim.s.rem;
      const h: Honesty = { tiles: 0, drawn: 0, instances: r.field.instances, missing: 0, extra: 0, twice: 0, densityWrong: 0, colourWrong: 0, gpuChecked: 0, gpuMaskWrong: 0, gpuDensityWrong: 0, gpuColourWrong: 0 };
      for (let t = 0; t < TILES; t++) {
        if (r.field.tileLod[t] < 0) continue;
        h.tiles++;
        const list = r.field.drawnIds(t);
        const ids = new Set(list);
        h.drawn += list.length;
        h.twice += list.length - ids.size;
        const tj = t >>> TU_SHIFT;
        const ti = t & (TU - 1);
        let found = 0;
        for (let row = tj * 8; row < tj * 8 + 8; row++) {
          for (let k = 0; k < 8; k++) {
            const cell = (row << GU_SHIFT) | (ti * 8 + k);
            for (let slot = 0; slot < 16; slot++) {
              if (((rem[cell] >> slot) & 1) === 0) continue;
              if (ids.has((cell << 4) | slot)) found++;
              else h.missing++;
            }
          }
        }
        h.extra += ids.size - found;
      }
      // the far field's colour of each cell, worked out again from the grid's bits
      const { cols, n } = r.tex.pieceColours();
      const px = new Uint8Array(4);
      const colourOf = (c: number): number => {
        cellPieces(gm.sim.world, rem, c, cols, n, px, 0);
        return px[0] | (px[1] << 8) | (px[2] << 16);
      };
      for (let c = 0; c < GU * GV; c++) {
        if (r.tex.densityAt(c) !== DENSITY_LUT[rem[c]]) h.densityWrong++;
        if (r.tex.colourAt(c) !== colourOf(c)) h.colourWrong++;
      }
      // what the GPU holds, in a block of cells around the player
      const p = gm.sim.s.p;
      const W = 512;
      const H = 256;
      const here = cellAt(p.u, p.v);
      const cu = here & (GU - 1);
      const cv = here >>> GU_SHIFT;
      const x0 = Math.max(0, Math.min(GU - W, cu - W / 2));
      const y0 = Math.max(0, Math.min(GV - H, cv - H / 2));
      const mask = r.tex.readBack('mask', x0, y0, W, H);
      const dens = r.tex.readBack('density', x0, y0, W, H);
      const colour = r.tex.readBack('colour', x0, y0, W, H);
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          const cell = ((y0 + y) << GU_SHIFT) | (x0 + x);
          const i = y * W + x;
          h.gpuChecked++;
          if (mask[i] !== rem[cell]) h.gpuMaskWrong++;
          if (dens[i] !== DENSITY_LUT[rem[cell]]) h.gpuDensityWrong++;
          if (colour[i] !== colourOf(cell)) h.gpuColourWrong++;
        }
      }
      return h;
    },
    mode() {
      return needShifts().mode();
    },
    slot() {
      return needShifts().shift().slot;
    },
    begun() {
      return needShifts().begun();
    },
    cards() {
      return needShifts()
        .shift()
        .cards.map((c) => {
          const st = c.state;
          const info = st.t === 'empty' ? null : st.info;
          return {
            slot: c.slot,
            state: st.t,
            tick: info ? info.tick : null,
            remaining: info ? info.remaining : null,
            why: st.t === 'damaged' || st.t === 'foreign' ? st.why : null,
            busy: c.busy,
            hasDamaged: c.hasDamaged,
          };
        });
    },
    titleControls() {
      return needShifts()
        .title.controls()
        .map((b) => b.dataset.key ?? b.dataset.locale ?? b.className);
    },
    saving() {
      const sh = needShifts().shift();
      const w = sh.writer;
      if (!w) return null;
      return { saves: w.saves, busy: w.busy, lastBlockMs: w.lastBlockMs, longestBlockMs: w.longestBlockMs, lastSavedAt: w.lastSavedAt, trouble: w.trouble, stored: w.stored, ticks: w.ticks(), logEntries: sh.log.entries.length };
    },
    savePartsReady() {
      return needShifts().slots.pristine !== null;
    },
    async damage(slot, part) {
      const store = needShifts().slots.store;
      if (!store) return false;
      if (part === 'meta') {
        await store.commit([], [slotKey(slot, 'meta')]);
        return true;
      }
      let p: Part | undefined = part;
      if (!p) {
        const meta = (await store.get(slotKey(slot, 'meta'))) as { main?: Part } | null;
        p = meta?.main;
      }
      if (!p) return false;
      const rec = (await store.get(slotKey(slot, p))) as SaveRecord | null;
      if (!rec || !Array.isArray(rec.regions) || rec.regions.length === 0) return false;
      const regions = rec.regions.map((r) => new Uint8Array(r));
      const r = regions[Math.min(3, regions.length - 1)];
      r[r.length >> 1] ^= 0x5a;
      const bad: SaveRecord = { ...rec, regions };
      await store.commit([bad]);
      return true;
    },
    async stored() {
      const store = needShifts().slots.store;
      return store ? (await store.keys()).sort() : null;
    },
    refresh() {
      return needShifts().shift().refresh();
    },
  };
  if (bench) {
    const cost = Object.fromEntries(bench.split(',').map((x) => [x.split(':')[0], Number(x.split(':')[1])]));
    hooks.forceCost(cost as unknown as ForcedCost);
  }
  window.__hts = hooks;
}
