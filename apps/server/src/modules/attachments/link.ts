import { and, eq, inArray, isNull } from 'drizzle-orm';
import { schema, type Executor } from '@nexus/db';
import { ValidationError } from '../../lib/errors';

export type AttachmentTarget =
  | { type: 'issue'; id: string }
  | { type: 'comment'; id: string }
  | { type: 'message'; id: string }
  | { type: 'document'; id: string };

/**
 * Attach previously uploaded (pending) files to a piece of content. Only the uploader's own
 * pending attachments in the same organization can be linked; anything else is rejected so
 * one user cannot hijack another user's upload (or another tenant's).
 * Call inside the transaction that creates/updates the target.
 */
export async function linkAttachments(
  tx: Executor,
  input: {
    organizationId: string;
    uploaderId: string;
    attachmentIds: readonly string[];
    target: AttachmentTarget;
  },
): Promise<void> {
  const ids = [...new Set(input.attachmentIds)];
  if (ids.length === 0) return;
  if (ids.length > 20) throw new ValidationError('Too many attachments (max 20)');
  const column = {
    issue: { issueId: input.target.id },
    comment: { commentId: input.target.id },
    message: { messageId: input.target.id },
    document: { documentId: input.target.id },
  }[input.target.type];
  const rows = await tx
    .update(schema.attachments)
    .set({ ...column, status: 'linked' })
    .where(
      and(
        inArray(schema.attachments.id, ids),
        eq(schema.attachments.organizationId, input.organizationId),
        eq(schema.attachments.uploaderId, input.uploaderId),
        eq(schema.attachments.status, 'pending'),
        isNull(schema.attachments.deletedAt),
      ),
    )
    .returning({ id: schema.attachments.id });
  if (rows.length !== ids.length) {
    throw new ValidationError('One or more attachments are invalid, already used, or not yours');
  }
}
