import { isValidDateOnly, safeUrl } from '@nexus/shared';

/**
 * Custom field values on issues (pure): parsing editor input into the value the API accepts
 * (text ≤ 2000, finite number, select option id, YYYY-MM-DD, boolean; null clears) and
 * displaying stored values. Unknown definition types are shown read-only.
 */

export interface FieldDefinition {
  id: string;
  name: string;
  type: string;
  options: ReadonlyArray<{ id: string; name: string; color?: string }>;
}

export type FieldValue = string | number | boolean | null;
export type FieldKind = 'text' | 'number' | 'select' | 'date' | 'checkbox' | 'unknown';
export type FieldError = 'number' | 'date' | 'tooLong' | 'option';
export type ParseResult = { ok: true; value: FieldValue } | { ok: false; error: FieldError };

export const TEXT_MAX = 2000;

export function kindOf(type: string): FieldKind {
  switch (type) {
    case 'text':
    case 'number':
    case 'select':
    case 'date':
    case 'checkbox':
      return type;
    default:
      return 'unknown';
  }
}

/** Editor input → API value. Empty input clears the field (null). */
export function parseFieldInput(def: FieldDefinition, raw: string | boolean): ParseResult {
  const kind = kindOf(def.type);
  if (kind === 'checkbox') return { ok: true, value: raw === true || raw === 'true' };
  const text = typeof raw === 'string' ? raw.trim() : '';
  if (text === '') return { ok: true, value: null };
  switch (kind) {
    case 'text':
      return text.length > TEXT_MAX ? { ok: false, error: 'tooLong' } : { ok: true, value: text };
    case 'number': {
      // Accept a decimal comma (tr locale) and surrounding spaces; reject partial numbers.
      const normalized = text.replace(/\s+/g, '').replace(',', '.');
      if (!/^[-+]?(\d+(\.\d*)?|\.\d+)(e[-+]?\d+)?$/i.test(normalized))
        return { ok: false, error: 'number' };
      const n = Number(normalized);
      return Number.isFinite(n) ? { ok: true, value: n } : { ok: false, error: 'number' };
    }
    case 'date':
      return isValidDateOnly(text) ? { ok: true, value: text } : { ok: false, error: 'date' };
    case 'select':
      return def.options.some((o) => o.id === text)
        ? { ok: true, value: text }
        : { ok: false, error: 'option' };
    default:
      return { ok: false, error: 'option' };
  }
}

/** Stored value → editor input string. */
export function inputOf(def: FieldDefinition, value: unknown): string {
  const kind = kindOf(def.type);
  if (value === null || value === undefined) return '';
  if (kind === 'number')
    return typeof value === 'number' && Number.isFinite(value) ? String(value) : '';
  if (kind === 'checkbox') return value === true ? 'true' : '';
  return typeof value === 'string' ? value : '';
}

/** Stored value → display text (null when empty). */
export function displayOf(
  def: FieldDefinition,
  value: unknown,
  formatDate: (date: string) => string = (d) => d,
): string | null {
  if (value === null || value === undefined || value === '') return null;
  switch (kindOf(def.type)) {
    case 'select':
      return typeof value === 'string'
        ? (def.options.find((o) => o.id === value)?.name ?? null)
        : null;
    case 'date':
      return typeof value === 'string' && isValidDateOnly(value) ? formatDate(value) : null;
    case 'checkbox':
      return typeof value === 'boolean' ? String(value) : null;
    case 'number':
      return typeof value === 'number' && Number.isFinite(value) ? String(value) : null;
    default:
      return typeof value === 'string' || typeof value === 'number' ? String(value) : null;
  }
}

/** A text value that is a web URL (rendered as a link). */
export function linkOf(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!/^https?:\/\//i.test(trimmed)) return null;
  return safeUrl(trimmed) ?? null;
}

/** True when committing `next` would change the stored value. */
export function changes(def: FieldDefinition, stored: unknown, next: FieldValue): boolean {
  const current = stored === undefined ? null : stored;
  if (kindOf(def.type) === 'checkbox') return (current === true) !== (next === true);
  return current !== next;
}
