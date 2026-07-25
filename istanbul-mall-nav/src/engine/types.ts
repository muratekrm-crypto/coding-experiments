/**
 * Core domain model for indoor mall navigation.
 *
 * Coordinate system: meters, per-floor local coordinates, origin at the
 * top-left of the floor plate, y grows DOWNWARD (screen/SVG convention).
 * All handedness-sensitive math (left/right turns) assumes y-down.
 */

export type MallSide = 'european' | 'asian';

export type ConnectorKind = 'escalator' | 'elevator' | 'stairs';

export type StoreCategory =
  | 'fashion'
  | 'shoes'
  | 'sports'
  | 'electronics'
  | 'beauty'
  | 'jewelry'
  | 'home'
  | 'books-toys'
  | 'food'
  | 'cafe'
  | 'market'
  | 'entertainment'
  | 'department';

export interface Point {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Store {
  id: string;
  name: string;
  category: StoreCategory;
  /** Floor level the store is on (e.g. -1, 0, 1). */
  floor: number;
  /** Physical footprint on the floor plate. */
  rect: Rect;
  /** Door location, on the corridor edge of the footprint. */
  entrance: Point;
  /** Unit normal at the door, pointing OUT of the store into the corridor. */
  facing: Point;
  /** Large flagship tenant (department store, hypermarket, cinema...). */
  anchor?: boolean;
}

export interface Floor {
  level: number;
  /** Display name, e.g. "Zemin Kat", "Kat 2", "B1". */
  name: string;
  /** Short label for switcher chips, e.g. "Z", "2", "B1". */
  short: string;
  width: number;
  height: number;
  /** Walkable corridor rectangles (used for rendering only). */
  corridors: Rect[];
  /** Open atrium voids (rendering only). */
  voids: Rect[];
}

export type NodeKind = 'junction' | 'store' | 'connector' | 'entrance';

export interface NavNode {
  id: string;
  floor: number;
  x: number;
  y: number;
  kind: NodeKind;
  /** Present when kind === 'store'. */
  storeId?: string;
  /** Present when kind === 'connector'. */
  connector?: ConnectorKind;
  /** Human label, e.g. "West Escalator", "Main Entrance". */
  label?: string;
}

export type EdgeKind = 'walk' | ConnectorKind;

export interface NavEdge {
  a: string;
  b: string;
  /** Traversal cost in meter-equivalents. */
  w: number;
  kind: EdgeKind;
}

export interface Mall {
  id: string;
  name: string;
  district: string;
  side: MallSide;
  blurb: string;
  floors: Floor[];
  stores: Store[];
  nodes: NavNode[];
  edges: NavEdge[];
}
