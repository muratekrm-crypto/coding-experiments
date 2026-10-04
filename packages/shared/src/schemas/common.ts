import { z } from 'zod';
import { LIMITS } from '../constants.js';
import { sanitizeRichText, type RichTextDoc } from '../rich-text/index.js';
import { isDateOnly, isValidTimeZone } from '../utils/dates.js';
import { isValidOrderKey } from '../utils/fractional-index.js';
import { isValidSlug, isValidTeamKey } from '../utils/slug.js';

/** Resource identifiers are UUIDs (v7 in practice). Normalized to lowercase. */
export const idSchema = z.uuid().transform((v) => v.toLowerCase());
export const idParamSchema = z.strictObject({ id: idSchema });

/**
 * Trimmed single-line display text. Rejects control characters (including bidi
 * overrides commonly used for spoofing) and enforces Unicode NFC normalization so
 * visually identical names compare equal.
 */
export const displayText = (max: number, min = 1) =>
  z
    .string()
    .transform((v) => v.normalize('NFC').trim())
    .pipe(
      z
        .string()
        .min(min)
        .max(max)
        // eslint-disable-next-line no-control-regex -- rejecting control and bidi characters is the point
        .refine((v) => !/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v), {
          message: 'Contains unsupported control characters',
        }),
    );

export const nameSchema = displayText(LIMITS.nameMax);
export const titleSchema = displayText(LIMITS.titleMax);

/** Multi-line plain text (descriptions, topics). Allows newlines and tabs only. */
export const plainTextSchema = (max: number) =>
  z
    .string()
    .max(max)
    .transform((v) => v.normalize('NFC'))
    .refine(
      // eslint-disable-next-line no-control-regex -- rejecting control and bidi characters is the point
      (v) => !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v),
      {
        message: 'Contains unsupported control characters',
      },
    );

export const emailSchema = z
  .string()
  .trim()
  .max(LIMITS.emailMax)
  .pipe(z.email())
  .transform((v) => v.toLowerCase());

export const passwordSchema = z
  .string()
  .min(LIMITS.passwordMin, {
    message: `Password must be at least ${LIMITS.passwordMin} characters`,
  })
  .max(LIMITS.passwordMax);

export const slugSchema = z.string().trim().toLowerCase().refine(isValidSlug, {
  message: 'Use 1-48 lowercase letters, digits or single hyphens; some words are reserved',
});

export const teamKeySchema = z.string().trim().toUpperCase().refine(isValidTeamKey, {
  message: 'Team keys are 2-7 characters: a letter followed by letters or digits',
});

export const colorSchema = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Expected a #RRGGBB color');

/** A single emoji or short icon token, e.g. "🚀" or "lucide:rocket". */
export const iconSchema = z
  .string()
  .max(64)
  .refine(
    (v) =>
      /^(lucide:[a-z0-9-]{1,48}|\p{Extended_Pictographic}(?:[\p{Extended_Pictographic}\p{Emoji_Component}]|\u200D|\uFE0F){0,15})$/u.test(
        v,
      ),
    {
      message: 'Expected an emoji or lucide:<icon-name>',
    },
  );

export const dateOnlySchema = z
  .string()
  .refine(isDateOnly, { message: 'Expected a date as YYYY-MM-DD' });
export const timeZoneSchema = z
  .string()
  .refine(isValidTimeZone, { message: 'Unknown IANA time zone' });
export const orderKeySchema = z
  .string()
  .max(256)
  .refine(isValidOrderKey, { message: 'Invalid order key' });

/** Rich text input: ProseMirror JSON, sanitized and size-limited. */
export const richTextSchema = z.unknown().transform((value, ctx): RichTextDoc => {
  const result = sanitizeRichText(value);
  if (!result.ok) {
    for (const issue of result.issues.slice(0, 5)) {
      ctx.addIssue({ code: 'custom', message: issue.message, path: issue.path });
    }
    return z.NEVER;
  }
  return result.doc;
});

/** Query-string boolean: accepts true/false/1/0. */
export const queryBoolean = z
  .union([z.boolean(), z.enum(['true', 'false', '1', '0'])])
  .transform((v) => v === true || v === 'true' || v === '1');

/** Comma-separated (or repeated) query values parsed into an array. */
export const queryList = <T extends z.ZodType>(item: T, max = 100) =>
  z
    .union([z.string(), z.array(z.string())])
    .transform((v) =>
      (Array.isArray(v) ? v : v.split(',')).map((s) => s.trim()).filter((s) => s.length > 0),
    )
    // Items receive strings from the query string; coercing schemas accept `unknown` input.
    .pipe(z.array(item).max(max) as unknown as z.ZodType<z.output<T>[], string[]>);

export const paginationQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(LIMITS.pageSizeMax).default(LIMITS.pageSizeDefault),
  cursor: z.string().min(1).max(1024).optional(),
});
export type PaginationQuery = z.infer<typeof paginationQuerySchema>;

export const pageInfoSchema = z.object({
  hasNextPage: z.boolean(),
  endCursor: z.string().nullable(),
});

export const pageOf = <T extends z.ZodType>(item: T) =>
  z.object({ data: z.array(item), pageInfo: pageInfoSchema });

export const isoDateTime = z.string().meta({ format: 'date-time' });

export const userSummarySchema = z.object({
  id: z.string(),
  name: z.string(),
  avatarUrl: z.string().nullable(),
});
export type UserSummary = z.infer<typeof userSummarySchema>;

export const okSchema = z.object({ ok: z.literal(true) });
