// Enumerations of the baked world data (values fixed by ARCHITECTURE.md §7 — never renumber).

/** Land cover class per texel of `engine.data.landclass`. SALT_POND texels are water (waterSdf < 0). */
export const LANDCLASS = Object.freeze({
  WATER: 0, URBAN_DENSE: 1, RESIDENTIAL: 2, GRASS: 3, FOREST: 4, SHRUB: 5, SAND: 6, ROCK: 7,
  WETLAND: 8, SALT_POND: 9, AIRPORT_PAVED: 10, AIRPORT_GRASS: 11, INDUSTRIAL: 12, GOLF: 13,
  FARMLAND: 14, PAVED: 15,
});

/** Road / rail class of `engine.data.roads.cls`. */
export const ROAD = Object.freeze({
  MOTORWAY: 0, TRUNK: 1, PRIMARY: 2, SECONDARY: 3, TERTIARY: 4, RESIDENTIAL: 5, SERVICE: 6,
  UNCLASSIFIED: 7, PATH: 8, TRACK: 9, RAIL: 10, TRAM: 11, PIER: 12, PARKING_AISLE: 13,
});

/** Building class of `engine.data.buildings.cls`. */
export const BCLASS = Object.freeze({
  GENERIC: 0, HOUSE: 1, APARTMENTS: 2, OFFICE: 3, RETAIL: 4, INDUSTRIAL: 5, CIVIC: 6, EDUCATION: 7,
  RELIGIOUS: 8, HOSPITAL: 9, TRANSPORT: 10, HANGAR: 11, PARKING: 12, SHED: 13, STADIUM: 14,
  HOTEL: 15, SKYSCRAPER: 16, HISTORIC: 17,
});

/** Roof shape of `engine.data.buildings.roofShape`. */
export const ROOF = Object.freeze({
  FLAT: 0, GABLED: 1, HIPPED: 2, PYRAMIDAL: 3, DOME: 4, SKILLION: 5, GAMBREL: 6, MANSARD: 7,
  ROUND: 8, ONION: 9,
});

/** Tree species of `engine.data.trees.type`. */
export const TREE = Object.freeze({ BROADLEAF: 0, CYPRESS: 1, PINE: 2, EUCALYPTUS: 3, PALM: 4, SHRUB: 5 });

/** Bit flags of `engine.data.buildings.flags`. */
export const BFLAG = Object.freeze({ REAL_HEIGHT: 1, PART: 2, NAMED_LANDMARK: 4, AIRPORT: 8 });

/** Bit flags of `engine.data.roads.flags`. */
export const RFLAG = Object.freeze({ BRIDGE: 1, TUNNEL: 2, ONEWAY: 4, LINK: 8 });

/** Reverse lookup helper: name of an enum value (debugging / UI). */
export function enumName(E, v) {
  for (const k in E) if (E[k] === v) return k;
  return String(v);
}
