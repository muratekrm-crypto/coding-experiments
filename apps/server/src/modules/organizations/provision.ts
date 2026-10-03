import { DEFAULT_WORKFLOW, suggestTeamKey } from '@nexus/shared';
import { schema, type Executor } from '@nexus/db';

/**
 * Default content for a new organization: one team (with the default workflow), one public
 * document space and a #general channel, all owned by the creator. Gives a usable workspace
 * immediately after onboarding.
 */
export async function provisionOrganization(
  tx: Executor,
  orgId: string,
  orgName: string,
  ownerId: string,
): Promise<{ teamId: string; spaceId: string; channelId: string }> {
  const [team] = await tx
    .insert(schema.teams)
    .values({
      organizationId: orgId,
      name: orgName.slice(0, 120),
      key: suggestTeamKey(orgName),
      visibility: 'public',
      createdById: ownerId,
      color: '#5b5bd6',
    })
    .returning({ id: schema.teams.id });
  await tx
    .insert(schema.teamMembers)
    .values({ teamId: team!.id, userId: ownerId, organizationId: orgId, role: 'lead' });
  await createDefaultWorkflow(tx, orgId, team!.id);

  const [space] = await tx
    .insert(schema.spaces)
    .values({
      organizationId: orgId,
      name: 'General',
      icon: '📚',
      visibility: 'public',
      createdById: ownerId,
      description: 'Company-wide documents',
    })
    .returning({ id: schema.spaces.id });
  await tx
    .insert(schema.spaceMembers)
    .values({ spaceId: space!.id, userId: ownerId, organizationId: orgId, role: 'admin' });

  const [channel] = await tx
    .insert(schema.channels)
    .values({
      organizationId: orgId,
      type: 'public',
      name: 'general',
      topic: 'Company-wide announcements and work-based matters',
      createdById: ownerId,
    })
    .returning({ id: schema.channels.id });
  await tx
    .insert(schema.channelMembers)
    .values({ channelId: channel!.id, userId: ownerId, organizationId: orgId, role: 'admin' });

  return { teamId: team!.id, spaceId: space!.id, channelId: channel!.id };
}

export async function createDefaultWorkflow(
  tx: Executor,
  orgId: string,
  teamId: string,
): Promise<void> {
  await tx
    .insert(schema.workflowStates)
    .values(
      DEFAULT_WORKFLOW.map((s) => ({
        organizationId: orgId,
        teamId,
        name: s.name,
        type: s.type,
        color: s.color,
        position: s.position,
        isDefault: s.isDefault,
      })),
    );
}
