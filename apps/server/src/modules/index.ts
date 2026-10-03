import type { AnyRoute } from '../http/route';
import { activityRoutes } from './activity/routes';
import { apiKeysRoutes } from './api-keys/routes';
import { attachmentsRoutes } from './attachments/routes';
import { auditRoutes } from './audit/routes';
import { automationsRoutes } from './automations/routes';
import { chatRoutes } from './chat/routes';
import { commentsRoutes } from './comments/routes';
import { dashboardsRoutes } from './dashboards/routes';
import { databasesRoutes } from './databases/routes';
import { devRoutes } from './dev/routes';
import { documentsRoutes } from './documents/routes';
import { integrationsRoutes } from './integrations/routes';
import { issuesRoutes } from './issues/routes';
import { notificationsRoutes } from './notifications/routes';
import { organizationsRoutes } from './organizations/routes';
import { projectsRoutes } from './projects/routes';
import { searchRoutes } from './search/routes';
import { teamsRoutes } from './teams/routes';
import { viewsRoutes } from './views/routes';
import { webhooksRoutes } from './webhooks/routes';

/** Every module's REST routes. Order is irrelevant (Fastify matches by path). */
export function moduleRoutes(): AnyRoute[] {
  return [
    ...organizationsRoutes,
    ...teamsRoutes,
    ...projectsRoutes,
    ...issuesRoutes,
    ...commentsRoutes,
    ...documentsRoutes,
    ...databasesRoutes,
    ...chatRoutes,
    ...notificationsRoutes,
    ...searchRoutes,
    ...webhooksRoutes,
    ...apiKeysRoutes,
    ...integrationsRoutes,
    ...automationsRoutes,
    ...attachmentsRoutes,
    ...activityRoutes,
    ...auditRoutes,
    ...dashboardsRoutes,
    ...viewsRoutes,
    ...devRoutes,
  ];
}
