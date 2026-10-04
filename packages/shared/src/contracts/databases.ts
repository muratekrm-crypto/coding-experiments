/**
 * API contracts for the databases module (Notion/Airtable-style databases hosted by a document
 * of kind 'database'). Request/response zod schemas + inferred types.
 * Conventions: see contracts/common.ts.
 *
 * Value model (row `values` map, keyed by property id):
 *   text          string (≤ DATABASE_TEXT_MAX chars; blank clears)
 *   number        finite number
 *   select        option id
 *   multi_select  option id[] (deduplicated; empty clears)
 *   date          "YYYY-MM-DD"
 *   checkbox      boolean (always present in responses; unchecked is the empty state)
 *   person        user id of an organization member
 *   url           http(s) URL
 * `null` in an input clears a cell. The title property's value is the row `title`.
 */
import { z } from 'zod';
import {
  DATABASE_PROPERTY_TYPES,
  DATABASE_VIEW_TYPES,
  LIMITS,
  type DatabasePropertyType,
} from '../domain/constants';
import { iconSchema, isoDateTime, lineText, queryBoolean, titleSchema, uuidSchema } from './common';

// ---------------------------------------------------------------------------------- limits

export const DATABASE_TEXT_MAX = 10_000;
export const DATABASE_BULK_MAX = LIMITS.bulkMax;
export const DATABASE_FILTERS_MAX = 20;
export const DATABASE_SORTS_MAX = 5;
export const DATABASE_VIEWS_MAX = 50;
export const DATABASE_FILTER_TEXT_MAX = 1_000;
export const SELECT_OPTION_NAME_MAX = 100;
export const COLUMN_WIDTH_MIN = 40;
export const COLUMN_WIDTH_MAX = 2_000;
/** Text sort keys compare the first N characters (case-insensitively); ties fall back to position, id. */
export const DATABASE_TEXT_SORT_PREFIX = 100;

export const SELECT_OPTION_COLORS = [
  'default',
  'gray',
  'brown',
  'orange',
  'yellow',
  'green',
  'blue',
  'purple',
  'pink',
  'red',
] as const;
export type SelectOptionColor = (typeof SELECT_OPTION_COLORS)[number];

export const NUMBER_FORMATS = ['number', 'percent', 'currency'] as const;

// ---------------------------------------------------------------------------- filter vocabulary

export const FILTER_OPS = [
  'eq',
  'neq',
  'contains',
  'not_contains',
  'starts_with',
  'ends_with',
  'gt',
  'gte',
  'lt',
  'lte',
  'before',
  'after',
  'on_or_before',
  'on_or_after',
  'in',
  'not_in',
  'contains_any',
  'contains_all',
  'is_empty',
  'is_not_empty',
] as const;
export type FilterOp = (typeof FILTER_OPS)[number];

/** Filter operators allowed per property type (the title property uses the `text` set). */
export const FILTER_OPS_BY_TYPE: Record<DatabasePropertyType, readonly FilterOp[]> = {
  text: [
    'eq',
    'neq',
    'contains',
    'not_contains',
    'starts_with',
    'ends_with',
    'is_empty',
    'is_not_empty',
  ],
  url: [
    'eq',
    'neq',
    'contains',
    'not_contains',
    'starts_with',
    'ends_with',
    'is_empty',
    'is_not_empty',
  ],
  number: ['eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'is_empty', 'is_not_empty'],
  date: ['eq', 'neq', 'before', 'after', 'on_or_before', 'on_or_after', 'is_empty', 'is_not_empty'],
  checkbox: ['eq', 'neq'],
  select: ['eq', 'neq', 'in', 'not_in', 'is_empty', 'is_not_empty'],
  multi_select: [
    'contains',
    'not_contains',
    'contains_any',
    'contains_all',
    'is_empty',
    'is_not_empty',
  ],
  person: ['eq', 'neq', 'in', 'not_in', 'is_empty', 'is_not_empty'],
};

/** Operators that take no value. */
export const VALUELESS_FILTER_OPS: readonly FilterOp[] = ['is_empty', 'is_not_empty'];
/** Operators whose value is a list (option ids / user ids). */
export const LIST_FILTER_OPS: readonly FilterOp[] = [
  'in',
  'not_in',
  'contains_any',
  'contains_all',
];

/** Property types a board (or grouped table) can group by. */
export const GROUPABLE_PROPERTY_TYPES = ['select', 'multi_select', 'checkbox', 'person'] as const;
export type GroupablePropertyType = (typeof GROUPABLE_PROPERTY_TYPES)[number];

// ------------------------------------------------------------------------------------ params

export const databaseParams = z.object({ orgId: uuidSchema, databaseId: uuidSchema });
export const databaseByDocumentParams = z.object({ orgId: uuidSchema, documentId: uuidSchema });
export const propertyParams = databaseParams.extend({ propertyId: uuidSchema });
export const rowParams = databaseParams.extend({ rowId: uuidSchema });
export const viewParams = databaseParams.extend({ viewId: uuidSchema });

// ---------------------------------------------------------------------------------- properties

export const selectOptionSchema = z.object({
  id: z.string(),
  name: z.string(),
  color: z.enum(SELECT_OPTION_COLORS),
});
export type SelectOptionDto = z.infer<typeof selectOptionSchema>;

export const selectOptionInput = z
  .object({
    /** Existing option id (keeps the option and the cells referencing it); omit for a new option. */
    id: uuidSchema.optional(),
    name: lineText(SELECT_OPTION_NAME_MAX),
    color: z.enum(SELECT_OPTION_COLORS).optional(),
  })
  .strict();

export const propertyConfigInput = z
  .object({
    /** select / multi_select only. The full list (replaces the current options). */
    options: z.array(selectOptionInput).max(LIMITS.databaseSelectOptionsMax).optional(),
    /** number only. */
    numberFormat: z.enum(NUMBER_FORMATS).optional(),
    /** number only, with numberFormat 'currency' (ISO 4217). */
    currency: z
      .string()
      .regex(/^[A-Z]{3}$/, 'Expected an ISO 4217 currency code')
      .optional(),
  })
  .strict();

export const propertyConfigSchema = z.object({
  options: z.array(selectOptionSchema).optional(),
  numberFormat: z.enum(NUMBER_FORMATS).optional(),
  currency: z.string().optional(),
});

export const databasePropertySchema = z.object({
  id: z.uuid(),
  databaseId: z.uuid(),
  name: z.string(),
  type: z.enum(DATABASE_PROPERTY_TYPES),
  /** The title property maps to the row `title` column; it cannot be deleted or retyped. */
  isTitle: z.boolean(),
  config: propertyConfigSchema,
  position: z.number(),
  createdAt: isoDateTime,
  updatedAt: isoDateTime,
});
export type DatabaseProperty = z.infer<typeof databasePropertySchema>;

export const createPropertyBody = z
  .object({
    name: lineText(LIMITS.nameMax),
    type: z.enum(DATABASE_PROPERTY_TYPES),
    config: propertyConfigInput.optional(),
  })
  .strict();
export type CreatePropertyInput = z.infer<typeof createPropertyBody>;

export const updatePropertyBody = z
  .object({
    name: lineText(LIMITS.nameMax).optional(),
    /** Changing the type converts existing values (see the module docs for the rules). */
    type: z.enum(DATABASE_PROPERTY_TYPES).optional(),
    config: propertyConfigInput.optional(),
  })
  .strict()
  .refine(
    (b) => b.name !== undefined || b.type !== undefined || b.config !== undefined,
    'Nothing to update',
  );
export type UpdatePropertyInput = z.infer<typeof updatePropertyBody>;

export const reorderBody = z
  .object({ ids: z.array(uuidSchema).min(1).max(LIMITS.databasePropertiesMax) })
  .strict()
  .refine((b) => new Set(b.ids).size === b.ids.length, 'Duplicate ids');

// ---------------------------------------------------------------------------------- views

export const filterValueSchema = z.union([
  z.string().max(DATABASE_FILTER_TEXT_MAX),
  z.number(),
  z.boolean(),
  z.array(z.string().max(64)).max(LIMITS.databaseSelectOptionsMax),
  z.null(),
]);

export const viewFilterSchema = z
  .object({
    propertyId: uuidSchema,
    op: z.enum(FILTER_OPS),
    value: filterValueSchema.optional(),
  })
  .strict();
export type ViewFilterInput = z.infer<typeof viewFilterSchema>;

export const SORT_DIRECTIONS = ['asc', 'desc'] as const;
export const viewSortSchema = z
  .object({
    propertyId: uuidSchema,
    direction: z.enum(SORT_DIRECTIONS).default('asc'),
  })
  .strict();
export type ViewSortInput = z.infer<typeof viewSortSchema>;

export const FILTER_MATCHES = ['all', 'any'] as const;

export const viewFiltersInput = z.array(viewFilterSchema).max(DATABASE_FILTERS_MAX);
export const viewSortsInput = z.array(viewSortSchema).max(DATABASE_SORTS_MAX);

export const viewConfigInput = z
  .object({
    filters: viewFiltersInput.optional(),
    filterMatch: z.enum(FILTER_MATCHES).optional(),
    sorts: viewSortsInput.optional(),
    hiddenPropertyIds: z.array(uuidSchema).max(LIMITS.databasePropertiesMax).optional(),
    propertyOrder: z.array(uuidSchema).max(LIMITS.databasePropertiesMax).optional(),
    columnWidths: z
      .record(uuidSchema, z.number().int().min(COLUMN_WIDTH_MIN).max(COLUMN_WIDTH_MAX))
      .refine((w) => Object.keys(w).length <= LIMITS.databasePropertiesMax, 'Too many columns')
      .optional(),
    /** Required for board views; select / multi_select / checkbox / person properties only. */
    groupByPropertyId: uuidSchema.nullable().optional(),
  })
  .strict();
export type ViewConfigInput = z.infer<typeof viewConfigInput>;

export const viewConfigSchema = z.object({
  filters: z.array(
    z.object({
      propertyId: z.string(),
      op: z.enum(FILTER_OPS),
      value: filterValueSchema.optional(),
    }),
  ),
  filterMatch: z.enum(FILTER_MATCHES),
  sorts: z.array(z.object({ propertyId: z.string(), direction: z.enum(SORT_DIRECTIONS) })),
  hiddenPropertyIds: z.array(z.string()),
  propertyOrder: z.array(z.string()),
  columnWidths: z.record(z.string(), z.number()),
  groupByPropertyId: z.string().nullable(),
});
export type ViewConfig = z.infer<typeof viewConfigSchema>;

export const databaseViewSchema = z.object({
  id: z.uuid(),
  databaseId: z.uuid(),
  name: z.string(),
  type: z.enum(DATABASE_VIEW_TYPES),
  config: viewConfigSchema,
  position: z.number(),
  createdAt: isoDateTime,
  updatedAt: isoDateTime,
});
export type DatabaseView = z.infer<typeof databaseViewSchema>;

export const createViewBody = z
  .object({
    name: lineText(LIMITS.nameMax),
    type: z.enum(DATABASE_VIEW_TYPES).default('table'),
    config: viewConfigInput.optional(),
  })
  .strict();

export const updateViewBody = z
  .object({
    name: lineText(LIMITS.nameMax).optional(),
    type: z.enum(DATABASE_VIEW_TYPES).optional(),
    /** Top-level keys present here replace the stored ones; absent keys are kept. */
    config: viewConfigInput.optional(),
  })
  .strict()
  .refine(
    (b) => b.name !== undefined || b.type !== undefined || b.config !== undefined,
    'Nothing to update',
  );

// ------------------------------------------------------------------------------------ rows

/** Stored/response cell value. */
export const cellValueSchema = z.union([z.string(), z.number(), z.boolean(), z.array(z.string())]);

/** Input cell value (validated per property type by the server; null clears the cell). */
export const cellInputSchema = z.union([
  z.string().max(DATABASE_TEXT_MAX),
  z.number(),
  z.boolean(),
  z.array(z.string().max(64)).max(LIMITS.databaseSelectOptionsMax),
  z.null(),
]);

export const rowValuesInput = z
  .record(uuidSchema, cellInputSchema)
  .refine((v) => Object.keys(v).length <= LIMITS.databasePropertiesMax, 'Too many values');

export const rowTitleSchema = lineText(LIMITS.titleMax, 0);

const rowCreateItem = z
  .object({
    title: rowTitleSchema.optional(),
    values: rowValuesInput.optional(),
  })
  .strict();

export const createRowBody = rowCreateItem
  .extend({
    /** Insert right after this row (null = at the top). Omit to append at the end. */
    afterId: uuidSchema.nullable().optional(),
  })
  .strict();
export type CreateRowInput = z.infer<typeof createRowBody>;

export const updateRowBody = z
  .object({
    title: rowTitleSchema.optional(),
    /** Partial: only the given cells change; null clears a cell. */
    values: rowValuesInput.optional(),
  })
  .strict()
  .refine((b) => b.title !== undefined || b.values !== undefined, 'Nothing to update');
export type UpdateRowInput = z.infer<typeof updateRowBody>;

export const bulkCreateRowsBody = z
  .object({ rows: z.array(rowCreateItem).min(1).max(DATABASE_BULK_MAX) })
  .strict();

export const bulkUpdateRowsBody = z
  .object({
    rows: z
      .array(
        z
          .object({
            id: uuidSchema,
            title: rowTitleSchema.optional(),
            values: rowValuesInput.optional(),
          })
          .strict(),
      )
      .min(1)
      .max(DATABASE_BULK_MAX)
      .refine((rows) => new Set(rows.map((r) => r.id)).size === rows.length, 'Duplicate row ids'),
  })
  .strict();

export const moveRowBody = z
  .object({
    /** Place the row right after this one; null moves it to the top. */
    afterId: uuidSchema.nullable(),
  })
  .strict();

export const databaseRowSchema = z.object({
  id: z.uuid(),
  databaseId: z.uuid(),
  title: z.string(),
  values: z.record(z.string(), cellValueSchema),
  position: z.number(),
  createdById: z.uuid().nullable(),
  createdAt: isoDateTime,
  updatedAt: isoDateTime,
  archivedAt: isoDateTime.nullable(),
});
export type DatabaseRow = z.infer<typeof databaseRowSchema>;

// ----------------------------------------------------------------------------------- query

/** A JSON-encoded query-string parameter (e.g. ?filters=[{"propertyId":…}]) parsed by `schema`. */
const jsonParam = <T extends z.ZodType>(schema: T, max = 16_000) =>
  z
    .string()
    .max(max)
    .transform((s, ctx): unknown => {
      try {
        return JSON.parse(s);
      } catch {
        ctx.addIssue({ code: 'custom', message: 'Expected JSON' });
        return z.NEVER;
      }
    })
    .pipe(schema);

const queryShape = {
  /** Use this view's filters / sorts / group-by. Inline parameters below override them. */
  viewId: uuidSchema.optional(),
  /** JSON array of {propertyId, op, value}; replaces the view's filters when present. */
  filters: jsonParam(viewFiltersInput).optional(),
  filterMatch: z.enum(FILTER_MATCHES).optional(),
  /** JSON array of {propertyId, direction}; replaces the view's sorts when present. */
  sorts: jsonParam(viewSortsInput).optional(),
};

export const queryRowsQuery = z.object({
  ...queryShape,
  /** true: only archived rows; default: only active rows. */
  archived: queryBoolean.optional(),
  /** Restrict to one board group: the group-by property and the group key. */
  groupByPropertyId: uuidSchema.optional(),
  /** Option id / user id, "true" / "false" for checkboxes, or "null" for the empty group. */
  groupKey: z.string().max(64).optional(),
  cursor: z.string().max(4_096).optional(),
  limit: z.coerce.number().int().min(1).max(LIMITS.pageSizeMax).default(LIMITS.pageSizeDefault),
});
export type QueryRowsInput = z.infer<typeof queryRowsQuery>;

export const boardQuery = z.object({
  ...queryShape,
  /** Overrides the view's group-by property. */
  groupByPropertyId: uuidSchema.optional(),
  limitPerGroup: z.coerce.number().int().min(1).max(LIMITS.pageSizeMax).default(25),
});
export type BoardQueryInput = z.infer<typeof boardQuery>;

export const boardGroupSchema = z.object({
  /** Option id / user id, boolean for checkboxes, null for the "no value" group. */
  key: z.union([z.string(), z.boolean(), z.null()]),
  count: z.number().int(),
  rows: z.array(databaseRowSchema),
  hasMore: z.boolean(),
});

export const boardSchema = z.object({
  groupByPropertyId: z.uuid(),
  groups: z.array(boardGroupSchema),
});
export type Board = z.infer<typeof boardSchema>;

// -------------------------------------------------------------------------------- databases

export const createDatabaseBody = z
  .object({
    spaceId: uuidSchema,
    parentId: uuidSchema.nullable().optional(),
    title: titleSchema,
    icon: iconSchema.nullable().optional(),
    /** Extra properties besides the title property ("Name"). */
    properties: z
      .array(createPropertyBody)
      .max(LIMITS.databasePropertiesMax - 1)
      .optional(),
  })
  .strict();
export type CreateDatabaseInput = z.infer<typeof createDatabaseBody>;

export const updateDatabaseBody = z
  .object({
    title: titleSchema.optional(),
    icon: iconSchema.nullable().optional(),
  })
  .strict()
  .refine((b) => b.title !== undefined || b.icon !== undefined, 'Nothing to update');

export const databaseSchema = z.object({
  id: z.uuid(),
  documentId: z.uuid(),
  spaceId: z.uuid(),
  parentId: z.uuid().nullable(),
  title: z.string(),
  icon: z.string().nullable(),
  archivedAt: isoDateTime.nullable(),
  /** Whether the caller may edit rows, properties and views. */
  canEdit: z.boolean(),
  properties: z.array(databasePropertySchema),
  views: z.array(databaseViewSchema),
  createdAt: isoDateTime,
  updatedAt: isoDateTime,
});
export type Database = z.infer<typeof databaseSchema>;
