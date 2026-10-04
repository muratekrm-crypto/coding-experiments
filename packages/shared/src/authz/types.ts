import type {
  ApiKeyScope,
  ChannelType,
  OrgRole,
  SpaceRole,
  TeamRole,
  Visibility,
} from '../constants.js';

/** The five canonical actions, plus `join` for self-service membership of open resources. */
export const ACTIONS = ['read', 'create', 'update', 'delete', 'administer', 'join'] as const;
export type Action = (typeof ACTIONS)[number];

/**
 * The authenticated actor within one organization. Built once per request by the
 * server (membership + team memberships + API-key scopes) and passed to every check.
 */
export interface Principal {
  userId: string;
  orgId: string;
  role: OrgRole;
  /** Teams the user belongs to, with their team role. */
  teams: ReadonlyMap<string, TeamRole>;
  /** Present only for API-key authentication: the key's granted scopes. */
  scopes?: ReadonlySet<ApiKeyScope>;
  /** Organization settings that influence permissions. */
  orgSettings: { membersCanInvite: boolean };
}

export interface TeamAttrs {
  id: string;
  visibility: Visibility;
  archived: boolean;
}

export interface ProjectAttrs {
  teams: readonly TeamAttrs[];
  leadId: string | null;
  memberIds: readonly string[];
  createdById: string | null;
}

export interface SpaceAttrs {
  id: string;
  visibility: Visibility;
  createdById: string | null;
  /** The principal's explicit space role, if they are a space member. */
  principalRole: SpaceRole | null;
}

export interface ChannelAttrs {
  id: string;
  type: ChannelType;
  archived: boolean;
  /** Whether the principal is a member of the channel. */
  principalIsMember: boolean;
  /** The principal's role within the channel when a member. */
  principalChannelRole: 'OWNER' | 'MEMBER' | null;
}

export type CommentParent =
  | { kind: 'issue'; team: TeamAttrs }
  | { kind: 'document'; space: SpaceAttrs }
  | { kind: 'projectUpdate'; project: ProjectAttrs };

/**
 * Describes the target of an authorization check. Item-level fields are optional:
 * omitting them asks a collection-level question ("may I create a team?").
 */
export type ResourceRef =
  | { kind: 'organization' }
  | { kind: 'member'; target?: { userId: string; role: OrgRole }; grantRole?: OrgRole }
  | { kind: 'invitation'; role?: OrgRole; invitedById?: string | null }
  | { kind: 'team'; team?: TeamAttrs }
  | { kind: 'project'; project?: ProjectAttrs }
  | { kind: 'issue'; team: TeamAttrs; issue?: { creatorId: string | null } }
  | { kind: 'comment'; parent: CommentParent; comment?: { authorId: string | null } }
  | { kind: 'space'; space?: SpaceAttrs }
  | { kind: 'document'; space: SpaceAttrs; document?: { createdById: string | null } }
  | { kind: 'channel'; channel?: ChannelAttrs; channelType?: ChannelType }
  | { kind: 'message'; channel: ChannelAttrs; message?: { authorId: string | null } }
  | { kind: 'apiKey'; apiKey?: { userId: string } }
  | { kind: 'webhook' }
  | { kind: 'automation'; team?: TeamAttrs | null }
  | { kind: 'integration' }
  | { kind: 'auditLog' }
  | { kind: 'label'; team?: TeamAttrs | null }
  | { kind: 'workflow'; team?: TeamAttrs | null }
  | {
      kind: 'view';
      view?: { ownerId: string; shared: boolean; team: TeamAttrs | null };
      shared?: boolean;
    }
  | { kind: 'dashboard'; dashboard?: { ownerId: string; shared: boolean }; shared?: boolean }
  | { kind: 'notification'; notification: { userId: string } };

export type ResourceKind = ResourceRef['kind'];

export interface Decision {
  allow: boolean;
  /** Stable reason code, useful for logs, audit entries and tests. */
  reason: string;
}

export const allow = (reason: string): Decision => ({ allow: true, reason });
export const deny = (reason: string): Decision => ({ allow: false, reason });
