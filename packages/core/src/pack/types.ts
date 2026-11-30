/**
 * The mall pack: everything the app needs for one venue, in one file, so that
 * map, search and routing work offline. Produced by
 * pipeline/avm_pipeline/pack/build.py from a validated IMDF archive.
 */

export type Lang = 'tr' | 'en';
export type Label = Partial<Record<Lang, string>>;

export type PlanStatus = 'published' | 'in_progress';
export type ProvenanceStatus = 'verified' | 'unverified' | 'sample';

export interface Provenance {
  status: ProvenanceStatus;
  source: string | null;
  method: string | null;
  last_verified: string | null;
  note: string | null;
}

export interface PackLevel {
  ordinal: number;
  /** The mall's own floor name, exactly as used on site ("Alt Zemin", "1. Kat"). */
  label: Label;
  short: string;
  plan_status: PlanStatus;
  id: string | null;
}

export type PlaceKind = 'tenant' | 'facility' | 'entrance';
export type PlaceGroup = 'shop' | 'food' | 'leisure' | 'service' | 'market' | 'health' | 'facility';

export interface Place {
  id: string;
  kind: PlaceKind;
  group: PlaceGroup;
  /** Facility type for amenities, connectors and entrances ("wc_male", "elevator", "entrance" …). */
  facility: string | null;
  /** Brand names carry a single spelling and are never translated. */
  name: Label | null;
  category: string;
  level: number | null;
  unit_id: string | null;
  kiosk_id: string | null;
  unit_number: string | null;
  point: [number, number];
  hours: string | null;
  phone: string | null;
  website: string | null;
  /** Network nodes that give access to the place (its doors). Empty = not routable. */
  nodes: number[];
  prov: Provenance;
  accessible?: boolean | null;
  parking_zone?: string | null;
  gate_label?: string | null;
  opens_to?: string | null;
  opens_to_en?: string | null;
  side?: string | null;
  main?: boolean | null;
  connector?: string;
  levels_served?: number[];
  direction?: 'up' | 'down' | 'both' | 'unknown' | null;
  direction_status?: 'verified' | 'unknown' | null;
  from_level?: number | null;
  to_level?: number | null;
  car_park_access?: boolean | null;
  /**
   * False for a place that is shown but must never be routed to or from: an
   * emergency exit the mall publishes (facility "emergency_exit"). Such a
   * place has no network nodes either; the flag says why.
   */
  routable?: boolean | null;
  /** For a published emergency exit: where the mall publishes it. */
  published_in?: string | null;
}

export type EdgeKind =
  | 'walk'
  | 'door'
  | 'elevator'
  | 'stairs'
  | 'escalator'
  | 'movingwalkway'
  | 'ramp'
  | 'steps';

export interface NetworkNode {
  id: number;
  key: string;
  level: number;
  /** Metres in the venue's local frame. */
  x: number;
  y: number;
  lon: number;
  lat: number;
  kind: 'walk' | 'door' | 'poi' | 'lift';
  ref?: string;
  connector?: string;
  /** Index into `places` of the nearest named place (a landmark for instructions). */
  lm?: number;
}

export interface NetworkEdge {
  a: number;
  b: number;
  kind: EdgeKind;
  /** Seconds from a to b. */
  cost: number;
  /** Seconds from b to a when it differs (stairs down, leaving a lift). */
  cost_back?: number;
  /** Metres walked. */
  len: number;
  /** False for one-way edges (escalators, travelators). */
  both: boolean;
  level?: number;
  connector?: string;
  unit?: string;
}

export interface ExcludedConnector {
  connector?: string;
  relationship_id?: string;
  kind: string;
  name?: string;
  name_en?: string;
  unit_ids?: string[];
  reason: string;
}

export interface Network {
  walk_speed_mps: number;
  /** Profile name → edge kinds it must not use. */
  profiles: Record<string, EdgeKind[]>;
  nodes: NetworkNode[];
  edges: NetworkEdge[];
  excluded_connectors: ExcludedConnector[];
}

export interface PackConnector {
  key: string;
  kind: string;
  name: Label;
  levels: number[];
  direction: 'up' | 'down' | 'both' | 'unknown' | null;
  routable: boolean;
  wheelchair?: boolean | null;
  car_park_access?: boolean | null;
  note?: string | null;
}

export interface UnmatchedDirectoryEntry {
  name: string;
  category: string;
  /** Optional: when the pack does not give it, search reads it off the placed shops of the same category. */
  group?: PlaceGroup;
  unit_number: string | null;
  level_ordinal: number;
  level_label: string;
  reason: string;
}

export interface FeatureCollection<P = Record<string, unknown>> {
  type: 'FeatureCollection';
  features: Array<{
    type: 'Feature';
    id?: string;
    geometry: { type: string; coordinates: unknown };
    properties: P;
  }>;
}

export interface UnitProps {
  id: string;
  level: number;
  cat: string;
  render: string;
  label_tr: string | null;
  label_en: string | null;
  unit_number: string | null;
  place: string | null;
  facility: string | null;
  unknown_direction: boolean;
  area: number;
}

export interface MallPack {
  format: string;
  venue: {
    id: string;
    imdf_id: string;
    name: Label;
    hours: string | null;
    address: string | null;
    center: [number, number];
    bounds: [number, number, number, number];
    bearing: number;
    sample_data: boolean;
    notice: Label;
  };
  dataset: {
    version: string | null;
    generated: string | null;
    last_verified: string | null;
    validation: { errors: number; warnings: number; stats: Record<string, unknown> };
    attribution: string | null;
  };
  levels: PackLevel[];
  default_level: number;
  features: {
    levels: FeatureCollection<{ level: number }>;
    units: FeatureCollection<UnitProps>;
    openings: FeatureCollection<{ id: string; level: number; cat: string; entrance: boolean; label: string | null }>;
    overlays: FeatureCollection<{ id: string; level: number; kind: string; cat: string | null; label_tr: string | null; label_en: string | null }>;
  };
  places: Place[];
  connectors: PackConnector[];
  directory_unmatched: UnmatchedDirectoryEntry[];
  network: Network;
}
