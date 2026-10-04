'use client';

import { useQueryClient } from '@tanstack/react-query';
import { CalendarDays, ChevronDown } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useId, useState, type ReactNode } from 'react';
import { compareDateOnly, orgRoutes, orgUrl } from '@nexus/shared';
import type { teamsContract } from '@nexus/shared/contracts';
import { RelativeTime, UserChip } from '@/components/conversation';
import {
  AssigneePicker,
  DueDatePicker,
  EstimatePicker,
  LabelPicker,
  MilestonePicker,
  ParentIssuePicker,
  PickerTrigger,
  PriorityPicker,
  ProjectPicker,
  StatePicker,
  TeamPicker,
} from '@/components/issues';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { toast } from '@/components/ui/toast';
import {
  issueKeys,
  useIssueMutations,
  type Issue,
  type IssuePatch,
  type PatchRefs,
} from '@/lib/api/issues';
import { useI18n } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { cn } from '@/lib/utils/cn';
import { useIssueCustomFields } from './api';
import { CustomFieldEditor } from './custom-fields';
import { RecurrenceField } from './recurrence';

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[minmax(0,7rem)_minmax(0,1fr)] items-center gap-2">
      <dt className="truncate text-xs text-fg-muted">{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  );
}

/**
 * Properties panel: every field is a labelled picker (accessible name "Field: value"); edits
 * go through the optimistic, version-guarded issue mutations. Moving to another team asks for
 * confirmation (new identifier) and follows the issue to its new URL. Below `lg` the panel
 * stacks under the content and can be collapsed.
 */
export function IssueProperties({
  orgId,
  issue,
  canEdit,
  excludeParentIds,
}: {
  orgId: string;
  issue: Issue;
  canEdit: boolean;
  /** Issues that cannot become the parent (the issue itself and its sub-issues). */
  excludeParentIds: readonly string[];
}) {
  const { t, formatCalendarDate } = useI18n();
  const { org } = useOrg();
  const router = useRouter();
  const m = useIssueMutations();
  const qc = useQueryClient();
  const headingId = useId();
  const panelId = useId();
  const [open, setOpen] = useState(true);
  const [moveTo, setMoveTo] = useState<teamsContract.Team | null>(null);
  const [moving, setMoving] = useState(false);
  const fields = useIssueCustomFields(orgId, issue.team.id);
  const disabled = !canEdit;

  const update = (patch: IssuePatch, refs?: PatchRefs) =>
    void m.update(issue, patch, refs).catch(() => undefined);

  const setDate = (field: 'dueDate' | 'startDate', value: string | null) => {
    const start = field === 'startDate' ? value : issue.startDate;
    const due = field === 'dueDate' ? value : issue.dueDate;
    if (start && due && compareDateOnly(start, due) > 0) {
      toast.error(t('issues.detail.properties.startAfterDue'));
      return;
    }
    update({ [field]: value });
  };

  const confirmMove = () => {
    if (!moveTo) return;
    const team = moveTo;
    setMoving(true);
    m.update(issue, { teamId: team.id })
      .then((updated) => {
        setMoveTo(null);
        // The page follows the issue to its new identifier without a loading flash.
        qc.setQueryData(issueKeys.detail(orgId, updated.identifier), updated);
        toast.success(t('issues.detail.moveTeam.moved', { identifier: updated.identifier }));
        router.replace(orgUrl(org.slug, orgRoutes.issue(updated.identifier)));
      })
      .catch(() => undefined)
      .finally(() => setMoving(false));
  };

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3">
      <h2 id={headingId} className="flex items-center justify-between text-sm font-medium">
        <span className="hidden lg:inline">{t('issues.detail.properties.title')}</span>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((o) => !o)}
          className="flex w-full items-center justify-between gap-2 rounded-md py-1 text-left lg:hidden"
        >
          {t('issues.detail.properties.title')}
          <ChevronDown
            aria-hidden="true"
            className={cn(
              'h-4 w-4 text-fg-muted motion-safe:transition-transform',
              open && 'rotate-180',
            )}
          />
        </button>
      </h2>
      <div id={panelId} className={cn('flex flex-col gap-3', !open && 'hidden lg:flex')}>
        <dl className="flex flex-col gap-1.5">
          <Row label={t('issues.fields.state')}>
            <StatePicker
              teamId={issue.team.id}
              value={issue.state.id}
              disabled={disabled}
              onChange={(s) => s.id !== issue.state.id && update({ stateId: s.id })}
            />
          </Row>
          <Row label={t('issues.fields.priority')}>
            <PriorityPicker
              value={issue.priority}
              disabled={disabled}
              onChange={(p) => p !== issue.priority && update({ priority: p })}
            />
          </Row>
          <Row label={t('issues.fields.assignee')}>
            <AssigneePicker
              value={issue.assignee?.id ?? null}
              disabled={disabled}
              onChange={(member) => update({ assigneeId: member?.userId ?? null })}
            />
          </Row>
          <Row label={t('issues.fields.labels')}>
            <LabelPicker
              teamId={issue.team.id}
              value={issue.labels.map((l) => l.id)}
              disabled={disabled}
              onToggle={(label, added) =>
                update(added ? { addLabelIds: [label.id] } : { removeLabelIds: [label.id] })
              }
            />
          </Row>
          <Row label={t('issues.fields.project')}>
            <ProjectPicker
              value={issue.project?.id ?? null}
              disabled={disabled}
              onChange={(p) => update({ projectId: p?.id ?? null })}
            />
          </Row>
          <Row label={t('issues.fields.milestone')}>
            <MilestonePicker
              projectId={issue.project?.id ?? null}
              value={issue.milestone?.id ?? null}
              disabled={disabled}
              onChange={(ms) => update({ milestoneId: ms?.id ?? null })}
            />
          </Row>
          <Row label={t('issues.fields.estimate')}>
            <EstimatePicker
              value={issue.estimate}
              disabled={disabled}
              onChange={(e) => update({ estimate: e })}
            />
          </Row>
          <Row label={t('issues.fields.dueDate')}>
            <DueDatePicker
              value={issue.dueDate}
              disabled={disabled}
              onChange={(d) => setDate('dueDate', d)}
            />
          </Row>
          <Row label={t('issues.fields.startDate')}>
            <DueDatePicker
              label={t('issues.fields.startDate')}
              value={issue.startDate}
              disabled={disabled}
              onChange={(d) => setDate('startDate', d)}
              trigger={
                <PickerTrigger
                  field={t('issues.fields.startDate')}
                  valueLabel={
                    issue.startDate
                      ? formatCalendarDate(issue.startDate)
                      : t('issues.detail.properties.noStartDate')
                  }
                  disabled={disabled}
                  icon={<CalendarDays className="h-3.5 w-3.5" />}
                />
              }
            />
          </Row>
          <Row label={t('issues.recurrence.field')}>
            <RecurrenceField
              issue={issue}
              disabled={disabled}
              onSave={(rule) =>
                m
                  .update(issue, { recurrence: rule })
                  .then(() =>
                    toast.success(
                      t(rule ? 'issues.recurrence.saved' : 'issues.recurrence.removed'),
                    ),
                  )
              }
            />
          </Row>
          <Row label={t('issues.fields.team')}>
            <TeamPicker
              value={issue.team.id}
              exclude={[issue.team.id]}
              disabled={disabled}
              onChange={(team) => team.id !== issue.team.id && setMoveTo(team)}
            />
          </Row>
          <Row label={t('issues.fields.parent')}>
            <ParentIssuePicker
              value={issue.parent}
              excludeIds={excludeParentIds}
              disabled={disabled}
              onChange={(p) =>
                p
                  ? update(
                      { parentId: p.id },
                      {
                        parent: {
                          id: p.id,
                          identifier: p.identifier,
                          title: p.title,
                          state: p.state,
                        },
                      },
                    )
                  : update({ parentId: null })
              }
            />
          </Row>
        </dl>

        {fields.data && fields.data.length > 0 ? (
          <div className="flex flex-col gap-1.5 border-t border-border pt-3">
            <h3 className="text-xs font-medium text-fg-muted">
              {t('issues.detail.properties.customFields')}
            </h3>
            {fields.data.map((def) => (
              <CustomFieldEditor
                key={def.id}
                def={def}
                value={issue.customFields[def.id]}
                disabled={disabled}
                onCommit={(value) => update({ customFields: { [def.id]: value } })}
              />
            ))}
          </div>
        ) : null}

        <dl className="flex flex-col gap-1.5 border-t border-border pt-3 text-xs">
          <Row label={t('issues.detail.properties.createdBy')}>
            {issue.creator ? (
              <UserChip user={issue.creator} size={16} className="text-xs" />
            ) : (
              <span className="text-fg-muted">{t('issues.detail.properties.unknownUser')}</span>
            )}
          </Row>
          <Row label={t('issues.detail.properties.created')}>
            <RelativeTime value={issue.createdAt} />
          </Row>
          <Row label={t('issues.detail.properties.updated')}>
            <RelativeTime value={issue.updatedAt} />
          </Row>
        </dl>
      </div>

      <ConfirmDialog
        open={moveTo !== null}
        onOpenChange={(o) => !o && setMoveTo(null)}
        destructive={false}
        title={t('issues.detail.moveTeam.title', {
          identifier: issue.identifier,
          team: moveTo?.name ?? '',
        })}
        body={t('issues.detail.moveTeam.body', { team: moveTo?.name ?? '' })}
        confirmLabel={t('issues.detail.moveTeam.confirm')}
        pending={moving}
        onConfirm={confirmMove}
      />
    </section>
  );
}
