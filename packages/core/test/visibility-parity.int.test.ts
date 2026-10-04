import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { ORG_ROLES, type OrgRole } from '@nexus/shared';
import { authorize } from '@nexus/shared/authz';
import {
  accessibleChannelIds,
  accessibleSpaceIds,
  accessibleTeamIds,
  channelAttrs,
  loadPrincipal,
  PROJECT_ATTR_SELECT,
  projectAttrs,
  projectVisibilityWhere,
  spaceAttrs,
  teamAttrs,
} from '../src/authz.js';
import { createOrg, createUser, setupCore } from './support/harness.js';

/*
 * Parity property: the SQL visibility filters used by every list endpoint return
 * exactly the rows the authorization policy allows `read` on — no more (data leak), no
 * fewer (missing data) — for random organizations, memberships and roles.
 */

const { deps } = setupCore();

const structure = fc.record({
  teams: fc.array(fc.record({ public: fc.boolean(), archived: fc.boolean() }), {
    minLength: 1,
    maxLength: 4,
  }),
  users: fc.array(fc.constantFrom(...ORG_ROLES.filter((r) => r !== 'OWNER')), {
    minLength: 1,
    maxLength: 4,
  }),
  teamMemberships: fc.array(fc.tuple(fc.nat(), fc.nat(), fc.boolean()), { maxLength: 10 }),
  projects: fc.array(
    fc.record({
      teams: fc.uniqueArray(fc.nat(), { maxLength: 3 }),
      lead: fc.option(fc.nat()),
      members: fc.uniqueArray(fc.nat(), { maxLength: 2 }),
    }),
    { maxLength: 5 },
  ),
  spaces: fc.array(
    fc.record({
      public: fc.boolean(),
      members: fc.uniqueArray(
        fc.tuple(fc.nat(), fc.constantFrom('ADMIN', 'EDITOR', 'VIEWER' as const)),
        { maxLength: 3, selector: (m) => m[0] },
      ),
    }),
    { maxLength: 3 },
  ),
  channels: fc.array(
    fc.record({
      type: fc.constantFrom('PUBLIC', 'PRIVATE', 'DM' as const),
      members: fc.uniqueArray(fc.nat(), { maxLength: 3 }),
    }),
    { maxLength: 4 },
  ),
});

describe('visibility filters agree with the authorization policy', () => {
  it('teams, projects, spaces and channels', async () => {
    await fc.assert(
      fc.asyncProperty(structure, async (s) => {
        const org = await createOrg(deps);
        const users: { id: string; role: OrgRole }[] = [{ id: org.owner.id, role: 'OWNER' }];
        for (const role of s.users) {
          const u = await createUser(deps);
          await deps.db.membership.create({ data: { organizationId: org.id, userId: u.id, role } });
          users.push({ id: u.id, role });
        }
        const pick = <T>(list: T[], n: number): T => list[n % list.length] as T;
        const teams: string[] = [];
        for (const [i, t] of s.teams.entries()) {
          // Every team owns its workflow (1:1).
          const wf = await deps.db.workflow.create({
            data: { organizationId: org.id, name: `W${i}` },
            select: { id: true },
          });
          const team = await deps.db.team.create({
            data: {
              organizationId: org.id,
              name: `T${i}`,
              key: `T${i}`,
              workflowId: wf.id,
              visibility: t.public ? 'PUBLIC' : 'PRIVATE',
              archivedAt: t.archived ? new Date() : null,
            },
            select: { id: true },
          });
          teams.push(team.id);
        }
        for (const [u, t, lead] of s.teamMemberships) {
          await deps.db.teamMembership.createMany({
            data: [
              {
                organizationId: org.id,
                teamId: pick(teams, t),
                userId: pick(users, u).id,
                role: lead ? 'LEAD' : 'MEMBER',
              },
            ],
            skipDuplicates: true,
          });
        }
        for (const [i, p] of s.projects.entries()) {
          const project = await deps.db.project.create({
            data: {
              organizationId: org.id,
              name: `Project ${i}`,
              leadId: p.lead === null ? null : pick(users, p.lead).id,
              createdById: org.owner.id,
            },
            select: { id: true },
          });
          const teamIds = [...new Set(p.teams.map((t) => pick(teams, t)))];
          await deps.db.projectTeam.createMany({
            data: teamIds.map((teamId) => ({
              organizationId: org.id,
              projectId: project.id,
              teamId,
            })),
          });
          const memberIds = [...new Set(p.members.map((m) => pick(users, m).id))];
          await deps.db.projectMember.createMany({
            data: memberIds.map((userId) => ({
              organizationId: org.id,
              projectId: project.id,
              userId,
            })),
          });
        }
        for (const [i, sp] of s.spaces.entries()) {
          const space = await deps.db.space.create({
            data: {
              organizationId: org.id,
              name: `Space ${i}`,
              visibility: sp.public ? 'PUBLIC' : 'PRIVATE',
              createdById: org.owner.id,
            },
            select: { id: true },
          });
          const members = new Map(sp.members.map(([u, role]) => [pick(users, u).id, role]));
          await deps.db.spaceMember.createMany({
            data: [...members].map(([userId, role]) => ({
              organizationId: org.id,
              spaceId: space.id,
              userId,
              role,
            })),
          });
        }
        for (const [i, c] of s.channels.entries()) {
          const channel = await deps.db.channel.create({
            data: {
              organizationId: org.id,
              type: c.type,
              ...(c.type === 'DM' ? { dmKey: `dm-${i}` } : { name: `c${i}`, nameKey: `c${i}` }),
            },
            select: { id: true },
          });
          const memberIds = [...new Set(c.members.map((m) => pick(users, m).id))];
          await deps.db.channelMember.createMany({
            data: memberIds.map((userId) => ({
              organizationId: org.id,
              channelId: channel.id,
              userId,
            })),
          });
        }

        for (const user of users) {
          const loaded = await loadPrincipal(deps.db, user.id, org.id);
          const p = loaded!.principal;

          const allTeams = await deps.db.team.findMany({
            where: { organizationId: org.id },
            select: { id: true, visibility: true, archivedAt: true },
          });
          const policyTeams = allTeams
            .filter((t) => authorize(p, 'read', { kind: 'team', team: teamAttrs(t) }).allow)
            .map((t) => t.id)
            .sort();
          const sqlTeams = (await accessibleTeamIds(deps.db, p)).sort();
          expect(sqlTeams).toEqual(policyTeams);

          const allProjects = await deps.db.project.findMany({
            where: { organizationId: org.id },
            select: { id: true, ...PROJECT_ATTR_SELECT },
          });
          const policyProjects = allProjects
            .filter(
              (pr) => authorize(p, 'read', { kind: 'project', project: projectAttrs(pr) }).allow,
            )
            .map((pr) => pr.id)
            .sort();
          const sqlProjects = (
            await deps.db.project.findMany({
              where: projectVisibilityWhere(p, sqlTeams),
              select: { id: true },
            })
          )
            .map((r) => r.id)
            .sort();
          expect(sqlProjects).toEqual(policyProjects);

          const allSpaces = await deps.db.space.findMany({
            where: { organizationId: org.id },
            select: {
              id: true,
              visibility: true,
              createdById: true,
              members: { select: { userId: true, role: true } },
            },
          });
          const policySpaces = allSpaces
            .filter(
              (sp) => authorize(p, 'read', { kind: 'space', space: spaceAttrs(sp, user.id) }).allow,
            )
            .map((sp) => sp.id)
            .sort();
          expect((await accessibleSpaceIds(deps.db, p)).sort()).toEqual(policySpaces);

          const allChannels = await deps.db.channel.findMany({
            where: { organizationId: org.id },
            select: {
              id: true,
              type: true,
              archivedAt: true,
              members: { where: { userId: user.id }, select: { role: true } },
            },
          });
          const policyChannels = allChannels
            .filter(
              (c) =>
                authorize(p, 'read', {
                  kind: 'channel',
                  channel: channelAttrs(c, c.members[0] ?? null),
                }).allow,
            )
            .map((c) => c.id)
            .sort();
          expect((await accessibleChannelIds(deps.db, p)).sort()).toEqual(policyChannels);
        }
      }),
      { numRuns: 30 },
    );
  });
});
