'use client';

import type { labelsContract, teamsContract } from '@nexus/shared/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Archive, ArchiveRestore, Pencil, Plus, Tag, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Button, IconButton } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog } from '@/components/ui/dialog';
import { Field, FormError } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Badge, EmptyState, Skeleton, Switch } from '@/components/ui/misc';
import { toast } from '@/components/ui/toast';
import { http, orgPath } from '@/lib/api/client';
import { dataKeys } from '@/lib/api/org-data';
import { useT } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { useSettingsLabels } from './queries';
import { ColorDot, ColorPicker, errorMessage, formErrors } from './shared';
import { teamContext } from './teams/team-context';

type Label = labelsContract.Label;

/**
 * Label management for org-wide labels (no `team`) or one team's labels. Org-wide labels are
 * managed by owners/admins; team labels by the team's managers. Anyone who may contribute can
 * create labels.
 */
export function LabelsManager({ team }: { team?: teamsContract.Team }) {
  const t = useT();
  const { org, can } = useOrg();
  const orgId = org.organizationId;
  const queryClient = useQueryClient();
  const ctx = team ? teamContext(team) : null;
  const canCreate = can('create', { kind: 'label', team: ctx });
  const canManage = can('update', { kind: 'label', team: ctx });
  const [showArchived, setShowArchived] = useState(false);
  const [editing, setEditing] = useState<Label | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Label | null>(null);
  const labels = useSettingsLabels({ teamId: team?.id, includeArchived: showArchived });
  const rows = [...(labels.data ?? [])].sort(
    (a, b) => Number(!!a.archivedAt) - Number(!!b.archivedAt) || a.name.localeCompare(b.name),
  );

  const archive = useMutation({
    mutationFn: (label: Label) =>
      http.post<{ data: Label }>(
        orgPath(orgId, 'labels', label.id, label.archivedAt ? 'unarchive' : 'archive'),
      ),
    onSuccess: async (res) => {
      toast.success(
        res.data.archivedAt
          ? t('admin.labels.archivedToast', { name: res.data.name })
          : t('admin.labels.restoredToast', { name: res.data.name }),
      );
      await queryClient.invalidateQueries({ queryKey: dataKeys.labels(orgId) });
    },
    onError: (err) => toast.error(errorMessage(err, t)),
  });
  const remove = useMutation({
    mutationFn: (label: Label) => http.delete(orgPath(orgId, 'labels', label.id)),
    onSuccess: async (_d, label) => {
      setDeleting(null);
      toast.success(t('admin.labels.deleted', { name: label.name }));
      await queryClient.invalidateQueries({ queryKey: dataKeys.labels(orgId) });
    },
  });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {team ? (
          <div>
            <h2 className="text-base font-semibold">{t('admin.labels.teamTitle')}</h2>
            <p className="text-sm text-fg-muted">{t('admin.labels.teamDescription')}</p>
          </div>
        ) : (
          <span />
        )}
        {canCreate ? (
          <Button
            variant="primary"
            leftIcon={<Plus className="h-4 w-4" aria-hidden="true" />}
            onClick={() => setEditing('new')}
          >
            {t('admin.labels.create')}
          </Button>
        ) : null}
      </div>
      <label className="flex items-center gap-2 text-sm">
        <Switch
          checked={showArchived}
          onCheckedChange={setShowArchived}
          label={t('admin.labels.showArchived')}
        />
        {t('admin.labels.showArchived')}
      </label>
      {labels.isLoading ? (
        <Skeleton className="h-32 w-full" />
      ) : labels.isError ? (
        <p role="alert" className="text-sm text-danger">
          {errorMessage(labels.error, t)}
        </p>
      ) : rows.length === 0 ? (
        <EmptyState icon={<Tag className="h-8 w-8" />} title={t('admin.labels.empty')} />
      ) : (
        <ul
          aria-label={team ? t('admin.labels.teamTitle') : t('settings.labels')}
          className="divide-y divide-border rounded-xl border border-border bg-surface"
        >
          {rows.map((label) => (
            <li key={label.id} className="flex flex-wrap items-center gap-3 px-3 py-2.5 sm:px-4">
              <ColorDot color={label.color} className="h-3.5 w-3.5" />
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                  <span className="truncate">{label.name}</span>
                  {label.archivedAt ? (
                    <Badge tone="warning">{t('admin.labels.archived')}</Badge>
                  ) : null}
                </p>
                {label.description ? (
                  <p className="truncate text-xs text-fg-muted">{label.description}</p>
                ) : null}
              </div>
              {canManage ? (
                <span className="flex items-center gap-0.5">
                  {!label.archivedAt ? (
                    <IconButton
                      size="icon-sm"
                      label={t('admin.labels.editNamed', { name: label.name })}
                      icon={<Pencil className="h-3.5 w-3.5" />}
                      onClick={() => setEditing(label)}
                    />
                  ) : null}
                  <IconButton
                    size="icon-sm"
                    label={
                      label.archivedAt
                        ? t('admin.labels.restoreNamed', { name: label.name })
                        : t('admin.labels.archiveNamed', { name: label.name })
                    }
                    icon={
                      label.archivedAt ? (
                        <ArchiveRestore className="h-3.5 w-3.5" />
                      ) : (
                        <Archive className="h-3.5 w-3.5" />
                      )
                    }
                    disabled={archive.isPending}
                    onClick={() => archive.mutate(label)}
                  />
                  <IconButton
                    size="icon-sm"
                    className="text-danger"
                    label={t('admin.labels.deleteNamed', { name: label.name })}
                    icon={<Trash2 className="h-3.5 w-3.5" />}
                    onClick={() => setDeleting(label)}
                  />
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      <LabelDialog
        key={editing === null ? 'closed' : editing === 'new' ? 'new' : editing.id}
        label={editing === 'new' ? null : editing}
        open={editing !== null}
        teamId={team?.id ?? null}
        onClose={() => setEditing(null)}
      />
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => {
          if (!o) {
            setDeleting(null);
            remove.reset();
          }
        }}
        title={t('admin.labels.deleteTitle', { name: deleting?.name ?? '' })}
        body={t('admin.labels.deleteBody')}
        confirmLabel={t('common.delete')}
        pending={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting)}
      >
        <FormError message={remove.error ? errorMessage(remove.error, t) : null} />
      </ConfirmDialog>
    </div>
  );
}

function LabelDialog({
  label,
  open,
  teamId,
  onClose,
}: {
  label: Label | null;
  open: boolean;
  teamId: string | null;
  onClose: () => void;
}) {
  const t = useT();
  const { org } = useOrg();
  const orgId = org.organizationId;
  const queryClient = useQueryClient();
  const [name, setName] = useState(label?.name ?? '');
  const [color, setColor] = useState(label?.color ?? '#3b82f6');
  const [description, setDescription] = useState(label?.description ?? '');
  const save = useMutation({
    mutationFn: () =>
      label
        ? http.patch<{ data: Label }>(orgPath(orgId, 'labels', label.id), {
            name: name.trim(),
            color,
            description: description.trim() || null,
          })
        : http.post<{ data: Label }>(orgPath(orgId, 'labels'), {
            name: name.trim(),
            color,
            description: description.trim() || null,
            teamId,
          }),
    onSuccess: async (res) => {
      toast.success(
        label
          ? t('admin.labels.updated', { name: res.data.name })
          : t('admin.labels.created', { name: res.data.name }),
      );
      await queryClient.invalidateQueries({ queryKey: dataKeys.labels(orgId) });
      onClose();
    },
  });
  const { fields, form } = formErrors(save.error, t);
  const conflict =
    save.error && (save.error as { code?: string }).code === 'already_exists'
      ? save.error.message
      : null;
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (name.trim()) save.mutate();
  };
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={label ? t('admin.labels.editTitle', { name: label.name }) : t('admin.labels.create')}
    >
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        <FormError message={conflict ? null : form} />
        <Field label={t('admin.labels.name')} required error={fields.name ?? conflict}>
          <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoFocus />
        </Field>
        <Field label={t('admin.labels.color')} error={fields.color}>
          <ColorPicker value={color} onChange={setColor} />
        </Field>
        <Field label={t('admin.labels.description')} error={fields.description}>
          <Input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={255}
          />
        </Field>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" variant="primary" loading={save.isPending} disabled={!name.trim()}>
            {label ? t('common.save') : t('admin.labels.create')}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
