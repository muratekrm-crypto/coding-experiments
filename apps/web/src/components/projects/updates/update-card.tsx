'use client';

import { MoreHorizontal, Pencil, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import type { RichTextDoc } from '@nexus/shared';
import { RichTextEditor, RichTextView, type RichTextEditorHandle } from '@/components/editor';
import { Avatar } from '@/components/ui/avatar';
import { Button, IconButton } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Menu, MenuContent, MenuItem, MenuTrigger } from '@/components/ui/menu';
import { toast } from '@/components/ui/toast';
import { ApiError } from '@/lib/api/client';
import { useUpdateMutations, type ProjectHealth, type ProjectUpdate } from '@/lib/api/projects';
import { useAuth } from '@/lib/auth/auth-provider';
import { useI18n } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { cn } from '@/lib/utils/cn';
import { HealthBadge } from '../project-badges';
import { useCurrentProject } from '../project-shell';
import { UpdateCommentsSlot } from '../update-comments-slot';
import { HealthPicker } from './health-picker';

/** Who may edit / delete an update: authors edit their own; admins delete anyone's. */
export function updatePermissions(
  update: Pick<ProjectUpdate, 'author'>,
  viewer: { userId: string | null | undefined; canEdit: boolean; canAdminister: boolean },
): { canEdit: boolean; canDelete: boolean } {
  const own = !!viewer.userId && update.author?.id === viewer.userId;
  return {
    canEdit: viewer.canEdit && own,
    canDelete: viewer.canEdit && (own || viewer.canAdminister),
  };
}

/** One project update: health, author, time, rich text body; edit/delete per permissions. */
export function UpdateCard({
  update,
  headingLevel = 3,
  compact = false,
}: {
  update: ProjectUpdate;
  headingLevel?: 2 | 3;
  compact?: boolean;
}) {
  const { t, formatDate, formatRelative } = useI18n();
  const { org } = useOrg();
  const { user } = useAuth();
  const { project, canEdit, canAdminister, canComment } = useCurrentProject();
  const mutations = useUpdateMutations(project.id);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const perms = updatePermissions(update, { userId: user?.id, canEdit, canAdminister });
  const Heading = headingLevel === 2 ? 'h2' : 'h3';
  const author = update.author?.name ?? t('projects.updates.formerMember');
  const message = (err: unknown) =>
    err instanceof ApiError ? err.message : t('common.unknownError');

  return (
    <article
      aria-labelledby={`update-${update.id}`}
      className={cn('flex flex-col gap-2 rounded-xl border border-border bg-surface p-3 sm:p-4')}
    >
      <header className="flex flex-wrap items-center gap-2">
        <HealthBadge health={update.health} />
        <Heading id={`update-${update.id}`} className="flex min-w-0 items-center gap-1.5 text-sm">
          {update.author ? (
            <Avatar
              name={update.author.name}
              src={update.author.avatarUrl}
              id={update.author.id}
              size={20}
              decorative
            />
          ) : null}
          <span className="truncate font-medium">{author}</span>
        </Heading>
        <time
          dateTime={update.createdAt}
          title={formatDate(update.createdAt, { dateStyle: 'medium', timeStyle: 'short' })}
          className="text-xs text-fg-subtle"
        >
          {formatRelative(update.createdAt)}
        </time>
        {update.edited ? (
          <span className="text-xs text-fg-subtle">({t('projects.updates.edited')})</span>
        ) : null}
        {!compact && (perms.canEdit || perms.canDelete) ? (
          <div className="ml-auto">
            <Menu>
              <MenuTrigger asChild>
                <IconButton
                  size="icon-sm"
                  label={t('projects.updates.actions')}
                  icon={<MoreHorizontal className="h-4 w-4" />}
                />
              </MenuTrigger>
              <MenuContent align="end">
                {perms.canEdit ? (
                  <MenuItem icon={<Pencil className="h-4 w-4" />} onSelect={() => setEditing(true)}>
                    {t('projects.updates.edit')}
                  </MenuItem>
                ) : null}
                {perms.canDelete ? (
                  <MenuItem
                    destructive
                    icon={<Trash2 className="h-4 w-4" />}
                    onSelect={() => setDeleting(true)}
                  >
                    {t('projects.updates.delete')}
                  </MenuItem>
                ) : null}
              </MenuContent>
            </Menu>
          </div>
        ) : null}
      </header>
      {editing ? (
        <UpdateEditor
          initialHealth={update.health}
          initialBody={update.body as RichTextDoc}
          submitLabel={t('projects.updates.save')}
          pending={mutations.edit.isPending}
          onCancel={() => setEditing(false)}
          onSubmit={(health, body) =>
            mutations.edit.mutate(
              { id: update.id, health, body },
              {
                onSuccess: () => {
                  setEditing(false);
                  toast.success(t('projects.updates.saved'));
                },
                onError: (err) =>
                  toast.error(t('projects.updates.editFailed', { message: message(err) })),
              },
            )
          }
        />
      ) : (
        <RichTextView doc={update.body as RichTextDoc} className={compact ? 'line-clamp-6' : ''} />
      )}
      {!compact ? (
        <UpdateCommentsSlot
          orgId={org.organizationId}
          projectId={project.id}
          updateId={update.id}
          archived={!!project.archivedAt}
          canComment={canComment}
          headingLevel={headingLevel === 2 ? 3 : 4}
        />
      ) : null}
      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        title={t('projects.updates.deleteTitle')}
        body={t('projects.updates.deleteBody')}
        confirmLabel={t('projects.updates.delete')}
        pending={mutations.remove.isPending}
        onConfirm={() =>
          mutations.remove.mutate(update.id, {
            onSuccess: () => {
              setDeleting(false);
              toast.success(t('projects.updates.deleted'));
            },
            onError: (err) =>
              toast.error(t('projects.updates.deleteFailed', { message: message(err) })),
          })
        }
      />
    </article>
  );
}

/** Health + rich text form (post a new update or edit one). Mod+Enter submits. */
export function UpdateEditor({
  initialHealth = 'on_track',
  initialBody = null,
  submitLabel,
  pending,
  onSubmit,
  onCancel,
}: {
  initialHealth?: ProjectHealth;
  initialBody?: RichTextDoc | null;
  submitLabel: string;
  pending: boolean;
  onSubmit: (health: ProjectHealth, body: RichTextDoc, reset: () => void) => void;
  onCancel?: () => void;
}) {
  const { t } = useI18n();
  const { org } = useOrg();
  const [health, setHealth] = useState<ProjectHealth>(initialHealth);
  const [error, setError] = useState<string | null>(null);
  const editor = useRef<RichTextEditorHandle>(null);
  const submit = () => {
    if (pending) return;
    const doc = editor.current?.isEmpty() ? null : editor.current?.getJSON();
    if (!doc) {
      setError(t('projects.updates.bodyRequired'));
      editor.current?.focus();
      return;
    }
    setError(null);
    onSubmit(health, doc, () => {
      editor.current?.clear();
      setHealth(initialHealth);
    });
  };
  return (
    <div className="flex flex-col gap-3">
      <HealthPicker value={health} onChange={setHealth} />
      <div className="flex flex-col gap-1.5">
        <RichTextEditor
          ref={editor}
          value={initialBody}
          orgId={org.organizationId}
          ariaLabel={t('projects.updates.bodyLabel')}
          placeholder={t('projects.updates.placeholder')}
          onSubmit={submit}
          className="rounded-md border border-border px-2.5 py-2"
        />
        {error ? (
          <p role="alert" className="text-xs font-medium text-danger">
            {error}
          </p>
        ) : null}
      </div>
      <div className="flex justify-end gap-2">
        {onCancel ? (
          <Button variant="ghost" size="sm" onClick={onCancel}>
            {t('common.cancel')}
          </Button>
        ) : null}
        <Button variant="primary" size="sm" loading={pending} onClick={submit}>
          {submitLabel}
        </Button>
      </div>
    </div>
  );
}
