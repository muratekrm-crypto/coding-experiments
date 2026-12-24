// Every number the rules read about the player's equipment and crew. Catalog
// rows (content/catalog.ts) change these by key; the rules in src/sim read them
// from the derived-stats record and know nothing about individual items.
//
// Values here are what a brand-new hire has. Units are in the comments and in
// STAT_UNITS, which the catalog uses to print "0.35 m -> 0.45 m".

export const STAT_DEFAULTS = {
  // --- Hands: tweezers ---
  /** Plucks per second while holding. */
  pluckRate: 2.86,
  /** Snap radius around the reticle, metres. */
  snapRadius: 0.05,
  /** Sprinkles taken per pluck. */
  multiPluck: 1,
  // --- Hands: pastry brush ---
  brushUnlocked: 0,
  /** Disc radius per stroke, metres. */
  brushRadius: 0.2,
  /** Strokes per second. */
  brushRate: 1,
  // --- Hands: bench scraper ---
  scraperUnlocked: 0,
  /** Blade width, metres. */
  bladeWidth: 0.9,
  /** Walking speed while pushing a loaded blade, metres per second. */
  pushSpeed: 1.25,
  // --- Hands: crumb vac ---
  vacUnlocked: 0,
  /** Reach of the cone, metres. */
  vacRange: 4.5,
  /** Half-angle of the cone, degrees. */
  vacCone: 16,
  /** Sprinkles per second pulled in (650 to start: it opens about 1.5 times ahead of a fully upgraded scraper, D106). */
  vacSuction: 650,
  // --- Hands: the Glazier ---
  rideUnlocked: 0,
  /** Deck width, metres. */
  deckWidth: 3.3,
  /** Top speed, metres per second. */
  rideSpeed: 5.6,
  // --- Hands: fan remote ---
  fanUnlocked: 0,
  /** Gust length, metres. */
  gustLength: 30,
  /** Gust width, metres. */
  gustWidth: 6,
  /** Seconds between gusts. */
  fanCooldown: 8,
  // --- Hands: dowsing fork ---
  forkUnlocked: 0,
  /** Range at which the fork starts to tick, metres. */
  forkRange: 25,
  forkNeedle: 0,
  forkReadout: 0,
  // --- Carry ---
  /** Sprinkles the pouch holds. Apron, tub and hopper add to it. */
  pouchCap: 20,
  /** Sprinkles per second poured at an inlet. */
  pourRate: 20,
  instantDeposit: 0,
  hookupUnlocked: 0,
  /** Hookup range around an inlet, metres. */
  hookupRange: 12,
  /** Sprinkles the Glazier's hopper holds. */
  hopperCap: 20000,
  /** How hard an inlet draws: the pour is the funnel's rate times this (D107). */
  inletIntake: 1,
  // --- Legs ---
  /** Walking speed, metres per second. */
  walkSpeed: 5,
  /** Sprint multiplier on walking speed. */
  sprintMult: 1.3,
  /** Placeable tube inlets. */
  inletPermits: 0,
  tubePass: 0,
  pager: 0,
  zipline: 0,
  // --- Crew: ants ---
  antsUnlocked: 0,
  /** Colonies beyond the first (the unlock brings one). */
  antColonies: 0,
  /** Sprinkles per second per colony. */
  antRate: 5,
  /** Colony range, metres. */
  antRange: 8,
  // --- Crew: busbots ---
  botsUnlocked: 0,
  botFleet: 0,
  /** Sweep width, metres. */
  botWidth: 0.6,
  /** Sweeping speed, metres per second (it drives to the inlet at BOT_TUNING.travelMult times this). */
  botSpeed: 0.62,
  botPlanner: 0,
  // --- Crew: suction posts ---
  postsUnlocked: 0,
  postCount: 0,
  /** Radius a post clears, metres. */
  postRadius: 10,
  /** Sprinkles per second per post. */
  postPull: 40,
  // --- Crew: trained flies ---
  fliesUnlocked: 0,
  /** Swarm size: the swarm takes this share more of what the tool in hand takes (0.3 = +30%; sim/swarm.ts). */
  flySwarm: 0.3,
  flyFlag: 0,
  // --- Paperwork ---
  /** Multiplier on the value of every sprinkle. */
  raiseMult: 1,
  /** A second multiplier on the value of every sprinkle, for time served (the late game's pay; D161). */
  seniorityMult: 1,
  /** Bonus paid when a tile is finished, as a share of the tile's starting value. */
  tileBonus: 0,
  /** Bonus paid when a zone is finished, as a share of the zone's starting value. */
  zoneBonus: 0,
  /** Multiplier on order tips. */
  tipMult: 1,
  /** Multiplier on hand-plucked sprinkles. */
  handPremium: 1.5,
  // --- Rules that perks change (content/perks.ts sets these while a perk is held) ---
  /** Clean Sweep: a tile is finished when this share of its starting count or less is left. */
  sweepShare: 0.03,
  /** Most crew time one absence is credited with, minutes (docs/SPEC.md, "Pacing"). */
  awayMinutes: 30,
  /** A pluck also takes the sprinkles of the same colour touching it, and those touching them. */
  colourChain: 0,
  /** Inlets take a pour, and the hookup reaches, this many times as far. */
  inletReach: 1,
  /** When Clean Sweep finishes a tile, a neighbouring tile with this share or less left is swept too (0: never). */
  sweepSpread: 0,
  /** Walking speed is multiplied by this on finished tiles: clean glaze is for skating. */
  glazeSkate: 1,
  /** The Glazier empties its whole hopper at once at any inlet it passes. */
  rideOnPour: 0,
  /** Popping-candy chains jump gaps of up to this many cells to the next vein. */
  candyGap: 0,
  /** A chain finishes every tile it passes through with this share or less left (0: never). */
  chainSweep: 0,
  /** What a chain set off with the tweezers is paid is multiplied by this. */
  handChains: 1,
  /** Suction posts light the popping candy inside their circle. */
  postCandy: 0,
  /** An uncovered find's glint is seen, and the find marked on the map, from this far away (metres). */
  glintRange: 4,
  /** A find the crew uncover is marked on the map at once. */
  crewReports: 0,
  /** An ant colony with nothing left in reach moves itself to the nearest open ground. */
  colonyMove: 0,
  /** The first busbot, whenever it has nothing to sweep, takes the block the player is in, or the nearest with work. */
  botFollow: 0,
  /** The dowsing fork also feels popping candy still in place. */
  forkCandy: 0,
  /** Stragglers glow in every tile with this share or less of its sprinkles left (presentation reads it; Last Call lights them all). */
  stragglerGlow: 0,
  /** Tickets the rail holds beyond the slots progress opens. */
  ticketSlots: 0,
  /** Tickets can be swapped with no wait. */
  ticketSwapFree: 0,
  /** The compass marks the nearest place each active ticket can be worked (presentation reads it). */
  ticketRadar: 0,
  /** How fast the mug's clock runs (small moments): 2 drips twice as often. */
  dripRate: 1,
  /** A gust that reaches the frosting's edge comes back once. */
  fanBounce: 0,
  /** With the flag planted the swarm stays with the player all the same, and this share of it works the flag too (0: all of it goes). */
  swarmSplit: 0,
  /** Last Call begins when this share of the sprinkles, or less, is left. */
  lastCallShare: 0.005,
} as const satisfies Record<string, number>;

export type StatKey = keyof typeof STAT_DEFAULTS;
export type Derived = { -readonly [K in StatKey]: number };

export type StatUnit = 'flag' | 'count' | 'm' | 'mps' | 'perSec' | 'deg' | 'sec' | 'min' | 'mult' | 'pct' | 'sprinkles';

export const STAT_UNITS: Record<StatKey, StatUnit> = {
  pluckRate: 'perSec',
  snapRadius: 'm',
  multiPluck: 'count',
  brushUnlocked: 'flag',
  brushRadius: 'm',
  brushRate: 'perSec',
  scraperUnlocked: 'flag',
  bladeWidth: 'm',
  pushSpeed: 'mps',
  vacUnlocked: 'flag',
  vacRange: 'm',
  vacCone: 'deg',
  vacSuction: 'perSec',
  rideUnlocked: 'flag',
  deckWidth: 'm',
  rideSpeed: 'mps',
  fanUnlocked: 'flag',
  gustLength: 'm',
  gustWidth: 'm',
  fanCooldown: 'sec',
  forkUnlocked: 'flag',
  forkRange: 'm',
  forkNeedle: 'flag',
  forkReadout: 'flag',
  pouchCap: 'sprinkles',
  pourRate: 'perSec',
  instantDeposit: 'flag',
  hookupUnlocked: 'flag',
  hookupRange: 'm',
  hopperCap: 'sprinkles',
  inletIntake: 'mult',
  walkSpeed: 'mps',
  sprintMult: 'mult',
  inletPermits: 'count',
  tubePass: 'flag',
  pager: 'flag',
  zipline: 'flag',
  antsUnlocked: 'flag',
  antColonies: 'count',
  antRate: 'perSec',
  antRange: 'm',
  botsUnlocked: 'flag',
  botFleet: 'count',
  botWidth: 'm',
  botSpeed: 'mps',
  botPlanner: 'flag',
  postsUnlocked: 'flag',
  postCount: 'count',
  postRadius: 'm',
  postPull: 'perSec',
  fliesUnlocked: 'flag',
  flySwarm: 'pct',
  flyFlag: 'flag',
  raiseMult: 'mult',
  seniorityMult: 'mult',
  tileBonus: 'pct',
  zoneBonus: 'pct',
  tipMult: 'mult',
  handPremium: 'mult',
  sweepShare: 'pct',
  awayMinutes: 'min',
  colourChain: 'flag',
  inletReach: 'mult',
  sweepSpread: 'pct',
  glazeSkate: 'mult',
  rideOnPour: 'flag',
  candyGap: 'count',
  chainSweep: 'pct',
  handChains: 'mult',
  postCandy: 'flag',
  glintRange: 'm',
  crewReports: 'flag',
  colonyMove: 'flag',
  botFollow: 'flag',
  forkCandy: 'flag',
  stragglerGlow: 'pct',
  ticketSlots: 'count',
  ticketSwapFree: 'flag',
  ticketRadar: 'flag',
  dripRate: 'mult',
  fanBounce: 'flag',
  swarmSplit: 'flag',
  lastCallShare: 'pct',
};

/**
 * How several catalog rows that touch the same stat combine. The default is
 * 'set': one row owns the stat and its current level's value replaces the
 * default. 'add' rows add to the default; 'mul' rows multiply it.
 */
export const STAT_COMBINE: Partial<Record<StatKey, 'add' | 'mul'>> = {
  pouchCap: 'add',
};

/**
 * Added to a stat when it is shown: a crew unlock brings the first unit, so 'more colonies' 1 means 2 in
 * all (the same for busbots and suction posts; content/crew.ts).
 */
export const STAT_SHOW_ADD: Partial<Record<StatKey, number>> = {
  antColonies: 1,
  botFleet: 1,
  postCount: 1,
};

/**
 * Stats where less is better (the fan's cooldown): a catalog level lowers them,
 * by at least a tenth of the number shown, and its gain is the rate it raises.
 */
export const STAT_LOWER_BETTER: Partial<Record<StatKey, true>> = {
  fanCooldown: true,
};

export const STAT_KEYS = Object.keys(STAT_DEFAULTS) as StatKey[];
