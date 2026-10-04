'use client';

import { orgRoutes, orgUrl } from '@nexus/shared';
import { MAX_ACTIONS_PER_RULE, MAX_CONDITIONS_PER_RULE } from '@nexus/shared/automation';
import { Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { FormError } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/misc';
import { toast } from '@/components/ui/toast';
import { errorMessage } from '@/components/settings/shared';
import { automationsContract } from '@nexus/shared/contracts';
import {
  conflictCurrent,
  useCreateAutomation,
  useStoreAutomation,
  useUpdateAutomation,
  type Automation,
} from '@/lib/api/automations';
import { ApiError } from '@/lib/api/client';
import { useLabels, useMembers, useProjectOptions, useWorkflowStates } from '@/lib/api/org-data';
import { useI18n } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { ControlError, ControlHint, ControlLabel, OptionSelect, describedBy } from './controls';
import { describeRule, triggerLabel, type Translate } from './describe';
import { EMPTY_REFERENCE_DATA, type ReferenceData } from './options';
import { ActionRow, ConditionRow, domId, type RowErrors } from './rows';
import {
  AUTOMATION_TRIGGERS,
  actionKey,
  automationToDraft,
  conditionKey,
  draftToInput,
  emptyAction,
  emptyCondition,
  emptyDraft,
  firstIssueKey,
  issuesByKey,
  moveItem,
  ruleInput,
  serverIssues,
  validateDraft,
  type AutomationTrigger,
  type DraftIssue,
  type MatchMode,
  type RuleDraft,
} from './rule-model';
import { useLookups, useTeamIndex } from './use-rule-data';

/** Name, description and rule (what the PATCH of the builder sends); `enabled` is toggled elsewhere. */
function contentKey(d: RuleDraft): string {
  const input = draftToInput(d);
  return JSON.stringify([input.name, input.description, input.rule]);
}

export function issueMessage(issue: DraftIssue, t: Translate): string {
  if (issue.code === 'server') {
    const message = issue.message ?? t('automations.errors.invalid');
    return issue.index !== undefined
      ? t('automations.errors.valueN', { n: issue.index + 1, message })
      : message;
  }
  return t(`automations.errors.${issue.code}`);
}

/**
 * Change the scope of a new rule: values that only made sense in the old scope are cleared —
 * workflow states and team ids (they belong to one team) and team labels (only the scope
 * team's labels, never another team's, are offered).
 */
export function rescope(
  draft: RuleDraft,
  teamId: string | null,
  teamLabelIds: ReadonlySet<string>,
): RuleDraft {
  if (draft.teamId === teamId) return draft;
  return {
    ...draft,
    teamId,
    conditions: draft.conditions.map((c) => {
      if (c.field === 'stateId' || c.field === 'teamId') return { ...c, values: [] };
      if (c.field === 'labelIds')
        return { ...c, values: c.values.filter((v) => !teamLabelIds.has(v)) };
      return c;
    }),
    actions: draft.actions.map((a) => ({
      ...a,
      stateId: '',
      labelId: teamLabelIds.has(a.labelId) ? '' : a.labelId,
    })),
  };
}

function Section({
  id,
  title,
  hint,
  children,
}: {
  id: string;
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <div>
        <h2 id={id} className="text-sm font-semibold">
          {title}
        </h2>
        {hint ? <p className="text-xs text-fg-muted">{hint}</p> : null}
      </div>
      {children}
    </section>
  );
}

export interface RuleBuilderProps {
  /** The saved rule (edit mode); absent when creating. */
  automation?: Automation;
  /** Starting point of a new rule (empty, from a template, or a team's scope). */
  initialDraft?: RuleDraft;
  /** Scopes the user may create rules in (create mode). */
  scopes?: { orgWide: boolean; teamIds: readonly string[] };
  onDirtyChange?: (dirty: boolean) => void;
}

/**
 * Rule builder: WHEN trigger, IF conditions (all/any), THEN ordered actions. Creates a rule or
 * saves an existing one with optimistic concurrency (`version`; a 409 opens a conflict
 * dialog). Errors from the shared schema and from the server's reference checks are shown at
 * the exact row/field; the first one receives focus.
 */
export function RuleBuilder({ automation, initialDraft, scopes, onDirtyChange }: RuleBuilderProps) {
  const { t, locale } = useI18n();
  const { org } = useOrg();
  const router = useRouter();
  const base = useId().replace(/:/g, '');
  const editing = !!automation;
  const startDraft = () =>
    automation ? automationToDraft(automation) : (initialDraft ?? emptyDraft());

  const [draft, setDraft] = useState<RuleDraft>(startDraft);
  const [baseDraft, setBaseDraft] = useState<RuleDraft>(startDraft);
  const [baseVersion, setBaseVersion] = useState(automation?.version ?? 0);
  const [seenVersion, setSeenVersion] = useState(automation?.version ?? 0);
  const [submitted, setSubmitted] = useState(false);
  const [server, setServer] = useState<DraftIssue[]>([]);
  const [formError, setFormError] = useState<string | null>(null);
  const [conflict, setConflict] = useState<Automation | null>(null);
  const [announcement, setAnnouncement] = useState('');

  const dirty = editing
    ? contentKey(draft) !== contentKey(baseDraft)
    : contentKey(draft) !== contentKey(baseDraft) || draft.teamId !== baseDraft.teamId;

  // A newer copy of the rule arrived (refetch, our own toggle, a save elsewhere): adopt it when
  // nothing is being edited, or only its version when its content is what we started from.
  if (automation && automation.version > seenVersion) {
    setSeenVersion(automation.version);
    const fresh = automationToDraft(automation);
    if (!dirty) {
      setDraft(fresh);
      setBaseDraft(fresh);
      setBaseVersion(automation.version);
    } else if (contentKey(fresh) === contentKey(baseDraft)) {
      setBaseVersion(automation.version);
    }
  }

  useEffect(() => onDirtyChange?.(dirty), [dirty, onDirtyChange]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  // Reference data for pickers and the summary.
  const members = useMembers();
  const labels = useLabels();
  const projects = useProjectOptions();
  const { teams } = useTeamIndex();
  const states = useWorkflowStates(draft.teamId);
  const data: ReferenceData = useMemo(
    () => ({
      ...EMPTY_REFERENCE_DATA,
      members: members.data ?? [],
      teams,
      states: draft.teamId ? (states.data ?? []) : [],
      labels: labels.data ?? [],
      projects: projects.data ?? [],
    }),
    [members.data, teams, states.data, labels.data, projects.data, draft.teamId],
  );
  const lookups = useLookups(draft.teamId);

  const clientIssues = useMemo(() => (submitted ? validateDraft(draft) : []), [submitted, draft]);
  const issues = useMemo(() => [...server, ...clientIssues], [server, clientIssues]);
  const byKey = useMemo(() => issuesByKey(issues), [issues]);
  const rowErrors: RowErrors = {
    message: (key) => {
      const issue = byKey.get(key);
      return issue ? issueMessage(issue, t) : null;
    },
    index: (key) => byKey.get(key)?.index,
  };
  const msg = rowErrors.message;

  const create = useCreateAutomation();
  const update = useUpdateAutomation(automation?.id ?? '');
  const pending = create.isPending || update.isPending;
  const store = useStoreAutomation();

  /** Apply a change; server errors of the touched controls are cleared. */
  const change = (next: RuleDraft, touched: string[] = []) => {
    setDraft(next);
    if (touched.length && server.length)
      setServer((prev) => prev.filter((i) => !touched.some((k) => i.key.startsWith(k))));
    setFormError(null);
  };

  const focusKey = (key: string) => {
    const el = document.getElementById(domId(base, key));
    el?.focus();
  };

  const focusFirst = (draftNow: RuleDraft, list: DraftIssue[]) => {
    const key = firstIssueKey(draftNow, list);
    if (!key) return;
    const target =
      document.getElementById(domId(base, key)) ??
      document.getElementById(domId(base, key.replace(/:[^:]+$/, ':type'))) ??
      document.getElementById(`${base}-summary-error`);
    target?.focus();
  };

  // ------------------------------------------------------------------------- rows

  const addCondition = () => {
    const row = emptyCondition(draft.trigger, draft.teamId);
    flushSync(() => change({ ...draft, conditions: [...draft.conditions, row] }, ['conditions']));
    focusKey(conditionKey(row.key, 'field'));
    setAnnouncement(t('automations.builder.conditionAdded', { n: draft.conditions.length + 1 }));
  };
  const addAction = () => {
    const row = emptyAction();
    flushSync(() => change({ ...draft, actions: [...draft.actions, row] }, ['actions']));
    focusKey(actionKey(row.key, 'type'));
    setAnnouncement(t('automations.builder.actionAdded', { n: draft.actions.length + 1 }));
  };
  const removeRow = (kind: 'conditions' | 'actions', index: number) => {
    const list = draft[kind];
    const title =
      kind === 'conditions'
        ? t('automations.builder.condition', { n: index + 1 })
        : t('automations.builder.action', { n: index + 1 });
    const next = list.filter((_, i) => i !== index);
    flushSync(() => change({ ...draft, [kind]: next }));
    // Continue at the row that took its place, else the previous one, else the add button.
    const neighbour = next[index] ?? next[index - 1];
    if (neighbour)
      focusKey(
        kind === 'conditions'
          ? conditionKey(neighbour.key, 'field')
          : actionKey(neighbour.key, 'type'),
      );
    else document.getElementById(`${base}-add-${kind}`)?.focus();
    setAnnouncement(t('automations.builder.removed', { row: title }));
  };
  const moveRow = (kind: 'conditions' | 'actions', from: number, to: number) => {
    const list = draft[kind];
    const row = list[from];
    if (!row || to < 0 || to >= list.length) return;
    const next: RuleDraft =
      kind === 'conditions'
        ? { ...draft, conditions: moveItem(draft.conditions, from, to) }
        : { ...draft, actions: moveItem(draft.actions, from, to) };
    flushSync(() => change(next));
    const prefix = kind === 'conditions' ? 'cond' : 'act';
    // Keep focus on the moved row's control in its new place (the other button when the row
    // reached an end and this one became disabled).
    const dir = to < from ? 'up' : 'down';
    const atEnd = dir === 'up' ? to === 0 : to === list.length - 1;
    focusKey(`${prefix}:${row.key}:${atEnd ? (dir === 'up' ? 'down' : 'up') : dir}`);
    const title =
      kind === 'conditions'
        ? t('automations.builder.condition', { n: from + 1 })
        : t('automations.builder.action', { n: from + 1 });
    setAnnouncement(t('automations.builder.moved', { row: title, n: to + 1 }));
  };

  // ------------------------------------------------------------------------- submit

  const applyServerError = (err: unknown, draftNow: RuleDraft) => {
    const current = conflictCurrent(err);
    if (current) {
      setConflict(current);
      return;
    }
    const details =
      err instanceof ApiError
        ? (err.details as { issues?: Array<{ path: string; message: string }> } | undefined)
        : undefined;
    if (err instanceof ApiError && err.code === 'validation_error' && details?.issues?.length) {
      const mapped = serverIssues(details.issues, draftNow);
      const placed = mapped.filter((i) => i.key !== 'form');
      const loose = mapped.filter((i) => i.key === 'form');
      flushSync(() => {
        setServer(placed);
        setFormError(
          loose.length ? loose.map((i) => i.message).join(' ') : placed.length ? null : err.message,
        );
      });
      focusFirst(draftNow, placed);
      return;
    }
    setFormError(errorMessage(err, t));
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const problems = validateDraft(draft);
    flushSync(() => {
      setSubmitted(true);
      setServer([]);
      setFormError(null);
    });
    if (problems.length) {
      focusFirst(draft, problems);
      return;
    }
    const input = draftToInput(draft);
    const sent = draft;
    if (automation) {
      update.mutate(
        {
          name: input.name,
          description: input.description,
          rule: input.rule,
          version: baseVersion,
        },
        {
          onSuccess: (saved) => {
            const fresh = automationToDraft(saved);
            setDraft(fresh);
            setBaseDraft(fresh);
            setBaseVersion(saved.version);
            setSeenVersion(saved.version);
            setSubmitted(false);
            toast.success(t('automations.builder.saved'));
          },
          onError: (err) => applyServerError(err, sent),
        },
      );
    } else {
      create.mutate(input, {
        onSuccess: (saved) => {
          setBaseDraft(draft);
          toast.success(t('automations.builder.created'));
          router.replace(orgUrl(org.slug, orgRoutes.automation(saved.id)));
        },
        onError: (err) => applyServerError(err, sent),
      });
    }
  };

  const reloadLatest = () => {
    if (!conflict) return;
    const fresh = automationToDraft(conflict);
    setDraft(fresh);
    setBaseDraft(fresh);
    setBaseVersion(conflict.version);
    setSeenVersion(Math.max(seenVersion, conflict.version));
    setServer([]);
    setSubmitted(false);
    setConflict(null);
    store(conflict);
  };

  // ------------------------------------------------------------------------- render

  const scopeOptions = [
    ...(scopes?.orgWide || draft.teamId === null
      ? [{ value: '', label: t('automations.scope.orgWideOption') }]
      : []),
    ...teams
      .filter((tm) => tm.id === draft.teamId || scopes?.teamIds.includes(tm.id))
      .map((tm) => ({ value: tm.id, label: `${tm.name} (${tm.key})` })),
  ];
  const teamLabelIds = new Set(
    (labels.data ?? []).filter((l) => l.teamId !== null).map((l) => l.id),
  );
  const ids = {
    name: domId(base, 'name'),
    description: domId(base, 'description'),
    scope: domId(base, 'teamId'),
    trigger: domId(base, 'trigger'),
    match: domId(base, 'match'),
    enabled: `${base}-enabled`,
  };
  const summary = describeRule(ruleInput(draft), lookups, t, locale);
  const problemCount = issues.length;
  const cancelHref = automation
    ? orgUrl(org.slug, orgRoutes.automation(automation.id))
    : orgUrl(org.slug, orgRoutes.automations());

  return (
    <form
      noValidate
      onSubmit={submit}
      className="flex flex-col gap-6"
      aria-describedby={`${base}-summary`}
    >
      <div aria-live="polite" className="sr-only">
        {announcement}
      </div>
      {problemCount > 0 && submitted ? (
        <div
          id={`${base}-summary-error`}
          tabIndex={-1}
          role="alert"
          className="rounded-md border border-danger/40 bg-danger-soft px-3 py-2 text-sm text-danger"
        >
          {t('automations.builder.problems', { count: problemCount })}
        </div>
      ) : null}
      <FormError message={formError} />

      <Section id={`${base}-details`} title={t('automations.builder.details')}>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="flex flex-col gap-1">
            <ControlLabel htmlFor={ids.name} required>
              {t('automations.builder.name')}
            </ControlLabel>
            <Input
              id={ids.name}
              value={draft.name}
              maxLength={120}
              autoComplete="off"
              aria-required
              aria-invalid={msg('name') ? true : undefined}
              aria-describedby={describedBy(ids.name, { error: !!msg('name') })}
              onChange={(e) => change({ ...draft, name: e.target.value }, ['name'])}
            />
            <ControlError id={ids.name} message={msg('name')} />
          </div>
          <div className="flex flex-col gap-1">
            <ControlLabel htmlFor={ids.scope}>{t('automations.scope.label')}</ControlLabel>
            <OptionSelect
              id={ids.scope}
              options={scopeOptions}
              value={draft.teamId ?? ''}
              disabled={editing}
              aria-describedby={describedBy(ids.scope, { hint: true, error: !!msg('teamId') })}
              invalid={!!msg('teamId')}
              onChange={(v) =>
                change(rescope(draft, v || null, teamLabelIds), ['teamId', 'cond:', 'act:'])
              }
            />
            <ControlHint id={ids.scope}>
              {editing ? t('automations.scope.fixed') : t('automations.scope.hint')}
            </ControlHint>
            <ControlError id={ids.scope} message={msg('teamId')} />
          </div>
          <div className="flex flex-col gap-1 md:col-span-2">
            <ControlLabel htmlFor={ids.description}>
              {t('automations.builder.description')}
            </ControlLabel>
            <Textarea
              id={ids.description}
              value={draft.description}
              rows={2}
              maxLength={automationsContract.AUTOMATION_DESCRIPTION_MAX}
              aria-invalid={msg('description') ? true : undefined}
              aria-describedby={describedBy(ids.description, {
                hint: true,
                error: !!msg('description'),
              })}
              onChange={(e) => change({ ...draft, description: e.target.value }, ['description'])}
            />
            <ControlHint id={ids.description}>
              {t('automations.builder.descriptionHint')}
            </ControlHint>
            <ControlError id={ids.description} message={msg('description')} />
          </div>
          {editing ? null : (
            <div className="flex items-center gap-2 md:col-span-2">
              <Checkbox
                id={ids.enabled}
                checked={draft.enabled}
                onCheckedChange={(v) => change({ ...draft, enabled: v })}
              />
              <label htmlFor={ids.enabled} className="text-sm">
                {t('automations.builder.enabledOnCreate')}
              </label>
            </div>
          )}
        </div>
      </Section>

      <Section
        id={`${base}-when`}
        title={t('automations.builder.when')}
        hint={t('automations.builder.whenHint')}
      >
        <div className="flex max-w-md flex-col gap-1">
          <ControlLabel htmlFor={ids.trigger}>{t('automations.builder.trigger')}</ControlLabel>
          <OptionSelect
            id={ids.trigger}
            options={AUTOMATION_TRIGGERS.map((tr) => ({ value: tr, label: triggerLabel(tr, t) }))}
            value={draft.trigger}
            invalid={!!msg('trigger')}
            aria-describedby={describedBy(ids.trigger, { error: !!msg('trigger') })}
            onChange={(v) => change({ ...draft, trigger: v as AutomationTrigger }, ['trigger'])}
          />
          <ControlError id={ids.trigger} message={msg('trigger')} />
        </div>
      </Section>

      <Section
        id={`${base}-if`}
        title={t('automations.builder.if')}
        hint={t('automations.builder.ifHint')}
      >
        {draft.conditions.length > 1 ? (
          <div className="flex max-w-md flex-col gap-1">
            <ControlLabel htmlFor={ids.match}>{t('automations.builder.match')}</ControlLabel>
            <OptionSelect
              id={ids.match}
              options={[
                { value: 'all', label: t('automations.builder.matchAll') },
                { value: 'any', label: t('automations.builder.matchAny') },
              ]}
              value={draft.match}
              onChange={(v) => change({ ...draft, match: v as MatchMode })}
            />
          </div>
        ) : null}
        {draft.conditions.length ? (
          <ol aria-label={t('automations.builder.if')} className="flex flex-col gap-2">
            {draft.conditions.map((row, i) => (
              <ConditionRow
                key={row.key}
                row={row}
                index={i}
                count={draft.conditions.length}
                trigger={draft.trigger}
                teamId={draft.teamId}
                data={data}
                lookups={lookups}
                base={base}
                errors={rowErrors}
                onChange={(next) =>
                  change(
                    {
                      ...draft,
                      conditions: draft.conditions.map((c) => (c.key === row.key ? next : c)),
                    },
                    [`cond:${row.key}:`],
                  )
                }
                onMove={(to) => moveRow('conditions', i, to)}
                onRemove={() => removeRow('conditions', i)}
              />
            ))}
          </ol>
        ) : null}
        <ControlError id={domId(base, 'conditions')} message={msg('conditions')} />
        <Button
          id={`${base}-add-conditions`}
          variant="secondary"
          className="w-fit"
          leftIcon={<Plus className="h-4 w-4" aria-hidden="true" />}
          disabled={draft.conditions.length >= MAX_CONDITIONS_PER_RULE}
          onClick={addCondition}
        >
          {t('automations.builder.addCondition')}
        </Button>
      </Section>

      <Section
        id={`${base}-then`}
        title={t('automations.builder.then')}
        hint={t('automations.builder.thenHint')}
      >
        {draft.actions.length ? (
          <ol aria-label={t('automations.builder.then')} className="flex flex-col gap-2">
            {draft.actions.map((row, i) => (
              <ActionRow
                key={row.key}
                row={row}
                index={i}
                count={draft.actions.length}
                teamId={draft.teamId}
                data={data}
                lookups={lookups}
                base={base}
                errors={rowErrors}
                onChange={(next) =>
                  change(
                    { ...draft, actions: draft.actions.map((a) => (a.key === row.key ? next : a)) },
                    [`act:${row.key}:`],
                  )
                }
                onMove={(to) => moveRow('actions', i, to)}
                onRemove={() => removeRow('actions', i)}
              />
            ))}
          </ol>
        ) : null}
        <p
          id={domId(base, 'actions')}
          tabIndex={-1}
          className="text-xs font-medium text-danger empty:hidden"
        >
          {msg('actions')}
        </p>
        <Button
          id={`${base}-add-actions`}
          variant="secondary"
          className="w-fit"
          leftIcon={<Plus className="h-4 w-4" aria-hidden="true" />}
          disabled={draft.actions.length >= MAX_ACTIONS_PER_RULE}
          onClick={addAction}
        >
          {t('automations.builder.addAction')}
        </Button>
      </Section>

      <section
        aria-labelledby={`${base}-summary-heading`}
        className="rounded-lg border border-border bg-surface-2 p-3"
      >
        <h2
          id={`${base}-summary-heading`}
          className="text-xs font-semibold uppercase tracking-wide text-fg-muted"
        >
          {t('automations.summary.heading')}
        </h2>
        <p id={`${base}-summary`} className="mt-1 text-sm" data-testid="rule-summary">
          {summary}
        </p>
      </section>

      <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
        <Button type="submit" variant="primary" loading={pending}>
          {editing ? t('automations.builder.save') : t('automations.builder.create')}
        </Button>
        {editing ? (
          dirty ? (
            <Button
              variant="ghost"
              onClick={() => {
                setDraft(baseDraft);
                setServer([]);
                setSubmitted(false);
                setFormError(null);
              }}
            >
              {t('automations.builder.discard')}
            </Button>
          ) : null
        ) : (
          <Button variant="ghost" onClick={() => router.push(cancelHref)}>
            {t('automations.builder.cancel')}
          </Button>
        )}
        {editing && dirty ? (
          <span className="text-xs text-fg-muted" role="status">
            {t('automations.builder.unsaved')}
          </span>
        ) : null}
      </div>

      <Dialog
        open={conflict !== null}
        onOpenChange={(o) => !o && setConflict(null)}
        title={t('automations.conflict.title')}
        footer={
          <>
            <Button variant="ghost" onClick={() => setConflict(null)}>
              {t('automations.conflict.keepEditing')}
            </Button>
            <Button variant="primary" onClick={reloadLatest}>
              {t('automations.conflict.reload')}
            </Button>
          </>
        }
      >
        <p className="text-sm text-fg-muted">{t('automations.conflict.body')}</p>
        {conflict ? (
          <p className="mt-3 rounded-md border border-border bg-surface-2 p-2 text-sm">
            {describeRule(conflict.rule, lookups, t, locale)}
          </p>
        ) : null}
      </Dialog>
    </form>
  );
}
