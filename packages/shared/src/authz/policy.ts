import { ASSIGNABLE_ROLES, ROLE_RANK, type ApiKeyScope, type OrgRole } from '../constants.js';
import {
  allow,
  deny,
  type Action,
  type ChannelAttrs,
  type CommentParent,
  type Decision,
  type Principal,
  type ProjectAttrs,
  type ResourceRef,
  type SpaceAttrs,
  type TeamAttrs,
} from './types.js';

/*
 * Centralized authorization policy.
 *
 * Every permission decision in NEXUS flows through `authorize()`. Route handlers,
 * GraphQL resolvers, WebSocket subscriptions and background jobs never compare roles
 * themselves; they describe the resource (`ResourceRef`) and ask.
 *
 * The function is pure and isomorphic: the server enforces it, the web client uses
 * the same rules to hide controls the user cannot use (never as a security boundary).
 *
 * Read denials are reported as `hidden` by the server guard (HTTP 404), so a caller
 * cannot probe for the existence of resources they cannot see.
 */

// ---------------------------------------------------------------------------
// Role predicates
// ---------------------------------------------------------------------------

export const isOrgAdmin = (p: Principal): boolean => p.role === 'OWNER' || p.role === 'ADMIN';
/** Full members: may create top-level resources (teams, projects, spaces, channels). */
export const isFullMember = (p: Principal): boolean => isOrgAdmin(p) || p.role === 'MEMBER';
/** Anyone who may write content at all. Guests are further limited by visibility. */
export const canWriteAnything = (p: Principal): boolean => p.role !== 'VIEWER';

const teamRoleOf = (p: Principal, teamId: string) => p.teams.get(teamId) ?? null;

// ---------------------------------------------------------------------------
// Visibility helpers (exported for query-level filtering on the server)
// ---------------------------------------------------------------------------

export function canReadTeam(p: Principal, team: Pick<TeamAttrs, 'id' | 'visibility'>): boolean {
  if (p.teams.has(team.id)) return true;
  if (isOrgAdmin(p)) return true;
  if (p.role === 'GUEST') return false;
  return team.visibility === 'PUBLIC';
}

export function canReadProject(p: Principal, project: ProjectAttrs): boolean {
  if (isOrgAdmin(p)) return true;
  if (project.leadId === p.userId || project.memberIds.includes(p.userId)) return true;
  if (project.teams.length === 0) return p.role !== 'GUEST';
  return project.teams.some((t) => canReadTeam(p, t));
}

export function canReadSpace(p: Principal, space: SpaceAttrs): boolean {
  if (space.principalRole !== null) return true;
  if (isOrgAdmin(p)) return true;
  if (p.role === 'GUEST') return false;
  return space.visibility === 'PUBLIC';
}

export function canReadChannel(p: Principal, channel: ChannelAttrs): boolean {
  if (channel.principalIsMember) return true;
  if (channel.type === 'PUBLIC') return p.role !== 'GUEST';
  // Private channels and DMs are member-only, including for org admins.
  return false;
}

function canReadCommentParent(p: Principal, parent: CommentParent): boolean {
  switch (parent.kind) {
    case 'issue':
      return canReadTeam(p, parent.team);
    case 'document':
      return canReadSpace(p, parent.space);
    case 'projectUpdate':
      return canReadProject(p, parent.project);
  }
}

function canWriteInSpace(p: Principal, space: SpaceAttrs): boolean {
  if (!canReadSpace(p, space) || !canWriteAnything(p)) return false;
  if (space.principalRole === 'VIEWER') return false;
  if (p.role === 'GUEST')
    return space.principalRole === 'ADMIN' || space.principalRole === 'EDITOR';
  return true;
}

function canContributeToProject(p: Principal, project: ProjectAttrs): boolean {
  if (!canReadProject(p, project) || !canWriteAnything(p)) return false;
  if (p.role === 'GUEST')
    return project.leadId === p.userId || project.memberIds.includes(p.userId);
  return true;
}

function canCommentOn(p: Principal, parent: CommentParent): boolean {
  if (!canWriteAnything(p)) return false;
  switch (parent.kind) {
    case 'issue':
      return canReadTeam(p, parent.team) && !parent.team.archived;
    case 'document':
      return canReadSpace(p, parent.space) && parent.space.principalRole !== 'VIEWER';
    case 'projectUpdate':
      return canReadProject(p, parent.project);
  }
}

// ---------------------------------------------------------------------------
// Per-resource policies
// ---------------------------------------------------------------------------

function organizationPolicy(p: Principal, action: Action): Decision {
  switch (action) {
    case 'read':
      return allow('org.member');
    case 'update':
      return isOrgAdmin(p) ? allow('org.admin') : deny('org.requires_admin');
    case 'delete':
    case 'administer':
      return p.role === 'OWNER' ? allow('org.owner') : deny('org.requires_owner');
    default:
      return deny('org.unsupported_action');
  }
}

function canGrantRole(p: Principal, role: OrgRole): boolean {
  if (!(ASSIGNABLE_ROLES as readonly string[]).includes(role)) return false; // OWNER is transferred
  if (p.role === 'OWNER') return true;
  if (p.role === 'ADMIN') return true; // up to and including ADMIN
  if (p.role === 'MEMBER') return ROLE_RANK[role] <= ROLE_RANK.MEMBER;
  return false;
}

function memberPolicy(
  p: Principal,
  action: Action,
  ref: Extract<ResourceRef, { kind: 'member' }>,
): Decision {
  const target = ref.target;
  switch (action) {
    case 'read':
      return allow('member.directory');
    case 'create': {
      const may = isOrgAdmin(p) || (p.role === 'MEMBER' && p.orgSettings.membersCanInvite);
      if (!may) return deny('member.invite_not_permitted');
      if (ref.grantRole && !canGrantRole(p, ref.grantRole)) return deny('member.cannot_grant_role');
      return allow('member.invite');
    }
    case 'update': {
      if (!isOrgAdmin(p)) return deny('member.requires_admin');
      if (target?.role === 'OWNER') return deny('member.cannot_modify_owner');
      if (ref.grantRole && !canGrantRole(p, ref.grantRole)) return deny('member.cannot_grant_role');
      return allow('member.role_change');
    }
    case 'delete': {
      if (target && target.userId === p.userId) {
        return p.role === 'OWNER' ? deny('member.owner_must_transfer') : allow('member.leave');
      }
      if (!isOrgAdmin(p)) return deny('member.requires_admin');
      if (target?.role === 'OWNER') return deny('member.cannot_remove_owner');
      return allow('member.remove');
    }
    case 'administer': {
      // Ownership transfer: only the owner, only to an existing admin or member.
      if (p.role !== 'OWNER') return deny('member.requires_owner');
      if (target && target.userId === p.userId) return deny('member.transfer_to_self');
      if (target && target.role !== 'ADMIN' && target.role !== 'MEMBER') {
        return deny('member.transfer_target_role');
      }
      return allow('member.transfer_ownership');
    }
    default:
      return deny('member.unsupported_action');
  }
}

function invitationPolicy(
  p: Principal,
  action: Action,
  ref: Extract<ResourceRef, { kind: 'invitation' }>,
): Decision {
  const mayInvite = isOrgAdmin(p) || (p.role === 'MEMBER' && p.orgSettings.membersCanInvite);
  switch (action) {
    case 'read':
      return isFullMember(p) ? allow('invitation.read') : deny('invitation.requires_member');
    case 'create':
      if (!mayInvite) return deny('invitation.not_permitted');
      if (ref.role && !canGrantRole(p, ref.role)) return deny('invitation.cannot_grant_role');
      return allow('invitation.create');
    case 'update':
    case 'delete':
      if (isOrgAdmin(p)) return allow('invitation.admin');
      if (mayInvite && ref.invitedById === p.userId) return allow('invitation.own');
      return deny('invitation.not_permitted');
    default:
      return deny('invitation.unsupported_action');
  }
}

function teamPolicy(p: Principal, action: Action, team: TeamAttrs | undefined): Decision {
  if (action === 'create') {
    // `create` is a collection-level question; an item here is a caller bug — fail closed.
    if (team) return deny('team.create_with_item');
    return isFullMember(p) ? allow('team.create') : deny('team.requires_member');
  }
  if (!team) return deny('team.missing_resource');
  if (!canReadTeam(p, team)) return deny('team.hidden');
  const teamRole = teamRoleOf(p, team.id);
  switch (action) {
    case 'read':
      return allow('team.read');
    case 'update':
    case 'administer':
      if (isOrgAdmin(p)) return allow('team.org_admin');
      if (teamRole === 'LEAD' && canWriteAnything(p)) return allow('team.lead');
      return deny('team.requires_lead');
    case 'delete':
      return isOrgAdmin(p) ? allow('team.org_admin') : deny('team.requires_admin');
    case 'join':
      if (team.visibility !== 'PUBLIC') return deny('team.private');
      if (team.archived) return deny('team.archived');
      if (!isFullMember(p)) return deny('team.requires_member');
      return allow('team.join');
    default:
      return deny('team.unsupported_action');
  }
}

function projectPolicy(p: Principal, action: Action, project: ProjectAttrs | undefined): Decision {
  if (action === 'create') {
    if (project) return deny('project.create_with_item');
    return isFullMember(p) ? allow('project.create') : deny('project.requires_member');
  }
  if (!project) return deny('project.missing_resource');
  if (!canReadProject(p, project)) return deny('project.hidden');
  switch (action) {
    case 'read':
      return allow('project.read');
    case 'update':
      return canContributeToProject(p, project)
        ? allow('project.contributor')
        : deny('project.read_only');
    case 'delete':
      if (isOrgAdmin(p)) return allow('project.org_admin');
      if (!canWriteAnything(p) || p.role === 'GUEST') return deny('project.read_only');
      if (project.leadId === p.userId) return allow('project.lead');
      if (project.createdById === p.userId) return allow('project.creator');
      return deny('project.requires_lead');
    case 'administer':
      if (isOrgAdmin(p)) return allow('project.org_admin');
      if (project.leadId === p.userId && canWriteAnything(p) && p.role !== 'GUEST') {
        return allow('project.lead');
      }
      return deny('project.requires_lead');
    default:
      return deny('project.unsupported_action');
  }
}

function issuePolicy(
  p: Principal,
  action: Action,
  ref: Extract<ResourceRef, { kind: 'issue' }>,
): Decision {
  const { team } = ref;
  if (!canReadTeam(p, team)) return deny('issue.hidden');
  switch (action) {
    case 'read':
      return allow('issue.read');
    case 'create':
    case 'update':
      if (!canWriteAnything(p)) return deny('issue.read_only');
      if (team.archived) return deny('issue.team_archived');
      return allow('issue.write');
    case 'delete': {
      if (!canWriteAnything(p)) return deny('issue.read_only');
      if (isOrgAdmin(p)) return allow('issue.org_admin');
      if (teamRoleOf(p, team.id) === 'LEAD') return allow('issue.team_lead');
      if (ref.issue && ref.issue.creatorId === p.userId) return allow('issue.creator');
      return deny('issue.requires_lead_or_creator');
    }
    default:
      return deny('issue.unsupported_action');
  }
}

function commentPolicy(
  p: Principal,
  action: Action,
  ref: Extract<ResourceRef, { kind: 'comment' }>,
): Decision {
  if (!canReadCommentParent(p, ref.parent)) return deny('comment.hidden');
  const isAuthor = ref.comment !== undefined && ref.comment.authorId === p.userId;
  switch (action) {
    case 'read':
      return allow('comment.read');
    case 'create':
      return canCommentOn(p, ref.parent) ? allow('comment.create') : deny('comment.read_only');
    case 'update':
      if (!canWriteAnything(p)) return deny('comment.read_only');
      return isAuthor ? allow('comment.author') : deny('comment.requires_author');
    case 'delete': {
      if (isAuthor && canWriteAnything(p)) return allow('comment.author');
      if (isOrgAdmin(p)) return allow('comment.moderator');
      if (!canWriteAnything(p)) return deny('comment.read_only');
      if (ref.parent.kind === 'issue' && teamRoleOf(p, ref.parent.team.id) === 'LEAD') {
        return allow('comment.team_lead');
      }
      if (ref.parent.kind === 'document' && ref.parent.space.principalRole === 'ADMIN') {
        return allow('comment.space_admin');
      }
      return deny('comment.requires_author');
    }
    default:
      return deny('comment.unsupported_action');
  }
}

function spacePolicy(p: Principal, action: Action, space: SpaceAttrs | undefined): Decision {
  if (action === 'create') {
    if (space) return deny('space.create_with_item');
    return isFullMember(p) ? allow('space.create') : deny('space.requires_member');
  }
  if (!space) return deny('space.missing_resource');
  if (!canReadSpace(p, space)) return deny('space.hidden');
  switch (action) {
    case 'read':
      return allow('space.read');
    case 'update':
    case 'administer':
      if (isOrgAdmin(p)) return allow('space.org_admin');
      if (!canWriteAnything(p)) return deny('space.read_only');
      if (space.principalRole === 'ADMIN') return allow('space.admin');
      if (space.createdById === p.userId && p.role !== 'GUEST') return allow('space.creator');
      return deny('space.requires_admin');
    case 'delete':
      if (isOrgAdmin(p)) return allow('space.org_admin');
      if (space.createdById === p.userId && p.role === 'MEMBER') return allow('space.creator');
      return deny('space.requires_admin');
    default:
      return deny('space.unsupported_action');
  }
}

function documentPolicy(
  p: Principal,
  action: Action,
  ref: Extract<ResourceRef, { kind: 'document' }>,
): Decision {
  const { space } = ref;
  if (!canReadSpace(p, space)) return deny('document.hidden');
  switch (action) {
    case 'read':
      return allow('document.read');
    case 'create':
    case 'update':
      return canWriteInSpace(p, space) ? allow('document.write') : deny('document.read_only');
    case 'delete':
      if (!canWriteInSpace(p, space)) return deny('document.read_only');
      if (isOrgAdmin(p)) return allow('document.org_admin');
      if (space.principalRole === 'ADMIN') return allow('document.space_admin');
      if (ref.document && ref.document.createdById === p.userId) return allow('document.creator');
      return deny('document.requires_creator');
    default:
      return deny('document.unsupported_action');
  }
}

function channelPolicy(
  p: Principal,
  action: Action,
  ref: Extract<ResourceRef, { kind: 'channel' }>,
): Decision {
  if (action === 'create') {
    if (ref.channel) return deny('channel.create_with_item');
    const type = ref.channelType ?? 'PUBLIC';
    if (type === 'DM' || type === 'GROUP_DM') {
      return canWriteAnything(p) ? allow('channel.create_dm') : deny('channel.read_only');
    }
    return isFullMember(p) ? allow('channel.create') : deny('channel.requires_member');
  }
  const channel = ref.channel;
  if (!channel) return deny('channel.missing_resource');
  if (!canReadChannel(p, channel)) return deny('channel.hidden');
  const isDirect = channel.type === 'DM' || channel.type === 'GROUP_DM';
  switch (action) {
    case 'read':
      return allow('channel.read');
    case 'join':
      if (channel.type !== 'PUBLIC') return deny('channel.not_public');
      if (channel.archived) return deny('channel.archived');
      return allow('channel.join');
    case 'update':
      if (isDirect) return deny('channel.direct_immutable');
      if (!canWriteAnything(p) || channel.archived) return deny('channel.read_only');
      if (isOrgAdmin(p)) return allow('channel.org_admin');
      return channel.principalIsMember ? allow('channel.member') : deny('channel.requires_member');
    case 'administer':
    case 'delete':
      if (isDirect) return deny('channel.direct_immutable');
      if (isOrgAdmin(p)) return allow('channel.org_admin');
      if (channel.principalChannelRole === 'OWNER' && canWriteAnything(p))
        return allow('channel.owner');
      return deny('channel.requires_owner');
    default:
      return deny('channel.unsupported_action');
  }
}

function messagePolicy(
  p: Principal,
  action: Action,
  ref: Extract<ResourceRef, { kind: 'message' }>,
): Decision {
  const { channel } = ref;
  if (!canReadChannel(p, channel)) return deny('message.hidden');
  const isAuthor = ref.message !== undefined && ref.message.authorId === p.userId;
  switch (action) {
    case 'read':
      return allow('message.read');
    case 'create':
      if (!canWriteAnything(p)) return deny('message.read_only');
      if (channel.archived) return deny('message.channel_archived');
      // Public channels auto-join on first post; everything else requires membership.
      if (!channel.principalIsMember && channel.type !== 'PUBLIC')
        return deny('message.requires_member');
      return allow('message.create');
    case 'update':
      if (!canWriteAnything(p) || channel.archived) return deny('message.read_only');
      return isAuthor ? allow('message.author') : deny('message.requires_author');
    case 'delete':
      if (isAuthor && canWriteAnything(p)) return allow('message.author');
      if (channel.type === 'DM' || channel.type === 'GROUP_DM')
        return deny('message.requires_author');
      if (isOrgAdmin(p)) return allow('message.moderator');
      if (channel.principalChannelRole === 'OWNER' && canWriteAnything(p))
        return allow('message.channel_owner');
      return deny('message.requires_author');
    default:
      return deny('message.unsupported_action');
  }
}

function apiKeyPolicy(
  p: Principal,
  action: Action,
  ref: Extract<ResourceRef, { kind: 'apiKey' }>,
): Decision {
  // API keys can never manage API keys: prevents a leaked key from minting new ones.
  if (p.scopes) return deny('apiKey.not_via_api_key');
  const own = ref.apiKey !== undefined && ref.apiKey.userId === p.userId;
  // Other people's keys are invisible to non-admins.
  if (ref.apiKey && !own && !isOrgAdmin(p)) return deny('apiKey.hidden');
  switch (action) {
    case 'read':
      return allow(ref.apiKey ? 'apiKey.read' : 'apiKey.list');
    case 'create':
      return isFullMember(p) ? allow('apiKey.create') : deny('apiKey.requires_member');
    case 'update':
      return own && isFullMember(p) ? allow('apiKey.owner') : deny('apiKey.requires_owner');
    case 'delete':
      if (own) return allow('apiKey.owner');
      return isOrgAdmin(p) ? allow('apiKey.org_admin') : deny('apiKey.hidden');
    case 'administer':
      return isOrgAdmin(p) ? allow('apiKey.org_admin') : deny('apiKey.requires_admin');
    default:
      return deny('apiKey.unsupported_action');
  }
}

function adminOnly(
  prefix: string,
  p: Principal,
  action: Action,
  readableByMembers = false,
): Decision {
  if (action === 'join') return deny(`${prefix}.unsupported_action`);
  if (action === 'read' && readableByMembers && p.role !== 'GUEST') return allow(`${prefix}.read`);
  return isOrgAdmin(p) ? allow(`${prefix}.org_admin`) : deny(`${prefix}.requires_admin`);
}

function teamScopedConfigPolicy(
  prefix: string,
  p: Principal,
  action: Action,
  team: TeamAttrs | null | undefined,
  membersMayCreate: boolean,
): Decision {
  if (team) {
    if (!canReadTeam(p, team)) return deny(`${prefix}.hidden`);
    if (action === 'read') return allow(`${prefix}.read`);
    if (action === 'join') return deny(`${prefix}.unsupported_action`);
    if (isOrgAdmin(p)) return allow(`${prefix}.org_admin`);
    if (teamRoleOf(p, team.id) === 'LEAD' && canWriteAnything(p))
      return allow(`${prefix}.team_lead`);
    if (
      membersMayCreate &&
      (action === 'create' || action === 'update') &&
      p.role === 'MEMBER' &&
      !team.archived
    ) {
      return allow(`${prefix}.member`);
    }
    return deny(`${prefix}.requires_lead`);
  }
  if (action === 'read') {
    // Org-wide labels are readable by guests because they appear on issues guests can see.
    return p.role !== 'GUEST' || prefix === 'label'
      ? allow(`${prefix}.read`)
      : deny(`${prefix}.hidden`);
  }
  if (action === 'join') return deny(`${prefix}.unsupported_action`);
  if (isOrgAdmin(p)) return allow(`${prefix}.org_admin`);
  if (membersMayCreate && (action === 'create' || action === 'update') && p.role === 'MEMBER') {
    return allow(`${prefix}.member`);
  }
  return deny(`${prefix}.requires_admin`);
}

function sharedArtifactPolicy(
  prefix: string,
  p: Principal,
  action: Action,
  item: { ownerId: string; shared: boolean; team?: TeamAttrs | null } | undefined,
  sharedOnCreate: boolean,
): Decision {
  if (action === 'create') {
    if (item) return deny(`${prefix}.create_with_item`);
    if (!sharedOnCreate) return allow(`${prefix}.create_personal`);
    return isFullMember(p) ? allow(`${prefix}.create_shared`) : deny(`${prefix}.requires_member`);
  }
  if (!item) return deny(`${prefix}.missing_resource`);
  const own = item.ownerId === p.userId;
  const visible =
    own || (item.shared && (item.team ? canReadTeam(p, item.team) : p.role !== 'GUEST'));
  if (!visible) return deny(`${prefix}.hidden`);
  switch (action) {
    case 'read':
      return allow(`${prefix}.read`);
    case 'update':
    case 'delete':
      if (own) return allow(`${prefix}.owner`);
      if (item.shared && isOrgAdmin(p)) return allow(`${prefix}.org_admin`);
      return deny(`${prefix}.requires_owner`);
    default:
      return deny(`${prefix}.unsupported_action`);
  }
}

function rolePolicy(p: Principal, action: Action, ref: ResourceRef): Decision {
  switch (ref.kind) {
    case 'organization':
      return organizationPolicy(p, action);
    case 'member':
      return memberPolicy(p, action, ref);
    case 'invitation':
      return invitationPolicy(p, action, ref);
    case 'team':
      return teamPolicy(p, action, ref.team);
    case 'project':
      return projectPolicy(p, action, ref.project);
    case 'issue':
      return issuePolicy(p, action, ref);
    case 'comment':
      return commentPolicy(p, action, ref);
    case 'space':
      return spacePolicy(p, action, ref.space);
    case 'document':
      return documentPolicy(p, action, ref);
    case 'channel':
      return channelPolicy(p, action, ref);
    case 'message':
      return messagePolicy(p, action, ref);
    case 'apiKey':
      return apiKeyPolicy(p, action, ref);
    case 'webhook':
      return adminOnly('webhook', p, action);
    case 'integration':
      return adminOnly('integration', p, action, true);
    case 'auditLog':
      return action === 'read' && isOrgAdmin(p)
        ? allow('auditLog.org_admin')
        : deny('auditLog.requires_admin');
    case 'automation':
      return teamScopedConfigPolicy('automation', p, action, ref.team, false);
    case 'label':
      return teamScopedConfigPolicy('label', p, action, ref.team, true);
    case 'workflow':
      return teamScopedConfigPolicy('workflow', p, action, ref.team, false);
    case 'view':
      return sharedArtifactPolicy('view', p, action, ref.view, ref.shared ?? false);
    case 'dashboard':
      return sharedArtifactPolicy('dashboard', p, action, ref.dashboard, ref.shared ?? false);
    case 'notification':
      return ref.notification.userId === p.userId &&
        (action === 'read' || action === 'update' || action === 'delete')
        ? allow('notification.recipient')
        : deny('notification.hidden');
  }
}

// ---------------------------------------------------------------------------
// API key scopes
// ---------------------------------------------------------------------------

type ScopeCategory = 'org' | 'issues' | 'projects' | 'docs' | 'chat' | 'webhooks' | 'none';

function scopeCategory(ref: ResourceRef): ScopeCategory {
  switch (ref.kind) {
    case 'organization':
    case 'member':
    case 'invitation':
    case 'auditLog':
    case 'integration':
    case 'automation':
    case 'notification':
    case 'dashboard':
      return 'org';
    case 'team':
    case 'issue':
    case 'label':
    case 'workflow':
    case 'view':
      return 'issues';
    case 'project':
      return 'projects';
    case 'space':
    case 'document':
      return 'docs';
    case 'comment':
      return ref.parent.kind === 'document'
        ? 'docs'
        : ref.parent.kind === 'issue'
          ? 'issues'
          : 'projects';
    case 'channel':
    case 'message':
      return 'chat';
    case 'webhook':
      return 'webhooks';
    case 'apiKey':
      return 'none';
  }
}

/** The API-key scope required to perform `action` on `ref`, or null when impossible via API key. */
export function requiredScope(action: Action, ref: ResourceRef): ApiKeyScope | null {
  const category = scopeCategory(ref);
  if (category === 'none') return null;
  if (category === 'webhooks') return 'webhooks:manage';
  const isRead = action === 'read';
  if (category === 'org') {
    if (isRead) return 'org:read';
    // Users may mark their own notifications read with a read-only key.
    if (ref.kind === 'notification') return 'org:read';
    return 'org:admin';
  }
  return `${category}:${isRead ? 'read' : 'write'}` as ApiKeyScope;
}

function scopePolicy(p: Principal, action: Action, ref: ResourceRef): Decision {
  if (!p.scopes) return allow('scope.session');
  const needed = requiredScope(action, ref);
  if (needed === null) return deny('scope.not_available_to_api_keys');
  if (p.scopes.has(needed)) return allow('scope.granted');
  // org:admin implies org:read; `<x>:write` implies `<x>:read`.
  if (needed === 'org:read' && p.scopes.has('org:admin')) return allow('scope.implied');
  if (needed.endsWith(':read')) {
    const write = needed.replace(/:read$/, ':write') as ApiKeyScope;
    if (p.scopes.has(write)) return allow('scope.implied');
  }
  return deny(`scope.missing:${needed}`);
}

/**
 * The single authorization entry point. A request is allowed only when both the
 * principal's role-based policy and (for API keys) the key's scopes allow it.
 */
export function authorize(p: Principal, action: Action, ref: ResourceRef): Decision {
  const role = rolePolicy(p, action, ref);
  if (!role.allow) return role;
  const scope = scopePolicy(p, action, ref);
  if (!scope.allow) return scope;
  return role;
}

export function can(p: Principal, action: Action, ref: ResourceRef): boolean {
  return authorize(p, action, ref).allow;
}

/** A denial whose reason ends in `.hidden` must be reported as "not found". */
export function isHiddenDenial(d: Decision): boolean {
  return !d.allow && d.reason.endsWith('.hidden');
}
