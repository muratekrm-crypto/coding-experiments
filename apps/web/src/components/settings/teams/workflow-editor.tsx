'use client';

import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  WORKFLOW_STATE_TYPES,
  type WorkflowStateType,
  type WorkflowViolation,
} from '@nexus/shared';
import type { teamsContract } from '@nexus/shared/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, GripVertical, Pencil, Plus, Star, Trash2 } from 'lucide-react';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Button, IconButton } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field, FormError } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Badge, Checkbox, Skeleton } from '@/components/ui/misc';
import { toast } from '@/components/ui/toast';
import { ApiError, buildQuery, http, orgPath } from '@/lib/api/client';
import { dataKeys, useWorkflowStates } from '@/lib/api/org-data';
import type { MessageKey, TranslateVars } from '@/lib/i18n';
import { useT } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { cn } from '@/lib/utils/cn';
import { adminKeys } from '../queries';
import { ColorDot, ColorPicker, errorMessage, nativeSelectClass } from '../shared';
import {
  applyOrder,
  canBeDefault,
  groupStates,
  moveByStep,
  moveOnto,
  replacementCandidates,
  violationsAfter,
  violationsFromDetails,
  type WorkflowState,
} from '../lib/workflow';
import { teamContext } from './team-context';

type Team = teamsContract.Team;
type T = (key: MessageKey, vars?: TranslateVars) => string;

/** Human message for a workflow rule violation. */
export function describeViolation(v: WorkflowViolation, t: T): string {
  switch (v.code) {
    case 'empty':
      return t('admin.workflow.violations.empty');
    case 'too_many_states':
      return t('admin.workflow.violations.tooMany', { max: v.max });
    case 'missing_group':
      return v.group === 'initial'
        ? t('admin.workflow.violations.missingInitial')
        : t('admin.workflow.violations.missingGroup', {
            group: t(`admin.workflow.types.${v.group}`),
          });
    case 'default_count':
      return v.count === 0
        ? t('admin.workflow.violations.noDefault')
        : t('admin.workflow.violations.manyDefaults');
    case 'default_not_initial':
      return t('admin.workflow.violations.defaultNotInitial');
    case 'duplicate_name':
      return t('admin.workflow.violations.duplicateName', { name: v.name });
    case 'invalid_name':
      return t('admin.workflow.violations.invalidName');
    case 'invalid_color':
      return t('admin.workflow.violations.invalidColor');
  }
}

export function WorkflowEditor({ team }: { team: Team }) {
  const t = useT();
  const { org, can } = useOrg();
  const orgId = org.organizationId;
  const queryClient = useQueryClient();
  const states = useWorkflowStates(team.id);
  const key = dataKeys.states(orgId, team.id);
  const canManage = can('administer', { kind: 'team', team: teamContext(team) });
  const [announcement, setAnnouncement] = useState('');
  const [editing, setEditing] = useState<WorkflowState | null>(null);
  const [adding, setAdding] = useState<WorkflowStateType | null>(null);
  const [deleting, setDeleting] = useState<WorkflowState | null>(null);
  /** Focus to restore after a keyboard move re-renders the list. */
  const pendingFocus = useRef<{ id: string; dir: 'up' | 'down' } | null>(null);
  const list = states.data ?? [];
  const groups = groupStates(list);

  useEffect(() => {
    const p = pendingFocus.current;
    if (!p) return;
    pendingFocus.current = null;
    const preferred = document.getElementById(
      `wf-move-${p.dir}-${p.id}`,
    ) as HTMLButtonElement | null;
    const fallback = document.getElementById(
      `wf-move-${p.dir === 'up' ? 'down' : 'up'}-${p.id}`,
    ) as HTMLButtonElement | null;
    (preferred && !preferred.disabled ? preferred : fallback)?.focus();
  }, [states.data]);

  const reorder = useMutation({
    mutationFn: (stateIds: string[]) =>
      http.post<{ data: WorkflowState[] }>(orgPath(orgId, 'teams', team.id, 'states', 'reorder'), {
        stateIds,
      }),
    onMutate: async (stateIds) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<WorkflowState[]>(key);
      queryClient.setQueryData<WorkflowState[]>(key, (old) =>
        old ? applyOrder(old, stateIds) : old,
      );
      return { previous };
    },
    onError: (err, _ids, context) => {
      if (context?.previous) queryClient.setQueryData(key, context.previous);
      setAnnouncement(t('admin.workflow.reorderFailed'));
      toast.error(`${t('admin.workflow.reorderFailed')} ${errorMessage(err, t)}`);
    },
    onSuccess: (res) => queryClient.setQueryData(key, res.data),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: key }),
  });

  const setDefault = useMutation({
    mutationFn: (state: WorkflowState) =>
      http.post<{ data: WorkflowState[] }>(
        orgPath(orgId, 'teams', team.id, 'states', state.id, 'default'),
      ),
    onSuccess: (res, state) => {
      queryClient.setQueryData(key, res.data);
      const message = t('admin.workflow.defaultSet', { name: state.name });
      setAnnouncement(message);
      toast.success(message);
    },
    onError: (err) => toast.error(errorMessage(err, t)),
  });

  const announceMove = (state: WorkflowState, ids: string[]) => {
    const groupIds = ids.filter((id) => list.find((s) => s.id === id)?.type === state.type);
    setAnnouncement(
      t('admin.workflow.moved', {
        name: state.name,
        position: groupIds.indexOf(state.id) + 1,
        count: groupIds.length,
        group: t(`admin.workflow.types.${state.type}`),
      }),
    );
  };

  const moveStep = (state: WorkflowState, step: -1 | 1) => {
    const ids = moveByStep(list, state.id, step);
    if (!ids) return;
    pendingFocus.current = { id: state.id, dir: step < 0 ? 'up' : 'down' };
    announceMove(state, ids);
    reorder.mutate(ids);
  };

  const onDragEnd = (event: DragEndEvent) => {
    if (!event.over) return;
    const ids = moveOnto(list, String(event.active.id), String(event.over.id));
    const state = list.find((s) => s.id === event.active.id);
    if (!ids || !state) return;
    announceMove(state, ids);
    reorder.mutate(ids);
  };

  if (states.isLoading) return <Skeleton className="h-64 w-full" />;
  if (states.isError)
    return (
      <p role="alert" className="text-sm text-danger">
        {errorMessage(states.error, t)}
      </p>
    );

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h2 className="text-base font-semibold">{t('admin.workflow.title')}</h2>
        <p className="mt-1 text-sm text-fg-muted">
          {canManage ? t('admin.workflow.description') : t('admin.common.readOnly')}
        </p>
      </div>
      <p aria-live="polite" role="status" className="sr-only">
        {announcement}
      </p>
      {groups.map((group) => (
        <WorkflowGroup
          key={group.type}
          type={group.type}
          states={group.states}
          canManage={canManage}
          busy={reorder.isPending}
          onDragEnd={onDragEnd}
          onMove={moveStep}
          onEdit={setEditing}
          onDelete={setDeleting}
          onSetDefault={(s) => setDefault.mutate(s)}
          onAdd={() => setAdding(group.type)}
        />
      ))}
      {canManage ? (
        <>
          <StateDialog
            key={editing?.id ?? (adding ? `new-${adding}` : 'closed')}
            team={team}
            states={list}
            state={editing}
            presetType={adding}
            open={editing !== null || adding !== null}
            onClose={() => {
              setEditing(null);
              setAdding(null);
            }}
            onSaved={(message) => setAnnouncement(message)}
          />
          <DeleteStateDialog
            key={deleting?.id ?? 'none'}
            team={team}
            states={list}
            state={deleting}
            onClose={() => setDeleting(null)}
            onDeleted={(message) => setAnnouncement(message)}
          />
        </>
      ) : null}
    </div>
  );
}

function WorkflowGroup({
  type,
  states,
  canManage,
  busy,
  onDragEnd,
  onMove,
  onEdit,
  onDelete,
  onSetDefault,
  onAdd,
}: {
  type: WorkflowStateType;
  states: WorkflowState[];
  canManage: boolean;
  busy: boolean;
  onDragEnd: (e: DragEndEvent) => void;
  onMove: (s: WorkflowState, step: -1 | 1) => void;
  onEdit: (s: WorkflowState) => void;
  onDelete: (s: WorkflowState) => void;
  onSetDefault: (s: WorkflowState) => void;
  onAdd: () => void;
}) {
  const t = useT();
  const dndId = useId();
  const headingId = useId();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const nameOf = (id: string | number) => states.find((s) => s.id === id)?.name ?? '';
  const positionOf = (id: string | number) => states.findIndex((s) => s.id === id) + 1;
  const announcements: Announcements = {
    onDragStart: ({ active }) => t('admin.workflow.dnd.start', { name: nameOf(active.id) }),
    onDragOver: ({ active, over }) =>
      over
        ? t('admin.workflow.dnd.over', {
            name: nameOf(active.id),
            position: positionOf(over.id),
            count: states.length,
          })
        : undefined,
    onDragEnd: ({ active, over }) =>
      over
        ? t('admin.workflow.dnd.end', {
            name: nameOf(active.id),
            position: positionOf(over.id),
            count: states.length,
          })
        : undefined,
    onDragCancel: ({ active }) => t('admin.workflow.dnd.cancel', { name: nameOf(active.id) }),
  };
  return (
    <section aria-labelledby={headingId} className="rounded-xl border border-border bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-2 sm:px-4">
        <div>
          <h3 id={headingId} className="text-sm font-semibold">
            {t(`admin.workflow.types.${type}`)}
          </h3>
          <p className="text-xs text-fg-muted">{t(`admin.workflow.typeDescriptions.${type}`)}</p>
        </div>
        {canManage ? (
          <Button
            size="sm"
            variant="ghost"
            leftIcon={<Plus className="h-3.5 w-3.5" aria-hidden="true" />}
            onClick={onAdd}
            aria-label={t('admin.workflow.addTo', { group: t(`admin.workflow.types.${type}`) })}
          >
            {t('admin.workflow.add')}
          </Button>
        ) : null}
      </div>
      {states.length === 0 ? (
        <p className="px-4 py-3 text-sm text-fg-muted">{t('admin.workflow.emptyGroup')}</p>
      ) : (
        <DndContext
          id={dndId}
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={onDragEnd}
          accessibility={{
            announcements,
            screenReaderInstructions: { draggable: t('admin.workflow.dnd.instructions') },
          }}
        >
          <SortableContext items={states.map((s) => s.id)} strategy={verticalListSortingStrategy}>
            <ul aria-labelledby={headingId} className="divide-y divide-border">
              {states.map((state, index) => (
                <StateRow
                  key={state.id}
                  state={state}
                  first={index === 0}
                  last={index === states.length - 1}
                  canManage={canManage}
                  busy={busy}
                  onMove={onMove}
                  onEdit={onEdit}
                  onDelete={onDelete}
                  onSetDefault={onSetDefault}
                />
              ))}
            </ul>
          </SortableContext>
        </DndContext>
      )}
    </section>
  );
}

function StateRow({
  state,
  first,
  last,
  canManage,
  busy,
  onMove,
  onEdit,
  onDelete,
  onSetDefault,
}: {
  state: WorkflowState;
  first: boolean;
  last: boolean;
  canManage: boolean;
  busy: boolean;
  onMove: (s: WorkflowState, step: -1 | 1) => void;
  onEdit: (s: WorkflowState) => void;
  onDelete: (s: WorkflowState) => void;
  onSetDefault: (s: WorkflowState) => void;
}) {
  const t = useT();
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: state.id, disabled: !canManage });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        'flex flex-wrap items-center gap-2 bg-surface px-2 py-2 last:rounded-b-xl sm:px-3',
        isDragging && 'relative z-10 shadow-card',
      )}
      data-testid={`state-${state.name}`}
    >
      {canManage ? (
        <button
          type="button"
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          aria-label={t('admin.workflow.dragHandle', { name: state.name })}
          className="inline-flex h-7 w-6 cursor-grab touch-none items-center justify-center rounded text-fg-subtle hover:bg-surface-hover active:cursor-grabbing"
        >
          <GripVertical className="h-4 w-4" aria-hidden="true" />
        </button>
      ) : null}
      <ColorDot color={state.color} className="h-3.5 w-3.5" />
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2 text-sm font-medium">
          <span className="truncate">{state.name}</span>
          {state.isDefault ? (
            <Badge tone="accent">
              <Star className="h-3 w-3" aria-hidden="true" />
              {t('admin.workflow.default')}
            </Badge>
          ) : null}
        </span>
        <span className="block text-xs text-fg-muted">
          {t('admin.workflow.issueCount', { count: state.issueCount })}
        </span>
      </span>
      {canManage ? (
        <span className="flex items-center gap-0.5">
          <IconButton
            id={`wf-move-up-${state.id}`}
            size="icon-sm"
            label={t('admin.workflow.moveUp', { name: state.name })}
            icon={<ArrowUp className="h-3.5 w-3.5" />}
            disabled={first || busy}
            onClick={() => onMove(state, -1)}
          />
          <IconButton
            id={`wf-move-down-${state.id}`}
            size="icon-sm"
            label={t('admin.workflow.moveDown', { name: state.name })}
            icon={<ArrowDown className="h-3.5 w-3.5" />}
            disabled={last || busy}
            onClick={() => onMove(state, 1)}
          />
          {canBeDefault(state) && !state.isDefault ? (
            <IconButton
              size="icon-sm"
              label={t('admin.workflow.makeDefault', { name: state.name })}
              icon={<Star className="h-3.5 w-3.5" />}
              onClick={() => onSetDefault(state)}
            />
          ) : null}
          <IconButton
            size="icon-sm"
            label={t('admin.workflow.edit', { name: state.name })}
            icon={<Pencil className="h-3.5 w-3.5" />}
            onClick={() => onEdit(state)}
          />
          <IconButton
            size="icon-sm"
            label={t('admin.workflow.delete', { name: state.name })}
            icon={<Trash2 className="h-3.5 w-3.5" />}
            className="text-danger"
            onClick={() => onDelete(state)}
          />
        </span>
      ) : null}
    </li>
  );
}

function StateDialog({
  team,
  states,
  state,
  presetType,
  open,
  onClose,
  onSaved,
}: {
  team: Team;
  states: WorkflowState[];
  state: WorkflowState | null;
  presetType: WorkflowStateType | null;
  open: boolean;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const t = useT();
  const { org } = useOrg();
  const orgId = org.organizationId;
  const queryClient = useQueryClient();
  const [name, setName] = useState(state?.name ?? '');
  const [color, setColor] = useState(state?.color ?? '#64748b');
  const [type, setType] = useState<WorkflowStateType>(state?.type ?? presetType ?? 'unstarted');
  const [isDefault, setIsDefault] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const change = state
    ? ({
        kind: 'update',
        id: state.id,
        patch: { name, color, type },
      } as const)
    : ({
        kind: 'create',
        name,
        color,
        type,
        isDefault: isDefault && canBeDefault({ type }),
      } as const);
  const localViolations = violationsAfter(states, change);

  const save = useMutation({
    mutationFn: () => {
      if (state) {
        const patch: Record<string, unknown> = {};
        if (name.trim() !== state.name) patch.name = name.trim();
        if (color !== state.color) patch.color = color;
        if (type !== state.type) patch.type = type;
        // Nothing changed: the API rejects empty updates, and there is nothing to save.
        if (Object.keys(patch).length === 0) return Promise.resolve({ data: state });
        return http.patch<{ data: WorkflowState }>(
          orgPath(orgId, 'teams', team.id, 'states', state.id),
          patch,
        );
      }
      return http.post<{ data: WorkflowState }>(orgPath(orgId, 'teams', team.id, 'states'), {
        name: name.trim(),
        color,
        type,
        isDefault: isDefault && canBeDefault({ type }),
      });
    },
    onSuccess: async (res) => {
      await queryClient.invalidateQueries({ queryKey: dataKeys.states(orgId, team.id) });
      await queryClient.invalidateQueries({ queryKey: adminKeys.team(orgId, team.id) });
      const message = state
        ? t('admin.workflow.updated', { name: res.data.name })
        : t('admin.workflow.created', { name: res.data.name });
      toast.success(message);
      onSaved(message);
      onClose();
    },
  });

  const serverViolations =
    save.error instanceof ApiError ? violationsFromDetails(save.error.details) : [];
  const fieldErrors = save.error instanceof ApiError ? save.error.fieldErrors() : {};
  const shownViolations = submitted ? localViolations : [];
  const nameViolation = [...shownViolations, ...serverViolations].find(
    (v) => v.code === 'duplicate_name' || v.code === 'invalid_name',
  );
  const otherViolations = [...shownViolations, ...serverViolations].filter(
    (v) => v.code !== 'duplicate_name' && v.code !== 'invalid_name',
  );
  const nameError =
    fieldErrors.name ??
    (nameViolation ? describeViolation(nameViolation, t) : null) ??
    (save.error instanceof ApiError && save.error.code === 'already_exists'
      ? save.error.message
      : null);
  const formError =
    otherViolations.length > 0
      ? [...new Set(otherViolations.map((v) => describeViolation(v, t)))].join(' ')
      : save.error && !nameError && serverViolations.length === 0
        ? errorMessage(save.error, t)
        : null;

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (!name.trim() || localViolations.length > 0) return;
    save.mutate();
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={
        state ? t('admin.workflow.editTitle', { name: state.name }) : t('admin.workflow.addTitle')
      }
    >
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        <FormError message={formError} />
        <Field label={t('admin.workflow.name')} required error={nameError}>
          <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} autoFocus />
        </Field>
        <Field
          label={t('admin.workflow.type')}
          description={state && type !== state.type ? t('admin.workflow.retypeWarning') : undefined}
        >
          <select
            className={nativeSelectClass}
            value={type}
            onChange={(e) => setType(e.target.value as WorkflowStateType)}
          >
            {WORKFLOW_STATE_TYPES.map((ty) => (
              <option key={ty} value={ty}>
                {t(`admin.workflow.types.${ty}`)}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t('admin.workflow.color')}>
          <ColorPicker value={color} onChange={setColor} />
        </Field>
        {!state && canBeDefault({ type }) ? (
          <label className="flex items-center gap-2 text-sm">
            <Checkbox
              checked={isDefault}
              onCheckedChange={setIsDefault}
              label={t('admin.workflow.makeNewDefault')}
            />
            {t('admin.workflow.makeNewDefault')}
          </label>
        ) : null}
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" variant="primary" loading={save.isPending} disabled={!name.trim()}>
            {state ? t('common.save') : t('admin.workflow.add')}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

function DeleteStateDialog({
  team,
  states,
  state,
  onClose,
  onDeleted,
}: {
  team: Team;
  states: WorkflowState[];
  state: WorkflowState | null;
  onClose: () => void;
  onDeleted: (message: string) => void;
}) {
  const t = useT();
  const { org } = useOrg();
  const orgId = org.organizationId;
  const queryClient = useQueryClient();
  const candidates = state ? replacementCandidates(states, state.id) : [];
  const [replacement, setReplacement] = useState(candidates[0]?.id ?? '');
  const violations = state ? violationsAfter(states, { kind: 'delete', id: state.id }) : [];
  const needsReplacement = (state?.issueCount ?? 0) > 0;
  const remove = useMutation({
    mutationFn: () =>
      http.delete<{ data: { movedIssues: number } }>(
        orgPath(orgId, 'teams', team.id, 'states', state!.id) +
          buildQuery({ replacementStateId: needsReplacement ? replacement : undefined }),
      ),
    onSuccess: async (res) => {
      await queryClient.invalidateQueries({ queryKey: dataKeys.states(orgId, team.id) });
      await queryClient.invalidateQueries({ queryKey: adminKeys.team(orgId, team.id) });
      const target = states.find((s) => s.id === replacement);
      const message =
        res.data.movedIssues > 0
          ? t('admin.workflow.deletedMoved', {
              name: state!.name,
              count: res.data.movedIssues,
              target: target?.name ?? '',
            })
          : t('admin.workflow.deleted', { name: state!.name });
      toast.success(message);
      onDeleted(message);
      onClose();
    },
  });
  const serverViolations =
    remove.error instanceof ApiError ? violationsFromDetails(remove.error.details) : [];
  const blocking = [...violations, ...serverViolations];
  const canConfirm = violations.length === 0 && (!needsReplacement || !!replacement);
  return (
    <Dialog
      open={state !== null}
      onOpenChange={(o) => !o && onClose()}
      title={t('admin.workflow.deleteTitle', { name: state?.name ?? '' })}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button
            variant="danger"
            disabled={!canConfirm}
            loading={remove.isPending}
            onClick={() => remove.mutate()}
          >
            {t('common.delete')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4 text-sm">
        <p className="text-fg-muted">
          {needsReplacement
            ? t('admin.workflow.deleteBodyIssues', { count: state?.issueCount ?? 0 })
            : t('admin.workflow.deleteBody')}
        </p>
        {blocking.length > 0 ? (
          <FormError
            message={[...new Set(blocking.map((v) => describeViolation(v, t)))].join(' ')}
          />
        ) : remove.error ? (
          <FormError message={errorMessage(remove.error, t)} />
        ) : null}
        {needsReplacement && violations.length === 0 ? (
          <Field label={t('admin.workflow.moveIssuesTo')} required>
            <select
              className={nativeSelectClass}
              value={replacement}
              onChange={(e) => setReplacement(e.target.value)}
            >
              {candidates.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({t(`admin.workflow.types.${c.type}`)})
                </option>
              ))}
            </select>
          </Field>
        ) : null}
      </div>
    </Dialog>
  );
}
