/**
 * NEXUS central authorization policy.
 *
 * This module is the ONLY place where role / relationship rules are decided. It is a pure
 * function of (subject, action, resource context) so it can be exhaustively tested
 * (matrix tests, property tests, mutation tests) and reused by REST, GraphQL, WebSocket
 * subscriptions and the web client (to hide unavailable UI — never as a security control).
 *
 * The server is responsible for loading a *truthful* resource context (tenant-scoped DB
 * lookups) and for mapping denials to HTTP semantics:
 *   - `not_member` / `not_visible`  → 404 (do not reveal existence)
 *   - everything else               → 403
 */
import type {
  ApiKeyScope,
  AssignableOrgRole,
  ChannelType,
  OrgRole,
  TeamRole,
  Visibility,
} from '../domain/constants';

export type Action = 'read' | 'create' | 'update' | 'delete' | 'administer' | 'join' | 'comment';

export interface Subject {
  userId: string;
  /** Role in the organization that owns the resource; null when the user is not a member. */
  role: OrgRole | null;
  /** Present when authenticated with an API key. Undefined means an interactive session (no scope limits). */
  scopes?: readonly ApiKeyScope[];
}

export interface TeamCtx {
  visibility: Visibility;
  teamRole: TeamRole | null;
  archived?: boolean;
}

export interface SpaceCtx {
  visibility: Visibility;
  spaceRole: 'admin' | 'member' | null;
  archived?: boolean;
}

export interface ChannelCtx {
  channelType: ChannelType;
  isChannelMember: boolean;
  channelRole: 'admin' | 'member' | null;
  isCreator: boolean;
  archived?: boolean;
}

export type Resource =
  | { kind: 'organization' }
  | { kind: 'team'; team: TeamCtx }
  | { kind: 'teamCollection' }
  | {
      kind: 'project';
      teams: readonly TeamCtx[];
      isMember: boolean;
      isLead: boolean;
      isCreator: boolean;
    }
  | { kind: 'projectCollection' }
  | { kind: 'issue'; team: TeamCtx; isCreator: boolean; isAssignee: boolean }
  | {
      kind: 'comment';
      parentReadable: boolean;
      parentCommentable: boolean;
      isAuthor: boolean;
    }
  | { kind: 'space'; space: SpaceCtx; isCreator: boolean }
  | { kind: 'spaceCollection' }
  | { kind: 'document'; space: SpaceCtx; isCreator: boolean }
  | { kind: 'channel'; channel: ChannelCtx }
  | { kind: 'channelCollection'; channelType: ChannelType }
  | { kind: 'message'; channel: ChannelCtx; isAuthor: boolean }
  | { kind: 'member'; targetRole: OrgRole; isSelf: boolean; newRole?: OrgRole }
  | { kind: 'invitation'; inviteRole: AssignableOrgRole; allowMemberInvites: boolean }
  | { kind: 'apiKey'; isOwner: boolean }
  | { kind: 'webhook' }
  | { kind: 'integration' }
  /** Automation rule: org-wide (team null) or scoped to one team's issues. */
  | { kind: 'automation'; team: TeamCtx | null }
  | { kind: 'auditLog' }
  | { kind: 'dashboard'; isOwner: boolean; shared: boolean }
  | { kind: 'savedView'; isOwner: boolean; shared: boolean }
  /** Issue label: org-wide (team null) or team-scoped. */
  | { kind: 'label'; team: TeamCtx | null }
  /** Issue template of a team. */
  | { kind: 'issueTemplate'; team: TeamCtx; isCreator: boolean }
  /** Custom issue field definition: org-wide (team null) or team-scoped. */
  | { kind: 'customField'; team: TeamCtx | null };

export type ResourceKind = Resource['kind'];

export type DenyReason =
  | 'not_member'
  | 'not_visible'
  | 'insufficient_role'
  | 'not_owner'
  | 'archived'
  | 'scope'
  | 'invalid_target'
  | 'unsupported_action';

export type Decision = { allowed: true } | { allowed: false; reason: DenyReason };

const ALLOW: Decision = Object.freeze({ allowed: true });
const deny = (reason: DenyReason): Decision => ({ allowed: false, reason });

const isOwnerOrAdmin = (role: OrgRole | null): boolean => role === 'owner' || role === 'admin';
/** Full members — may create first-class resources (teams, projects, channels, spaces). */
const isContributorRole = (role: OrgRole | null): boolean =>
  role === 'owner' || role === 'admin' || role === 'member';

// ---------------------------------------------------------------------------------------
// Reusable visibility rules
// ---------------------------------------------------------------------------------------

export function canReadTeam(role: OrgRole | null, team: TeamCtx): boolean {
  if (role === null) return false;
  if (isOwnerOrAdmin(role)) return true;
  if (team.teamRole !== null) return true;
  if (role === 'guest') return false;
  return team.visibility === 'public';
}

/** Write access to content inside a team (issues, comments). Guests may contribute to teams they belong to. */
function canContributeToTeam(role: OrgRole | null, team: TeamCtx): boolean {
  if (!canReadTeam(role, team)) return false;
  if (team.archived) return false;
  return role !== 'viewer';
}

function canManageTeam(role: OrgRole | null, team: TeamCtx): boolean {
  if (isOwnerOrAdmin(role)) return true;
  return role === 'member' && team.teamRole === 'lead';
}

/** Org roles eligible for the team `lead` role (guests and viewers can only be plain members). */
export function canLeadTeam(role: OrgRole | null): boolean {
  return isContributorRole(role);
}

export function canReadSpace(role: OrgRole | null, space: SpaceCtx): boolean {
  if (role === null) return false;
  if (isOwnerOrAdmin(role)) return true;
  if (space.spaceRole !== null) return true;
  if (role === 'guest') return false;
  return space.visibility === 'public';
}

function canContributeToSpace(role: OrgRole | null, space: SpaceCtx): boolean {
  if (!canReadSpace(role, space)) return false;
  if (space.archived) return false;
  if (role === 'viewer') return false;
  if (role === 'guest') return space.spaceRole !== null;
  return true;
}

export function canReadChannel(role: OrgRole | null, channel: ChannelCtx): boolean {
  if (role === null) return false;
  switch (channel.channelType) {
    case 'dm':
    case 'group_dm':
    case 'private':
      return channel.isChannelMember;
    case 'public':
      return channel.isChannelMember || role !== 'guest';
  }
}

function canPostInChannel(role: OrgRole | null, channel: ChannelCtx): boolean {
  if (!canReadChannel(role, channel)) return false;
  if (channel.archived) return false;
  if (role === 'viewer') return false;
  return channel.isChannelMember;
}

export function canReadProject(
  role: OrgRole | null,
  project: { teams: readonly TeamCtx[]; isMember: boolean },
): boolean {
  if (role === null) return false;
  if (isOwnerOrAdmin(role)) return true;
  if (project.isMember) return true;
  if (project.teams.length === 0) return role === 'member' || role === 'viewer';
  return project.teams.some((t) => canReadTeam(role, t));
}

// ---------------------------------------------------------------------------------------
// Per-resource role policies
// ---------------------------------------------------------------------------------------

function organizationPolicy(role: OrgRole | null, action: Action): Decision {
  if (role === null) return deny('not_member');
  switch (action) {
    case 'read':
      return ALLOW;
    case 'update':
      return isOwnerOrAdmin(role) ? ALLOW : deny('insufficient_role');
    case 'delete':
    case 'administer':
      return role === 'owner' ? ALLOW : deny('insufficient_role');
    default:
      return deny('unsupported_action');
  }
}

function teamPolicy(role: OrgRole | null, action: Action, team: TeamCtx): Decision {
  if (role === null) return deny('not_member');
  if (!canReadTeam(role, team)) return deny('not_visible');
  switch (action) {
    case 'read':
      return ALLOW;
    case 'join':
      if (team.teamRole !== null) return deny('invalid_target');
      if (team.archived) return deny('archived');
      if (isOwnerOrAdmin(role)) return ALLOW;
      return team.visibility === 'public' && (role === 'member' || role === 'viewer')
        ? ALLOW
        : deny('insufficient_role');
    case 'update':
    case 'administer':
      // Archived teams are read-only: settings, members and workflow are frozen until unarchived.
      if (!canManageTeam(role, team)) return deny('insufficient_role');
      return team.archived ? deny('archived') : ALLOW;
    case 'delete': // archive / unarchive
      return canManageTeam(role, team) ? ALLOW : deny('insufficient_role');
    default:
      return deny('unsupported_action');
  }
}

function collectionCreatePolicy(role: OrgRole | null, action: Action): Decision {
  if (role === null) return deny('not_member');
  if (action !== 'create') return deny('unsupported_action');
  return isContributorRole(role) ? ALLOW : deny('insufficient_role');
}

function projectPolicy(
  role: OrgRole | null,
  action: Action,
  p: Extract<Resource, { kind: 'project' }>,
): Decision {
  if (role === null) return deny('not_member');
  if (!canReadProject(role, p)) return deny('not_visible');
  switch (action) {
    case 'read':
      return ALLOW;
    case 'update':
      return isContributorRole(role) ? ALLOW : deny('insufficient_role');
    case 'comment':
      if (isContributorRole(role)) return ALLOW;
      return role === 'guest' && p.isMember ? ALLOW : deny('insufficient_role');
    case 'delete':
    case 'administer':
      if (isOwnerOrAdmin(role)) return ALLOW;
      return role === 'member' && (p.isLead || p.isCreator) ? ALLOW : deny('insufficient_role');
    default:
      return deny('unsupported_action');
  }
}

function issuePolicy(
  role: OrgRole | null,
  action: Action,
  i: Extract<Resource, { kind: 'issue' }>,
): Decision {
  if (role === null) return deny('not_member');
  if (!canReadTeam(role, i.team)) return deny('not_visible');
  switch (action) {
    case 'read':
      return ALLOW;
    case 'create':
    case 'update':
    case 'comment':
      if (i.team.archived) return deny('archived');
      return canContributeToTeam(role, i.team) ? ALLOW : deny('insufficient_role');
    case 'delete':
      if (isOwnerOrAdmin(role)) return ALLOW;
      if (role === 'viewer') return deny('insufficient_role');
      // An archived team is read-only: only administrators may still remove its issues
      // (moderation, e.g. leaked data); everyone else unarchives first.
      if (i.team.archived) return deny('archived');
      if (role === 'member' && i.team.teamRole === 'lead') return ALLOW;
      return i.isCreator ? ALLOW : deny('insufficient_role');
    default:
      return deny('unsupported_action');
  }
}

function commentPolicy(
  role: OrgRole | null,
  action: Action,
  c: Extract<Resource, { kind: 'comment' }>,
): Decision {
  if (role === null) return deny('not_member');
  if (!c.parentReadable) return deny('not_visible');
  switch (action) {
    case 'read':
      return ALLOW;
    case 'create':
      return c.parentCommentable ? ALLOW : deny('insufficient_role');
    case 'update':
      if (!c.isAuthor) return deny('not_owner');
      return c.parentCommentable ? ALLOW : deny('insufficient_role');
    case 'delete':
      if (c.isAuthor && role !== 'viewer') return ALLOW;
      return isOwnerOrAdmin(role) ? ALLOW : deny('not_owner');
    default:
      return deny('unsupported_action');
  }
}

function spacePolicy(
  role: OrgRole | null,
  action: Action,
  s: Extract<Resource, { kind: 'space' }>,
): Decision {
  if (role === null) return deny('not_member');
  if (!canReadSpace(role, s.space)) return deny('not_visible');
  switch (action) {
    case 'read':
      return ALLOW;
    case 'join':
      if (s.space.spaceRole !== null) return deny('invalid_target');
      return s.space.visibility === 'public' && role !== 'guest'
        ? ALLOW
        : deny('insufficient_role');
    case 'update':
    case 'administer':
    case 'delete':
      if (isOwnerOrAdmin(role)) return ALLOW;
      return role === 'member' && s.space.spaceRole === 'admin' ? ALLOW : deny('insufficient_role');
    default:
      return deny('unsupported_action');
  }
}

function documentPolicy(
  role: OrgRole | null,
  action: Action,
  d: Extract<Resource, { kind: 'document' }>,
): Decision {
  if (role === null) return deny('not_member');
  if (!canReadSpace(role, d.space)) return deny('not_visible');
  switch (action) {
    case 'read':
      return ALLOW;
    case 'create':
    case 'update':
    case 'comment':
      if (d.space.archived) return deny('archived');
      return canContributeToSpace(role, d.space) ? ALLOW : deny('insufficient_role');
    case 'delete':
      if (isOwnerOrAdmin(role)) return ALLOW;
      // Same rule as issues: pages of an archived space are read-only except for administrators.
      if (d.space.archived) return deny('archived');
      if (!canContributeToSpace(role, d.space)) return deny('insufficient_role');
      if (d.space.spaceRole === 'admin') return ALLOW;
      return d.isCreator ? ALLOW : deny('not_owner');
    default:
      return deny('unsupported_action');
  }
}

function channelPolicy(role: OrgRole | null, action: Action, ch: ChannelCtx): Decision {
  if (role === null) return deny('not_member');
  if (!canReadChannel(role, ch)) return deny('not_visible');
  const isDirect = ch.channelType === 'dm' || ch.channelType === 'group_dm';
  switch (action) {
    case 'read':
      return ALLOW;
    case 'comment':
      return canPostInChannel(role, ch) ? ALLOW : deny('insufficient_role');
    case 'join':
      if (ch.isChannelMember) return deny('invalid_target');
      if (ch.archived) return deny('archived');
      return ch.channelType === 'public' && role !== 'guest' ? ALLOW : deny('insufficient_role');
    case 'update':
    case 'administer':
      if (isDirect) {
        // Group DMs can be renamed / extended by participants; 1:1 DMs are immutable.
        return ch.channelType === 'group_dm' && ch.isChannelMember && role !== 'viewer'
          ? ALLOW
          : deny('insufficient_role');
      }
      if (ch.channelRole === 'admin' && role !== 'viewer' && role !== 'guest') return ALLOW;
      if (isOwnerOrAdmin(role)) return ALLOW;
      return ch.isCreator && role === 'member' ? ALLOW : deny('insufficient_role');
    case 'delete':
      if (isDirect) return deny('unsupported_action');
      if (isOwnerOrAdmin(role)) return ALLOW;
      return ch.channelRole === 'admin' && role === 'member' ? ALLOW : deny('insufficient_role');
    default:
      return deny('unsupported_action');
  }
}

function channelCollectionPolicy(
  role: OrgRole | null,
  action: Action,
  channelType: ChannelType,
): Decision {
  if (role === null) return deny('not_member');
  if (action !== 'create') return deny('unsupported_action');
  if (channelType === 'dm' || channelType === 'group_dm') {
    return role === 'viewer' ? deny('insufficient_role') : ALLOW;
  }
  return isContributorRole(role) ? ALLOW : deny('insufficient_role');
}

function messagePolicy(
  role: OrgRole | null,
  action: Action,
  m: Extract<Resource, { kind: 'message' }>,
): Decision {
  if (role === null) return deny('not_member');
  if (!canReadChannel(role, m.channel)) return deny('not_visible');
  switch (action) {
    case 'read':
      return ALLOW;
    case 'create':
      return canPostInChannel(role, m.channel) ? ALLOW : deny('insufficient_role');
    case 'comment': // react / reply in thread
      return canPostInChannel(role, m.channel) ? ALLOW : deny('insufficient_role');
    case 'update':
      if (!m.isAuthor) return deny('not_owner');
      return canPostInChannel(role, m.channel) ? ALLOW : deny('insufficient_role');
    case 'administer': // pin / unpin
      return canPostInChannel(role, m.channel) ? ALLOW : deny('insufficient_role');
    case 'delete':
      if (m.isAuthor && role !== 'viewer') return ALLOW;
      if (isOwnerOrAdmin(role)) return ALLOW;
      return m.channel.channelRole === 'admin' && role === 'member' ? ALLOW : deny('not_owner');
    default:
      return deny('unsupported_action');
  }
}

const ROLE_RANK: Record<OrgRole, number> = { owner: 4, admin: 3, member: 2, guest: 1, viewer: 1 };

function memberPolicy(
  role: OrgRole | null,
  action: Action,
  m: Extract<Resource, { kind: 'member' }>,
): Decision {
  if (role === null) return deny('not_member');
  switch (action) {
    case 'read':
      return ALLOW;
    case 'update': {
      // Privilege first, so callers without rights always see 403 regardless of the target.
      if (!isOwnerOrAdmin(role)) return deny('insufficient_role');
      if (m.newRole === 'owner' || m.isSelf) return deny('invalid_target');
      if (m.targetRole === 'owner') return deny('insufficient_role'); // ownership changes only via transfer
      if (role === 'owner') return ALLOW;
      return m.targetRole === 'admin' ? deny('insufficient_role') : ALLOW;
    }
    case 'delete': {
      if (m.isSelf) return role === 'owner' ? deny('invalid_target') : ALLOW; // leaving
      if (!isOwnerOrAdmin(role)) return deny('insufficient_role');
      if (m.targetRole === 'owner') return deny('insufficient_role');
      if (role === 'owner') return ALLOW;
      return ROLE_RANK[m.targetRole] < ROLE_RANK.admin ? ALLOW : deny('insufficient_role');
    }
    case 'administer': // receive ownership transfer
      if (role !== 'owner') return deny('insufficient_role');
      if (m.isSelf) return deny('invalid_target');
      return m.targetRole === 'admin' || m.targetRole === 'member' ? ALLOW : deny('invalid_target');
    default:
      return deny('unsupported_action');
  }
}

function invitationPolicy(
  role: OrgRole | null,
  action: Action,
  inv: Extract<Resource, { kind: 'invitation' }>,
): Decision {
  if (role === null) return deny('not_member');
  switch (action) {
    case 'read':
      return isContributorRole(role) ? ALLOW : deny('insufficient_role');
    case 'create':
    case 'update': // resend
    case 'delete': // cancel
      if (isOwnerOrAdmin(role)) return ALLOW;
      if (role === 'member' && inv.allowMemberInvites && inv.inviteRole !== 'admin') return ALLOW;
      return deny('insufficient_role');
    default:
      return deny('unsupported_action');
  }
}

function apiKeyPolicy(role: OrgRole | null, action: Action, isOwner: boolean): Decision {
  if (role === null) return deny('not_member');
  switch (action) {
    case 'create':
      return isContributorRole(role) ? ALLOW : deny('insufficient_role');
    case 'read':
    case 'delete':
      return isOwner || isOwnerOrAdmin(role) ? ALLOW : deny('not_owner');
    case 'update':
      return isOwner ? ALLOW : deny('not_owner');
    default:
      return deny('unsupported_action');
  }
}

function adminOnlyPolicy(role: OrgRole | null, action: Action): Decision {
  if (role === null) return deny('not_member');
  if (!['read', 'create', 'update', 'delete'].includes(action)) return deny('unsupported_action');
  return isOwnerOrAdmin(role) ? ALLOW : deny('insufficient_role');
}

/**
 * Automations: readable by full members (team-scoped rules follow the team's visibility);
 * org-wide rules are managed by owners/admins, team-scoped rules also by the team's leads.
 * Rules of an archived team are frozen (they can still be deleted).
 */
function automationPolicy(
  role: OrgRole | null,
  action: Action,
  a: Extract<Resource, { kind: 'automation' }>,
): Decision {
  if (role === null) return deny('not_member');
  if (a.team && !canReadTeam(role, a.team)) return deny('not_visible');
  switch (action) {
    case 'read':
      return isContributorRole(role) ? ALLOW : deny('insufficient_role');
    case 'create':
    case 'update':
    case 'delete': {
      const manager = a.team ? canManageTeam(role, a.team) : isOwnerOrAdmin(role);
      if (!manager) return deny('insufficient_role');
      return a.team?.archived && action !== 'delete' ? deny('archived') : ALLOW;
    }
    default:
      return deny('unsupported_action');
  }
}

function auditLogPolicy(role: OrgRole | null, action: Action): Decision {
  if (role === null) return deny('not_member');
  if (action !== 'read') return deny('unsupported_action');
  return isOwnerOrAdmin(role) ? ALLOW : deny('insufficient_role');
}

function ownedSharablePolicy(
  role: OrgRole | null,
  action: Action,
  r: { isOwner: boolean; shared: boolean },
): Decision {
  if (role === null) return deny('not_member');
  switch (action) {
    case 'read':
      if (r.isOwner) return ALLOW;
      return r.shared && role !== 'guest' ? ALLOW : deny('not_visible');
    case 'create':
      return role === 'guest' ? deny('insufficient_role') : ALLOW;
    case 'update':
    case 'delete':
      if (r.isOwner) return ALLOW;
      if (!r.shared) return deny('not_visible');
      return isOwnerOrAdmin(role) ? ALLOW : deny('not_owner');
    default:
      return deny('unsupported_action');
  }
}

/**
 * Team configuration objects (labels, custom fields): org-wide ones are readable by every
 * member and managed by owners/admins; team-scoped ones follow the team's visibility and are
 * managed by the team's managers. Archived teams are read-only.
 */
function teamConfigPolicy(
  role: OrgRole | null,
  action: Action,
  team: TeamCtx | null,
  contributorsMayCreate: boolean,
): Decision {
  if (role === null) return deny('not_member');
  if (team && !canReadTeam(role, team)) return deny('not_visible');
  const manager = team ? canManageTeam(role, team) : isOwnerOrAdmin(role);
  switch (action) {
    case 'read':
      return ALLOW;
    case 'create':
      if (!(contributorsMayCreate ? isContributorRole(role) : manager))
        return deny('insufficient_role');
      return team?.archived ? deny('archived') : ALLOW;
    case 'update':
    case 'delete':
      if (!manager) return deny('insufficient_role');
      return team?.archived ? deny('archived') : ALLOW;
    default:
      return deny('unsupported_action');
  }
}

function issueTemplatePolicy(
  role: OrgRole | null,
  action: Action,
  t: Extract<Resource, { kind: 'issueTemplate' }>,
): Decision {
  if (role === null) return deny('not_member');
  if (!canReadTeam(role, t.team)) return deny('not_visible');
  switch (action) {
    case 'read':
      return ALLOW;
    case 'create':
      if (!isContributorRole(role)) return deny('insufficient_role');
      return t.team.archived ? deny('archived') : ALLOW;
    case 'update':
    case 'delete':
      if (!canManageTeam(role, t.team) && !(t.isCreator && isContributorRole(role)))
        return deny('insufficient_role');
      return t.team.archived ? deny('archived') : ALLOW;
    default:
      return deny('unsupported_action');
  }
}

/** Pure role/relationship decision, ignoring API key scopes. */
export function decideRole(
  subjectRole: OrgRole | null,
  action: Action,
  resource: Resource,
): Decision {
  const role = subjectRole;
  switch (resource.kind) {
    case 'organization':
      return organizationPolicy(role, action);
    case 'team':
      return teamPolicy(role, action, resource.team);
    case 'teamCollection':
    case 'projectCollection':
    case 'spaceCollection':
      return collectionCreatePolicy(role, action);
    case 'project':
      return projectPolicy(role, action, resource);
    case 'issue':
      return issuePolicy(role, action, resource);
    case 'comment':
      return commentPolicy(role, action, resource);
    case 'space':
      return spacePolicy(role, action, resource);
    case 'document':
      return documentPolicy(role, action, resource);
    case 'channel':
      return channelPolicy(role, action, resource.channel);
    case 'channelCollection':
      return channelCollectionPolicy(role, action, resource.channelType);
    case 'message':
      return messagePolicy(role, action, resource);
    case 'member':
      return memberPolicy(role, action, resource);
    case 'invitation':
      return invitationPolicy(role, action, resource);
    case 'apiKey':
      return apiKeyPolicy(role, action, resource.isOwner);
    case 'webhook':
    case 'integration':
      return adminOnlyPolicy(role, action);
    case 'automation':
      return automationPolicy(role, action, resource);
    case 'auditLog':
      return auditLogPolicy(role, action);
    case 'dashboard':
    case 'savedView':
      return ownedSharablePolicy(role, action, resource);
    case 'label':
      return teamConfigPolicy(role, action, resource.team, true);
    case 'customField':
      return teamConfigPolicy(role, action, resource.team, false);
    case 'issueTemplate':
      return issueTemplatePolicy(role, action, resource);
  }
}

// ---------------------------------------------------------------------------------------
// API key scopes
// ---------------------------------------------------------------------------------------

const WRITE_SCOPE_BY_KIND: Record<ResourceKind, ApiKeyScope> = {
  organization: 'admin',
  team: 'teams:write',
  teamCollection: 'teams:write',
  project: 'projects:write',
  projectCollection: 'projects:write',
  issue: 'issues:write',
  comment: 'issues:write',
  space: 'documents:write',
  spaceCollection: 'documents:write',
  document: 'documents:write',
  channel: 'chat:write',
  channelCollection: 'chat:write',
  message: 'chat:write',
  member: 'admin',
  invitation: 'admin',
  apiKey: 'admin',
  webhook: 'admin',
  integration: 'admin',
  automation: 'admin',
  auditLog: 'admin',
  dashboard: 'projects:write',
  savedView: 'issues:write',
  label: 'teams:write',
  issueTemplate: 'teams:write',
  customField: 'teams:write',
};

/** Resource kinds whose *read* access is itself privileged and needs the admin scope. */
const ADMIN_READ_KINDS: ReadonlySet<ResourceKind> = new Set([
  'apiKey',
  'webhook',
  'integration',
  'auditLog',
  'invitation',
]);

export function requiredScope(action: Action, kind: ResourceKind): ApiKeyScope {
  if (action === 'read') return ADMIN_READ_KINDS.has(kind) ? 'admin' : 'read';
  return WRITE_SCOPE_BY_KIND[kind];
}

export function scopeAllows(scopes: readonly ApiKeyScope[], needed: ApiKeyScope): boolean {
  if (scopes.includes('admin')) return true;
  if (needed === 'read') return scopes.length > 0; // every write scope implies read
  return scopes.includes(needed);
}

/**
 * The single authorization entry point.
 * API-key subjects must satisfy BOTH the role policy of the key's creator and the key's scopes.
 */
export function can(subject: Subject, action: Action, resource: Resource): Decision {
  const decision = decideRole(subject.role, action, resource);
  if (!decision.allowed) return decision;
  if (subject.scopes !== undefined) {
    const needed = requiredScope(action, resource.kind);
    if (!scopeAllows(subject.scopes, needed)) return deny('scope');
  }
  return ALLOW;
}

/** True when a denial should be surfaced as 404 instead of 403 to avoid leaking existence. */
export function isConcealedDenial(reason: DenyReason): boolean {
  return reason === 'not_member' || reason === 'not_visible';
}
