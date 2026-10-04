import { and, desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { notificationsContract as C, uuidSchema } from '@nexus/shared/contracts';
import { schema } from '@nexus/db';
import type { AppContext } from '../../context';
import { defineRoute, type AnyRoute } from '../../http/route';
import { NotFoundError } from '../../lib/errors';

/**
 * Development email previews. Every email is persisted in email_outbox before delivery; these
 * routes expose them so developers and E2E tests can open verification / invitation links.
 *
 * Only active when `env.devRoutes` is true (never in production: config forces it off); otherwise
 * every route answers 404 exactly like an unknown URL. Hidden from OpenAPI.
 */
const TAG = ['Dev'];
const eo = schema.emailOutbox;

function assertEnabled(ctx: AppContext): void {
  if (!ctx.env.devRoutes) throw new NotFoundError('Route');
}

const LINK_RE = /https?:\/\/[^\s<>"')]+/g;

export function extractLinks(text: string): string[] {
  return [...new Set(text.match(LINK_RE) ?? [])];
}

export const devRoutes: AnyRoute[] = [
  defineRoute({
    method: 'GET',
    url: '/api/v1/dev/emails',
    tags: TAG,
    summary: 'List the latest outgoing emails (development only)',
    hidden: true,
    auth: 'none',
    query: C.listDevEmailsQuery,
    response: { 200: z.object({ data: z.array(C.devEmailSummarySchema) }) },
    handler: async ({ ctx, query }) => {
      assertEnabled(ctx);
      const rows = await ctx.db
        .select({
          id: eo.id,
          to: eo.toAddress,
          subject: eo.subject,
          template: eo.template,
          status: eo.status,
          createdAt: eo.createdAt,
        })
        .from(eo)
        .where(query.to ? eq(eo.toAddress, query.to) : undefined)
        .orderBy(desc(eo.createdAt), desc(eo.id))
        .limit(query.limit);
      return { data: rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })) };
    },
  }),

  defineRoute({
    method: 'GET',
    url: '/api/v1/dev/emails/:id',
    tags: TAG,
    summary: 'Get one outgoing email with its HTML and text bodies (development only)',
    hidden: true,
    auth: 'none',
    params: z.object({ id: uuidSchema }),
    response: { 200: z.object({ data: C.devEmailSchema }) },
    handler: async ({ ctx, params }) => {
      assertEnabled(ctx);
      const [row] = await ctx.db.select().from(eo).where(eq(eo.id, params.id)).limit(1);
      if (!row) throw new NotFoundError('Email');
      return {
        data: {
          id: row.id,
          to: row.toAddress,
          subject: row.subject,
          template: row.template,
          status: row.status,
          createdAt: row.createdAt.toISOString(),
          locale: row.locale,
          html: row.html,
          text: row.text,
          links: extractLinks(row.text),
        },
      };
    },
  }),

  defineRoute({
    method: 'DELETE',
    url: '/api/v1/dev/emails',
    tags: TAG,
    summary: 'Clear stored outgoing emails (optionally only for one recipient; development only)',
    hidden: true,
    auth: 'none',
    query: C.clearDevEmailsQuery,
    response: { 204: z.null() },
    handler: async ({ ctx, query, reply }) => {
      assertEnabled(ctx);
      await ctx.db.delete(eo).where(and(query.to ? eq(eo.toAddress, query.to) : undefined));
      reply.code(204);
    },
  }),
];
