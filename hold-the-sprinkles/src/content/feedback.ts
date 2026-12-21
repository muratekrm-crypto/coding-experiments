// The feedback table (docs/SPEC.md, "Feedback ("juice") by event"; job M6-21, JUICE-001): "Feedback is
// proportional to how much the event matters, and it is aggregated when events become frequent. Build this
// table in; extend it in the same spirit."
//
// One row for every event of the rules (SimEvent, src/sim/state.ts: a new event without a row fails to
// compile here, and tests/content/feedback.test.ts reads the union itself), and one for each thing the
// player notices that is not an event of its own (the area tools at work, the pouch nearly full). Each row
// says what the player sees and hears, how much it matters (its weight), how long and how large its sight
// is, its screen shake, and its cap: the hard limit on what it shows at once, and what a merged effect
// stands for when the limit is reached (never dropped: "Caps: particles, pop-up numbers and simultaneous
// sounds all have hard limits, and when a limit is reached events are merged rather than dropped").
//
// The renderer, the sound and the heads-up display read their timings, caps and shake tiers from here
// (FEEDBACK_TIMES, FEEDBACK_CAPS and each row's `shake`), so the table is what the game does, not a note
// about it. Rows that deliberately have no feedback of their own say why.

import type { SimEventType } from '../sim/state.ts';

/**
 * How much it matters: 0 nothing of its own (said why), 1 the verb's own small change, 2 a small thing
 * the player might act on, 3 a thing worth a look, 4 progress, 5 a big moment.
 */
export type Weight = 0 | 1 | 2 | 3 | 4 | 5;

/** The screen shake tiers of the brief ("2, 4, 8 px tiers"), pixels on a view 800 lines tall at 100%; 0 for none. */
export type ShakeTier = 0 | 2 | 4 | 8;

/** The view height the shake tiers are measured on: the game is laid out for 1280 x 800 first (docs/SPEC.md, "Heads-up display"). */
export const SHAKE_LINES = 800;

export interface FeedbackRow {
  /** What the player sees, in plain words (empty when nothing). */
  sight: string;
  /** The sounds it plays, by their names in the sound bank (src/audio/synth.ts), first the main one. */
  sound: readonly string[];
  weight: Weight;
  /** Seconds the longest part of its sight lasts on screen (0: no sight of its own). */
  secs: number;
  /** The most of the view's height its sight takes, 0..1 (a pluck's flyer is a few pixels; a zone's wipe, the whole view). */
  size: number;
  shake: ShakeTier;
  /** Its hard limit, and what an effect stands for once events are merged at it (null: it never comes fast enough to need one). */
  cap: { limit: string; merge: string } | null;
  /** What reduced motion takes from it, if anything. */
  reduced?: string;
  /** Why it deliberately has no sight or sound of its own. */
  none?: string;
}

/** Things the player notices that are not events of the rules: the area tools at work (a rate), the pouch nearly full (a level). */
export type NoticeRow = 'areaTools' | 'pouchNear';

/** The timings of the new sights, seconds (the renderer reads them). */
export const FEEDBACK_TIMES = {
  /** "a gloss wipe crosses the tile in 300 ms". */
  tileWipe: 0.3,
  /** The stragglers' leap to the collector. */
  leap: 0.55,
  /** A brush's or scraper's pieces skittering over the glaze, then lifting. */
  skitter: 0.34,
  /** How long the glossy trail behind an area tool stays wet. */
  trail: 1.4,
  /** The colour wave across a newly certified zone, from the nearest of it to the farthest. */
  wave: 2.4,
  /** The gloss wipe across a finished zone. */
  zoneWipe: 1.6,
  /** Confetti over a finished zone, from the burst to the last piece landing. */
  confetti: 2.6,
  /** A merged puff of sugar dust standing for pieces past a per-frame cap. */
  puff: 0.4,
  /** The changed stat on the heads-up display (the brief's 2 s). */
  statFlash: 2,
  /** The outline drawing itself on the map, and a zone's wipe there. */
  mapOutline: 1.4,
  mapWipe: 1.2,
} as const;

/** The hard limits of the new sights (the renderer reads them). */
export const FEEDBACK_CAPS = {
  /** Gloss wipes, zone wipes and colour waves at once (one uniform slot each in the glaze's shader). */
  sheens: 8,
  /** A tile's wipe is drawn only this near the eye, metres (as popping candy's sparks: pops.ts POP_FX_RANGE). */
  sheenRange: 40,
  /** Tiles a merged gloss wipe may span, each way: tiles finished close together within a frame are one wipe. */
  wipeSpan: 6,
  /** Straggler pieces drawn leaping per display frame; the rest of a frame's are one puff at each tile. */
  leapsPerFrame: 24,
  /** Skittering pieces drawn per display frame (a brush stroke's worth: brush, scraper and deck); the rest are one puff a frame. */
  skitterPerFrame: 48,
  /**
   * Leaping and skittering pieces in the air at once: they fly in the flyers' ring pools (fx.ts FLYER_CAP, 384 a
   * topping) with the plucks, and past this the rest of a frame's are its puff, so that none is overwritten in flight.
   */
  flyersAloft: 320,
  /** Merged puffs alive at once (a ring: the oldest gives way, and it has faded by then). */
  puffs: 48,
  /** Points of the glossy trail kept; a new point closer than the spacing to the last one replaces it. */
  trailPoints: 16,
  /** Confetti pieces alive at once; a second zone finished while they fall adds to the same fall. */
  confetti: 240,
  /** Inlets with a counter drawn: the chute and the nearest others. */
  counters: 8,
  /** Lines of the stat flash: a purchase of the same item updates its line; past this many, the oldest fold into "and N more". */
  statLines: 3,
  /** Outlines and wipes the map plays when it is next opened; more queued are played together. */
  mapNews: 4,
} as const;

const NO_CAP = null;

export const FEEDBACK: Readonly<Record<SimEventType | NoticeRow, FeedbackRow>> = {
  // ---- the verb ----------------------------------------------------------------------------------------
  pluck: {
    sight: 'The piece pops off, spins and arcs into the pouch in 165 ms; the reticle pulses; a tiny shine is left on the glaze; the hand jabs.',
    sound: ['tick0'],
    weight: 1,
    secs: 0.5,
    size: 0.02,
    shake: 0,
    cap: { limit: '384 flying pieces per topping (a ring pool); a multi-pluck is one tick', merge: 'the pluck is the one sound per event the brief allows; past the pool the oldest flyer has landed' },
  },
  areaTools: {
    sight: 'Brush and scraper: the pieces skitter a short way along the stroke, then lift into the pouch; the vac skids them to its nozzle. A glossy trail, wet and bright, is left on the cleaned glaze and dries in 1.4 s (only where the glaze is clean).',
    sound: ['brush', 'scrape', 'vac'],
    weight: 1,
    secs: 1.4,
    size: 0.15,
    shake: 0,
    cap: { limit: '48 skittering pieces a frame and 320 in the air (brush, scraper and deck), 8 pulled by the vac; 16 trail points', merge: 'the pieces past the cap are one puff of sugar dust a frame per tool, as large as the square root of how many it stands for; the texture follows sprinkles a second, not one sound per sprinkle' },
  },
  stroke: {
    sight: 'The brush sweeps across the reticle (the hand); what it took skitters (areaTools).',
    sound: ['brush'],
    weight: 1,
    secs: 0.25,
    size: 0.1,
    shake: 0,
    cap: { limit: 'one sweep at a time', merge: 'a new stroke restarts the sweep; its pieces join the frame\'s skitter' },
  },
  tool: {
    sight: 'The tool in the hand changes; the tool card names it.',
    sound: [],
    weight: 1,
    secs: 0.18,
    size: 0.2,
    shake: 0,
    cap: NO_CAP,
    none: 'No sound: the player pressed the key, and the hand changing tools is the answer.',
  },
  pouchNear: {
    sight: 'The pouch icon swells (scaled up 6%) from 80% full.',
    sound: ['fill'],
    weight: 2,
    secs: 0.16,
    size: 0.05,
    shake: 0,
    cap: { limit: 'one fill tone while the pouch climbs from 80%', merge: 'the tone rises with the level; it is not replayed per piece' },
    reduced: 'the swell is set at once, without its transition',
  },
  pouchFull: {
    sight: 'The pouch icon bounces and turns solid (its tag cherry all over, its words in paper); a press of the tool meets a dull, stunted jab.',
    sound: ['thump'],
    weight: 2,
    secs: 0.36,
    size: 0.06,
    shake: 0,
    cap: NO_CAP,
    reduced: 'no bounce: the tag turns solid at once',
  },
  hopperFull: {
    sight: 'As the pouch full: the meter (the Glazier\'s hopper) bounces and turns solid; the deck meets a dull jab.',
    sound: ['thump'],
    weight: 2,
    secs: 0.36,
    size: 0.06,
    shake: 0,
    cap: NO_CAP,
    reduced: 'no bounce',
  },
  blocked: {
    sight: 'The tool gives a dull response (a short jab that stops and judders); a hint says why when the reason is not the pouch.',
    sound: ['dull'],
    weight: 2,
    secs: 0.22,
    size: 0.15,
    shake: 0,
    cap: { limit: 'one dull jab at a time', merge: 'a press held against a full pouch is one jab, restarted, and the dull sound wanders in pitch' },
  },
  refused: {
    sight: 'The screen that asked says why in plain words (the catalog row, the map\'s message, a hint).',
    sound: ['dull'],
    weight: 2,
    secs: 3,
    size: 0.05,
    shake: 0,
    cap: NO_CAP,
  },
  // ---- the money -----------------------------------------------------------------------------------------
  pourStart: {
    sight: 'A stream into the funnel as wide as the pour rate; the inlet\'s own counter starts spinning.',
    sound: ['rattle', 'tally'],
    weight: 2,
    secs: 0.42,
    size: 0.25,
    shake: 0,
    cap: { limit: '6 poured pieces a frame (fx.ts POUR_PIECES_PER_FRAME); 8 counters', merge: 'the stream is as wide as the pour rate: one piece stands for the rest of the frame; the counter rolls through every number the run reaches' },
  },
  pourEnd: {
    sight: 'The inlet\'s counter rolls to the run\'s total and holds it; a sales slip prints over the pouch.',
    sound: ['register'],
    weight: 3,
    secs: 2,
    size: 0.2,
    shake: 0,
    cap: { limit: 'one slip at a time', merge: 'quick pours are added to the slip still up (D359); the register rings once, scaled to the amount' },
  },
  unloadStart: {
    sight: 'The hopper unloads into the inlet; its counter spins.',
    sound: ['rattle', 'tally'],
    weight: 2,
    secs: 0.42,
    size: 0.2,
    shake: 0,
    cap: { limit: '8 counters', merge: 'the counter rolls through every number of the run' },
  },
  unloadEnd: {
    sight: 'The counter holds the run\'s total; a sales slip prints over the meter.',
    sound: ['register'],
    weight: 3,
    secs: 2,
    size: 0.2,
    shake: 0,
    cap: { limit: 'one slip at a time', merge: 'added to the slip still up (D359)' },
  },
  buy: {
    sight: 'The item is stamped PAID at a slight angle with a 140 ms overshoot; the stat it changed flashes its new value on the heads-up display for 2 s.',
    sound: ['stamp', 'drawer'],
    weight: 3,
    secs: 2,
    size: 0.06,
    shake: 0,
    cap: { limit: '3 lines of the stat flash', merge: 'the same item bought again updates its own line to the newest value; past three items the oldest fold into "and N more"; the stamp climbs in pitch within 3 s' },
    reduced: 'the flash shows plainly, without its pulse',
  },
  // ---- the work getting done -------------------------------------------------------------------------------
  tileDone: {
    sight: 'The stragglers leap to the collector (the pouch, the hopper, the bot, the post, the swarm, the colony: whoever finished it); a gloss wipe crosses the tile in 300 ms.',
    sound: ['tile', 'shimmer'],
    weight: 3,
    secs: 0.55,
    size: 0.12,
    shake: 0,
    cap: { limit: '8 sheens at once within 40 m; 24 leaping pieces a frame, 320 in the air with the skittering ones', merge: 'tiles finished close together are one wipe across all of them (it lights only finished tiles); leaping pieces past the cap are a puff at each tile; above four a second the figures merge into one shimmer whose brightness follows the rate' },
  },
  zoneDone: {
    sight: 'A gloss wipe rolls across the whole zone, from the player outward; confetti falls round the player; the map shows the wipe across the zone; a lasting note says how much the zone paid.',
    sound: ['jingle'],
    weight: 5,
    secs: 2.6,
    size: 1,
    shake: 8,
    cap: { limit: '240 confetti pieces; 8 sheens', merge: 'a second zone finished while the confetti falls adds to the same fall; its wipe takes another sheen' },
    reduced: 'no confetti; the wipe stays, as light, and the shake follows its own setting',
  },
  cert: {
    sight: 'A colour wave rolls once across the new zone, from the nearest of it to the farthest; its outline draws itself on the map; a note says it went through.',
    sound: ['chord', 'stamp'],
    weight: 4,
    secs: 2.4,
    size: 1,
    shake: 0,
    cap: { limit: '8 sheens; 4 outlines waiting for the map', merge: 'certificates bought together roll together; the map plays the waiting outlines together' },
  },
  milestone: {
    sight: 'Counter digits flip with overshoot; a ticket banner; the light shifts if a time-of-day step was crossed (the time of day moves on with the milestones, so a step is crossed only at one); an 80 ms hit-pause; the view shakes a little.',
    sound: ['fanfare', 'ratchet'],
    weight: 5,
    secs: 6,
    size: 0.3,
    shake: 4,
    cap: { limit: 'one ceremony within a minute; the rest a flourish', merge: 'the counter\'s flip and the ratchet only (D139)' },
    reduced: 'no hit-pause and no flip motion',
  },
  stars: {
    sight: 'The stars tag pops the stars paid.',
    sound: [],
    weight: 2,
    secs: 2,
    size: 0.04,
    shake: 0,
    cap: { limit: 'one pop', merge: 'stars that come while it shows are added to it' },
    none: 'No sound of its own: what paid them has its own.',
  },
  // ---- the crew and the machines ------------------------------------------------------------------------------
  place: {
    sight: 'The thing lands where it was put; a hint names it.',
    sound: ['set'],
    weight: 2,
    secs: 3,
    size: 0.2,
    shake: 0,
    cap: NO_CAP,
  },
  pickup: {
    sight: 'The thing comes up, seen-through, to be carried.',
    sound: ['pickup'],
    weight: 2,
    secs: 0.2,
    size: 0.2,
    shake: 0,
    cap: NO_CAP,
  },
  move: {
    sight: 'The map says it was moved; the thing stands at its new place.',
    sound: [],
    weight: 1,
    secs: 4,
    size: 0.05,
    shake: 0,
    cap: NO_CAP,
    none: 'No sound: it is ordered from the map, which says so in words.',
  },
  flagMoved: {
    sight: 'The parked swarm\'s flag stands somewhere new and the cloud follows it.',
    sound: [],
    weight: 0,
    secs: 0,
    size: 0,
    shake: 0,
    cap: NO_CAP,
    none: 'The crew moving its own flag is work going on; the cloud moving shows it.',
  },
  colonyMoved: {
    sight: 'An ant colony\'s box picks itself up and moves.',
    sound: ['pickup'],
    weight: 1,
    secs: 1,
    size: 0.1,
    shake: 0,
    cap: { limit: 'one sound per half second', merge: 'colonies moving together are one sound (BURST_MERGE)' },
  },
  assign: {
    sight: 'The busbot heads for its block (on the map and in the world).',
    sound: ['beep'],
    weight: 1,
    secs: 0,
    size: 0,
    shake: 0,
    cap: { limit: 'one beep per half second', merge: 'a run of beeps from the planner is one beep (BURST_MERGE)' },
  },
  botDone: {
    sight: 'The busbot comes back and unloads.',
    sound: ['beep'],
    weight: 1,
    secs: 0,
    size: 0,
    shake: 0,
    cap: { limit: 'one beep per half second', merge: 'bots done together are one beep a tone lower' },
  },
  away: {
    sight: 'The away receipt: what the crew did while the player was gone.',
    sound: [],
    weight: 3,
    secs: 0,
    size: 0.6,
    shake: 0,
    cap: NO_CAP,
    none: 'No sound of its own: the receipt is a screen, with the interface\'s click.',
  },
  // ---- tools and moments ---------------------------------------------------------------------------------------
  gust: {
    sight: 'The remote clicks; the ceiling fan spins up; wind streaks race along the swath; the pieces in it are blown off low and fast.',
    sound: ['gust'],
    weight: 3,
    secs: 1.2,
    size: 0.6,
    shake: 0,
    cap: { limit: '640 wind streaks a second (24 a frame), 48 blown pieces a frame', merge: 'the streaks stand for the air and the strip it bares; with reduced flashing they are fainter (D356)' },
  },
  gustBounce: {
    sight: 'The gust turns back off the frosting\'s edge.',
    sound: ['whoosh'],
    weight: 2,
    secs: 0.6,
    size: 0.4,
    shake: 0,
    cap: NO_CAP,
  },
  gustEnd: {
    sight: 'The swath fades.',
    sound: [],
    weight: 1,
    secs: 0.3,
    size: 0.3,
    shake: 0,
    cap: NO_CAP,
    none: 'No sound: the gust\'s own rush ends by itself.',
  },
  fuse: {
    sight: 'The piece of popping candy is lit and begins to fizz.',
    sound: [],
    weight: 1,
    secs: 0,
    size: 0,
    shake: 0,
    cap: NO_CAP,
    none: 'Its first pop, a tick later, is its feedback.',
  },
  pop: {
    sight: 'Cells pop in a spreading wave, about 40 ms per ring; sparks and a small burst at each (no burst with reduced flashing); pieces blown off.',
    sound: ['pop0', 'crackle'],
    weight: 1,
    secs: 0.5,
    size: 0.1,
    shake: 0,
    cap: { limit: 'sparks 600 a second, bursts 120, blown pieces 450 (pops.ts)', merge: 'fewer, larger sparks stand for more; above 12 pops a second the pops merge into a crackle (D141)' },
  },
  chain: {
    sight: 'The chain has burnt out: the last sparks fade.',
    sound: [],
    weight: 2,
    secs: 0,
    size: 0,
    shake: 0,
    cap: NO_CAP,
    none: 'Its pops were its feedback; the crackle fades as they stop.',
  },
  drip: {
    sight: 'The coffee splashes on the glaze and dissolves the tiles it fell on; the puddle dries to a ring; the view shakes a little.',
    sound: ['splash'],
    weight: 4,
    secs: 8,
    size: 0.5,
    shake: 2,
    cap: { limit: 'one money pop; 8 sheens', merge: 'money paid while the pop shows is added to it; the tiles it finishes are one wipe across them' },
  },
  mugLifted: {
    sight: 'The giant hand lifts the mug at Table 7.',
    sound: ['mug'],
    weight: 3,
    secs: 3,
    size: 0.4,
    shake: 0,
    cap: NO_CAP,
  },
  flyLanded: {
    sight: 'A housefly lands, with its buzz.',
    sound: ['buzz'],
    weight: 2,
    secs: 0,
    size: 0.03,
    shake: 0,
    cap: NO_CAP,
  },
  flyShooed: {
    sight: 'The fly goes; its tip pops under the wages.',
    sound: ['register'],
    weight: 2,
    secs: 2,
    size: 0.05,
    shake: 0,
    cap: { limit: 'one money pop', merge: 'money paid while the pop shows is added to it' },
  },
  findUncovered: {
    sight: 'The find lies bared on the glaze and glints.',
    sound: [],
    weight: 2,
    secs: 0,
    size: 0.03,
    shake: 0,
    cap: NO_CAP,
    none: 'Its glint in the world is the news; the fork and the hint tell the rest.',
  },
  findMarked: {
    sight: 'A marker on the map; a hint says so.',
    sound: [],
    weight: 2,
    secs: 4,
    size: 0.05,
    shake: 0,
    cap: NO_CAP,
    none: 'No sound: the fork\'s own ticks led there.',
  },
  find: {
    sight: 'Time slows to 60% for 0.6 s; the object rises and turns; its card slides in.',
    sound: ['sting'],
    weight: 4,
    secs: 4,
    size: 0.35,
    shake: 0,
    cap: { limit: 'one money pop', merge: 'any dollars it paid while the pop shows are added to it' },
    reduced: 'no slow-down',
  },
  // ---- the Pass -------------------------------------------------------------------------------------------------
  ticketPrinted: {
    sight: 'A ticket prints onto the rail (250 ms in six steps).',
    sound: ['printer'],
    weight: 2,
    secs: 0.25,
    size: 0.1,
    shake: 0,
    cap: NO_CAP,
  },
  ticketDone: {
    sight: 'The ticket is stamped and spiked on the check spindle; its tip pops under the wages.',
    sound: ['bell'],
    weight: 3,
    secs: 2,
    size: 0.1,
    shake: 0,
    cap: { limit: 'one money pop', merge: 'money paid while the pop shows is added to it' },
  },
  ticketGone: {
    sight: 'The ticket leaves the rail; a hint says its target ran out.',
    sound: [],
    weight: 2,
    secs: 5,
    size: 0.05,
    shake: 0,
    cap: NO_CAP,
    none: 'No sound: nothing was won or lost by the player.',
  },
  ticketBack: {
    sight: 'The ticket comes back to the rail; a hint says so.',
    sound: [],
    weight: 2,
    secs: 5,
    size: 0.05,
    shake: 0,
    cap: NO_CAP,
    none: 'No sound: as ticketGone.',
  },
  ticketSwapped: {
    sight: 'The ticket goes under the deck and another prints in its place.',
    sound: ['printer'],
    weight: 1,
    secs: 0.25,
    size: 0.1,
    shake: 0,
    cap: NO_CAP,
  },
  lunchRush: {
    sight: 'The bell at the Pass, twice; the next ticket pays double.',
    sound: ['bell'],
    weight: 3,
    secs: 0,
    size: 0,
    shake: 0,
    cap: NO_CAP,
  },
  rushServed: {
    sight: 'The printed ticket shows its doubled tip.',
    sound: [],
    weight: 2,
    secs: 0,
    size: 0.05,
    shake: 0,
    cap: NO_CAP,
    none: 'Its printing is heard already.',
  },
  perk: {
    sight: 'Chalk on the board for a rule taken, an eraser for one put back.',
    sound: ['chalk', 'erase'],
    weight: 3,
    secs: 0.4,
    size: 0.2,
    shake: 0,
    cap: NO_CAP,
  },
  achievement: {
    sight: 'A plaque goes up at the Pass; its card slides in.',
    sound: ['plaque'],
    weight: 3,
    secs: 4,
    size: 0.15,
    shake: 0,
    cap: { limit: 'one plaque sound per 0.6 s', merge: 'plaques that go up together are heard as one' },
  },
  fundOpen: {
    sight: 'A note: the spare wages go to the staff party from here on.',
    sound: ['horn'],
    weight: 3,
    secs: 5,
    size: 0.05,
    shake: 0,
    cap: NO_CAP,
  },
  party: {
    sight: 'A decoration goes up in the diner.',
    sound: ['horn'],
    weight: 2,
    secs: 1,
    size: 0.2,
    shake: 0,
    cap: NO_CAP,
  },
  // ---- moving about ---------------------------------------------------------------------------------------------------
  hop: { sight: 'The view rises with the hop.', sound: ['hop'], weight: 1, secs: 0.4, size: 0.05, shake: 0, cap: NO_CAP },
  land: { sight: 'The view settles.', sound: ['land'], weight: 1, secs: 0.2, size: 0.03, shake: 0, cap: NO_CAP },
  edge: {
    sight: 'A hint: the frosting ends here.',
    sound: [],
    weight: 1,
    secs: 2.5,
    size: 0.05,
    shake: 0,
    cap: NO_CAP,
    none: 'No sound: walking into the edge is not a mistake to be told off for.',
  },
  travelStart: {
    sight: 'Into the tube (the view fades if set) or onto the zipline.',
    sound: ['whoosh', 'zip'],
    weight: 2,
    secs: 1,
    size: 1,
    shake: 0,
    cap: NO_CAP,
    reduced: 'the ride camera follows its own settings',
  },
  travelEnd: { sight: 'Out at the far end.', sound: ['land'], weight: 1, secs: 0.2, size: 0.05, shake: 0, cap: NO_CAP },
  // ---- the end ------------------------------------------------------------------------------------------------------------
  lastCall: {
    sight: 'Last Call\'s banner; every unfinished tile\'s stragglers glow; the view shakes a little.',
    sound: ['bell'],
    weight: 5,
    secs: 7,
    size: 0.3,
    shake: 2,
    cap: NO_CAP,
  },
  lastOne: {
    sight: 'Everything else stops; a spotlight on the last sprinkle; the counter reads 1; the call home.',
    sound: ['register'],
    weight: 5,
    secs: 7,
    size: 0.3,
    shake: 0,
    cap: NO_CAP,
  },
  cleared: {
    sight: 'The last sprinkle is plucked: 1.2 s of silence.',
    sound: [],
    weight: 5,
    secs: 1.2,
    size: 0.02,
    shake: 0,
    cap: NO_CAP,
    none: 'The silence is its sound (the brief: "After the pluck, 1.2 s of silence, then the bell").',
  },
  bell: {
    sight: 'The service bell is rung by hand.',
    sound: ['bell'],
    weight: 1,
    secs: 0.2,
    size: 0.05,
    shake: 0,
    cap: NO_CAP,
  },
  ending: {
    sight: 'Order up: the giant hand takes the plate; the room seen from it; the review.',
    sound: ['bell'],
    weight: 5,
    secs: 20,
    size: 1,
    shake: 0,
    cap: NO_CAP,
    reduced: 'the camera moves of the ending are cut',
  },
  reviewAmended: {
    sight: 'The review is amended on the ending\'s card.',
    sound: [],
    weight: 2,
    secs: 0,
    size: 0.1,
    shake: 0,
    cap: NO_CAP,
    none: 'The card says it in words.',
  },
};

/** Rows whose sight shakes the view: the ones that matter most, and rare (a zone finished, a milestone's ceremony, the drip, Last Call). */
export function shakingRows(): (SimEventType | NoticeRow)[] {
  return (Object.keys(FEEDBACK) as (SimEventType | NoticeRow)[]).filter((k) => FEEDBACK[k].shake > 0);
}
