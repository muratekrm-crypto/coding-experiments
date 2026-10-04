import { formatRoom } from '@nexus/shared/realtime';
import type { documentsContract } from '@nexus/shared/contracts';
import type { Executor } from '@nexus/db';
import type { AfterCommit, AppContext } from '../../context';
import { emit } from '../../events/catalog';
import type { EventActor } from '../../events/outbox';
import type { SnapshotResult } from './persistence';

/**
 * Realtime + domain-event helpers for the documents module.
 *
 * Rooms: `doc:<id>` receives meta/content events of one page; `space:<id>` receives tree
 * changes (sidebar). Both rooms require read access to the space, so publishing page titles
 * there never leaks content to users who cannot open the page. Personal state (favorites,
 * space membership of the caller) goes to `user:<id>`.
 */

export interface DocRef {
  id: string;
  title: string;
  spaceId: string;
}

export function actorIdOf(actor: EventActor): string | null {
  return actor.type === 'user' || actor.type === 'api_key' ? actor.id : null;
}

export function publishTreeChange(
  ctx: AppContext,
  hooks: AfterCommit,
  orgId: string,
  actor: EventActor | null,
  change: documentsContract.DocumentTreeChange,
): void {
  hooks.afterCommit(() =>
    ctx.realtime.publish([formatRoom('space', change.spaceId)], {
      type: 'document.tree_changed',
      orgId,
      actorId: actor ? actorIdOf(actor) : null,
      data: change,
    }),
  );
}

export function publishToDocs(
  ctx: AppContext,
  hooks: AfterCommit,
  orgId: string,
  actor: EventActor | null,
  docIds: readonly string[],
  type: string,
  data: unknown,
): void {
  if (docIds.length === 0) return;
  hooks.afterCommit(() =>
    ctx.realtime.publish(
      docIds.map((id) => formatRoom('doc', id)),
      { type, orgId, actorId: actor ? actorIdOf(actor) : null, data },
    ),
  );
}

export function publishToUser(
  ctx: AppContext,
  hooks: AfterCommit,
  orgId: string,
  userId: string,
  type: string,
  data: unknown,
): void {
  hooks.afterCommit(() =>
    ctx.realtime.publish([formatRoom('user', userId)], { type, orgId, actorId: userId, data }),
  );
}

export function emitDocumentUpdated(
  tx: Executor,
  orgId: string,
  actor: EventActor,
  doc: DocRef,
  changedFields: string[],
  mentionedUserIds?: string[],
): Promise<string> {
  return emit(tx, 'document.updated', {
    organizationId: orgId,
    aggregateType: 'document',
    aggregateId: doc.id,
    actor,
    payload: {
      document: { id: doc.id, title: doc.title, spaceId: doc.spaceId },
      changedFields,
      ...(mentionedUserIds && mentionedUserIds.length > 0 ? { mentionedUserIds } : {}),
    },
  });
}

/**
 * Side effects of a persisted content snapshot. Live editing snapshots every few seconds, so
 * the `document.updated` domain event (webhooks, notifications) is only emitted when the
 * change is meaningful: new mentions, an autosave version (≤ every 10 min), or an explicit
 * API write (`always`). Every snapshot notifies the doc room.
 */
export async function onContentSaved(
  ctx: AppContext,
  tx: Executor,
  hooks: AfterCommit,
  input: {
    orgId: string;
    doc: DocRef;
    actor: EventActor;
    snapshot: SnapshotResult;
    always: boolean;
  },
): Promise<void> {
  const { snapshot } = input;
  if (
    input.always ||
    snapshot.newlyMentionedUserIds.length > 0 ||
    (snapshot.autoVersionCreated && snapshot.contentChanged)
  ) {
    await emitDocumentUpdated(
      tx,
      input.orgId,
      input.actor,
      input.doc,
      ['content'],
      snapshot.newlyMentionedUserIds,
    );
  }
  const payload: documentsContract.DocumentContentSaved = {
    documentId: input.doc.id,
    revision: snapshot.revision,
    updatedAt: snapshot.updatedAt.toISOString(),
    updatedById: actorIdOf(input.actor),
  };
  publishToDocs(
    ctx,
    hooks,
    input.orgId,
    input.actor,
    [input.doc.id],
    'document.content_saved',
    payload,
  );
}
