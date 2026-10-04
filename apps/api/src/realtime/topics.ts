import { AppError, canDo, services, type CoreDeps, type OrgContext } from '@nexus/core';
import type { ParsedTopic } from '@nexus/shared';

/*
 * Subscription authorization. A topic string from a client is never trusted: it is
 * parsed, the resource is loaded scoped to the connection's organization, and the
 * shared policy must allow `read` — the same checks the REST API applies. Hidden and
 * missing resources are indistinguishable (NOT_FOUND).
 */

export type TopicDecision =
  { ok: true; canWrite: boolean } | { ok: false; code: 'NOT_FOUND' | 'FORBIDDEN' };

export async function authorizeTopic(
  deps: CoreDeps,
  ctx: OrgContext,
  topic: ParsedTopic,
): Promise<TopicDecision> {
  try {
    switch (topic.kind) {
      case 'org':
        return topic.id === ctx.orgId
          ? { ok: true, canWrite: false }
          : { ok: false, code: 'NOT_FOUND' };
      case 'user':
        return topic.id === ctx.principal.userId
          ? { ok: true, canWrite: false }
          : { ok: false, code: 'NOT_FOUND' };
      case 'team':
        await services.teams.loadTeam(deps, ctx, topic.id);
        return { ok: true, canWrite: false };
      case 'project':
        await services.projects.loadProject(deps, ctx, topic.id);
        return { ok: true, canWrite: false };
      case 'issue':
        await services.issueCommon.resolveIssue(deps, ctx, topic.id);
        return { ok: true, canWrite: false };
      case 'channel': {
        const { attrs } = await services.chat.loadChannel(deps.db, ctx, topic.id);
        return {
          ok: true,
          canWrite: canDo(ctx.principal, 'create', { kind: 'message', channel: attrs }),
        };
      }
      case 'document': {
        const doc = await services.docs.loadDocument(deps, ctx, topic.id);
        const canWrite =
          doc.archivedAt === null &&
          canDo(ctx.principal, 'update', {
            kind: 'document',
            space: doc.spaceRef,
            document: { createdById: doc.createdById },
          });
        return { ok: true, canWrite };
      }
    }
  } catch (err) {
    if (err instanceof AppError && (err.code === 'NOT_FOUND' || err.code === 'FORBIDDEN'))
      return { ok: false, code: err.code };
    throw err;
  }
}
