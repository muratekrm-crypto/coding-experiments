import type DataLoader from 'dataloader';
import { isUuid } from '@nexus/shared';
import type { Organization } from '@nexus/shared/contracts';
import type { AppContext } from '../context';
import type { Principal } from '../auth/principal';
import { loadOrgContext } from '../authz/org-context';
import type { RequestMeta } from '../events/audit';
import type { EventActor } from '../events/outbox';
import { actorOf, type OrgContext } from '../http/route';
import { NotFoundError } from '../lib/errors';
import type { Viewer } from '../modules/issues/dto';
import { viewerOf } from '../modules/issues/internal';
import { getOrg, toOrganizationDto } from '../modules/organizations/service';
import { createOrgLoaders, createUserLoader, type OrgLoaders, type UserRef } from './loaders';

/**
 * Per-request GraphQL context. Authentication happened in the shared Fastify hook (cookie +
 * CSRF, bearer token or API key); organization access is resolved exactly like REST org routes
 * (`loadOrgContext`: non-members and API keys bound to another org get NOT_FOUND) and cached
 * per request, together with that organization's DataLoaders.
 */
export interface OrgScope {
  readonly org: OrgContext;
  /** The caller's readable teams in this org (memoized). */
  viewer(): Promise<Viewer>;
  /** Organization DTO (icon, settings, member count), loaded on first use. */
  details(): Promise<Organization>;
  readonly loaders: OrgLoaders;
  /** Forget cached rows: called after every mutation so later fields see fresh data. */
  reset(): void;
}

export interface GqlContext {
  readonly app: AppContext;
  readonly principal: Principal;
  readonly actor: EventActor;
  readonly meta: RequestMeta;
  readonly users: DataLoader<string, UserRef | null>;
  /** Resolve (and cache) the caller's access to an organization. */
  orgScope(orgId: string): Promise<OrgScope>;
  /** An organization scope already resolved in this request (objects carry their org id). */
  scopeOf(orgId: string): OrgScope;
}

class Scope implements OrgScope {
  loaders: OrgLoaders;
  private viewerPromise: Promise<Viewer> | null = null;
  private detailsPromise: Promise<Organization> | null = null;

  constructor(
    private readonly app: AppContext,
    readonly org: OrgContext,
  ) {
    this.loaders = createOrgLoaders(app, this);
  }

  viewer(): Promise<Viewer> {
    this.viewerPromise ??= viewerOf(this.app.db, this.org);
    return this.viewerPromise;
  }

  details(): Promise<Organization> {
    this.detailsPromise ??= getOrg(this.app.db, this.org.id).then((row) =>
      toOrganizationDto(this.app.db, row, this.org.role),
    );
    return this.detailsPromise;
  }

  reset(): void {
    this.loaders = createOrgLoaders(this.app, this);
    this.detailsPromise = null;
  }
}

export function createGqlContext(
  app: AppContext,
  principal: Principal,
  meta: RequestMeta,
): GqlContext {
  const pending = new Map<string, Promise<OrgScope>>();
  const ready = new Map<string, OrgScope>();
  return {
    app,
    principal,
    actor: actorOf(principal),
    meta,
    users: createUserLoader(app.db),
    orgScope(orgId: string): Promise<OrgScope> {
      const key = orgId.toLowerCase();
      let scope = pending.get(key);
      if (!scope) {
        scope = (async () => {
          if (!isUuid(orgId)) throw new NotFoundError('Organization');
          const org = await loadOrgContext(app, principal, key);
          const created = new Scope(app, org);
          ready.set(org.id, created);
          return created;
        })();
        pending.set(key, scope);
      }
      return scope;
    },
    scopeOf(orgId: string): OrgScope {
      const scope = ready.get(orgId);
      if (!scope) throw new Error(`GraphQL: organization scope ${orgId} was not resolved`);
      return scope;
    },
  };
}
