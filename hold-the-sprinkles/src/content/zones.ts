// The ten zones, laid out by distance from the Pass. Shares are targets; the
// exact count in each zone falls out of the seed while the grand total stays
// exact. Money is in thousandths of a cent ("mc"): $0.01 = 1,000 mc.

export interface ZoneDef {
  /** 1..10 */
  id: number;
  /** String key: zone.<key>.name */
  key: string;
  /** Target share of all sprinkles. */
  share: number;
  /** Index into TOPPINGS. */
  topping: number;
  /** Base value of one sprinkle, in mc. */
  valueMc: number;
  /** Frosting colour of the zone, sRGB hex. */
  frosting: string;
  /** Colour of the cleaned glaze highlight tint for this zone. */
  glazeTint: string;
}

// Values are the brief's starting values, except zones 8 to 10, which pay 12% less ($1.10, $2.20 and $4.40):
// the last hour was too rich for the pace bands once the crew finished the zones' leftovers (D187).
export const ZONES: ZoneDef[] = [
  { id: 1, key: 'classic', share: 0.001, topping: 0, valueMc: 1_000, frosting: '#FF9EC0', glazeTint: '#FFD3E3' },
  { id: 2, key: 'chocolate', share: 0.003, topping: 1, valueMc: 2_000, frosting: '#F2B880', glazeTint: '#FFE2C2' },
  { id: 3, key: 'confetti', share: 0.006, topping: 2, valueMc: 4_000, frosting: '#C9B4F4', glazeTint: '#E8DDFF' },
  { id: 4, key: 'hundreds', share: 0.015, topping: 3, valueMc: 8_000, frosting: '#9FE3C8', glazeTint: '#D5F7EA' },
  { id: 5, key: 'stars', share: 0.025, topping: 4, valueMc: 15_000, frosting: '#8FC4F7', glazeTint: '#CFE7FF' },
  { id: 6, key: 'pearls', share: 0.05, topping: 5, valueMc: 28_000, frosting: '#7A4A34', glazeTint: '#B98463' },
  // zone 7's cleaned glaze is a clearer cream: #FFF7E3 was within 7 ΔE of the frosting in golden-hour light
  { id: 7, key: 'crunch', share: 0.1, topping: 6, valueMc: 56_000, frosting: '#FBE9C2', glazeTint: '#FFFDF5' },
  { id: 8, key: 'coconut', share: 0.2, topping: 7, valueMc: 104_000, frosting: '#B9DF86', glazeTint: '#E0F5C0' },
  { id: 9, key: 'rockcandy', share: 0.3, topping: 8, valueMc: 185_000, frosting: '#5A56B8', glazeTint: '#9C99E6' },
  { id: 10, key: 'gilded', share: 0.3, topping: 9, valueMc: 400_000, frosting: '#5C1F3D', glazeTint: '#9A4A6E' },
];

export const ZONE_COUNT = ZONES.length;

/**
 * Parameters the world generator reads. Changing any of these changes where
 * things are for a given seed, so it must come with a bump of WORLD_TABLE_VERSION
 * (saves record it; see sim/serialize.ts).
 */
export const WORLD_TABLE_VERSION = 1;

export const WORLD_GEN = {
  /** Radius of the clean glaze pad the Pass stands on, metres. */
  padRadius: 3.2,
  /** Small-scale wobble of zone outlines, metres. */
  zoneNoiseNear: 2.2,
  /** Large-scale wobble of zone outlines, as a fraction of distance, capped in metres. */
  zoneNoiseFar: 0.11,
  zoneNoiseFarCap: 34,
  /** Where the last sprinkle sits relative to the Pass: distance (m) and heading (radians, 0 = +u). */
  lastSprinkleDist: 2.35,
  lastSprinkleHeading: 0.6,
  /** Popping candy: first zone that has veins, share of the zone's area a chain clears, vein length in cells [min, max] by zone. */
  candyFirstZone: 3,
  candyAreaShare: 0.045,
  candyBlastCells: 2,
  candyLen: [0, 0, 0, 44, 56, 70, 90, 120, 160, 200, 240] as readonly number[],
  /** Finds: minimum spacing in metres, minimum distance from the Pass, count per zone (index = zone id). */
  findMinSpacing: 14,
  findMinSpacingSmallZones: 5,
  findMinFromPass: 4.5,
  findsPerZone: [0, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3] as readonly number[],
} as const;

/** The house donut: every first shift uses this seed. */
export const HOUSE_SEED = 0x7ab1e7;

/**
 * Popping candy as it burns: a chain reaches one more ring of its vein about
 * every 40 ms (docs/SPEC.md, the feedback table), that is every 2.4 ticks.
 */
export const CANDY = { ringTicks: 2.4 } as const;
