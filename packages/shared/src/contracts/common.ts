import { z } from 'zod';
import { LIMITS, LOCALES, ORG_ROLES, THEME_PREFERENCES } from '../domain/constants';
import { isValidDateOnly, isValidTimeZone } from '../utils/dates';

/**
 * Shared zod building blocks for API contracts. Every request body, query string and path
 * parameter crossing the network boundary is parsed with one of these — TypeScript types are
 * never trusted at runtime.
 */

/** Bidi override / isolate controls are stripped from user-visible names to prevent spoofing. */
const BIDI_CONTROLS = /[‪-‮⁦-⁩]/g;
// eslint-disable-next-line no-control-regex
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;
// eslint-disable-next-line no-control-regex
const CONTROL_OR_NEWLINE = /[\u0000-\u001F\u007F]/;

/** Single-line display text: trimmed, NFC-normalized, no control characters. */
export const lineText = (max: number, min = 1) =>
  z
    .string()
    .transform((s) => s.normalize('NFC').replace(BIDI_CONTROLS, '').trim())
    .pipe(
      z
        .string()
        .min(min)
        .max(max)
        .refine((s) => !CONTROL_OR_NEWLINE.test(s), 'Must not contain control characters'),
    )
    // The limits apply after normalization (the pipe); publish them in the API documentation.
    .meta({ minLength: min, maxLength: max });

/** Multi-line plain text (messages, descriptions in plain form). */
export const multilineText = (max: number, min = 1) =>
  z
    .string()
    .transform((s) => s.normalize('NFC').replace(/\r\n?/g, '\n'))
    .pipe(
      z
        .string()
        .max(max)
        .refine((s) => s.trim().length >= min, `Must contain at least ${min} visible character(s)`)
        .refine((s) => !CONTROL_CHARS.test(s), 'Must not contain control characters'),
    )
    .meta({ minLength: min, maxLength: max });

export const uuidSchema = z.uuid();
export const nameSchema = lineText(LIMITS.nameMax);
export const titleSchema = lineText(LIMITS.titleMax);
export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(LIMITS.emailMax)
  .pipe(z.email({ message: 'Invalid email address' }));
export const passwordSchema = z
  .string()
  .min(LIMITS.passwordMin, `Password must be at least ${LIMITS.passwordMin} characters`)
  .max(LIMITS.passwordMax);
export const colorSchema = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Expected a #rrggbb color');
/** Emoji or short icon identifier (e.g. "lucide:rocket"). */
export const iconSchema = z
  .string()
  .max(64)
  .refine((s) => !CONTROL_OR_NEWLINE.test(s), 'Invalid icon');
export const dateOnlySchema = z.string().refine(isValidDateOnly, 'Expected a YYYY-MM-DD date');
export const timeZoneSchema = z.string().max(64).refine(isValidTimeZone, 'Unknown time zone');
export const localeSchema = z.enum(LOCALES);
export const themeSchema = z.enum(THEME_PREFERENCES);
export const orgRoleSchema = z.enum(ORG_ROLES);
export const isoDateTime = z.string(); // response-side; produced by the server as ISO-8601 UTC
export const urlSchema = z
  .string()
  .trim()
  .max(LIMITS.urlMax)
  .refine((s) => {
    try {
      const u = new URL(s);
      return u.protocol === 'https:' || u.protocol === 'http:';
    } catch {
      return false;
    }
  }, 'Expected an http(s) URL');

/** Query-string booleans: "true"/"false"/"1"/"0". */
export const queryBoolean = z
  .union([z.boolean(), z.enum(['true', 'false', '1', '0'])])
  .transform((v) => v === true || v === 'true' || v === '1');

/** Comma-separated list in a query string, e.g. ?state=a,b,c */
export const csv = <T extends z.ZodType<unknown, string>>(item: T, max = 50) =>
  z
    .union([z.string(), z.array(z.string())])
    .transform((v) => (Array.isArray(v) ? v : v.split(',')).map((s) => s.trim()).filter(Boolean))
    .pipe(z.array(item).max(max));

export const paginationQuery = z.object({
  cursor: z.string().max(512).optional(),
  limit: z.coerce.number().int().min(1).max(LIMITS.pageSizeMax).default(LIMITS.pageSizeDefault),
});
export type PaginationQuery = z.infer<typeof paginationQuery>;

export const pageInfoSchema = z.object({
  nextCursor: z.string().nullable(),
  hasMore: z.boolean(),
});

export const pageOf = <T extends z.ZodType>(item: T) =>
  z.object({
    data: z.array(item),
    pageInfo: pageInfoSchema,
  });

export const dataOf = <T extends z.ZodType>(item: T) => z.object({ data: item });

export const orgParams = z.object({ orgId: uuidSchema });
export const idParams = z.object({ orgId: uuidSchema, id: uuidSchema });

export const okResponse = z.object({ ok: z.literal(true) });

/**
 * Partial-update (PATCH) bodies must change something: `{}` is a validation error rather than a
 * silent no-op write (which would still bump versions, emit events and record activity).
 */
export const hasSomeField = (body: object): boolean =>
  Object.values(body).some((v) => v !== undefined);
export const EMPTY_UPDATE_MESSAGE = 'Provide at least one field to update';

export const userSummarySchema = z.object({
  id: z.uuid(),
  name: z.string(),
  avatarUrl: z.string().nullable(),
});
export type UserSummary = z.infer<typeof userSummarySchema>;

export const errorResponseSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    status: z.number(),
    requestId: z.string().optional(),
    details: z.unknown().optional(),
  }),
});
