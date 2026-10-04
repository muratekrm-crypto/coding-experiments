'use client';

import type { CommentDto } from '@nexus/shared/schemas';
import type { RichTextDoc } from '@nexus/shared/rich-text';
import { MoreHorizontal, Reply, SmilePlus } from 'lucide-react';
import { useState } from 'react';
import { useMembers } from '@/lib/api/hooks/org';
import { useCommentActions } from '@/lib/api/hooks/issues';
import { toastError } from '@/lib/errors';
import { formatDateTime, formatRelative } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import { useOrgContext } from '@/lib/org-context';
import { isEmptyDoc, RichTextView } from '../editor/rich-text-view';
import { RichTextEditor } from '../editor/rich-text-editor';
import { Avatar } from '../ui/avatar';
import { Button } from '../ui/button';
import { useConfirm } from '../ui/confirm';
import { Menu, MenuContent, MenuItem, MenuTrigger } from '../ui/menu';
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover';

/*
 * Comment thread shared by issues, documents and project updates: top-level comments
 * with one level of replies, reactions, editing and deletion (own comments; admins may
 * delete others' through the API's policy).
 */

const QUICK_REACTIONS = ['👍', '❤️', '🎉', '😄', '👀', '🚀'];

export interface CommentTarget {
  kind: 'issue' | 'document' | 'projectUpdate';
  id: string;
}

function Composer({
  target,
  cacheKey,
  parentId,
  onDone,
  focusOnMount,
  disabled,
}: {
  target: CommentTarget;
  cacheKey: readonly unknown[];
  parentId?: string;
  onDone?: () => void;
  focusOnMount?: boolean;
  disabled?: boolean;
}) {
  const { t } = useI18n();
  const members = useMembers();
  const actions = useCommentActions(target, cacheKey);
  const [doc, setDoc] = useState<RichTextDoc | null>(null);
  const [key, setKey] = useState(0);
  const submit = async () => {
    if (!doc || isEmptyDoc(doc)) return;
    try {
      await actions.create.mutateAsync({ body: doc, ...(parentId ? { parentId } : {}) });
      setDoc(null);
      setKey((k) => k + 1);
      onDone?.();
    } catch (err) {
      toastError(err, t);
    }
  };
  const mentions = (members.data ?? []).map((m) => ({
    id: m.userId,
    name: m.name,
    avatarUrl: m.avatarUrl,
  }));
  return (
    <div className="rounded-lg border border-border bg-canvas p-2 focus-within:border-accent">
      <RichTextEditor
        key={key}
        label={parentId ? t('issues.reply') : t('issues.comment')}
        value={null}
        onChange={setDoc}
        placeholder={parentId ? t('comments.replyPlaceholder') : t('issues.leaveComment')}
        mentions={mentions}
        toolbar={false}
        focusOnMount={focusOnMount ?? false}
        editable={!disabled}
        onSubmit={() => void submit()}
        contentClassName="min-h-10 px-1 text-sm"
      />
      <div className="mt-1 flex justify-end gap-2">
        {onDone ? (
          <Button size="sm" variant="ghost" onClick={onDone}>
            {t('common.cancel')}
          </Button>
        ) : null}
        <Button
          size="sm"
          variant="primary"
          onClick={() => void submit()}
          loading={actions.create.isPending}
          disabled={!doc || isEmptyDoc(doc)}
        >
          {parentId ? t('issues.reply') : t('issues.comment')}
        </Button>
      </div>
    </div>
  );
}

function CommentItem({
  comment,
  replies,
  target,
  cacheKey,
  canComment,
}: {
  comment: CommentDto;
  replies: CommentDto[];
  target: CommentTarget;
  cacheKey: readonly unknown[];
  canComment: boolean;
}) {
  const { t, locale } = useI18n();
  const { me, org } = useOrgContext();
  const confirm = useConfirm();
  const members = useMembers();
  const actions = useCommentActions(target, cacheKey);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<RichTextDoc | null>(null);
  const [replying, setReplying] = useState(false);
  const mine = comment.author?.id === me.id;
  const canModerate = org.viewerRole === 'OWNER' || org.viewerRole === 'ADMIN';
  const names = new Map((members.data ?? []).map((m) => [m.userId, m.name]));
  const mentions = (members.data ?? []).map((m) => ({
    id: m.userId,
    name: m.name,
    avatarUrl: m.avatarUrl,
  }));

  if (comment.deletedAt) {
    return (
      <div className="flex flex-col gap-2">
        <p className="text-sm italic text-subtle">{t('comments.deleted')}</p>
        <Replies replies={replies} target={target} cacheKey={cacheKey} canComment={canComment} />
      </div>
    );
  }

  return (
    <article
      className="flex gap-3"
      aria-label={t('comments.by', { name: comment.author?.name ?? '—' })}
    >
      <Avatar user={comment.author} size="md" decorative />
      <div className="min-w-0 flex-1">
        <header className="flex items-center gap-2 text-[13px]">
          <span className="font-medium">{comment.author?.name ?? '—'}</span>
          <time
            dateTime={comment.createdAt}
            title={formatDateTime(comment.createdAt, locale, me.timezone)}
            className="text-subtle"
          >
            {formatRelative(comment.createdAt, locale)}
          </time>
          {comment.editedAt ? <span className="text-subtle">{t('chat.edited')}</span> : null}
          {mine || canModerate ? (
            <Menu>
              <MenuTrigger
                className="ml-auto rounded p-1 text-subtle hover:bg-surface-2 hover:text-fg"
                aria-label={t('common.more')}
              >
                <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
              </MenuTrigger>
              <MenuContent align="end">
                {mine ? (
                  <MenuItem
                    onSelect={() => {
                      setDraft(comment.body as RichTextDoc);
                      setEditing(true);
                    }}
                  >
                    {t('common.edit')}
                  </MenuItem>
                ) : null}
                <MenuItem
                  danger
                  onSelect={async () => {
                    if (
                      await confirm({
                        title: t('comments.deleteTitle'),
                        danger: true,
                        confirmLabel: t('common.delete'),
                      })
                    ) {
                      actions.remove.mutate(comment.id, { onError: (e) => toastError(e, t) });
                    }
                  }}
                >
                  {t('common.delete')}
                </MenuItem>
              </MenuContent>
            </Menu>
          ) : null}
        </header>
        {editing ? (
          <div className="mt-1 rounded-lg border border-border p-2">
            <RichTextEditor
              label={t('common.edit')}
              value={comment.body as RichTextDoc}
              onChange={setDraft}
              mentions={mentions}
              toolbar={false}
              focusOnMount
              contentClassName="text-sm"
            />
            <div className="mt-1 flex justify-end gap-2">
              <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>
                {t('common.cancel')}
              </Button>
              <Button
                size="sm"
                variant="primary"
                loading={actions.update.isPending}
                onClick={() =>
                  draft &&
                  actions.update.mutate(
                    { id: comment.id, body: draft },
                    { onSuccess: () => setEditing(false), onError: (e) => toastError(e, t) },
                  )
                }
              >
                {t('common.save')}
              </Button>
            </div>
          </div>
        ) : (
          <RichTextView
            doc={comment.body}
            className="mt-0.5 text-sm"
            mentionName={(id) => names.get(id)}
          />
        )}
        <div className="mt-1.5 flex flex-wrap items-center gap-1">
          {comment.reactions.map((r) => {
            const reacted = r.userIds.includes(me.id);
            return (
              <button
                key={r.emoji}
                type="button"
                aria-pressed={reacted}
                aria-label={t('comments.reaction', { emoji: r.emoji, count: r.count })}
                onClick={() =>
                  actions.react.mutate(
                    { id: comment.id, emoji: r.emoji, on: !reacted },
                    { onError: (e) => toastError(e, t) },
                  )
                }
                className={`inline-flex h-6 items-center gap-1 rounded-full border px-2 text-xs ${reacted ? 'border-accent bg-accent-soft text-accent' : 'border-border text-muted hover:bg-surface-2'}`}
              >
                <span aria-hidden="true">{r.emoji}</span>
                {r.count}
              </button>
            );
          })}
          {canComment ? (
            <Popover>
              <PopoverTrigger
                className="rounded p-1 text-subtle hover:bg-surface-2 hover:text-fg"
                aria-label={t('comments.addReaction')}
              >
                <SmilePlus className="h-3.5 w-3.5" aria-hidden="true" />
              </PopoverTrigger>
              <PopoverContent className="flex gap-1 p-1.5">
                {QUICK_REACTIONS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    className="rounded p-1 text-base hover:bg-surface-2"
                    aria-label={emoji}
                    onClick={() =>
                      actions.react.mutate(
                        { id: comment.id, emoji, on: true },
                        { onError: (e) => toastError(e, t) },
                      )
                    }
                  >
                    {emoji}
                  </button>
                ))}
              </PopoverContent>
            </Popover>
          ) : null}
          {canComment && !comment.parentId ? (
            <button
              type="button"
              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs text-subtle hover:bg-surface-2 hover:text-fg"
              onClick={() => setReplying(true)}
            >
              <Reply className="h-3 w-3" aria-hidden="true" />
              {t('issues.reply')}
            </button>
          ) : null}
        </div>
        <Replies replies={replies} target={target} cacheKey={cacheKey} canComment={canComment} />
        {replying ? (
          <div className="mt-2">
            <Composer
              target={target}
              cacheKey={cacheKey}
              parentId={comment.id}
              focusOnMount
              onDone={() => setReplying(false)}
            />
          </div>
        ) : null}
      </div>
    </article>
  );
}

function Replies({
  replies,
  target,
  cacheKey,
  canComment,
}: {
  replies: CommentDto[];
  target: CommentTarget;
  cacheKey: readonly unknown[];
  canComment: boolean;
}) {
  if (replies.length === 0) return null;
  return (
    <div className="mt-3 flex flex-col gap-3 border-l-2 border-border pl-4">
      {replies.map((r) => (
        <CommentItem
          key={r.id}
          comment={r}
          replies={[]}
          target={target}
          cacheKey={cacheKey}
          canComment={canComment}
        />
      ))}
    </div>
  );
}

export function CommentThread({
  comments,
  target,
  cacheKey,
  canComment,
}: {
  comments: CommentDto[];
  target: CommentTarget;
  cacheKey: readonly unknown[];
  canComment: boolean;
}) {
  const roots = comments.filter((c) => !c.parentId);
  const repliesOf = (id: string) => comments.filter((c) => c.parentId === id);
  return (
    <div className="flex flex-col gap-5">
      {roots.map((c) => (
        <CommentItem
          key={c.id}
          comment={c}
          replies={repliesOf(c.id)}
          target={target}
          cacheKey={cacheKey}
          canComment={canComment}
        />
      ))}
      {canComment ? <Composer target={target} cacheKey={cacheKey} /> : null}
    </div>
  );
}
