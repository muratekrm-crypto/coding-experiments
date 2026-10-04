'use client';

import type { RichTextDoc } from '@nexus/shared/rich-text';
import type { LabelDto, WorkflowStateDto } from '@nexus/shared/schemas';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { useLabels, useMembers, useTeams, useWorkflow } from '@/lib/api/hooks/org';
import { useCreateIssue } from '@/lib/api/hooks/issues';
import { errorMessage } from '@/lib/errors';
import { useT } from '@/lib/i18n';
import { useOrgContext, useOrgPath } from '@/lib/org-context';
import { setUi, useUi, type UiState } from '@/lib/ui-store';
import { isEmptyDoc } from '../editor/rich-text-view';
import { RichTextEditor } from '../editor/rich-text-editor';
import { Button } from '../ui/button';
import { Switch } from '../ui/controls';
import { Dialog, DialogContent } from '../ui/dialog';
import { FormError } from '../ui/field';
import { Picker } from '../ui/picker';
import {
  AssigneePicker,
  DueDateField,
  LabelPicker,
  PriorityPicker,
  ProjectPicker,
  StatePicker,
} from './pickers';

export function CreateIssueDialog() {
  const t = useT();
  const prefill = useUi((s) => s.createIssue);
  return (
    <Dialog open={prefill !== null} onOpenChange={(open) => !open && setUi({ createIssue: null })}>
      {prefill ? (
        <DialogContent title={t('issues.createIssue')} className="w-[min(720px,calc(100vw-2rem))]">
          <CreateIssueForm prefill={prefill} />
        </DialogContent>
      ) : null}
    </Dialog>
  );
}

function CreateIssueForm({ prefill }: { prefill: NonNullable<UiState['createIssue']> }) {
  const t = useT();
  const router = useRouter();
  const orgPath = useOrgPath();
  const { me } = useOrgContext();
  const teams = useTeams();
  const members = useMembers();
  const labels = useLabels();
  const create = useCreateIssue();

  const myTeams = (teams.data ?? []).filter((x) => !x.archivedAt && x.viewerRole !== null);
  const [teamId, setTeamId] = useState<string | null>(prefill.teamId ?? null);
  const effectiveTeamId = teamId ?? myTeams[0]?.id ?? teams.data?.[0]?.id ?? null;
  const workflow = useWorkflow(effectiveTeamId);
  const defaultState =
    workflow.data?.states.find((s) => s.id === prefill.stateId) ??
    workflow.data?.states.find((s) => s.isDefault) ??
    workflow.data?.states[0] ??
    null;

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState<RichTextDoc | null>(null);
  const [state, setState] = useState<WorkflowStateDto | null>(null);
  const [priority, setPriority] = useState(0);
  const [assigneeId, setAssigneeId] = useState<string | null>(null);
  const [labelIds, setLabelIds] = useState<string[]>([]);
  const [projectId, setProjectId] = useState<string | null>(prefill.projectId ?? null);
  const [dueDate, setDueDate] = useState<string | null>(prefill.dueDate ?? null);
  const [createMore, setCreateMore] = useState(false);
  const [editorKey, setEditorKey] = useState(0);
  const [titleError, setTitleError] = useState(false);

  const effectiveState =
    state && workflow.data?.states.some((s) => s.id === state.id) ? state : defaultState;
  const assignee = (members.data ?? []).find((m) => m.userId === assigneeId);
  const selectedLabels: LabelDto[] = (labels.data ?? []).filter((l) => labelIds.includes(l.id));
  const mentions = (members.data ?? []).map((m) => ({
    id: m.userId,
    name: m.name,
    avatarUrl: m.avatarUrl,
  }));

  const submit = async () => {
    if (!title.trim()) {
      setTitleError(true);
      return;
    }
    if (!effectiveTeamId) return;
    try {
      const issue = await create.mutateAsync({
        teamId: effectiveTeamId,
        title: title.trim(),
        ...(description && !isEmptyDoc(description) ? { description } : {}),
        ...(effectiveState ? { stateId: effectiveState.id } : {}),
        priority,
        assigneeId,
        labelIds,
        projectId,
        dueDate,
        ...(prefill.parentId ? { parentId: prefill.parentId } : {}),
      });
      toast.success(t('issues.createdToast', { identifier: issue.identifier }), {
        action: {
          label: t('common.open'),
          onClick: () => router.push(orgPath(`/issue/${issue.identifier}`)),
        },
      });
      if (createMore) {
        setTitle('');
        setDescription(null);
        setEditorKey((k) => k + 1);
      } else setUi({ createIssue: null });
    } catch {
      /* shown below */
    }
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
      className="flex flex-col gap-3"
    >
      <FormError message={create.error ? errorMessage(create.error, t) : null} />
      <div className="flex items-center gap-2">
        <Picker
          label={t('nav.teams')}
          options={(myTeams.length ? myTeams : (teams.data ?? [])).map((x) => ({
            value: x.id,
            label: x.name,
            hint: x.key,
          }))}
          value={effectiveTeamId}
          onChange={(v) => v && setTeamId(v)}
          trigger={
            <Button variant="secondary" size="sm">
              {teams.data?.find((x) => x.id === effectiveTeamId)?.key ?? '—'}
            </Button>
          }
        />
      </div>
      <input
        aria-label={t('issues.title')}
        aria-invalid={titleError || undefined}
        placeholder={t('issues.titlePlaceholder')}
        value={title}
        onChange={(e) => {
          setTitle(e.target.value);
          if (titleError) setTitleError(false);
        }}
        maxLength={500}
        data-autofocus
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
            e.preventDefault();
            void submit();
          }
        }}
        className="w-full bg-transparent text-lg font-semibold outline-none placeholder:text-subtle"
      />
      {titleError ? (
        <p role="alert" className="-mt-2 text-xs text-danger">
          {t('issues.titleRequired')}
        </p>
      ) : null}
      <RichTextEditor
        key={editorKey}
        label={t('issues.description')}
        value={description}
        onChange={setDescription}
        placeholder={t('issues.addDescription')}
        mentions={mentions}
        toolbar={false}
        onSubmit={() => void submit()}
        contentClassName="min-h-24 text-sm"
      />
      <div className="flex flex-wrap items-center gap-1 border-t border-border pt-3">
        {effectiveTeamId ? (
          <StatePicker
            teamId={effectiveTeamId}
            value={effectiveState}
            onChange={setState}
            variant="chip"
          />
        ) : null}
        <PriorityPicker value={priority} onChange={setPriority} variant="chip" />
        <AssigneePicker
          value={
            assignee
              ? { id: assignee.userId, name: assignee.name, avatarUrl: assignee.avatarUrl }
              : null
          }
          onChange={setAssigneeId}
          variant="chip"
        />
        {effectiveTeamId ? (
          <LabelPicker
            teamId={effectiveTeamId}
            value={selectedLabels}
            onChange={setLabelIds}
            variant="chip"
          />
        ) : null}
        <ProjectPicker value={projectId} onChange={setProjectId} variant="chip" />
        <div className="w-36">
          <DueDateField value={dueDate} onChange={setDueDate} label={t('issues.dueDate')} />
        </div>
        <button
          type="button"
          className="ml-1 rounded-md px-1.5 text-xs text-accent hover:underline"
          onClick={() => setAssigneeId(me.id)}
        >
          {t('issues.assignToMe')}
        </button>
      </div>
      <div className="-mx-5 -mb-4 mt-1 flex items-center justify-end gap-3 border-t border-border px-5 py-3">
        <label className="flex items-center gap-2 text-sm text-muted">
          <Switch checked={createMore} onCheckedChange={setCreateMore} />
          {t('issues.createMore')}
        </label>
        <Button
          type="submit"
          variant="primary"
          loading={create.isPending}
          disabled={!effectiveTeamId}
        >
          {t('issues.createIssue')}
        </Button>
      </div>
    </form>
  );
}
