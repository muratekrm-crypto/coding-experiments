/**
 * Prose notes of docs/authorization-matrix.md (rendered by scripts/generate-authz-doc.ts).
 * Every note lists the policy decisions it states as claims; the policy unit tests and the
 * generator check them against `can()`, so the prose cannot drift from the policy.
 */
import type { OrgRole } from '../domain/constants';
import type { Action, Resource } from './policy';

export type AuthzNoteClaim = [role: OrgRole, action: Action, resource: Resource, allowed: boolean];
export interface AuthzNote {
  /** Markdown lines. */
  text: string[];
  claims: AuthzNoteClaim[];
}

const team = (visibility: 'public' | 'private', teamRole: 'lead' | 'member' | null = null) =>
  ({ kind: 'team', team: { visibility, teamRole } }) as const;
const space = (visibility: 'public' | 'private', spaceRole: 'admin' | 'member' | null = null) =>
  ({ visibility, spaceRole }) as const;
const channel = (channelType: 'public' | 'private' | 'dm', isChannelMember: boolean) =>
  ({
    channelType,
    isChannelMember,
    channelRole: isChannelMember ? 'member' : null,
    isCreator: false,
  }) as const;
const orgWideProject = {
  kind: 'project',
  teams: [],
  isMember: false,
  isLead: false,
  isCreator: false,
} as const;
const publicTeamIssue = {
  kind: 'issue',
  team: { visibility: 'public', teamRole: 'member' },
  isCreator: true,
  isAssignee: false,
} as const;
const directory = { kind: 'member', targetRole: 'member', isSelf: false } as const;
const ownView = { kind: 'savedView', isOwner: true, shared: true } as const;
const ownDashboard = { kind: 'dashboard', isOwner: true, shared: true } as const;

export const AUTHZ_NOTES: readonly AuthzNote[] = [
  {
    text: [
      '- **Owner/Admin** can see private teams and private document spaces (organization administration) but',
      '  **not** private channels or direct messages they are not part of.',
    ],
    claims: [
      ['admin', 'read', team('private'), true],
      ['admin', 'read', { kind: 'document', space: space('private'), isCreator: false }, true],
      ['admin', 'read', { kind: 'channel', channel: channel('private', false) }, false],
      ['owner', 'read', { kind: 'channel', channel: channel('dm', false) }, false],
    ],
  },
  {
    text: [
      '- **Guests** only see teams, spaces and channels they were explicitly added to (and projects of',
      '  those teams or that they are a member of); they cannot see org-wide (team-less) projects or join',
      '  public teams, spaces and channels. Where they belong they contribute like members (issues,',
      '  comments, documents, messages) and they can start direct messages, but they cannot create teams,',
      '  projects, spaces, channels, dashboards, saved views or API keys. They can list the member',
      '  directory, with other members’ email addresses hidden.',
    ],
    claims: [
      ['guest', 'read', team('public'), false],
      ['guest', 'read', team('private', 'member'), true],
      ['guest', 'read', { kind: 'space', space: space('public'), isCreator: false }, false],
      ['guest', 'read', { kind: 'channel', channel: channel('public', false) }, false],
      ['guest', 'read', orgWideProject, false],
      ['guest', 'read', { ...orgWideProject, isMember: true }, true],
      ['guest', 'join', team('public'), false],
      ['guest', 'create', publicTeamIssue, true],
      ['guest', 'create', { kind: 'channelCollection', channelType: 'dm' }, true],
      ['guest', 'create', { kind: 'teamCollection' }, false],
      ['guest', 'create', { kind: 'projectCollection' }, false],
      ['guest', 'create', { kind: 'spaceCollection' }, false],
      ['guest', 'create', { kind: 'channelCollection', channelType: 'public' }, false],
      ['guest', 'create', { ...ownDashboard, shared: false }, false],
      ['guest', 'create', { ...ownView, shared: false }, false],
      ['guest', 'create', { kind: 'apiKey', isOwner: true }, false],
      ['guest', 'read', directory, true],
    ],
  },
  {
    text: [
      '- **Viewers** are read-only for shared work: they cannot create, edit or delete issues, comments,',
      '  documents, projects, teams, spaces or channels, and cannot post, react or start direct messages in',
      '  chat. They read what members can read (public teams, spaces and channels, org-wide projects), may',
      '  join public teams, spaces and channels, and may create, share and manage their **own** dashboards',
      '  and saved views. Other members’ email addresses are hidden from them in the member directory.',
    ],
    claims: [
      ['viewer', 'create', publicTeamIssue, false],
      ['viewer', 'comment', publicTeamIssue, false],
      [
        'viewer',
        'create',
        { kind: 'document', space: space('public', 'member'), isCreator: true },
        false,
      ],
      ['viewer', 'create', { kind: 'projectCollection' }, false],
      ['viewer', 'create', { kind: 'teamCollection' }, false],
      ['viewer', 'create', { kind: 'channelCollection', channelType: 'dm' }, false],
      ['viewer', 'comment', { kind: 'channel', channel: channel('public', true) }, false],
      ['viewer', 'read', team('public'), true],
      ['viewer', 'read', orgWideProject, true],
      ['viewer', 'join', team('public'), true],
      ['viewer', 'join', { kind: 'space', space: space('public'), isCreator: false }, true],
      ['viewer', 'join', { kind: 'channel', channel: channel('public', false) }, true],
      ['viewer', 'create', ownDashboard, true],
      ['viewer', 'update', ownDashboard, true],
      ['viewer', 'create', ownView, true],
      ['viewer', 'delete', ownView, true],
      ['viewer', 'read', directory, true],
    ],
  },
  {
    text: [
      '- Archived teams/spaces/channels are read-only for everyone; managers can unarchive. Owners and',
      '  admins can still delete issues and pages in them (moderation).',
    ],
    claims: [
      [
        'owner',
        'create',
        { ...publicTeamIssue, team: { ...publicTeamIssue.team, archived: true } },
        false,
      ],
      [
        'owner',
        'update',
        { kind: 'team', team: { visibility: 'public', teamRole: 'lead', archived: true } },
        false,
      ],
      [
        'member',
        'delete',
        { kind: 'team', team: { visibility: 'public', teamRole: 'lead', archived: true } },
        true,
      ],
      [
        'member',
        'comment',
        { kind: 'channel', channel: { ...channel('public', true), archived: true } },
        false,
      ],
      [
        'admin',
        'delete',
        { ...publicTeamIssue, team: { ...publicTeamIssue.team, archived: true } },
        true,
      ],
      [
        'member',
        'delete',
        { ...publicTeamIssue, team: { visibility: 'public', teamRole: 'lead', archived: true } },
        false,
      ],
      [
        'admin',
        'delete',
        { kind: 'document', space: { ...space('public'), archived: true }, isCreator: false },
        true,
      ],
    ],
  },
];
