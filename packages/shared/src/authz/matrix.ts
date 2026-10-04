import type { Action } from './types.js';

/**
 * The authorization matrix — the human-readable *specification* of who may do what.
 *
 * It is intentionally written as data, independently of `policy.ts`:
 *  - `packages/shared/test/authz-matrix.test.ts` checks the pure policy against it;
 *  - `apps/api/test/authz-matrix.api.test.ts` drives real HTTP requests for every cell,
 *    which catches wiring bugs (missing guard, wrong resource loaded) the unit test cannot;
 *  - `scripts/generate-authz-matrix.ts` renders it into `docs/authorization-matrix.md`.
 *
 * Cell legend, in role order Owner, Admin, Member, Guest, Viewer, Non-member:
 *   Y = allowed            N = denied, resource visible (HTTP 403)
 *   H = hidden (HTTP 404)  - = not applicable / not tested for this role
 *
 * Unless a scenario says otherwise the actor is *not* a member of the specific team,
 * space or channel involved, and did not create the resource — so the row shows what
 * the organization role alone grants.
 */

export const MATRIX_ROLES = ['OWNER', 'ADMIN', 'MEMBER', 'GUEST', 'VIEWER', 'NON_MEMBER'] as const;
export type MatrixRole = (typeof MATRIX_ROLES)[number];
export type MatrixCell = 'Y' | 'N' | 'H' | '-';

export const MATRIX_SCENARIOS = {
  organization: 'The organization itself (settings, deletion, ownership).',
  team_public: 'A public team the actor does not belong to.',
  team_private: 'A private team the actor does not belong to.',
  team_private_member: 'A private team the actor belongs to as a regular member.',
  project_public: 'A project attached to a public team; actor is not lead/member/creator.',
  issue_public: 'An issue in a public team; actor is not a team member nor the creator.',
  issue_private: 'An issue in a private team the actor does not belong to.',
  issue_guest_team: 'An issue in a team the actor belongs to (exercises guest access).',
  document_public: 'A document in a public space; actor is not a space member nor creator.',
  channel_public: 'A public channel the actor has not joined.',
  channel_private: 'A private channel the actor is not a member of.',
  api_key_other: "Another member's API key.",
  webhook: 'Organization webhook endpoints.',
  member_management: 'Managing another user who holds the MEMBER role.',
} as const;
export type MatrixScenario = keyof typeof MATRIX_SCENARIOS;

export interface MatrixRow {
  scenario: MatrixScenario;
  action: Action;
  /** Six cells in MATRIX_ROLES order. */
  cells: `${MatrixCell}${MatrixCell}${MatrixCell}${MatrixCell}${MatrixCell}${MatrixCell}`;
  note?: string;
}

//                                                 O A M G V N
export const AUTHZ_MATRIX: readonly MatrixRow[] = [
  { scenario: 'organization', action: 'read', cells: 'YYYYYH' },
  { scenario: 'organization', action: 'update', cells: 'YYNNNH' },
  { scenario: 'organization', action: 'delete', cells: 'YNNNNH' },
  { scenario: 'organization', action: 'administer', cells: 'YNNNNH', note: 'Ownership transfer' },

  { scenario: 'team_public', action: 'read', cells: 'YYYHYH' },
  { scenario: 'team_public', action: 'create', cells: 'YYYNNH' },
  { scenario: 'team_public', action: 'update', cells: 'YYNHNH' },
  { scenario: 'team_public', action: 'delete', cells: 'YYNHNH' },
  { scenario: 'team_public', action: 'administer', cells: 'YYNHNH', note: 'Membership, archive' },
  { scenario: 'team_public', action: 'join', cells: 'YYYHNH' },

  { scenario: 'team_private', action: 'read', cells: 'YYHHHH' },
  { scenario: 'team_private', action: 'update', cells: 'YYHHHH' },
  {
    scenario: 'team_private',
    action: 'join',
    cells: 'NNHHHH',
    note: 'Private teams are invite-only',
  },

  { scenario: 'team_private_member', action: 'read', cells: 'YYYYYH' },
  {
    scenario: 'team_private_member',
    action: 'update',
    cells: 'YYNNNH',
    note: 'Requires team lead',
  },

  { scenario: 'project_public', action: 'read', cells: 'YYYHYH' },
  { scenario: 'project_public', action: 'create', cells: 'YYYNNH' },
  { scenario: 'project_public', action: 'update', cells: 'YYYHNH' },
  { scenario: 'project_public', action: 'delete', cells: 'YYNHNH' },
  { scenario: 'project_public', action: 'administer', cells: 'YYNHNH' },

  { scenario: 'issue_public', action: 'read', cells: 'YYYHYH' },
  { scenario: 'issue_public', action: 'create', cells: 'YYYHNH' },
  { scenario: 'issue_public', action: 'update', cells: 'YYYHNH' },
  { scenario: 'issue_public', action: 'delete', cells: 'YYNHNH' },

  { scenario: 'issue_private', action: 'read', cells: 'YYHHHH' },
  { scenario: 'issue_private', action: 'update', cells: 'YYHHHH' },

  { scenario: 'issue_guest_team', action: 'read', cells: 'YYYYYH' },
  { scenario: 'issue_guest_team', action: 'create', cells: 'YYYYNH' },
  { scenario: 'issue_guest_team', action: 'update', cells: 'YYYYNH' },
  { scenario: 'issue_guest_team', action: 'delete', cells: 'YYNNNH' },

  { scenario: 'document_public', action: 'read', cells: 'YYYHYH' },
  { scenario: 'document_public', action: 'create', cells: 'YYYHNH' },
  { scenario: 'document_public', action: 'update', cells: 'YYYHNH' },
  { scenario: 'document_public', action: 'delete', cells: 'YYNHNH' },

  { scenario: 'channel_public', action: 'read', cells: 'YYYHYH' },
  { scenario: 'channel_public', action: 'create', cells: 'YYYNNH' },
  {
    scenario: 'channel_public',
    action: 'update',
    cells: 'YYNHNH',
    note: 'Members must join first',
  },
  { scenario: 'channel_public', action: 'delete', cells: 'YYNHNH' },
  { scenario: 'channel_public', action: 'administer', cells: 'YYNHNH' },
  { scenario: 'channel_public', action: 'join', cells: 'YYYHYH' },

  {
    scenario: 'channel_private',
    action: 'read',
    cells: 'HHHHHH',
    note: 'Admins cannot read private channels',
  },

  { scenario: 'api_key_other', action: 'read', cells: 'YYHHHH' },
  { scenario: 'api_key_other', action: 'create', cells: 'YYYNNH' },
  {
    scenario: 'api_key_other',
    action: 'update',
    cells: 'NNHHHH',
    note: 'Only the key owner may rename',
  },
  {
    scenario: 'api_key_other',
    action: 'delete',
    cells: 'YYHHHH',
    note: 'Admins may revoke any key',
  },

  { scenario: 'webhook', action: 'read', cells: 'YYNNNH' },
  { scenario: 'webhook', action: 'create', cells: 'YYNNNH' },
  { scenario: 'webhook', action: 'update', cells: 'YYNNNH' },
  { scenario: 'webhook', action: 'delete', cells: 'YYNNNH' },

  { scenario: 'member_management', action: 'read', cells: 'YYYYYH' },
  {
    scenario: 'member_management',
    action: 'create',
    cells: 'YYYNNH',
    note: 'Invite; members only when membersCanInvite',
  },
  { scenario: 'member_management', action: 'update', cells: 'YYNNNH', note: 'Role change' },
  { scenario: 'member_management', action: 'delete', cells: 'YYNNNH', note: 'Removal' },
  {
    scenario: 'member_management',
    action: 'administer',
    cells: 'YNNNNH',
    note: 'Transfer ownership to this member',
  },
];

export function cellFor(row: MatrixRow, role: MatrixRole): MatrixCell {
  return row.cells[MATRIX_ROLES.indexOf(role)] as MatrixCell;
}
