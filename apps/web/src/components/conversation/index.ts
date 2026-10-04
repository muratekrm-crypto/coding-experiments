/**
 * Reusable conversation primitives (chat, comments, documents).
 *
 * - `ReactionBar` — grouped reactions with counts and toggle buttons (+ add-reaction picker).
 * - `EmojiPicker` / `EmojiPickerButton` — searchable, keyboard-navigable emoji grid with recents.
 * - `useAttachmentUploads` + `AttachmentUploader` / `AttachButton` — uploads with prechecks,
 *   progress, cancel, drag & drop and paste.
 * - `AttachmentList` — attachment cards with safe image previews and download links.
 * - `RelativeTime`, `UserChip`, `PresenceDot`, `AvatarStack` — small display helpers.
 */
export { ReactionBar, type ReactionBarProps, type ReactionGroup } from './reaction-bar';
export { EmojiPicker, EmojiPickerButton, type EmojiPickerProps } from './emoji-picker';
export { QUICK_REACTIONS, displayEmoji } from './emoji-data';
export { searchEmojis } from './emoji-search';
export {
  useAttachmentUploads,
  type AttachmentUploadsController,
  type UploadItem,
} from './use-attachment-uploads';
export {
  AttachmentUploader,
  AttachButton,
  type AttachmentUploaderProps,
} from './attachment-uploader';
export { AttachmentList, type AttachmentListProps } from './attachment-list';
export { RelativeTime } from './relative-time';
export { UserChip, PresenceDot, AvatarStack, type ChipUser } from './user-chip';
export { formatBytes } from './format';
