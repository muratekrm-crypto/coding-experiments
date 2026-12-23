/** Where the game looks things up. `get` throws on an unknown id; `all` keeps the order of the lists. */
import { content, type Keyed } from './content';
import { createTable } from './table';
import type { FurnitureSpec, Ink, MaterialSpec, PackageSpec, RoomSpec, WallSpec } from './types';

function rows<T extends { id: string }>(keyed: Keyed<T>): T[] {
  return Object.entries(keyed).map(([id, row]) => ({ id, ...row }) as T);
}

/** Colour of every ink as "#RRGGBB". */
export const palette = content.palette as Record<Ink, string>;
export const grains = content.grains;
export const materials = createTable('material', rows<MaterialSpec>(content.materials));
export const packages = createTable('package', rows<PackageSpec>(content.packages));

/** Height of every room, in metres. */
export const CEILING = content.ceiling;
export const street = content.street;
/** The houses, lamps and things of Lantern Street. */
export const town = content.town;
export const rooms = createTable('room', rows<RoomSpec>(content.rooms));
export const walls = createTable('wall', rows<WallSpec>(content.walls));

export const furniture = createTable(
  'piece of furniture',
  Object.entries(content.furniture).flatMap(([group, kinds]) =>
    Object.entries(kinds).map(([id, spec]) => ({ id, group, ...spec }) as FurnitureSpec),
  ),
);
export const floors = createTable('floor', content.floors);
export const finishes = createTable('wall finish', content.finishes);
export const fronts = createTable('shopfront', content.fronts);

export const departments = createTable('department', content.departments);
export const groups = createTable('product group', content.groups);
export const brands = createTable('brand', content.brands);
export const lines = createTable('supplier line', content.lines);
export const products = createTable('product', content.products);
