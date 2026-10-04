'use client';

import { orgRoutes, orgUrl } from '@nexus/shared';
import { formatRoom } from '@nexus/shared/realtime';
import { CommentThread } from '@/components/comments';
import { useOrg } from '@/lib/org/org-provider';

/**
 * Comments on one project update (the shared CommentThread). Updates share the project's
 * realtime room; archived projects keep their comments read-only. Several threads share the
 * Updates page, so a `#comment-<id>` link is only revealed by the thread that has it.
 */
export function UpdateCommentsSlot({
  orgId,
  projectId,
  updateId,
  archived,
  canComment,
  headingLevel = 4,
}: {
  orgId: string;
  projectId: string;
  updateId: string;
  /** The project is archived: comments are read-only. */
  archived: boolean;
  /** The viewer may comment on the project (shared policy). */
  canComment: boolean;
  /** One below the update's own heading. */
  headingLevel?: 3 | 4;
}) {
  const { org } = useOrg();
  return (
    <CommentThread
      orgId={orgId}
      target={{ type: 'project_update', id: updateId }}
      room={formatRoom('project', projectId)}
      readOnly={archived}
      canComment={canComment}
      headingLevel={headingLevel}
      sharedPage
      commentLink={(commentId) =>
        orgUrl(org.slug, orgRoutes.project(projectId, 'updates', `comment-${commentId}`))
      }
      className="mt-2 border-t border-border pt-3"
    />
  );
}
