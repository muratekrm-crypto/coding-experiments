import { auditContract, orgParams } from '@nexus/shared/contracts';
import { defineRoute, type AnyRoute } from '../../http/route';
import { listAuditLogs } from './service';

/** REST routes for the audit module. */
export const auditRoutes: AnyRoute[] = [
  defineRoute({
    method: 'GET',
    url: '/api/v1/orgs/:orgId/audit-logs',
    tags: ['Audit log'],
    summary: 'List audit log entries, newest first (owners and admins)',
    description:
      'Filters: `action` prefix (e.g. "member." or "auth.login"), `actorId`, `from` (inclusive) / `to` (exclusive) ISO instants. Metadata is redacted. API keys need the admin scope.',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: orgParams,
    query: auditContract.listAuditLogsQuery,
    response: { 200: auditContract.auditLogPage },
    handler: async ({ ctx, org, query }) => listAuditLogs(ctx, org, query),
  }),
];
