'use client';

import { orgRoutes, orgUrl, parseIssueIdentifier } from '@nexus/shared';
import {
  CheckCircle2,
  CircleSlash,
  FlaskConical,
  Info,
  TriangleAlert,
  XCircle,
} from 'lucide-react';
import Link from 'next/link';
import { useId, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/misc';
import { errorMessage } from '@/components/settings/shared';
import {
  useTestAutomation,
  type Automation,
  type AutomationTestResult,
  type TestAutomationBody,
} from '@/lib/api/automations';
import { ApiError } from '@/lib/api/client';
import { useWorkflowStates } from '@/lib/api/org-data';
import { useI18n } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { ControlError, ControlHint, ControlLabel, OptionSelect, describedBy } from './controls';
import {
  describeAction,
  describeCondition,
  formatObserved,
  formatValue,
  priorityLabel,
  type Lookups,
  type Translate,
} from './describe';
import { memberOptions, priorityOptions, stateOptions, EMPTY_REFERENCE_DATA } from './options';
import { NONE } from './rule-model';
import { useLookups, useTeamIndex } from './use-rule-data';
import { useMembers } from '@/lib/api/org-data';

const UNCHANGED = '';

/** `ENG-42` (any case) → normalized identifier, or null when it is not an identifier. */
export function normalizeIdentifier(value: string): string | null {
  const parsed = parseIssueIdentifier(value.trim());
  return parsed ? `${parsed.teamKey.toUpperCase()}-${parsed.number}` : null;
}

export interface PreviousValues {
  stateId: string;
  priority: string;
  assigneeId: string;
}

/** The dry-run request: `previous` only for issue.updated rules and only the fields picked. */
export function testBody(
  identifier: string,
  trigger: Automation['rule']['trigger'],
  previous: PreviousValues,
): TestAutomationBody {
  const prev: NonNullable<TestAutomationBody['previous']> = {};
  if (previous.stateId) prev.stateId = previous.stateId;
  if (previous.priority) prev.priority = Number(previous.priority);
  if (previous.assigneeId)
    prev.assigneeId = previous.assigneeId === NONE ? null : previous.assigneeId;
  return {
    issue: identifier,
    ...(trigger === 'issue.updated' && Object.keys(prev).length ? { previous: prev } : {}),
  };
}

/** Resolved action targets of a dry run (`details`) as short text. */
export function detailText(
  details: Record<string, unknown>,
  lookups: Lookups,
  t: Translate,
): string[] {
  const out: string[] = [];
  if ('assigneeId' in details)
    out.push(
      t('automations.test.details.assignee', {
        name: formatValue('assigneeId', details.assigneeId ?? null, lookups, t),
      }),
    );
  if (typeof details.recipients === 'number')
    out.push(t('automations.test.details.recipients', { count: details.recipients }));
  if (typeof details.priority === 'number')
    out.push(
      t('automations.test.details.priority', { priority: priorityLabel(details.priority, t) }),
    );
  if (typeof details.stateId === 'string')
    out.push(
      t('automations.test.details.state', {
        state: formatValue('stateId', details.stateId, lookups, t),
      }),
    );
  if (typeof details.labelId === 'string')
    out.push(
      t('automations.test.details.label', {
        label: formatValue('labelIds', details.labelId, lookups, t),
      }),
    );
  if ('projectId' in details)
    out.push(
      t('automations.test.details.project', {
        project: formatValue('projectId', details.projectId ?? null, lookups, t),
      }),
    );
  return out;
}

/**
 * Dry run of the saved rule against an issue (`POST …/test`): shows whether it would run,
 * every condition with the observed values, and the simulated outcome of every action.
 */
export function TestPanel({ automation, dirty }: { automation: Automation; dirty: boolean }) {
  const { t } = useI18n();
  const base = useId().replace(/:/g, '');
  const ids = {
    issue: `${base}-issue`,
    state: `${base}-prev-state`,
    priority: `${base}-prev-priority`,
    assignee: `${base}-prev-assignee`,
  };
  const [issue, setIssue] = useState('');
  const [issueError, setIssueError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [previous, setPrevious] = useState<PreviousValues>({
    stateId: UNCHANGED,
    priority: UNCHANGED,
    assigneeId: UNCHANGED,
  });
  const [result, setResult] = useState<AutomationTestResult | null>(null);
  const run = useTestAutomation(automation.id);
  const members = useMembers();
  const { teams } = useTeamIndex();

  // The issue's team (from the identifier prefix) provides the "previous status" choices.
  const parsed = parseIssueIdentifier(issue.trim());
  const issueTeam = parsed
    ? teams.find((tm) => tm.key.toLowerCase() === parsed.teamKey.toLowerCase())
    : undefined;
  const stateTeamId = automation.teamId ?? issueTeam?.id ?? null;
  const states = useWorkflowStates(stateTeamId);
  const updated = automation.rule.trigger === 'issue.updated';

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const identifier = normalizeIdentifier(issue);
    if (!identifier) {
      setIssueError(
        issue.trim() ? t('automations.test.issueInvalid') : t('automations.errors.required'),
      );
      document.getElementById(ids.issue)?.focus();
      return;
    }
    setIssueError(null);
    run.mutate(testBody(identifier, automation.rule.trigger, previous), {
      onSuccess: (data) => setResult(data),
      onError: (err) => {
        setResult(null);
        if (err instanceof ApiError && err.status === 404) {
          setIssueError(t('automations.test.issueNotFound', { identifier }));
          document.getElementById(ids.issue)?.focus();
          return;
        }
        if (err instanceof ApiError && err.code === 'validation_error') {
          const fields = err.fieldErrors();
          if (fields.issue) {
            setIssueError(fields.issue);
            return;
          }
        }
        setFormError(errorMessage(err, t));
      },
    });
  };

  const prevOptions = {
    state: stateOptions({ ...EMPTY_REFERENCE_DATA, states: states.data ?? [] }),
    priority: priorityOptions(t),
    assignee: [
      { value: NONE, label: t('automations.values.unassigned') },
      ...memberOptions({ ...EMPTY_REFERENCE_DATA, members: members.data ?? [] }),
    ],
  };

  return (
    <div className="flex flex-col gap-5">
      <div
        role="note"
        className="flex items-start gap-2 rounded-md border border-border bg-surface-2 px-3 py-2 text-sm"
      >
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-fg-muted" aria-hidden="true" />
        <p>{t('automations.test.noChanges')}</p>
      </div>
      {dirty ? (
        <div
          role="status"
          className="flex items-start gap-2 rounded-md border border-warning/40 bg-warning-soft px-3 py-2 text-sm text-warning"
        >
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>{t('automations.test.unsavedWarning')}</p>
        </div>
      ) : null}

      <form
        noValidate
        onSubmit={submit}
        className="flex flex-col gap-4"
        aria-labelledby={`${base}-heading`}
      >
        <h2 id={`${base}-heading`} className="text-sm font-semibold">
          {t('automations.test.heading')}
        </h2>
        <div className="flex max-w-sm flex-col gap-1">
          <ControlLabel htmlFor={ids.issue} required>
            {t('automations.test.issue')}
          </ControlLabel>
          <Input
            id={ids.issue}
            value={issue}
            placeholder="ENG-42"
            autoComplete="off"
            spellCheck={false}
            aria-required
            aria-invalid={issueError ? true : undefined}
            aria-describedby={describedBy(ids.issue, { hint: true, error: !!issueError })}
            onChange={(e) => {
              setIssue(e.target.value);
              setIssueError(null);
            }}
          />
          <ControlHint id={ids.issue}>{t('automations.test.issueHint')}</ControlHint>
          <ControlError id={ids.issue} message={issueError} />
        </div>

        {updated ? (
          <fieldset className="flex flex-col gap-3 rounded-lg border border-border p-3">
            <legend className="px-1 text-sm font-medium">
              {t('automations.test.previousHeading')}
            </legend>
            <p id={`${base}-prev-hint`} className="text-xs text-fg-muted">
              {t('automations.test.previousHint')}
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="flex min-w-0 flex-col gap-1">
                <ControlLabel htmlFor={ids.state}>
                  {t('automations.test.previousState')}
                </ControlLabel>
                <OptionSelect
                  id={ids.state}
                  options={[
                    { value: UNCHANGED, label: t('automations.test.unchanged') },
                    ...prevOptions.state,
                  ]}
                  value={previous.stateId}
                  aria-describedby={stateTeamId ? undefined : hintIdFor(ids.state)}
                  onChange={(v) => setPrevious((p) => ({ ...p, stateId: v }))}
                />
                {stateTeamId ? null : (
                  <p id={hintIdFor(ids.state)} className="text-xs text-fg-muted">
                    {t('automations.test.statesNeedIssue')}
                  </p>
                )}
              </div>
              <div className="flex min-w-0 flex-col gap-1">
                <ControlLabel htmlFor={ids.priority}>
                  {t('automations.test.previousPriority')}
                </ControlLabel>
                <OptionSelect
                  id={ids.priority}
                  options={[
                    { value: UNCHANGED, label: t('automations.test.unchanged') },
                    ...prevOptions.priority,
                  ]}
                  value={previous.priority}
                  onChange={(v) => setPrevious((p) => ({ ...p, priority: v }))}
                />
              </div>
              <div className="flex min-w-0 flex-col gap-1">
                <ControlLabel htmlFor={ids.assignee}>
                  {t('automations.test.previousAssignee')}
                </ControlLabel>
                <OptionSelect
                  id={ids.assignee}
                  options={[
                    { value: UNCHANGED, label: t('automations.test.unchanged') },
                    ...prevOptions.assignee,
                  ]}
                  value={previous.assigneeId}
                  onChange={(v) => setPrevious((p) => ({ ...p, assigneeId: v }))}
                />
              </div>
            </div>
          </fieldset>
        ) : null}

        {formError ? (
          <p role="alert" className="text-sm text-danger">
            {formError}
          </p>
        ) : null}
        <Button
          type="submit"
          variant="primary"
          className="w-fit"
          loading={run.isPending}
          leftIcon={<FlaskConical className="h-4 w-4" aria-hidden="true" />}
        >
          {t('automations.test.run')}
        </Button>
      </form>

      {/* Announce the verdict only; the details are read on demand. */}
      <p role="status" className="sr-only">
        {result
          ? result.wouldRun
            ? t('automations.test.wouldRun')
            : t('automations.test.wouldNotRun')
          : ''}
      </p>
      {result ? <TestResult automation={automation} result={result} /> : null}
    </div>
  );
}

const hintIdFor = (id: string) => `${id}-hint`;

function TestResult({
  automation,
  result,
}: {
  automation: Automation;
  result: AutomationTestResult;
}) {
  const { t, locale } = useI18n();
  const { org } = useOrg();
  const lookups = useLookups(automation.teamId ?? result.issue.teamId);
  const rule = automation.rule;
  const statusTone = {
    would_succeed: 'success',
    would_noop: 'neutral',
    would_fail: 'danger',
  } as const;
  const StatusIcon = {
    would_succeed: CheckCircle2,
    would_noop: CircleSlash,
    would_fail: XCircle,
  } as const;
  return (
    <section
      aria-labelledby="dry-run-result"
      className="flex flex-col gap-4 rounded-lg border border-border p-3"
    >
      <h3 id="dry-run-result" className="sr-only">
        {t('automations.test.result')}
      </h3>
      <div className="flex flex-wrap items-center gap-2">
        {result.wouldRun ? (
          <Badge tone="success" className="text-sm">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            {t('automations.test.wouldRun')}
          </Badge>
        ) : (
          <Badge tone="warning" className="text-sm">
            <CircleSlash className="h-4 w-4" aria-hidden="true" />
            {t('automations.test.wouldNotRun')}
          </Badge>
        )}
        <Link
          href={orgUrl(org.slug, orgRoutes.issue(result.issue.identifier))}
          className="min-w-0 truncate text-sm hover:underline"
        >
          <span className="font-medium">{result.issue.identifier}</span> {result.issue.title}
        </Link>
      </div>
      <p className="text-sm text-fg-muted">
        {result.wouldRun
          ? t('automations.test.matchesAll')
          : [
              !result.inScope ? t('automations.test.outOfScope') : null,
              !result.conditionsMatch ? t('automations.test.conditionsDontMatch') : null,
            ]
              .filter(Boolean)
              .join(' ')}
      </p>

      <div className="flex flex-col gap-2">
        <h4 className="text-sm font-semibold">{t('automations.test.conditions')}</h4>
        {result.conditions.length === 0 ? (
          <p className="text-sm text-fg-muted">{t('automations.test.noConditions')}</p>
        ) : (
          <div
            role="region"
            aria-label={t('automations.test.conditions')}
            tabIndex={0}
            className="overflow-x-auto rounded-md border border-border"
          >
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead className="border-b border-border text-xs text-fg-muted">
                <tr>
                  <th scope="col" className="px-3 py-2 font-medium">
                    {t('automations.test.condition')}
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    {t('automations.test.outcome')}
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    {t('automations.test.actual')}
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    {t('automations.test.previous')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {result.conditions.map((c) => (
                  <tr key={c.index} className="border-t border-border align-top">
                    <td className="px-3 py-2">
                      {describeCondition(
                        { field: c.field, op: c.op, value: c.value },
                        rule.trigger,
                        lookups,
                        t,
                        locale,
                      )}
                    </td>
                    <td className="px-3 py-2">
                      {c.result ? (
                        <Badge tone="success">
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          {t('automations.test.matches')}
                        </Badge>
                      ) : (
                        <Badge tone="danger">
                          <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          {t('automations.test.noMatch')}
                        </Badge>
                      )}
                    </td>
                    <td className="px-3 py-2">
                      {formatObserved(c.field, c.actual, lookups, t, locale)}
                    </td>
                    <td className="px-3 py-2">
                      {'previous' in c
                        ? formatObserved(c.field, c.previous, lookups, t, locale)
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <h4 className="text-sm font-semibold">{t('automations.test.actions')}</h4>
        <ol className="flex flex-col gap-2">
          {result.actions.map((a) => {
            const action = rule.actions[a.index];
            const Icon = StatusIcon[a.status];
            const details = detailText(a.details, lookups, t);
            return (
              <li
                key={a.index}
                className="flex flex-col gap-1 rounded-md border border-border p-2 text-sm"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-fg-muted">{a.index + 1}.</span>
                  <span className="min-w-0 flex-1">
                    {action ? describeAction(action, lookups, t, locale) : a.type}
                  </span>
                  <Badge tone={statusTone[a.status]}>
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    {t(`automations.test.status.${a.status}`)}
                  </Badge>
                </div>
                {a.message ? <p className="text-xs text-fg-muted">{a.message}</p> : null}
                {details.length ? (
                  <p className="text-xs text-fg-muted">{details.join(' · ')}</p>
                ) : null}
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
