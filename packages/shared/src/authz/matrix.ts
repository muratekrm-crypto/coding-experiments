/**
 * The NEXUS authorization matrix: roles × resources × actions.
 *
 * This table is the human-reviewed specification. It is consumed by:
 *   - packages/shared policy unit tests (pure decision checks),
 *   - apps/server HTTP matrix tests (real routes, real database, one user per role),
 *   - scripts/generate-authz-doc.ts (docs/authorization-matrix.md).
 *
 * Each scenario fixes a canonical relationship (e.g. "public team, subject is not a team
 * member") so that a cell has exactly one expected answer. Columns are, in order:
 *   owner, admin, member, guest, viewer, non-member
 */
import type { OrgRole } from '../domain/constants';
import type { Action, Resource } from './policy';

export const MATRIX_ROLES = ['owner', 'admin', 'member', 'guest', 'viewer', null] as const;
export type MatrixRole = (typeof MATRIX_ROLES)[number];

export const roleLabel = (role: OrgRole | null): string => role ?? 'non-member';

type Row = readonly [boolean, boolean, boolean, boolean, boolean, boolean];

export interface MatrixScenario {
  id: string;
  /** Requirement-level resource name (Organization, Team, …). */
  resourceName: string;
  description: string;
  action: Action;
  resource: Resource;
  expected: Row;
}

const Y = true;
const N = false;

const publicTeamNonMember = { visibility: 'public', teamRole: null } as const;
const privateTeamNonMember = { visibility: 'private', teamRole: null } as const;
const privateTeamMember = { visibility: 'private', teamRole: 'member' } as const;
const publicSpaceNonMember = { visibility: 'public', spaceRole: null } as const;
const privateSpaceMember = { visibility: 'private', spaceRole: 'member' } as const;
const publicChannelNonMember = {
  channelType: 'public',
  isChannelMember: false,
  channelRole: null,
  isCreator: false,
} as const;
const publicChannelMember = {
  ...publicChannelNonMember,
  isChannelMember: true,
  channelRole: 'member',
} as const;
const privateChannelNonMember = { ...publicChannelNonMember, channelType: 'private' } as const;

const s = (
  id: string,
  resourceName: string,
  description: string,
  action: Action,
  resource: Resource,
  expected: Row,
): MatrixScenario => ({ id, resourceName, description, action, resource, expected });

export const AUTHZ_MATRIX: readonly MatrixScenario[] = [
  // ------------------------------------------------------------------ Organization
  s('org.read', 'Organization', 'view organization', 'read', { kind: 'organization' }, [
    Y,
    Y,
    Y,
    Y,
    Y,
    N,
  ]),
  s('org.update', 'Organization', 'rename / settings', 'update', { kind: 'organization' }, [
    Y,
    Y,
    N,
    N,
    N,
    N,
  ]),
  s('org.delete', 'Organization', 'delete organization', 'delete', { kind: 'organization' }, [
    Y,
    N,
    N,
    N,
    N,
    N,
  ]),
  s(
    'org.administer',
    'Organization',
    'transfer ownership',
    'administer',
    { kind: 'organization' },
    [Y, N, N, N, N, N],
  ),

  // ------------------------------------------------------------------ Team
  s(
    'team.read.public',
    'Team',
    'public team, not a team member',
    'read',
    { kind: 'team', team: publicTeamNonMember },
    [Y, Y, Y, N, Y, N],
  ),
  s(
    'team.read.private',
    'Team',
    'private team, not a team member',
    'read',
    { kind: 'team', team: privateTeamNonMember },
    [Y, Y, N, N, N, N],
  ),
  s(
    'team.read.private-member',
    'Team',
    'private team, team member',
    'read',
    { kind: 'team', team: privateTeamMember },
    [Y, Y, Y, Y, Y, N],
  ),
  s('team.create', 'Team', 'create team', 'create', { kind: 'teamCollection' }, [Y, Y, Y, N, N, N]),
  s(
    'team.update',
    'Team',
    'public team, not lead',
    'update',
    { kind: 'team', team: publicTeamNonMember },
    [Y, Y, N, N, N, N],
  ),
  s(
    'team.update.lead',
    'Team',
    'public team, team lead',
    'update',
    { kind: 'team', team: { visibility: 'public', teamRole: 'lead' } },
    [Y, Y, Y, N, N, N],
  ),
  s(
    'team.delete',
    'Team',
    'archive team, not lead',
    'delete',
    { kind: 'team', team: publicTeamNonMember },
    [Y, Y, N, N, N, N],
  ),
  s(
    'team.administer',
    'Team',
    'manage members / workflow',
    'administer',
    { kind: 'team', team: publicTeamNonMember },
    [Y, Y, N, N, N, N],
  ),

  // ------------------------------------------------------------------ Project
  s(
    'project.read',
    'Project',
    'project in a public team, not a project member',
    'read',
    {
      kind: 'project',
      teams: [publicTeamNonMember],
      isMember: false,
      isLead: false,
      isCreator: false,
    },
    [Y, Y, Y, N, Y, N],
  ),
  s(
    'project.read.private',
    'Project',
    'project in a private team, not a member',
    'read',
    {
      kind: 'project',
      teams: [privateTeamNonMember],
      isMember: false,
      isLead: false,
      isCreator: false,
    },
    [Y, Y, N, N, N, N],
  ),
  s(
    'project.read.member',
    'Project',
    'explicit project member, private team',
    'read',
    {
      kind: 'project',
      teams: [privateTeamNonMember],
      isMember: true,
      isLead: false,
      isCreator: false,
    },
    [Y, Y, Y, Y, Y, N],
  ),
  s('project.create', 'Project', 'create project', 'create', { kind: 'projectCollection' }, [
    Y,
    Y,
    Y,
    N,
    N,
    N,
  ]),
  s(
    'project.update',
    'Project',
    'edit project',
    'update',
    {
      kind: 'project',
      teams: [publicTeamNonMember],
      isMember: false,
      isLead: false,
      isCreator: false,
    },
    [Y, Y, Y, N, N, N],
  ),
  s(
    'project.delete',
    'Project',
    'delete project, not lead/creator',
    'delete',
    {
      kind: 'project',
      teams: [publicTeamNonMember],
      isMember: false,
      isLead: false,
      isCreator: false,
    },
    [Y, Y, N, N, N, N],
  ),
  s(
    'project.delete.creator',
    'Project',
    'delete project, creator',
    'delete',
    {
      kind: 'project',
      teams: [publicTeamNonMember],
      isMember: true,
      isLead: false,
      isCreator: true,
    },
    [Y, Y, Y, N, N, N],
  ),
  s(
    'project.administer',
    'Project',
    'administer project',
    'administer',
    {
      kind: 'project',
      teams: [publicTeamNonMember],
      isMember: false,
      isLead: false,
      isCreator: false,
    },
    [Y, Y, N, N, N, N],
  ),

  // ------------------------------------------------------------------ Issue
  s(
    'issue.read',
    'Issue',
    'issue in public team',
    'read',
    { kind: 'issue', team: publicTeamNonMember, isCreator: false, isAssignee: false },
    [Y, Y, Y, N, Y, N],
  ),
  s(
    'issue.read.private',
    'Issue',
    'issue in private team, not a team member',
    'read',
    { kind: 'issue', team: privateTeamNonMember, isCreator: false, isAssignee: false },
    [Y, Y, N, N, N, N],
  ),
  s(
    'issue.create',
    'Issue',
    'create issue in public team',
    'create',
    { kind: 'issue', team: publicTeamNonMember, isCreator: true, isAssignee: false },
    [Y, Y, Y, N, N, N],
  ),
  s(
    'issue.create.team-member',
    'Issue',
    'create issue as a team member',
    'create',
    { kind: 'issue', team: privateTeamMember, isCreator: true, isAssignee: false },
    [Y, Y, Y, Y, N, N],
  ),
  s(
    'issue.update',
    'Issue',
    'edit issue in public team',
    'update',
    { kind: 'issue', team: publicTeamNonMember, isCreator: false, isAssignee: false },
    [Y, Y, Y, N, N, N],
  ),
  s(
    'issue.delete',
    'Issue',
    'delete issue, not creator',
    'delete',
    { kind: 'issue', team: publicTeamNonMember, isCreator: false, isAssignee: false },
    [Y, Y, N, N, N, N],
  ),
  s(
    'issue.delete.creator',
    'Issue',
    'delete own issue (team member)',
    'delete',
    { kind: 'issue', team: privateTeamMember, isCreator: true, isAssignee: false },
    [Y, Y, Y, Y, N, N],
  ),
  s(
    'issue.administer',
    'Issue',
    'no administer action on issues',
    'administer',
    { kind: 'issue', team: publicTeamNonMember, isCreator: false, isAssignee: false },
    [N, N, N, N, N, N],
  ),

  // ------------------------------------------------------------------ Document
  s(
    'document.read',
    'Document',
    'document in public space',
    'read',
    { kind: 'document', space: publicSpaceNonMember, isCreator: false },
    [Y, Y, Y, N, Y, N],
  ),
  s(
    'document.read.private-member',
    'Document',
    'document in private space, space member',
    'read',
    { kind: 'document', space: privateSpaceMember, isCreator: false },
    [Y, Y, Y, Y, Y, N],
  ),
  s(
    'document.create',
    'Document',
    'create in public space',
    'create',
    { kind: 'document', space: publicSpaceNonMember, isCreator: true },
    [Y, Y, Y, N, N, N],
  ),
  s(
    'document.update',
    'Document',
    'edit in public space',
    'update',
    { kind: 'document', space: publicSpaceNonMember, isCreator: false },
    [Y, Y, Y, N, N, N],
  ),
  s(
    'document.delete',
    'Document',
    'delete, not creator',
    'delete',
    { kind: 'document', space: publicSpaceNonMember, isCreator: false },
    [Y, Y, N, N, N, N],
  ),
  s(
    'document.administer',
    'Document',
    'administer space',
    'administer',
    { kind: 'space', space: publicSpaceNonMember, isCreator: false },
    [Y, Y, N, N, N, N],
  ),

  // ------------------------------------------------------------------ Channel
  s(
    'channel.read',
    'Channel',
    'public channel, not joined',
    'read',
    { kind: 'channel', channel: publicChannelNonMember },
    [Y, Y, Y, N, Y, N],
  ),
  s(
    'channel.read.private',
    'Channel',
    'private channel, not a member',
    'read',
    { kind: 'channel', channel: privateChannelNonMember },
    [N, N, N, N, N, N],
  ),
  s(
    'channel.create',
    'Channel',
    'create public channel',
    'create',
    { kind: 'channelCollection', channelType: 'public' },
    [Y, Y, Y, N, N, N],
  ),
  s(
    'channel.post',
    'Channel',
    'post in joined public channel',
    'comment',
    { kind: 'channel', channel: publicChannelMember },
    [Y, Y, Y, Y, N, N],
  ),
  s(
    'channel.update',
    'Channel',
    'rename public channel, not channel admin',
    'update',
    { kind: 'channel', channel: publicChannelNonMember },
    [Y, Y, N, N, N, N],
  ),
  s(
    'channel.delete',
    'Channel',
    'archive public channel',
    'delete',
    { kind: 'channel', channel: publicChannelNonMember },
    [Y, Y, N, N, N, N],
  ),
  s(
    'channel.administer',
    'Channel',
    'manage channel members',
    'administer',
    { kind: 'channel', channel: publicChannelNonMember },
    [Y, Y, N, N, N, N],
  ),

  // ------------------------------------------------------------------ API key
  s('apikey.read', 'API Key', "another user's key", 'read', { kind: 'apiKey', isOwner: false }, [
    Y,
    Y,
    N,
    N,
    N,
    N,
  ]),
  s('apikey.create', 'API Key', 'create key', 'create', { kind: 'apiKey', isOwner: true }, [
    Y,
    Y,
    Y,
    N,
    N,
    N,
  ]),
  s(
    'apikey.update',
    'API Key',
    "rename another user's key",
    'update',
    { kind: 'apiKey', isOwner: false },
    [N, N, N, N, N, N],
  ),
  s(
    'apikey.delete',
    'API Key',
    "revoke another user's key",
    'delete',
    { kind: 'apiKey', isOwner: false },
    [Y, Y, N, N, N, N],
  ),
  s('apikey.delete.own', 'API Key', 'revoke own key', 'delete', { kind: 'apiKey', isOwner: true }, [
    Y,
    Y,
    Y,
    Y,
    Y,
    N,
  ]),
  s(
    'apikey.administer',
    'API Key',
    'no administer action',
    'administer',
    { kind: 'apiKey', isOwner: true },
    [N, N, N, N, N, N],
  ),

  // ------------------------------------------------------------------ Webhook
  s('webhook.read', 'Webhook', 'list endpoints / deliveries', 'read', { kind: 'webhook' }, [
    Y,
    Y,
    N,
    N,
    N,
    N,
  ]),
  s('webhook.create', 'Webhook', 'create endpoint', 'create', { kind: 'webhook' }, [
    Y,
    Y,
    N,
    N,
    N,
    N,
  ]),
  s('webhook.update', 'Webhook', 'edit endpoint', 'update', { kind: 'webhook' }, [
    Y,
    Y,
    N,
    N,
    N,
    N,
  ]),
  s('webhook.delete', 'Webhook', 'delete endpoint', 'delete', { kind: 'webhook' }, [
    Y,
    Y,
    N,
    N,
    N,
    N,
  ]),
  s('webhook.administer', 'Webhook', 'no administer action', 'administer', { kind: 'webhook' }, [
    N,
    N,
    N,
    N,
    N,
    N,
  ]),

  // ------------------------------------------------------------------ Member management
  s(
    'member.read',
    'Member management',
    'list members',
    'read',
    { kind: 'member', targetRole: 'member', isSelf: false },
    [Y, Y, Y, Y, Y, N],
  ),
  s(
    'member.create',
    'Member management',
    'invite a member (member invites disabled)',
    'create',
    { kind: 'invitation', inviteRole: 'member', allowMemberInvites: false },
    [Y, Y, N, N, N, N],
  ),
  s(
    'member.create.allowed',
    'Member management',
    'invite a member (member invites enabled)',
    'create',
    { kind: 'invitation', inviteRole: 'member', allowMemberInvites: true },
    [Y, Y, Y, N, N, N],
  ),
  s(
    'member.update',
    'Member management',
    'change a member to viewer',
    'update',
    { kind: 'member', targetRole: 'member', isSelf: false, newRole: 'viewer' },
    [Y, Y, N, N, N, N],
  ),
  s(
    'member.update.admin',
    'Member management',
    'change an admin to member',
    'update',
    { kind: 'member', targetRole: 'admin', isSelf: false, newRole: 'member' },
    [Y, N, N, N, N, N],
  ),
  s(
    'member.update.owner',
    'Member management',
    "change the owner's role",
    'update',
    { kind: 'member', targetRole: 'owner', isSelf: false, newRole: 'admin' },
    [N, N, N, N, N, N],
  ),
  s(
    'member.delete',
    'Member management',
    'remove a member',
    'delete',
    { kind: 'member', targetRole: 'member', isSelf: false },
    [Y, Y, N, N, N, N],
  ),
  s(
    'member.delete.self',
    'Member management',
    'leave organization',
    'delete',
    { kind: 'member', targetRole: 'member', isSelf: true },
    [N, Y, Y, Y, Y, N],
  ),
  s(
    'member.administer',
    'Member management',
    'transfer ownership to an admin',
    'administer',
    { kind: 'member', targetRole: 'admin', isSelf: false },
    [Y, N, N, N, N, N],
  ),
];
