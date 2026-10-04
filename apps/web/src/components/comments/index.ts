/**
 * Comment threads for issues, documents and project updates.
 *
 * - `CommentThread` — complete section (heading, threads, composer) for one target.
 * - `useComments` + `CommentsScope` + `ThreadItem` / `CommentComposer` — building blocks for
 *   views that interleave comments with other items (the issue timeline).
 */
export { CommentThread, Feed, ReadOnlyNotice, type CommentThreadProps } from './comment-thread';
export { ThreadItem } from './comment-item';
export { CommentComposer } from './composer';
export { CommentsScope, LiveRegion, useAnnouncer, useCommentsScope } from './scope';
export {
  useComments,
  commentKeys,
  defaultCommentRoom,
  type CommentsController,
  type CommentTargetRef,
} from './use-comments';
export type { ThreadView, CommentView } from './model';
