'use client';

import type {
  apiKeysContract,
  auditContract,
  integrationsContract,
  labelsContract,
  notificationsContract,
  teamsContract,
  webhooksContract,
} from '@nexus/shared/contracts';
import type { WebhookDeliveryStatus } from '@nexus/shared';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { http, orgPath } from '@/lib/api/client';
import { dataKeys } from '@/lib/api/org-data';
import { useOrgId } from '@/lib/org/org-provider';

/**
 * Query keys + hooks for settings & administration. Keys start with ['org', orgId, …]; team
 * configuration lives under the shared `dataKeys.teams` / `labels` / `customFields` prefixes so
 * edits here (and realtime events) refresh every picker in the app.
 */
export interface Page<T> {
  data: T[];
  pageInfo: { nextCursor: string | null; hasMore: boolean };
}

export const adminKeys = {
  team: (orgId: string, teamId: string) => [...dataKeys.teams(orgId), teamId, 'detail'] as const,
  teamMembers: (orgId: string, teamId: string) =>
    [...dataKeys.teams(orgId), teamId, 'members'] as const,
  templates: (orgId: string, teamId: string) =>
    [...dataKeys.teams(orgId), teamId, 'templates'] as const,
  labels: (orgId: string, opts: { teamId?: string; includeArchived: boolean }) =>
    [...dataKeys.labels(orgId), 'settings', opts] as const,
  customFields: (orgId: string, teamId?: string) =>
    [...dataKeys.customFields(orgId), { teamId: teamId ?? null }] as const,
  apiKeys: (orgId: string) => ['org', orgId, 'api-keys'] as const,
  webhooks: (orgId: string) => ['org', orgId, 'webhooks'] as const,
  webhook: (orgId: string, id: string) => ['org', orgId, 'webhooks', id] as const,
  deliveries: (orgId: string, id: string) => ['org', orgId, 'webhooks', id, 'deliveries'] as const,
  delivery: (orgId: string, id: string, deliveryId: string) =>
    ['org', orgId, 'webhooks', id, 'delivery', deliveryId] as const,
  integrations: (orgId: string) => ['org', orgId, 'integrations'] as const,
  integrationEvents: (orgId: string, id: string) =>
    ['org', orgId, 'integrations', id, 'events'] as const,
  audit: (orgId: string) => ['org', orgId, 'audit-log'] as const,
  notificationSettings: (orgId: string) => ['org', orgId, 'notification-settings'] as const,
};

// ------------------------------------------------------------------------------------ teams

export function useTeam(teamId: string) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: adminKeys.team(orgId, teamId),
    queryFn: () =>
      http.get<{ data: teamsContract.Team }>(orgPath(orgId, 'teams', teamId)).then((r) => r.data),
  });
}

export function useTeamMembers(teamId: string) {
  const orgId = useOrgId();
  return useInfiniteQuery({
    queryKey: adminKeys.teamMembers(orgId, teamId),
    queryFn: ({ pageParam }) =>
      http.get<Page<teamsContract.TeamMember>>(orgPath(orgId, 'teams', teamId, 'members'), {
        limit: 100,
        cursor: pageParam ?? undefined,
      }),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.pageInfo.nextCursor,
  });
}

export function useTemplates(teamId: string) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: adminKeys.templates(orgId, teamId),
    queryFn: () =>
      http
        .get<{
          data: teamsContract.IssueTemplate[];
        }>(orgPath(orgId, 'teams', teamId, 'templates'))
        .then((r) => r.data),
  });
}

// ---------------------------------------------------------------------- labels & fields

/** Labels for settings (incl. archived on demand); scoped to org-wide (no teamId) or one team. */
export function useSettingsLabels(opts: { teamId?: string; includeArchived: boolean }) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: adminKeys.labels(orgId, opts),
    queryFn: () =>
      http
        .get<{ data: labelsContract.Label[] }>(orgPath(orgId, 'labels'), {
          teamId: opts.teamId,
          includeArchived: opts.includeArchived ? 'true' : undefined,
        })
        .then((r) => r.data.filter((l) => l.teamId === (opts.teamId ?? null))),
  });
}

export function useCustomFields(teamId?: string) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: adminKeys.customFields(orgId, teamId),
    queryFn: () =>
      http
        .get<{ data: teamsContract.CustomField[] }>(orgPath(orgId, 'custom-fields'), { teamId })
        .then((r) =>
          r.data
            .filter((f) => f.teamId === (teamId ?? null))
            .sort((a, b) => a.position - b.position),
        ),
  });
}

// ---------------------------------------------------------------------------- API keys

export function useApiKeys(opts: { mine: boolean; includeRevoked: boolean }) {
  const orgId = useOrgId();
  return useInfiniteQuery({
    queryKey: [...adminKeys.apiKeys(orgId), opts],
    queryFn: ({ pageParam }) =>
      http.get<Page<apiKeysContract.ApiKey>>(orgPath(orgId, 'api-keys'), {
        mine: opts.mine ? 'true' : undefined,
        includeRevoked: opts.includeRevoked ? undefined : 'false',
        limit: 50,
        cursor: pageParam ?? undefined,
      }),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.pageInfo.nextCursor,
  });
}

// ---------------------------------------------------------------------------- webhooks

export function useWebhooks(enabled = true) {
  const orgId = useOrgId();
  return useInfiniteQuery({
    queryKey: adminKeys.webhooks(orgId),
    enabled,
    queryFn: ({ pageParam }) =>
      http.get<Page<webhooksContract.WebhookEndpoint>>(orgPath(orgId, 'webhooks'), {
        limit: 50,
        cursor: pageParam ?? undefined,
      }),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.pageInfo.nextCursor,
  });
}

export function useWebhook(id: string, enabled = true) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: adminKeys.webhook(orgId, id),
    enabled,
    queryFn: () =>
      http
        .get<{ data: webhooksContract.WebhookEndpoint }>(orgPath(orgId, 'webhooks', id))
        .then((r) => r.data),
  });
}

export function useDeliveries(
  webhookId: string,
  status: WebhookDeliveryStatus | '',
  enabled = true,
) {
  const orgId = useOrgId();
  return useInfiniteQuery({
    queryKey: [...adminKeys.deliveries(orgId, webhookId), { status }],
    enabled,
    queryFn: ({ pageParam }) =>
      http.get<Page<webhooksContract.WebhookDelivery>>(
        orgPath(orgId, 'webhooks', webhookId, 'deliveries'),
        { status: status || undefined, limit: 25, cursor: pageParam ?? undefined },
      ),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.pageInfo.nextCursor,
  });
}

export function useDeliveryDetail(webhookId: string, deliveryId: string | null) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: adminKeys.delivery(orgId, webhookId, deliveryId ?? 'none'),
    enabled: !!deliveryId,
    queryFn: () =>
      http
        .get<{
          data: webhooksContract.WebhookDeliveryDetail;
        }>(orgPath(orgId, 'webhooks', webhookId, 'deliveries', deliveryId!))
        .then((r) => r.data),
  });
}

// ------------------------------------------------------------------------- integrations

export function useIntegrations(enabled = true) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: adminKeys.integrations(orgId),
    enabled,
    queryFn: () =>
      http
        .get<Page<integrationsContract.Integration>>(orgPath(orgId, 'integrations'), {
          limit: 100,
        })
        .then((r) => r.data),
  });
}

export function useIntegrationEvents(id: string, enabled: boolean) {
  const orgId = useOrgId();
  return useInfiniteQuery({
    queryKey: adminKeys.integrationEvents(orgId, id),
    enabled,
    queryFn: ({ pageParam }) =>
      http.get<Page<integrationsContract.IntegrationEvent>>(
        orgPath(orgId, 'integrations', id, 'events'),
        { limit: 20, cursor: pageParam ?? undefined },
      ),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.pageInfo.nextCursor,
  });
}

// ---------------------------------------------------------------------------- audit log

export function useAuditLog(
  query: { action?: string; actorId?: string; from?: string; to?: string },
  enabled = true,
) {
  const orgId = useOrgId();
  return useInfiniteQuery({
    queryKey: [...adminKeys.audit(orgId), query],
    enabled,
    queryFn: ({ pageParam }) =>
      http.get<Page<auditContract.AuditLogEntry>>(orgPath(orgId, 'audit-logs'), {
        ...query,
        limit: 50,
        cursor: pageParam ?? undefined,
      }),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.pageInfo.nextCursor,
  });
}

// ------------------------------------------------------------------------ notifications

export function useNotificationSettings() {
  const orgId = useOrgId();
  return useQuery({
    queryKey: adminKeys.notificationSettings(orgId),
    queryFn: () =>
      http
        .get<{
          data: notificationsContract.NotificationSettings;
        }>(orgPath(orgId, 'notifications', 'settings'))
        .then((r) => r.data),
  });
}
