import { eq } from 'drizzle-orm';
import type { Room, RoomKind } from '@nexus/shared/realtime';
import { schema, type Executor } from '@nexus/db';
import type { Principal } from '../auth/principal';
import { loadOrgContext } from '../authz/org-context';
import {
  allowed,
  loadChannel,
  loadDocument,
  loadIssue,
  loadProject,
  loadSpace,
  loadTeam,
} from '../authz/resources';
import type { OrgContext } from '../http/route';
import { AppError } from '../lib/errors';

/**
 * Authorization of WebSocket room subscriptions.
 *
 * Client-supplied room ids are never trusted: the owning organization is derived from the
 * resource row itself, the caller's membership in that org is loaded, and the resource context
 * goes through the same tenant-scoped loaders + shared policy as the REST API. Any denial —
 * missing resource, other tenant, not visible — yields `null`, so callers cannot distinguish
 * "does not exist" from "not allowed".
 */
export interface RoomGrant {
  /** Owning organization (null for personal `user:` rooms). */
  orgId: string | null;
  org: OrgContext | null;
  /** May send typing indicators (post in the channel / comment on the issue or document). */
  canType: boolean;
  /** Document rooms: may apply collaborative edits. */
  canEdit: boolean;
}

/** Room kinds that accept typing indicators. */
export const TYPING_ROOM_KINDS: ReadonlySet<RoomKind> = new Set(['channel', 'issue', 'doc']);

/** Per-pass cache of org contexts (null = not a member), so revalidation loads each org once. */
export type OrgContextCache = Map<string, OrgContext | null>;

async function owningOrgId(db: Executor, kind: RoomKind, id: string): Promise<string | null> {
  const pick = async (rows: Promise<Array<{ orgId: string }>>): Promise<string | null> =>
    (await rows)[0]?.orgId ?? null;
  switch (kind) {
    case 'org':
      return id;
    case 'user':
      return null;
    case 'team':
      return pick(
        db
          .select({ orgId: schema.teams.organizationId })
          .from(schema.teams)
          .where(eq(schema.teams.id, id))
          .limit(1),
      );
    case 'project':
      return pick(
        db
          .select({ orgId: schema.projects.organizationId })
          .from(schema.projects)
          .where(eq(schema.projects.id, id))
          .limit(1),
      );
    case 'issue':
      return pick(
        db
          .select({ orgId: schema.issues.organizationId })
          .from(schema.issues)
          .where(eq(schema.issues.id, id))
          .limit(1),
      );
    case 'channel':
      return pick(
        db
          .select({ orgId: schema.channels.organizationId })
          .from(schema.channels)
          .where(eq(schema.channels.id, id))
          .limit(1),
      );
    case 'doc':
      return pick(
        db
          .select({ orgId: schema.documents.organizationId })
          .from(schema.documents)
          .where(eq(schema.documents.id, id))
          .limit(1),
      );
    case 'space':
      return pick(
        db
          .select({ orgId: schema.spaces.organizationId })
          .from(schema.spaces)
          .where(eq(schema.spaces.id, id))
          .limit(1),
      );
  }
}

/** The caller's org context, or null when they are not a member (or the org is deleted). */
export async function orgContextFor(
  db: Executor,
  principal: Principal,
  orgId: string,
  cache?: OrgContextCache,
): Promise<OrgContext | null> {
  if (cache?.has(orgId)) return cache.get(orgId) ?? null;
  let org: OrgContext | null;
  try {
    org = await loadOrgContext({ db }, principal, orgId);
  } catch (err) {
    if (!(err instanceof AppError)) throw err;
    org = null;
  }
  cache?.set(orgId, org);
  return org;
}

const grant = (org: OrgContext, canType = false, canEdit = false): RoomGrant => ({
  orgId: org.id,
  org,
  canType,
  canEdit,
});

/**
 * Decide whether `principal` may subscribe to `room`. Returns null on any denial. Infrastructure
 * failures (database down) propagate so the caller can report a transient error instead of a
 * misleading "not found".
 */
export async function authorizeRoom(
  db: Executor,
  principal: Principal,
  room: Room,
  cache?: OrgContextCache,
): Promise<RoomGrant | null> {
  if (room.kind === 'user') {
    return room.id === principal.userId.toLowerCase()
      ? { orgId: null, org: null, canType: false, canEdit: false }
      : null;
  }
  const orgId = await owningOrgId(db, room.kind, room.id);
  if (!orgId) return null;
  const org = await orgContextFor(db, principal, orgId, cache);
  if (!org) return null;
  try {
    switch (room.kind) {
      case 'org':
        return allowed(org, 'read', { kind: 'organization' }) ? grant(org) : null;
      case 'team': {
        const { ctx } = await loadTeam(db, org, room.id);
        return allowed(org, 'read', { kind: 'team', team: ctx }) ? grant(org) : null;
      }
      case 'project': {
        const { resource } = await loadProject(db, org, room.id);
        return allowed(org, 'read', resource) ? grant(org) : null;
      }
      case 'issue': {
        const { resource } = await loadIssue(db, org, room.id);
        if (!allowed(org, 'read', resource)) return null;
        return grant(org, allowed(org, 'comment', resource));
      }
      case 'channel': {
        const { ctx } = await loadChannel(db, org, room.id);
        const resource = { kind: 'channel', channel: ctx } as const;
        if (!allowed(org, 'read', resource)) return null;
        return grant(org, allowed(org, 'comment', resource));
      }
      case 'doc': {
        const { resource } = await loadDocument(db, org, room.id);
        if (!allowed(org, 'read', resource)) return null;
        return grant(org, allowed(org, 'comment', resource), allowed(org, 'update', resource));
      }
      case 'space': {
        const { resource } = await loadSpace(db, org, room.id);
        return allowed(org, 'read', resource) ? grant(org) : null;
      }
    }
  } catch (err) {
    if (err instanceof AppError) return null; // loader 404s (deleted concurrently, other tenant)
    throw err;
  }
}
