'use client';

import { AlertCircle, Link2, MoreHorizontal, Pencil, Reply, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { memo, useId, useRef, type ReactNode } from 'react';
import { orgRoutes, orgUrl, type RichTextNode } from '@nexus/shared';
import {
  AttachmentList,
  EmojiPickerButton,
  ReactionBar,
  RelativeTime,
} from '@/components/conversation';
import { RichTextView } from '@/components/editor';
import { Avatar } from '@/components/ui/avatar';
import { Button, IconButton } from '@/components/ui/button';
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from '@/components/ui/menu';
import { toast } from '@/components/ui/toast';
import { useI18n } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { cn } from '@/lib/utils/cn';
import { CommentComposer, CommentEditForm } from './composer';
import { visibleReplies, type CommentView, type ThreadView } from './model';
import { useCommentsScope } from './scope';

/** One comment: header (author, time, edited), body or tombstone, attachments, reactions, actions. */
export const CommentItem = memo(function CommentItem({
  comment: c,
  isReply,
  position,
  footerExtra,
  children,
}: {
  comment: CommentView;
  isReply: boolean;
  /** Position in the enclosing feed (aria-posinset / aria-setsize). */
  position?: { index: number; total: number };
  /** Extra controls in the footer (e.g. the thread's Reply button). */
  footerExtra?: ReactNode;
  /** Nested content (replies) rendered inside the article. */
  children?: ReactNode;
}) {
  const { t, formatDate, formatRelative } = useI18n();
  const { org } = useOrg();
  const scope = useCommentsScope();
  const { controller, editing, setEditing, highlighted, orgId } = scope;
  const metaId = useId();
  const menuButton = useRef<HTMLButtonElement>(null);
  const tombstone = c.deletedAt !== null;
  const isEditing = editing === c.id && !tombstone;
  const mine = !!controller.me && c.author?.id === controller.me;
  const authorName = tombstone
    ? t('comments.item.tombstoneLabel')
    : (c.author?.name ?? t('comments.item.deletedUser'));
  const canEdit = scope.canEdit(c);
  const canDelete = scope.canDelete(c);
  const canReact = scope.canPost && !tombstone && !c.sendStatus;
  const articleId = c.sendStatus ? undefined : `comment-${c.id}`;

  const copyLink = () => {
    const url = new URL(scope.linkFor(c.id), window.location.origin).toString();
    void navigator.clipboard
      .writeText(url)
      .then(() => toast.success(t('comments.item.linkCopied')))
      .catch(() => toast.error(t('comments.item.copyFailed')));
  };

  const label = tombstone
    ? t('comments.item.tombstoneLabel')
    : t(isReply ? 'comments.item.replyLabel' : 'comments.item.label', {
        name: authorName,
        time: c.sendStatus ? t('comments.item.sending') : formatRelative(c.createdAt),
      });

  return (
    <article
      id={articleId}
      tabIndex={-1}
      aria-labelledby={metaId}
      aria-posinset={position?.index}
      aria-setsize={position?.total}
      aria-busy={c.sendStatus === 'pending' || !!c.pendingEdit || undefined}
      data-comment-id={c.id}
      className={cn(
        'group/comment relative scroll-mt-24 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-accent',
        'motion-safe:transition-colors motion-safe:duration-700',
        highlighted === c.id && 'bg-accent-soft ring-2 ring-accent',
      )}
    >
      <div className={cn('flex gap-2.5', isReply ? 'py-2' : 'p-3')}>
        {tombstone ? (
          <span
            aria-hidden="true"
            className="mt-0.5 inline-block h-7 w-7 shrink-0 rounded-full border border-dashed border-border-strong"
          />
        ) : (
          <Avatar
            name={authorName}
            src={c.author?.avatarUrl}
            id={c.author?.id}
            size={isReply ? 24 : 28}
            decorative
            className="mt-0.5 shrink-0"
          />
        )}
        <div className="min-w-0 flex-1">
          <header className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-sm">
            <span id={metaId} className="sr-only">
              {label}
            </span>
            <span
              className={cn(
                'font-semibold text-fg',
                tombstone && 'font-normal italic text-fg-muted',
              )}
            >
              {authorName}
              {mine && !tombstone ? (
                <span className="ml-1 font-normal text-fg-muted">({t('comments.item.you')})</span>
              ) : null}
            </span>
            {c.sendStatus ? null : (
              <a
                href={`#comment-${c.id}`}
                className="text-xs text-fg-muted hover:text-fg hover:underline"
              >
                <RelativeTime value={c.createdAt} />
              </a>
            )}
            {c.editedAt && !tombstone && !c.sendStatus ? (
              <span
                className="text-xs text-fg-subtle"
                title={t('comments.item.editedAt', {
                  date: formatDate(c.editedAt, { dateStyle: 'medium', timeStyle: 'short' }),
                })}
              >
                ({t('comments.item.edited')})
              </span>
            ) : null}
            {c.sendStatus === 'pending' ? (
              <span className="text-xs text-fg-muted">{t('comments.item.sending')}</span>
            ) : null}
          </header>

          {tombstone ? (
            <p className="mt-1 text-sm italic text-fg-muted">{t('comments.item.deletedBody')}</p>
          ) : isEditing ? (
            <CommentEditForm
              comment={c}
              onDone={() => {
                setEditing(null);
                requestAnimationFrame(() => document.getElementById(`comment-${c.id}`)?.focus());
              }}
            />
          ) : (
            <div className={cn('mt-1 text-sm', (c.sendStatus || c.pendingEdit) && 'opacity-70')}>
              <RichTextView
                doc={c.body as RichTextNode | null}
                renderMention={(m) =>
                  m.kind === 'user' && m.id ? (
                    <Link
                      href={orgUrl(org.slug, orgRoutes.person(m.id))}
                      className="mention rounded px-0.5 font-medium text-accent hover:underline"
                    >
                      @{m.label}
                    </Link>
                  ) : (
                    <span className="mention font-medium text-accent">@{m.label}</span>
                  )
                }
              />
            </div>
          )}

          {!tombstone && c.attachments.length > 0 ? (
            <AttachmentList orgId={orgId} attachments={c.attachments} className="mt-2" />
          ) : null}

          {c.sendStatus === 'failed' ? (
            <div
              role="alert"
              className="mt-2 flex flex-wrap items-center gap-2 rounded-md border border-danger/40 bg-danger-soft px-2 py-1.5 text-xs text-danger"
            >
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="min-w-0 flex-1">
                {t('comments.item.failed', { message: c.error ?? '' })}
              </span>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  if (c.clientId) void controller.retry(c.clientId);
                }}
              >
                {t('comments.item.retry')}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  if (c.clientId) controller.discard(c.clientId);
                }}
              >
                {t('comments.item.discard')}
              </Button>
            </div>
          ) : null}

          {!tombstone && !c.sendStatus && !isEditing ? (
            <div className="mt-1.5 flex flex-wrap items-center gap-1">
              <ReactionBar
                reactions={c.reactions.map((r) => ({
                  emoji: r.emoji,
                  count: r.count,
                  userIds: [],
                  reacted: r.reactedByMe,
                }))}
                canReact={canReact}
                showAdd={false}
                onToggle={(emoji, on) => controller.react(c.id, emoji, on)}
              />
              {canReact ? (
                <EmojiPickerButton
                  label={t('comments.item.addReaction')}
                  onSelect={(emoji) => controller.react(c.id, emoji, true)}
                  className="h-7 w-7 rounded-full"
                />
              ) : null}
              {footerExtra}
              <Menu>
                <MenuTrigger asChild>
                  <IconButton
                    ref={menuButton}
                    label={t('comments.item.actions')}
                    size="icon-sm"
                    icon={<MoreHorizontal className="h-4 w-4" />}
                  />
                </MenuTrigger>
                <MenuContent align="start">
                  <MenuItem icon={<Link2 className="h-3.5 w-3.5" />} onSelect={copyLink}>
                    {t('comments.item.copyLink')}
                  </MenuItem>
                  {canEdit ? (
                    <MenuItem
                      icon={<Pencil className="h-3.5 w-3.5" />}
                      onSelect={() => setEditing(c.id)}
                    >
                      {t('comments.item.edit')}
                    </MenuItem>
                  ) : null}
                  {canDelete ? (
                    <>
                      <MenuSeparator />
                      <MenuItem
                        destructive
                        icon={<Trash2 className="h-3.5 w-3.5" />}
                        onSelect={() => scope.requestDelete(c)}
                      >
                        {t('comments.item.delete')}
                      </MenuItem>
                    </>
                  ) : null}
                </MenuContent>
              </Menu>
            </div>
          ) : null}
          {children}
        </div>
      </div>
    </article>
  );
});

/** A thread: root comment, its replies (long threads collapsed) and the inline reply composer. */
export const ThreadItem = memo(function ThreadItem({
  thread,
  position,
}: {
  thread: ThreadView;
  position?: { index: number; total: number };
}) {
  const { t } = useI18n();
  const scope = useCommentsScope();
  const { expanded, setExpanded, replyingTo, setReplyingTo, canPost } = scope;
  const replyButton = useRef<HTMLButtonElement>(null);
  const isExpanded = expanded.has(thread.id);
  const { shown, hidden } = visibleReplies(thread.replies, isExpanded);
  const replying = replyingTo === thread.id;
  const repliesId = useId();
  const canReply = canPost && !thread.sendStatus;
  const rootName = thread.author?.name ?? t('comments.item.deletedUser');

  return (
    <CommentItem
      comment={thread}
      isReply={false}
      position={position}
      footerExtra={
        canReply && thread.deletedAt === null ? (
          <Button
            ref={replyButton}
            size="sm"
            variant="ghost"
            leftIcon={<Reply className="h-3.5 w-3.5" aria-hidden="true" />}
            aria-expanded={replying}
            onClick={() => setReplyingTo(replying ? null : thread.id)}
          >
            {t('comments.item.reply')}
          </Button>
        ) : null
      }
    >
      {thread.replies.length > 0 || replying ? (
        <div className="mt-2 border-l-2 border-border pl-3">
          {hidden > 0 ? (
            <Button
              size="sm"
              variant="ghost"
              aria-controls={repliesId}
              aria-expanded={false}
              onClick={() => setExpanded(thread.id, true)}
            >
              {t('comments.replies.showEarlier', { count: hidden })}
            </Button>
          ) : isExpanded && thread.replies.length > 4 ? (
            <Button
              size="sm"
              variant="ghost"
              aria-controls={repliesId}
              aria-expanded
              onClick={() => setExpanded(thread.id, false)}
            >
              {t('comments.replies.collapse')}
            </Button>
          ) : null}
          {shown.length > 0 ? (
            <ul id={repliesId} aria-label={t('comments.replies.label')} className="flex flex-col">
              {shown.map((r) => (
                <li key={r.clientId ?? r.id}>
                  <CommentItem comment={r} isReply />
                </li>
              ))}
            </ul>
          ) : null}
          {replying && thread.deletedAt === null ? (
            <div className="py-2">
              <CommentComposer
                parentId={thread.id}
                autoFocus
                label={t('comments.composer.replyLabel', { name: rootName })}
                placeholder={t('comments.composer.replyPlaceholder')}
                submitLabel={t('comments.composer.reply')}
                onCancel={() => {
                  setReplyingTo(null);
                  requestAnimationFrame(() => replyButton.current?.focus());
                }}
              />
            </div>
          ) : null}
        </div>
      ) : null}
    </CommentItem>
  );
});
