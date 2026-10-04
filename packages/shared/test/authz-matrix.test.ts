import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { API_KEY_SCOPES, ORG_ROLES, type OrgRole } from '../src/constants.js';
import {
  AUTHZ_MATRIX,
  MATRIX_ROLES,
  authorize,
  cellFor,
  isHiddenDenial,
  makePrincipal,
  type Action,
  type ChannelAttrs,
  type MatrixRow,
  type Principal,
  type ResourceRef,
  type SpaceAttrs,
  type TeamAttrs,
} from '../src/authz/index.js';

const ORG = '00000000-0000-7000-8000-000000000001';
const ACTOR = '00000000-0000-7000-8000-0000000000a1';
const OTHER = '00000000-0000-7000-8000-0000000000b2';
const PUBLIC_TEAM: TeamAttrs = {
  id: '00000000-0000-7000-8000-00000000t001',
  visibility: 'PUBLIC',
  archived: false,
};
const PRIVATE_TEAM: TeamAttrs = {
  id: '00000000-0000-7000-8000-00000000t002',
  visibility: 'PRIVATE',
  archived: false,
};

function principal(role: OrgRole, teams: [string, 'LEAD' | 'MEMBER'][] = []): Principal {
  return makePrincipal({ userId: ACTOR, orgId: ORG, role, teams, membersCanInvite: true });
}

const publicSpace: SpaceAttrs = {
  id: 's1',
  visibility: 'PUBLIC',
  createdById: OTHER,
  principalRole: null,
};
const publicChannel: ChannelAttrs = {
  id: 'c1',
  type: 'PUBLIC',
  archived: false,
  principalIsMember: false,
  principalChannelRole: null,
};
const privateChannel: ChannelAttrs = { ...publicChannel, id: 'c2', type: 'PRIVATE' };

/**
 * Translates a matrix scenario into a principal + resource reference, mirroring the
 * scenario descriptions in matrix.ts.
 */
function scenario(row: MatrixRow, role: OrgRole): { p: Principal; ref: ResourceRef } {
  switch (row.scenario) {
    case 'organization':
      return { p: principal(role), ref: { kind: 'organization' } };
    case 'team_public':
      return {
        p: principal(role),
        ref: row.action === 'create' ? { kind: 'team' } : { kind: 'team', team: PUBLIC_TEAM },
      };
    case 'team_private':
      return { p: principal(role), ref: { kind: 'team', team: PRIVATE_TEAM } };
    case 'team_private_member':
      return {
        p: principal(role, [[PRIVATE_TEAM.id, 'MEMBER']]),
        ref: { kind: 'team', team: PRIVATE_TEAM },
      };
    case 'project_public':
      return {
        p: principal(role),
        ref:
          row.action === 'create'
            ? { kind: 'project' }
            : {
                kind: 'project',
                project: {
                  teams: [PUBLIC_TEAM],
                  leadId: OTHER,
                  memberIds: [OTHER],
                  createdById: OTHER,
                },
              },
      };
    case 'issue_public':
      return {
        p: principal(role),
        ref: { kind: 'issue', team: PUBLIC_TEAM, issue: { creatorId: OTHER } },
      };
    case 'issue_private':
      return {
        p: principal(role),
        ref: { kind: 'issue', team: PRIVATE_TEAM, issue: { creatorId: OTHER } },
      };
    case 'issue_guest_team':
      return {
        p: principal(role, [[PUBLIC_TEAM.id, 'MEMBER']]),
        ref: { kind: 'issue', team: PUBLIC_TEAM, issue: { creatorId: OTHER } },
      };
    case 'document_public':
      return {
        p: principal(role),
        ref: { kind: 'document', space: publicSpace, document: { createdById: OTHER } },
      };
    case 'channel_public':
      return {
        p: principal(role),
        ref:
          row.action === 'create'
            ? { kind: 'channel', channelType: 'PUBLIC' }
            : { kind: 'channel', channel: publicChannel },
      };
    case 'channel_private':
      return { p: principal(role), ref: { kind: 'channel', channel: privateChannel } };
    case 'api_key_other':
      return {
        p: principal(role),
        ref:
          row.action === 'create'
            ? { kind: 'apiKey' }
            : { kind: 'apiKey', apiKey: { userId: OTHER } },
      };
    case 'webhook':
      return { p: principal(role), ref: { kind: 'webhook' } };
    case 'member_management':
      return {
        p: principal(role),
        ref: {
          kind: 'member',
          target: { userId: OTHER, role: 'MEMBER' },
          ...(row.action === 'create' ? { grantRole: 'MEMBER' as const } : {}),
          ...(row.action === 'update' ? { grantRole: 'VIEWER' as const } : {}),
        },
      };
  }
}

describe('authorization matrix (policy conforms to specification)', () => {
  for (const row of AUTHZ_MATRIX) {
    for (const role of MATRIX_ROLES) {
      if (role === 'NON_MEMBER') continue; // enforced by the server's principal loader; see API matrix test
      const expected = cellFor(row, role);
      if (expected === '-') continue;
      it(`${row.scenario} / ${row.action} / ${role} => ${expected}`, () => {
        const { p, ref } = scenario(row, role);
        const decision = authorize(p, row.action, ref);
        const actual = decision.allow ? 'Y' : isHiddenDenial(decision) ? 'H' : 'N';
        expect(actual, `reason: ${decision.reason}`).toBe(expected);
      });
    }
  }

  it('every row covers the non-member column as hidden', () => {
    for (const row of AUTHZ_MATRIX) expect(cellFor(row, 'NON_MEMBER')).toBe('H');
  });
});

// ---------------------------------------------------------------------------
// Invariants (property-based)
// ---------------------------------------------------------------------------

const ACTIONS: Action[] = ['read', 'create', 'update', 'delete', 'administer', 'join'];

const teamArb = fc.record({
  id: fc.constantFrom('t1', 't2', 't3'),
  visibility: fc.constantFrom('PUBLIC' as const, 'PRIVATE' as const),
  archived: fc.boolean(),
});

const refArb: fc.Arbitrary<ResourceRef> = fc.oneof(
  fc.constant<ResourceRef>({ kind: 'organization' }),
  teamArb.map((team): ResourceRef => ({ kind: 'team', team })),
  fc
    .record({ team: teamArb, creator: fc.constantFrom(ACTOR, OTHER, null) })
    .map(({ team, creator }): ResourceRef => ({
      kind: 'issue',
      team,
      issue: { creatorId: creator },
    })),
  fc
    .record({
      visibility: fc.constantFrom('PUBLIC' as const, 'PRIVATE' as const),
      principalRole: fc.constantFrom(null, 'ADMIN' as const, 'EDITOR' as const, 'VIEWER' as const),
      creator: fc.constantFrom(ACTOR, OTHER),
    })
    .map(({ visibility, principalRole, creator }): ResourceRef => ({
      kind: 'document',
      space: { id: 's', visibility, createdById: creator, principalRole },
      document: { createdById: creator },
    })),
  fc
    .record({
      type: fc.constantFrom(
        'PUBLIC' as const,
        'PRIVATE' as const,
        'DM' as const,
        'GROUP_DM' as const,
      ),
      member: fc.boolean(),
      owner: fc.boolean(),
      archived: fc.boolean(),
      author: fc.constantFrom(ACTOR, OTHER),
    })
    .map(({ type, member, owner, archived, author }): ResourceRef => ({
      kind: 'message',
      channel: {
        id: 'c',
        type,
        archived,
        principalIsMember: member || owner,
        principalChannelRole: owner ? 'OWNER' : member ? 'MEMBER' : null,
      },
      message: { authorId: author },
    })),
  fc.constant<ResourceRef>({ kind: 'webhook' }),
  fc
    .constantFrom(ACTOR, OTHER)
    .map((userId): ResourceRef => ({ kind: 'apiKey', apiKey: { userId } })),
);

const teamsArb = fc.array(
  fc.tuple(fc.constantFrom('t1', 't2', 't3'), fc.constantFrom('LEAD' as const, 'MEMBER' as const)),
  {
    maxLength: 3,
  },
);

describe('authorization invariants', () => {
  it('property: anything a principal cannot read, it cannot modify', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...ORG_ROLES),
        teamsArb,
        refArb,
        fc.constantFrom(...ACTIONS),
        (role, teams, ref, action) => {
          const p = makePrincipal({ userId: ACTOR, orgId: ORG, role, teams });
          if (ref.kind === 'apiKey' || ref.kind === 'webhook' || ref.kind === 'organization')
            return;
          const read = authorize(p, 'read', ref);
          if (!read.allow) expect(authorize(p, action, ref).allow).toBe(false);
        },
      ),
      { numRuns: 2000 },
    );
  });

  it('property: viewers can never perform write actions on content', () => {
    fc.assert(
      fc.property(
        teamsArb,
        refArb,
        fc.constantFrom<Action>('create', 'update', 'delete', 'administer'),
        (teams, ref, action) => {
          if (ref.kind === 'apiKey') return; // own-key revocation is allowed for everyone
          const p = makePrincipal({ userId: ACTOR, orgId: ORG, role: 'VIEWER', teams });
          expect(authorize(p, action, ref).allow).toBe(false);
        },
      ),
      { numRuns: 2000 },
    );
  });

  it('property: an API key never grants more than the underlying session', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...ORG_ROLES),
        teamsArb,
        refArb,
        fc.constantFrom(...ACTIONS),
        fc.subarray([...API_KEY_SCOPES]),
        (role, teams, ref, action, scopes) => {
          const session = makePrincipal({ userId: ACTOR, orgId: ORG, role, teams });
          const key = makePrincipal({ userId: ACTOR, orgId: ORG, role, teams, scopes });
          if (authorize(key, action, ref).allow)
            expect(authorize(session, action, ref).allow).toBe(true);
        },
      ),
      { numRuns: 2000 },
    );
  });

  it('property: private channels and DMs are never readable by non-members, whatever the role', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...ORG_ROLES),
        fc.constantFrom('PRIVATE' as const, 'DM' as const, 'GROUP_DM' as const),
        (role, type) => {
          const p = makePrincipal({ userId: ACTOR, orgId: ORG, role });
          const ref: ResourceRef = {
            kind: 'channel',
            channel: {
              id: 'c',
              type,
              archived: false,
              principalIsMember: false,
              principalChannelRole: null,
            },
          };
          expect(authorize(p, 'read', ref).allow).toBe(false);
        },
      ),
    );
  });

  it('property: guests only see teams they belong to', () => {
    fc.assert(
      fc.property(teamsArb, teamArb, (teams, team) => {
        const p = makePrincipal({ userId: ACTOR, orgId: ORG, role: 'GUEST', teams });
        const isMember = teams.some(([id]) => id === team.id);
        expect(authorize(p, 'read', { kind: 'team', team }).allow).toBe(isMember);
      }),
    );
  });

  it('regression: collection-level create with an item reference fails closed', () => {
    // Found by the "cannot modify what you cannot read" property: a MEMBER asking
    // create on a private team they cannot see was allowed.
    const p = makePrincipal({ userId: ACTOR, orgId: ORG, role: 'MEMBER' });
    expect(authorize(p, 'create', { kind: 'team', team: PRIVATE_TEAM }).allow).toBe(false);
    expect(authorize(p, 'create', { kind: 'team' }).allow).toBe(true);
    expect(
      authorize(p, 'create', {
        kind: 'project',
        project: { teams: [PRIVATE_TEAM], leadId: null, memberIds: [], createdById: null },
      }).allow,
    ).toBe(false);
    expect(
      authorize(p, 'create', { kind: 'space', space: { ...publicSpace, visibility: 'PRIVATE' } })
        .allow,
    ).toBe(false);
    expect(authorize(p, 'create', { kind: 'channel', channel: privateChannel }).allow).toBe(false);
  });

  it('API keys cannot manage API keys', () => {
    const p = makePrincipal({
      userId: ACTOR,
      orgId: ORG,
      role: 'OWNER',
      scopes: [...API_KEY_SCOPES],
    });
    expect(authorize(p, 'create', { kind: 'apiKey' }).allow).toBe(false);
    expect(authorize(p, 'delete', { kind: 'apiKey', apiKey: { userId: ACTOR } }).allow).toBe(false);
  });

  it('write scopes imply read; org:admin implies org:read', () => {
    const p = makePrincipal({
      userId: ACTOR,
      orgId: ORG,
      role: 'MEMBER',
      scopes: ['issues:write', 'org:admin'],
    });
    expect(authorize(p, 'read', { kind: 'issue', team: PUBLIC_TEAM }).allow).toBe(true);
    expect(authorize(p, 'read', { kind: 'organization' }).allow).toBe(true);
    expect(authorize(p, 'read', { kind: 'document', space: publicSpace }).allow).toBe(false);
  });

  it('members cannot grant roles above member; admins cannot touch the owner', () => {
    const member = principal('MEMBER');
    expect(authorize(member, 'create', { kind: 'invitation', role: 'ADMIN' }).allow).toBe(false);
    expect(authorize(member, 'create', { kind: 'invitation', role: 'GUEST' }).allow).toBe(true);
    const admin = principal('ADMIN');
    expect(
      authorize(admin, 'update', {
        kind: 'member',
        target: { userId: OTHER, role: 'OWNER' },
        grantRole: 'MEMBER',
      }).allow,
    ).toBe(false);
    expect(
      authorize(admin, 'delete', { kind: 'member', target: { userId: OTHER, role: 'OWNER' } })
        .allow,
    ).toBe(false);
    expect(authorize(admin, 'create', { kind: 'invitation', role: 'OWNER' as never }).allow).toBe(
      false,
    );
  });

  it('the owner cannot leave without transferring ownership; others can leave', () => {
    expect(
      authorize(principal('OWNER'), 'delete', {
        kind: 'member',
        target: { userId: ACTOR, role: 'OWNER' },
      }).allow,
    ).toBe(false);
    for (const role of ['ADMIN', 'MEMBER', 'GUEST', 'VIEWER'] as const) {
      expect(
        authorize(principal(role), 'delete', { kind: 'member', target: { userId: ACTOR, role } })
          .allow,
      ).toBe(true);
    }
  });

  it('members may not invite when the organization disables it', () => {
    const p = makePrincipal({ userId: ACTOR, orgId: ORG, role: 'MEMBER', membersCanInvite: false });
    expect(authorize(p, 'create', { kind: 'invitation', role: 'MEMBER' }).allow).toBe(false);
    expect(
      authorize({ ...p, role: 'ADMIN' }, 'create', { kind: 'invitation', role: 'MEMBER' }).allow,
    ).toBe(true);
  });

  it('notifications are only visible to their recipient', () => {
    expect(
      authorize(principal('OWNER'), 'read', {
        kind: 'notification',
        notification: { userId: OTHER },
      }).allow,
    ).toBe(false);
    expect(
      authorize(principal('GUEST'), 'update', {
        kind: 'notification',
        notification: { userId: ACTOR },
      }).allow,
    ).toBe(true);
  });
});
