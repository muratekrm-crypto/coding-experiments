import type { RichTextDoc } from '@nexus/shared';
import type { Comment, CommentThreadDto, CommentView } from '../model';

/** Deterministic comment fixtures. */
export const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
export const ISSUE = uuid(500);
export const ME = { id: uuid(1), name: 'Me', avatarUrl: null };
export const ADA = { id: uuid(2), name: 'Ada', avatarUrl: null };

export const doc = (text: string): RichTextDoc => ({
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
});

const at = (n: number) => new Date(Date.UTC(2026, 0, 1, 0, 0, n)).toISOString();

export function comment(n: number, overrides: Partial<Comment> = {}): Comment {
  return {
    id: uuid(n),
    target: { type: 'issue', id: ISSUE },
    parentId: null,
    author: ADA,
    body: doc(`comment ${n}`) as Comment['body'],
    bodyText: `comment ${n}`,
    createdAt: at(n),
    updatedAt: at(n),
    editedAt: null,
    deletedAt: null,
    reactions: [],
    attachments: [],
    ...overrides,
  };
}

export function thread(n: number, replies: Comment[] = [], overrides: Partial<Comment> = {}) {
  return { ...comment(n, overrides), replies, replyCount: replies.length } as CommentThreadDto;
}

export function pending(clientId: string, n: number, parentId: string | null = null): CommentView {
  return {
    ...comment(n, { id: `local-${clientId}`, author: ME, parentId }),
    clientId,
    draft: { clientId, parentId, body: doc(`draft ${n}`), attachmentIds: [] },
  };
}
