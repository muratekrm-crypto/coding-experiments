import { isUuid, isValidDateOnly, LIMITS, type DatabasePropertyType } from '@nexus/shared';
import { databasesContract as c } from '@nexus/shared/contracts';
import type { FieldIssue } from '../../lib/errors';
import {
  isSelectType,
  optionNameKey,
  paletteColor,
  type PropertyDef,
  type SelectOption,
  type SelectOptionColor,
  type StoredValue,
} from './model';

/**
 * Pure cell-value logic: per-type validation of client input, reading stored values, and the
 * deterministic conversion rules applied when a property changes type.
 */

// eslint-disable-next-line no-control-regex
const CONTROL_EXCEPT_TAB_NEWLINE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;
// eslint-disable-next-line no-control-regex
const CONTROL_OR_NEWLINE = /[\u0000-\u001F\u007F]/;
const BIDI_CONTROLS = /[‪-‮⁦-⁩]/g;

export type CellResult = { ok: true; value: StoredValue | null } | { ok: false; message: string };

const ok = (value: StoredValue | null): CellResult => ({ ok: true, value });
const fail = (message: string): CellResult => ({ ok: false, message });

/** Truncate without splitting a UTF-16 surrogate pair. */
export function truncate(s: string, max: number): string {
  if (s.length <= max) return s;
  const code = s.charCodeAt(max - 1);
  return s.slice(0, code >= 0xd800 && code <= 0xdbff ? max - 1 : max);
}

export function isHttpUrl(s: string): boolean {
  if (s.length > LIMITS.urlMax) return false;
  try {
    const u = new URL(s);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

/** Multi-line cell text: NFC, CRLF → LF, no control characters besides tab/newline. Blank → empty. */
function normalizeCellText(raw: string): CellResult {
  const s = raw.normalize('NFC').replace(/\r\n?/g, '\n');
  if (s.length > c.DATABASE_TEXT_MAX)
    return fail(`Text must be at most ${c.DATABASE_TEXT_MAX} characters`);
  if (CONTROL_EXCEPT_TAB_NEWLINE.test(s)) return fail('Text must not contain control characters');
  return ok(s.trim() === '' ? null : s);
}

/** Row title (single line, like every other title in NEXUS). */
export function normalizeTitle(
  raw: unknown,
): { ok: true; value: string } | { ok: false; message: string } {
  if (raw === null) return { ok: true, value: '' };
  if (typeof raw !== 'string') return { ok: false, message: 'Expected a string' };
  const s = raw.normalize('NFC').replace(BIDI_CONTROLS, '').trim();
  if (s.length > LIMITS.titleMax)
    return { ok: false, message: `Title must be at most ${LIMITS.titleMax} characters` };
  if (CONTROL_OR_NEWLINE.test(s))
    return { ok: false, message: 'Title must not contain control characters' };
  return { ok: true, value: s };
}

/**
 * Validate one input cell for `prop` and return its stored form (null = clear the cell).
 * Person ids are only checked for shape here; membership is verified by the caller in one query.
 */
export function validateCell(prop: PropertyDef, raw: unknown): CellResult {
  if (raw === null) return ok(null);
  switch (prop.type) {
    case 'text':
      return typeof raw === 'string' ? normalizeCellText(raw) : fail('Expected a string');
    case 'number':
      if (typeof raw !== 'number' || !Number.isFinite(raw)) return fail('Expected a finite number');
      return ok(Object.is(raw, -0) ? 0 : raw);
    case 'checkbox':
      if (typeof raw !== 'boolean') return fail('Expected a boolean');
      // Unchecked is the empty state: it is stored as an absent key.
      return ok(raw ? true : null);
    case 'date':
      if (typeof raw !== 'string' || !isValidDateOnly(raw))
        return fail('Expected a YYYY-MM-DD date');
      return ok(raw);
    case 'url': {
      if (typeof raw !== 'string') return fail('Expected a URL string');
      const s = raw.trim();
      if (s === '') return ok(null);
      return isHttpUrl(s) ? ok(s) : fail('Expected an http(s) URL');
    }
    case 'person':
      if (typeof raw !== 'string' || !isUuid(raw)) return fail('Expected a user id');
      return ok(raw.toLowerCase());
    case 'select': {
      if (typeof raw !== 'string') return fail('Expected an option id');
      return prop.options.some((o) => o.id === raw) ? ok(raw) : fail('Unknown option');
    }
    case 'multi_select': {
      if (!Array.isArray(raw) || !raw.every((v): v is string => typeof v === 'string'))
        return fail('Expected a list of option ids');
      const known = new Set(prop.options.map((o) => o.id));
      if (!raw.every((id) => known.has(id))) return fail('Unknown option');
      const unique = [...new Set(raw)];
      return ok(unique.length === 0 ? null : unique);
    }
  }
}

/** Interpret a stored value for `prop`; malformed or empty values read as undefined. */
export function readCell(prop: PropertyDef, stored: unknown): StoredValue | undefined {
  switch (prop.type) {
    case 'text':
    case 'url':
    case 'date':
    case 'select':
    case 'person':
      return typeof stored === 'string' && stored !== '' ? stored : undefined;
    case 'number':
      return typeof stored === 'number' && Number.isFinite(stored) ? stored : undefined;
    case 'checkbox':
      return stored === true;
    case 'multi_select':
      return Array.isArray(stored) &&
        stored.length > 0 &&
        stored.every((v): v is string => typeof v === 'string')
        ? stored
        : undefined;
  }
}

export interface RowInputResult {
  /** New title, when the input sets it (via `title` or the title property's value). */
  title?: string;
  set: Record<string, StoredValue>;
  clear: string[];
  /** Person values to verify as organization members (with their input paths). */
  persons: Array<{ path: string; userId: string }>;
  issues: FieldIssue[];
}

/** Validate a row's `title` + partial `values` input against the database's properties. */
export function validateRowInput(
  props: readonly PropertyDef[],
  input: { title?: string; values?: Record<string, unknown> },
  path: string,
): RowInputResult {
  const byId = new Map(props.map((p) => [p.id, p]));
  const result: RowInputResult = { set: {}, clear: [], persons: [], issues: [] };
  if (input.title !== undefined) {
    const t = normalizeTitle(input.title);
    if (t.ok) result.title = t.value;
    else result.issues.push({ path: `${path}.title`, message: t.message });
  }
  for (const [id, raw] of Object.entries(input.values ?? {})) {
    const key = id.toLowerCase();
    const prop = byId.get(key);
    const cellPath = `${path}.values.${id}`;
    if (!prop) {
      result.issues.push({ path: cellPath, message: 'Unknown property' });
      continue;
    }
    if (prop.isTitle) {
      if (input.title !== undefined) {
        result.issues.push({ path: cellPath, message: 'The title is already set by "title"' });
        continue;
      }
      const t = normalizeTitle(raw);
      if (t.ok) result.title = t.value;
      else result.issues.push({ path: cellPath, message: t.message });
      continue;
    }
    const cell = validateCell(prop, raw);
    if (!cell.ok) {
      result.issues.push({ path: cellPath, message: cell.message });
      continue;
    }
    if (cell.value === null) result.clear.push(key);
    else {
      result.set[key] = cell.value;
      if (prop.type === 'person')
        result.persons.push({ path: cellPath, userId: cell.value as string });
    }
  }
  return result;
}

// ---------------------------------------------------------------------------- select options

export interface OptionInput {
  id?: string;
  name: string;
  color?: SelectOptionColor;
}

/**
 * Resolve a full replacement option list against the current options: given ids must exist
 * (cells referencing kept ids stay valid), new options get fresh ids and palette colors, and
 * names must be unique (case-insensitive).
 */
export function resolveOptions(
  current: readonly SelectOption[],
  input: readonly OptionInput[],
  newId: () => string,
  path: string,
): { options: SelectOption[]; issues: FieldIssue[] } {
  const issues: FieldIssue[] = [];
  const byId = new Map(current.map((o) => [o.id, o]));
  const seenIds = new Set<string>();
  const seenNames = new Set<string>();
  const options: SelectOption[] = [];
  input.forEach((o, i) => {
    const key = optionNameKey(o.name);
    if (seenNames.has(key))
      issues.push({ path: `${path}.${i}.name`, message: 'Duplicate option name' });
    seenNames.add(key);
    if (o.id !== undefined) {
      const id = o.id.toLowerCase();
      const existing = byId.get(id);
      if (!existing) {
        issues.push({ path: `${path}.${i}.id`, message: 'Unknown option' });
        return;
      }
      if (seenIds.has(id)) issues.push({ path: `${path}.${i}.id`, message: 'Duplicate option' });
      seenIds.add(id);
      options.push({ id, name: o.name, color: o.color ?? existing.color });
    } else {
      options.push({ id: newId(), name: o.name, color: o.color ?? paletteColor(i) });
    }
  });
  if (options.length > LIMITS.databaseSelectOptionsMax)
    issues.push({ path, message: `At most ${LIMITS.databaseSelectOptionsMax} options` });
  return { options, issues };
}

// ------------------------------------------------------------------------- type conversion

/**
 * TYPE CONVERSION RULES (applied to every row when a property's type changes; deterministic).
 *
 * First, each old value is rendered as text ("display text"):
 *   text, url, date → the string itself      number → JS shortest repr (e.g. "3.5", "1e+21")
 *   checkbox        → "true" when checked     select → option name
 *   multi_select    → option names joined ", " (in stored order)
 *   person          → the user's display name (unknown users → empty)
 * Then the new value is derived:
 *   → text          display text (truncated to DATABASE_TEXT_MAX); empty clears
 *   → url           trimmed display text if it is an http(s) URL, else cleared
 *   → number        checkbox → 1; otherwise the trimmed display text parsed as a strict decimal
 *                   number ("12", "-3.5", "1e3"; no thousands separators), else cleared
 *   → date          trimmed display text if it is a valid YYYY-MM-DD date, else cleared
 *   → checkbox      number → checked iff ≠ 0; otherwise checked iff the trimmed display text is
 *                   one of true/yes/y/1/on/checked/x (case-insensitive); else unchecked
 *   → select        multi_select → its first option that still exists; otherwise the display text
 *                   (whitespace collapsed, ≤ 100 chars) matched case-insensitively to an option
 *                   name, creating the option when missing
 *   → multi_select  select → [that option]; otherwise the display text split on ","; each trimmed
 *                   part is matched/created as above (deduplicated)
 *   → person        cleared (only person → person keeps values)
 * Options created by the conversion are appended in order of first appearance (rows ordered by
 * position, then id) with palette colors; once the option limit is reached further new names
 * are cleared. select ↔ multi_select keep the existing options (unless the request supplies an
 * explicit option list). Converting away from select/multi_select drops the options.
 * The title property cannot change type.
 */
const TRUTHY_WORDS = new Set(['true', 'yes', 'y', '1', 'on', 'checked', 'x']);
/**
 * Unambiguous on purpose: `\d+\.?\d*` let a long digit run be split between the two quantifiers
 * in O(n²) ways before failing (a 10 000-digit cell took ~0.2 s, a column of them minutes of
 * blocked event loop during a type conversion). Here every digit has exactly one place.
 */
const STRICT_NUMBER = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/;

export function parseStrictNumber(s: string): number | null {
  const t = s.trim();
  if (!STRICT_NUMBER.test(t)) return null;
  const n = Number(t);
  if (!Number.isFinite(n)) return null;
  return Object.is(n, -0) ? 0 : n;
}

export function displayText(
  prop: PropertyDef,
  value: unknown,
  userNames: ReadonlyMap<string, string>,
): string | null {
  const v = readCell(prop, value);
  if (v === undefined) return null;
  switch (prop.type) {
    case 'text':
    case 'url':
    case 'date':
      return v as string;
    case 'number':
      return String(v);
    case 'checkbox':
      return v === true ? 'true' : null;
    case 'select':
      return prop.options.find((o) => o.id === v)?.name ?? null;
    case 'multi_select': {
      const names = (v as string[])
        .map((id) => prop.options.find((o) => o.id === id)?.name)
        .filter((n): n is string => n !== undefined);
      return names.length > 0 ? names.join(', ') : null;
    }
    case 'person':
      return userNames.get(v as string) ?? null;
  }
}

function optionNameFrom(text: string): string {
  // eslint-disable-next-line no-control-regex
  const collapsed = text.replace(/[\u0000-\u001F\u007F\s]+/g, ' ').trim();
  return truncate(collapsed, c.SELECT_OPTION_NAME_MAX).trim();
}

export interface ConversionContext {
  userNames: ReadonlyMap<string, string>;
  newOptionId: () => string;
}

export interface ConversionResult {
  options: SelectOption[];
  cells: Array<{ rowId: string; value: StoredValue | null }>;
}

/**
 * Convert a column of cells from `from` to `to` (see the rules above). Also handles option
 * removal within the same select/multi_select type (cells referencing removed options are
 * cleared / pruned). `cells` must be ordered by (position, id) for deterministic option creation.
 */
export function convertColumn(
  from: PropertyDef,
  to: { type: DatabasePropertyType; options: readonly SelectOption[] },
  cells: ReadonlyArray<{ rowId: string; value: unknown }>,
  ctx: ConversionContext,
): ConversionResult {
  const options: SelectOption[] = isSelectType(to.type) ? [...to.options] : [];
  const byName = new Map(options.map((o) => [optionNameKey(o.name), o.id]));
  const known = new Set(options.map((o) => o.id));

  const optionFor = (rawName: string): string | null => {
    const name = optionNameFrom(rawName);
    if (name === '') return null;
    const key = optionNameKey(name);
    const existing = byName.get(key);
    if (existing) return existing;
    if (options.length >= LIMITS.databaseSelectOptionsMax) return null;
    const option = { id: ctx.newOptionId(), name, color: paletteColor(options.length) };
    options.push(option);
    byName.set(key, option.id);
    known.add(option.id);
    return option.id;
  };

  const convert = (value: unknown): StoredValue | null => {
    const v = readCell(from, value);
    if (from.type === to.type) {
      if (v === undefined) return null;
      if (to.type === 'select') return known.has(v as string) ? v : null;
      if (to.type === 'multi_select') {
        const kept = (v as string[]).filter((id) => known.has(id));
        return kept.length > 0 ? kept : null;
      }
      return v === false ? null : v;
    }
    if (from.type === 'multi_select' && to.type === 'select') {
      const first = (v as string[] | undefined)?.find((id) => known.has(id));
      return first ?? null;
    }
    if (from.type === 'select' && to.type === 'multi_select') {
      return v !== undefined && known.has(v as string) ? [v as string] : null;
    }
    const text = displayText(from, value, ctx.userNames);
    switch (to.type) {
      case 'text':
        return text === null || text.trim() === '' ? null : truncate(text, c.DATABASE_TEXT_MAX);
      case 'url': {
        const s = text?.trim() ?? '';
        return s !== '' && isHttpUrl(s) ? s : null;
      }
      case 'number':
        if (from.type === 'checkbox') return v === true ? 1 : null;
        return text === null ? null : parseStrictNumber(text);
      case 'date': {
        const s = text?.trim() ?? '';
        return isValidDateOnly(s) ? s : null;
      }
      case 'checkbox':
        if (from.type === 'number') return typeof v === 'number' && v !== 0 ? true : null;
        return text !== null && TRUTHY_WORDS.has(text.trim().toLowerCase()) ? true : null;
      case 'select':
        return text === null ? null : optionFor(text);
      case 'multi_select': {
        if (text === null) return null;
        const ids: string[] = [];
        for (const part of text.split(',')) {
          const id = optionFor(part);
          if (id !== null && !ids.includes(id)) ids.push(id);
        }
        return ids.length > 0 ? ids : null;
      }
      case 'person':
        return null;
    }
  };

  return {
    options,
    cells: cells.map((cell) => ({ rowId: cell.rowId, value: convert(cell.value) })),
  };
}
