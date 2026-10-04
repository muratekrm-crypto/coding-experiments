import type { CoreDeps, CoreRuntime } from '@nexus/core';
import type { AnyRoute } from '../http/route.js';
import { authRoutes, devOAuthRoutes } from './auth.js';
import { attachmentRoutes, chatRoutes, notificationRoutes, searchRoutes } from './collab.js';
import { devRoutes } from './dev.js';
import { docRoutes } from './docs.js';
import { healthRoutes } from './health.js';
import { issueRoutes } from './issues.js';
import { meRoutes } from './me.js';
import { orgRoutes } from './orgs.js';
import { inboundIntegrationRoutes, platformRoutes } from './platform.js';
import { projectRoutes } from './projects.js';

export function allRoutes(deps: CoreDeps, runtime: CoreRuntime): AnyRoute[] {
  return [
    ...healthRoutes(deps, runtime),
    ...authRoutes(deps),
    ...devOAuthRoutes(deps),
    ...meRoutes(deps),
    ...orgRoutes(deps),
    ...issueRoutes(deps),
    ...projectRoutes(deps),
    ...docRoutes(deps),
    ...chatRoutes(deps),
    ...notificationRoutes(deps),
    ...searchRoutes(deps),
    ...attachmentRoutes(deps),
    ...platformRoutes(deps),
    ...devRoutes(deps),
  ];
}

/** Routes that receive raw (signed) bodies. */
export function inboundRoutes(deps: CoreDeps): AnyRoute[] {
  return inboundIntegrationRoutes(deps);
}
