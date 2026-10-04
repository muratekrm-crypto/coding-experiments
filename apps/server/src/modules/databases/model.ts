import type { DatabasePropertyType } from '@nexus/shared';
import { databasesContract as c } from '@nexus/shared/contracts';
import type { schema } from '@nexus/db';

/**
 * In-memory model of a database's schema shared by the pure helpers (value validation, type
 * conversion, view-config validation) and the SQL query compiler.
 */
export type SelectOptionColor = c.SelectOptionColor;

export interface SelectOption {
  id: string;
  name: string;
  color: SelectOptionColor;
}

export interface PropertyDef {
  id: string;
  name: string;
  type: DatabasePropertyType;
  /** The title property's value is the row `title` column, not a `values` entry. */
  isTitle: boolean;
  options: SelectOption[];
}

/** A cell value as stored in `database_rows.values` (absent key = empty cell). */
export type StoredValue = string | number | boolean | string[];

export type PropertyRow = typeof schema.databaseProperties.$inferSelect;
export type PropertyConfig = PropertyRow['config'];
export type RowRecord = typeof schema.databaseRows.$inferSelect;
export type ViewRecord = typeof schema.databaseViews.$inferSelect;
export type DatabaseRecord = typeof schema.databases.$inferSelect;

const COLORS = new Set<string>(c.SELECT_OPTION_COLORS);

export function isSelectType(type: DatabasePropertyType): type is 'select' | 'multi_select' {
  return type === 'select' || type === 'multi_select';
}

export function toPropertyDef(row: PropertyRow): PropertyDef {
  const config = row.config ?? {};
  const options = isSelectType(row.type)
    ? (config.options ?? []).map((o) => ({
        id: o.id,
        name: o.name,
        color: (COLORS.has(o.color) ? o.color : 'default') as SelectOptionColor,
      }))
    : [];
  return { id: row.id, name: row.name, type: row.type, isTitle: config.isTitle === true, options };
}

/** Deterministic palette assignment for options created without an explicit color. */
export function paletteColor(index: number): SelectOptionColor {
  const palette = c.SELECT_OPTION_COLORS.slice(1);
  return palette[index % palette.length]!;
}

/** Case-, whitespace- and normalization-insensitive key used to match option names. */
export function optionNameKey(name: string): string {
  return name.normalize('NFC').replace(/\s+/g, ' ').trim().toLowerCase();
}
