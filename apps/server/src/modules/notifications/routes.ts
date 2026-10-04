import { notificationsContract as C, orgParams } from '@nexus/shared/contracts';
import { defineRoute, type AnyRoute } from '../../http/route';
import * as svc from './service';

const TAG = ['Notifications'];
const BASE = '/api/v1/orgs/:orgId/notifications';

/**
 * REST routes for the notifications module. Every route is personal: it reads or changes only
 * the caller's own notifications/settings in the organization (any member role, incl. guests
 * and viewers). API keys (acting as their creator) may read the inbox but not change it.
 */
export const notificationsRoutes: AnyRoute[] = [
  defineRoute({
    method: 'GET',
    url: BASE,
    tags: TAG,
    summary: 'List my notifications (newest first; optionally grouped)',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: orgParams,
    query: C.listNotificationsQuery,
    response: { 200: C.notificationPage },
    handler: async ({ ctx, org, query }) => svc.listNotifications(ctx, org, query),
  }),

  defineRoute({
    method: 'GET',
    url: `${BASE}/unread-count`,
    tags: TAG,
    summary: 'Number of unread inbox notifications',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: orgParams,
    response: { 200: C.unreadCountResponse },
    handler: async ({ ctx, org }) => ({ data: { count: await svc.unreadCount(ctx, org) } }),
  }),

  defineRoute({
    method: 'POST',
    url: `${BASE}/read`,
    tags: TAG,
    summary: 'Mark notifications read (bulk)',
    auth: 'required',
    org: true,
    allowApiKey: false,
    params: orgParams,
    body: C.notificationIdsBody,
    response: { 200: C.bulkResultResponse },
    handler: async ({ ctx, org, body }) => ({
      data: { updated: await svc.applyChange(ctx, org, body.ids, { read: true }) },
    }),
  }),

  defineRoute({
    method: 'POST',
    url: `${BASE}/unread`,
    tags: TAG,
    summary: 'Mark notifications unread (bulk)',
    auth: 'required',
    org: true,
    allowApiKey: false,
    params: orgParams,
    body: C.notificationIdsBody,
    response: { 200: C.bulkResultResponse },
    handler: async ({ ctx, org, body }) => ({
      data: { updated: await svc.applyChange(ctx, org, body.ids, { read: false }) },
    }),
  }),

  defineRoute({
    method: 'POST',
    url: `${BASE}/read-all`,
    tags: TAG,
    summary: 'Mark every inbox notification read (optionally only some types)',
    auth: 'required',
    org: true,
    allowApiKey: false,
    params: orgParams,
    body: C.markAllReadBody,
    response: { 200: C.bulkResultResponse },
    handler: async ({ ctx, org, body }) => ({
      data: { updated: await svc.markAllRead(ctx, org, body?.types) },
    }),
  }),

  defineRoute({
    method: 'POST',
    url: `${BASE}/archive`,
    tags: TAG,
    summary: 'Archive notifications (bulk; archiving also marks them read)',
    auth: 'required',
    org: true,
    allowApiKey: false,
    params: orgParams,
    body: C.notificationIdsBody,
    response: { 200: C.bulkResultResponse },
    handler: async ({ ctx, org, body }) => ({
      data: { updated: await svc.applyChange(ctx, org, body.ids, { archived: true }) },
    }),
  }),

  defineRoute({
    method: 'POST',
    url: `${BASE}/:notificationId/read`,
    tags: TAG,
    summary: 'Mark a notification read',
    auth: 'required',
    org: true,
    allowApiKey: false,
    params: C.notificationParams,
    response: { 200: C.notificationResponse },
    handler: async ({ ctx, org, params }) => ({
      data: await svc.changeOne(ctx, org, params.notificationId, { read: true }),
    }),
  }),

  defineRoute({
    method: 'POST',
    url: `${BASE}/:notificationId/unread`,
    tags: TAG,
    summary: 'Mark a notification unread',
    auth: 'required',
    org: true,
    allowApiKey: false,
    params: C.notificationParams,
    response: { 200: C.notificationResponse },
    handler: async ({ ctx, org, params }) => ({
      data: await svc.changeOne(ctx, org, params.notificationId, { read: false }),
    }),
  }),

  defineRoute({
    method: 'POST',
    url: `${BASE}/:notificationId/archive`,
    tags: TAG,
    summary: 'Archive a notification (also marks it read)',
    auth: 'required',
    org: true,
    allowApiKey: false,
    params: C.notificationParams,
    response: { 200: C.notificationResponse },
    handler: async ({ ctx, org, params }) => ({
      data: await svc.changeOne(ctx, org, params.notificationId, { archived: true }),
    }),
  }),

  defineRoute({
    method: 'POST',
    url: `${BASE}/:notificationId/unarchive`,
    tags: TAG,
    summary: 'Move a notification back to the inbox',
    auth: 'required',
    org: true,
    allowApiKey: false,
    params: C.notificationParams,
    response: { 200: C.notificationResponse },
    handler: async ({ ctx, org, params }) => ({
      data: await svc.changeOne(ctx, org, params.notificationId, { archived: false }),
    }),
  }),

  defineRoute({
    method: 'GET',
    url: `${BASE}/settings`,
    tags: TAG,
    summary: 'My notification settings in this organization (defaults filled in)',
    auth: 'required',
    org: true,
    allowApiKey: false,
    params: orgParams,
    response: { 200: C.notificationSettingsResponse },
    handler: async ({ ctx, org }) => ({ data: await svc.getSettings(ctx, org) }),
  }),

  defineRoute({
    method: 'PUT',
    url: `${BASE}/settings`,
    tags: TAG,
    summary: 'Update my notification settings (provided fields replace; types merge per type)',
    auth: 'required',
    org: true,
    allowApiKey: false,
    params: orgParams,
    body: C.updateNotificationSettingsBody,
    response: { 200: C.notificationSettingsResponse },
    handler: async ({ ctx, org, body }) => ({ data: await svc.updateSettings(ctx, org, body) }),
  }),
];
