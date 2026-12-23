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
  /**
   * How far the frosting under this zone's unfinished tiles may blend toward the zone before it and the zone
   * after it, 0 to 1 of the way (the boundary softened in the shader, src/render/zoneblend.ts): the largest step
   * of 0.05 at which every piece of the zone still stands out from it as lit, in every time of day, with the
   * display colours and with the colour-blind palette (tests/rules/look.test.ts holds both ways). A finished
   * tile holds no pieces and blends all the way. 0 where there is no such zone.
   */
  blendCap: readonly [down: number, up: number];
}

// Values are the brief's starting values up to zone 5. Zones 6 to 10 pay less than its $0.30, $0.60, $1.25, $2.50 and
// $5.00: the later hours were too rich for the pace bands (D187, D239).
export const ZONES: ZoneDef[] = [
  { id: 1, key: 'classic', share: 0.001, topping: 0, valueMc: 1_000, frosting: '#FF9EC0', glazeTint: '#FFD3E3', blendCap: [0, 0.7] },
  { id: 2, key: 'chocolate', share: 0.003, topping: 1, valueMc: 2_000, frosting: '#F2B880', glazeTint: '#FFE2C2', blendCap: [1, 0.15] },
  // zones 3 and 4 have paler cleaned glazes than they began with (#E8DDFF, #D5F7EA): halfway between them the two were
  // within 9.4 ΔE of the frosting's own blend in golden-hour light
  { id: 3, key: 'confetti', share: 0.006, topping: 2, valueMc: 4_000, frosting: '#C9B4F4', glazeTint: '#EDE4FF', blendCap: [0.05, 0.25] },
  { id: 4, key: 'hundreds', share: 0.015, topping: 3, valueMc: 8_000, frosting: '#9FE3C8', glazeTint: '#DAFAEE', blendCap: [0.2, 1] },
  { id: 5, key: 'stars', share: 0.025, topping: 4, valueMc: 15_000, frosting: '#8FC4F7', glazeTint: '#CFE7FF', blendCap: [1, 1] },
  { id: 6, key: 'pearls', share: 0.05, topping: 5, valueMc: 28_000, frosting: '#7A4A34', glazeTint: '#B98463', blendCap: [1, 0.3] },
  // zone 7's cleaned glaze is a clearer cream: #FFF7E3 was within 7 ΔE of the frosting in golden-hour light
  { id: 7, key: 'crunch', share: 0.1, topping: 6, valueMc: 56_000, frosting: '#FBE9C2', glazeTint: '#FFFDF5', blendCap: [0.1, 0.5] },
  { id: 8, key: 'coconut', share: 0.2, topping: 7, valueMc: 104_000, frosting: '#B9DF86', glazeTint: '#E0F5C0', blendCap: [0.6, 1] },
  { id: 9, key: 'rockcandy', share: 0.3, topping: 8, valueMc: 185_000, frosting: '#5A56B8', glazeTint: '#9C99E6', blendCap: [0.6, 1] },
  { id: 10, key: 'gilded', share: 0.3, topping: 9, valueMc: 400_000, frosting: '#5C1F3D', glazeTint: '#9A4A6E', blendCap: [1, 0] },
];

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
