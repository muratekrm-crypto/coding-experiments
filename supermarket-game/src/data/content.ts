/** Everything the game is made of, as it was written down. The game looks things up in index.ts; the validator reads this. */
import { brands } from './brands';
import { departments } from './departments';
import { furnitureGroups } from './furniture';
import { groups } from './groups';
import { lines } from './lines';
import { groceries } from './products/groceries';
import { sweets } from './products/sweets';
import materials from './specs/materials.json';
import packages from './specs/packages.json';
import palette from './specs/palette.json';
import rooms from './specs/rooms.json';
import town from './specs/street.json';
import { day1, slice, week2 } from './starts';
import { finishes, floors, fronts } from './surfaces';
import type {
  Brand, Department, FurnitureSpec, Group, Line, MaterialSpec, PackageSpec, Product, RoomSpec, ShopStart, StreetSpec,
  SurfaceSpec, TownSpec, WallSpec,
} from './types';

/** Tables written as JSON are keyed by id; the rows carry it once they are looked up. */
export type Keyed<T extends { id: string }> = Record<string, Omit<T, 'id'>>;

export interface Content {
  palette: Record<string, string>;
  /** Names of the layers in the detail texture array, in this order. */
  grains: string[];
  materials: Keyed<MaterialSpec>;
  packages: Keyed<PackageSpec>;
  ceiling: number;
  street: StreetSpec;
  town: TownSpec;
  rooms: Keyed<RoomSpec>;
  walls: Keyed<WallSpec>;
  furniture: Record<string, Record<string, Omit<FurnitureSpec, 'id' | 'group'>>>;
  floors: SurfaceSpec[];
  finishes: SurfaceSpec[];
  fronts: SurfaceSpec[];
  departments: Department[];
  groups: Group[];
  brands: Brand[];
  lines: Line[];
  products: Product[];
  starts: Record<string, ShopStart>;
}

/** JSON has no exact types. validate.ts checks that the files are what this cast says. */
const spec = <T>(json: unknown): T => json as T;

export const content: Content = {
  palette,
  grains: materials.grains,
  materials: spec(materials.materials),
  packages: spec(packages),
  ceiling: rooms.ceiling,
  street: spec(rooms.street),
  town: spec(town),
  rooms: spec(rooms.rooms),
  walls: spec(rooms.walls),
  furniture: spec(furnitureGroups),
  floors,
  finishes,
  fronts,
  departments,
  groups,
  brands,
  lines,
  products: [...groceries, ...sweets],
  starts: { day1, slice, week2 },
};
