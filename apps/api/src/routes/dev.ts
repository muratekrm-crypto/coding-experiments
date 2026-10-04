import { NotFoundError, type CoreDeps } from '@nexus/core';
import { z } from 'zod';
import { route, type AnyRoute } from '../http/route.js';

/*
 * Development email preview (EMAIL_PROVIDER=dev). Lists captured messages and renders
 * one in a sandboxed document. Never registered in production.
 */
export function devRoutes(deps: CoreDeps): AnyRoute[] {
  if (deps.config.isProduction || deps.config.email.provider !== 'dev') return [];
  return [
    route({
      method: 'GET',
      path: '/api/v1/dev/emails',
      operationId: 'devListEmails',
      summary: 'Captured emails (development)',
      tags: ['Dev'],
      auth: 'none',
      internal: true,
      query: z.object({
        to: z.string().max(254).optional(),
        limit: z.coerce.number().int().min(1).max(200).default(50),
      }),
      handler: async ({ query }) =>
        deps.db.emailMessage.findMany({
          where: query.to ? { to: query.to.toLowerCase() } : {},
          orderBy: { createdAt: 'desc' },
          take: query.limit,
          select: {
            id: true,
            to: true,
            subject: true,
            template: true,
            locale: true,
            status: true,
            createdAt: true,
          },
        }),
    }),
    route({
      method: 'GET',
      path: '/api/v1/dev/emails/:emailId',
      operationId: 'devGetEmail',
      summary: 'One captured email (development)',
      tags: ['Dev'],
      auth: 'none',
      internal: true,
      params: z.object({ emailId: z.uuid() }),
      query: z.object({ format: z.enum(['html', 'text', 'json']).default('html') }),
      produces: 'text/html',
      handler: async ({ reply, params, query }) => {
        const email = await deps.db.emailMessage.findUnique({ where: { id: params.emailId } });
        if (!email) throw new NotFoundError('Email');
        if (query.format === 'json') return email;
        if (query.format === 'text')
          return reply.type('text/plain; charset=utf-8').send(email.text ?? '');
        // The email HTML is our own template output, still rendered fully sandboxed.
        reply.header(
          'content-security-policy',
          "default-src 'none'; img-src data: https:; style-src 'unsafe-inline'; sandbox",
        );
        return reply.type('text/html; charset=utf-8').send(email.html ?? '');
      },
    }),
  ];
}
