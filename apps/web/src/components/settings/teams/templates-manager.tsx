'use client';

import {
  extractPlainText,
  ISSUE_PRIORITIES,
  type IssuePriority,
  type RichTextDoc,
} from '@nexus/shared';
import type { teamsContract } from '@nexus/shared/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { FileText, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { RichTextEditor } from '@/components/editor';
import { Button, IconButton } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog } from '@/components/ui/dialog';
import { Field, FormError } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Badge, Checkbox, EmptyState, Skeleton } from '@/components/ui/misc';
import { toast } from '@/components/ui/toast';
import { http, orgPath } from '@/lib/api/client';
import {
  useMemberMap,
  useProjectOptions,
  useTeamLabels,
  useWorkflowStates,
} from '@/lib/api/org-data';
import { useAuth } from '@/lib/auth/auth-provider';
import { useT } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { adminKeys, useTeamMembers, useTemplates } from '../queries';
import { ColorDot, errorMessage, formErrors, nativeSelectClass } from '../shared';
import { teamContext } from './team-context';

type Team = teamsContract.Team;
type Template = teamsContract.IssueTemplate;
type Defaults = teamsContract.IssueTemplateDefaults;

export const PRIORITY_KEYS = {
  0: 'none',
  1: 'urgent',
  2: 'high',
  3: 'medium',
  4: 'low',
} as const satisfies Record<IssuePriority, string>;

export function TemplatesManager({ team }: { team: Team }) {
  const t = useT();
  const { org, can } = useOrg();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const orgId = org.organizationId;
  const ctx = teamContext(team);
  const templates = useTemplates(team.id);
  const states = useWorkflowStates(team.id);
  const canCreate = can('create', { kind: 'issueTemplate', team: ctx, isCreator: true });
  const [editing, setEditing] = useState<Template | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Template | null>(null);
  const remove = useMutation({
    mutationFn: (tpl: Template) =>
      http.delete(orgPath(orgId, 'teams', team.id, 'templates', tpl.id)),
    onSuccess: async (_d, tpl) => {
      setDeleting(null);
      toast.success(t('admin.templates.deleted', { name: tpl.name }));
      await queryClient.invalidateQueries({ queryKey: adminKeys.templates(orgId, team.id) });
    },
  });
  const rows = templates.data ?? [];
  const stateName = (id?: string) => states.data?.find((s) => s.id === id)?.name;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">{t('admin.templates.title')}</h2>
          <p className="text-sm text-fg-muted">{t('admin.templates.description')}</p>
        </div>
        {canCreate ? (
          <Button
            variant="primary"
            leftIcon={<Plus className="h-4 w-4" aria-hidden="true" />}
            onClick={() => setEditing('new')}
          >
            {t('admin.templates.create')}
          </Button>
        ) : null}
      </div>
      {templates.isLoading ? (
        <Skeleton className="h-32 w-full" />
      ) : templates.isError ? (
        <p role="alert" className="text-sm text-danger">
          {errorMessage(templates.error, t)}
        </p>
      ) : rows.length === 0 ? (
        <EmptyState icon={<FileText className="h-8 w-8" />} title={t('admin.templates.empty')} />
      ) : (
        <ul
          aria-label={t('admin.templates.title')}
          className="divide-y divide-border rounded-xl border border-border bg-surface"
        >
          {rows.map((tpl) => {
            const editable = can('update', {
              kind: 'issueTemplate',
              team: ctx,
              isCreator: tpl.createdById === user?.id,
            });
            const d = tpl.defaults;
            return (
              <li key={tpl.id} className="flex flex-wrap items-center gap-3 px-3 py-2.5 sm:px-4">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{tpl.name}</p>
                  <p className="mt-0.5 flex flex-wrap gap-1 text-xs text-fg-muted">
                    {tpl.title ? <span className="truncate">“{tpl.title}”</span> : null}
                    {d.priority !== undefined ? (
                      <Badge>{t(`admin.priority.${PRIORITY_KEYS[d.priority]}`)}</Badge>
                    ) : null}
                    {d.stateId && stateName(d.stateId) ? (
                      <Badge>{stateName(d.stateId)}</Badge>
                    ) : null}
                    {d.labelIds?.length ? (
                      <Badge>{t('admin.templates.labelCount', { count: d.labelIds.length })}</Badge>
                    ) : null}
                    {d.estimate !== undefined ? (
                      <Badge>{t('admin.templates.estimateValue', { value: d.estimate })}</Badge>
                    ) : null}
                  </p>
                </div>
                {editable ? (
                  <span className="flex items-center gap-0.5">
                    <IconButton
                      size="icon-sm"
                      label={t('admin.templates.editNamed', { name: tpl.name })}
                      icon={<Pencil className="h-3.5 w-3.5" />}
                      onClick={() => setEditing(tpl)}
                    />
                    <IconButton
                      size="icon-sm"
                      className="text-danger"
                      label={t('admin.templates.deleteNamed', { name: tpl.name })}
                      icon={<Trash2 className="h-3.5 w-3.5" />}
                      onClick={() => setDeleting(tpl)}
                    />
                  </span>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
      <TemplateDialog
        key={editing === null ? 'closed' : editing === 'new' ? 'new' : editing.id}
        team={team}
        template={editing === 'new' ? null : editing}
        open={editing !== null}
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
        title={t('admin.templates.deleteTitle', { name: deleting?.name ?? '' })}
        body={t('admin.templates.deleteBody')}
        confirmLabel={t('common.delete')}
        pending={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting)}
      >
        <FormError message={remove.error ? errorMessage(remove.error, t) : null} />
      </ConfirmDialog>
    </div>
  );
}

function TemplateDialog({
  team,
  template,
  open,
  onClose,
}: {
  team: Team;
  template: Template | null;
  open: boolean;
  onClose: () => void;
}) {
  const t = useT();
  const { org } = useOrg();
  const orgId = org.organizationId;
  const queryClient = useQueryClient();
  const states = useWorkflowStates(team.id);
  const labels = useTeamLabels(team.id);
  const projects = useProjectOptions();
  const teamMembers = useTeamMembers(team.id);
  const memberMap = useMemberMap();
  const d = template?.defaults ?? {};
  const [name, setName] = useState(template?.name ?? '');
  const [title, setTitle] = useState(template?.title ?? '');
  const [description, setDescription] = useState<RichTextDoc | null>(template?.description ?? null);
  const [priority, setPriority] = useState<string>(
    d.priority !== undefined ? String(d.priority) : '',
  );
  const [stateId, setStateId] = useState(d.stateId ?? '');
  const [assigneeId, setAssigneeId] = useState(d.assigneeId ?? '');
  const [projectId, setProjectId] = useState(d.projectId ?? '');
  const [estimate, setEstimate] = useState(d.estimate !== undefined ? String(d.estimate) : '');
  const [labelIds, setLabelIds] = useState<string[]>(d.labelIds ?? []);
  const assignees = (teamMembers.data?.pages.flatMap((p) => p.data) ?? []).filter(
    (m) => m.orgRole !== 'viewer',
  );

  const save = useMutation({
    mutationFn: () => {
      const defaults: Defaults = {};
      if (priority !== '') defaults.priority = Number(priority) as IssuePriority;
      if (stateId) defaults.stateId = stateId;
      if (assigneeId) defaults.assigneeId = assigneeId;
      if (projectId) defaults.projectId = projectId;
      if (estimate.trim() !== '') defaults.estimate = Number(estimate);
      if (labelIds.length) defaults.labelIds = labelIds;
      const hasText = description ? extractPlainText(description).trim().length > 0 : false;
      const body = {
        name: name.trim(),
        title: title.trim(),
        description: hasText ? description : null,
        defaults,
      };
      return template
        ? http.patch<{ data: Template }>(
            orgPath(orgId, 'teams', team.id, 'templates', template.id),
            body,
          )
        : http.post<{ data: Template }>(orgPath(orgId, 'teams', team.id, 'templates'), body);
    },
    onSuccess: async (res) => {
      toast.success(
        template
          ? t('admin.templates.updated', { name: res.data.name })
          : t('admin.templates.created', { name: res.data.name }),
      );
      await queryClient.invalidateQueries({ queryKey: adminKeys.templates(orgId, team.id) });
      onClose();
    },
  });
  const { fields, form } = formErrors(save.error, t);
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (name.trim()) save.mutate();
  };
  const assigneeName = assigneeId ? memberMap.get(assigneeId)?.name : undefined;

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={
        template
          ? t('admin.templates.editTitle', { name: template.name })
          : t('admin.templates.create')
      }
      className="sm:w-[min(720px,calc(100vw-2rem))]"
    >
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        <FormError message={form} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('admin.templates.name')} required error={fields.name}>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={120}
              autoFocus
            />
          </Field>
          <Field label={t('admin.templates.issueTitle')} error={fields.title}>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={255} />
          </Field>
        </div>
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium" aria-hidden="true">
            {t('admin.templates.issueDescription')}
          </span>
          <div className="rounded-md border border-border px-3 py-2">
            <RichTextEditor
              value={description}
              onChange={setDescription}
              orgId={orgId}
              ariaLabel={t('admin.templates.issueDescription')}
              placeholder={t('admin.templates.descriptionPlaceholder')}
            />
          </div>
          {fields.description ? (
            <p role="alert" className="text-xs font-medium text-danger">
              {fields.description}
            </p>
          ) : null}
        </div>
        <fieldset className="grid gap-4 sm:grid-cols-2">
          <legend className="mb-2 text-sm font-semibold">{t('admin.templates.defaults')}</legend>
          <Field label={t('admin.templates.priority')} error={fields['defaults.priority']}>
            <select
              className={nativeSelectClass}
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
            >
              <option value="">{t('admin.templates.notSet')}</option>
              {ISSUE_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {t(`admin.priority.${PRIORITY_KEYS[p]}`)}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t('admin.templates.state')} error={fields['defaults.stateId']}>
            <select
              className={nativeSelectClass}
              value={stateId}
              onChange={(e) => setStateId(e.target.value)}
            >
              <option value="">{t('admin.templates.teamDefault')}</option>
              {(states.data ?? []).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t('admin.templates.assignee')} error={fields['defaults.assigneeId']}>
            <select
              className={nativeSelectClass}
              value={assigneeId}
              onChange={(e) => setAssigneeId(e.target.value)}
            >
              <option value="">{t('admin.templates.unassigned')}</option>
              {assigneeId && !assignees.some((m) => m.userId === assigneeId) ? (
                <option value={assigneeId}>
                  {assigneeName ?? t('admin.templates.unknownUser')}
                </option>
              ) : null}
              {assignees.map((m) => (
                <option key={m.userId} value={m.userId}>
                  {m.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t('admin.templates.project')} error={fields['defaults.projectId']}>
            <select
              className={nativeSelectClass}
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
            >
              <option value="">{t('common.none')}</option>
              {(projects.data ?? []).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t('admin.templates.estimate')} error={fields['defaults.estimate']}>
            <Input
              type="number"
              min={0}
              max={1000}
              step="any"
              inputMode="decimal"
              value={estimate}
              onChange={(e) => setEstimate(e.target.value)}
              className="w-32"
            />
          </Field>
          <fieldset className="sm:col-span-2">
            <legend className="mb-1.5 text-sm font-medium">{t('admin.templates.labels')}</legend>
            {(labels.data ?? []).length === 0 ? (
              <p className="text-sm text-fg-muted">{t('admin.templates.noLabels')}</p>
            ) : (
              <ul className="flex max-h-40 flex-wrap gap-2 overflow-y-auto">
                {(labels.data ?? []).map((l) => (
                  <li key={l.id}>
                    <label className="flex items-center gap-1.5 rounded-md border border-border px-2 py-1 text-sm">
                      <Checkbox
                        checked={labelIds.includes(l.id)}
                        onCheckedChange={(on) =>
                          setLabelIds((prev) =>
                            on ? [...prev, l.id] : prev.filter((id) => id !== l.id),
                          )
                        }
                        label={l.name}
                      />
                      <ColorDot color={l.color} />
                      {l.name}
                    </label>
                  </li>
                ))}
              </ul>
            )}
            {fields['defaults.labelIds'] ? (
              <p role="alert" className="mt-1 text-xs font-medium text-danger">
                {fields['defaults.labelIds']}
              </p>
            ) : null}
          </fieldset>
        </fieldset>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" variant="primary" loading={save.isPending} disabled={!name.trim()}>
            {template ? t('common.save') : t('admin.templates.create')}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
