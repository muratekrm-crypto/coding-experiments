import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api/client';
import type { AutomationTestResult } from '@/lib/api/automations';
import { RunHistory, actionTally, reasonLabel } from '../run-history';
import { TestPanel, normalizeIdentifier, testBody } from '../test-panel';
import { NONE } from '../rule-model';
import { translate } from '@/lib/i18n';
import {
  AUTOMATION_ID,
  LEAD_ID,
  STATE_DONE,
  STATE_TODO,
  TEAM_ID,
  automation,
  http,
  installReferenceData,
  page,
  renderWithProviders,
  routes,
  run,
  session,
} from './harness';

vi.mock('@/lib/api/client', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  http: (await import('./harness')).http,
}));
vi.mock('@/lib/org/org-provider', async () => (await import('./harness')).orgProviderMock);
vi.mock('@/lib/auth/auth-provider', async () => (await import('./harness')).authProviderMock);
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/acme/automations/x',
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('@/components/ui/toast', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

beforeEach(() => {
  vi.clearAllMocks();
  session.role = 'admin';
  session.teamRole = null;
  installReferenceData();
});

const ISSUE_ID = '0190a3b4-0000-7000-8000-0000000000d3';

function result(overrides: Partial<AutomationTestResult> = {}): AutomationTestResult {
  return {
    wouldRun: true,
    conditionsMatch: true,
    inScope: true,
    trigger: 'issue.updated',
    issue: { id: ISSUE_ID, identifier: 'ENG-42', title: 'Crash on save', teamId: TEAM_ID },
    conditions: [
      {
        index: 0,
        field: 'priority',
        op: 'changed_to',
        value: 1,
        result: true,
        actual: 1,
        previous: 4,
      },
    ],
    actions: [
      {
        index: 0,
        type: 'assign',
        status: 'would_succeed',
        code: null,
        message: null,
        details: { assigneeId: LEAD_ID },
      },
      {
        index: 1,
        type: 'add_comment',
        status: 'would_fail',
        code: 'validation_error',
        message: 'Comments are disabled',
        details: {},
      },
    ],
    ...overrides,
  };
}

describe('dry run helpers', () => {
  it('normalizes identifiers', () => {
    expect(normalizeIdentifier(' eng-42 ')).toBe('ENG-42');
    expect(normalizeIdentifier('ENG42')).toBeNull();
    expect(normalizeIdentifier('42')).toBeNull();
    expect(normalizeIdentifier('')).toBeNull();
  });

  it('sends previous values only for updated rules and only the chosen ones', () => {
    const none = { stateId: '', priority: '', assigneeId: '' };
    expect(testBody('ENG-1', 'issue.updated', none)).toEqual({ issue: 'ENG-1' });
    expect(
      testBody('ENG-1', 'issue.updated', { stateId: STATE_TODO, priority: '0', assigneeId: NONE }),
    ).toEqual({ issue: 'ENG-1', previous: { stateId: STATE_TODO, priority: 0, assigneeId: null } });
    expect(testBody('ENG-1', 'issue.created', { ...none, priority: '1' })).toEqual({
      issue: 'ENG-1',
    });
  });
});

describe('TestPanel', { timeout: 30_000 }, () => {
  it('validates the identifier, runs the dry run and explains the result', async () => {
    const user = userEvent.setup();
    http.post.mockResolvedValue({ data: result() });
    renderWithProviders(<TestPanel automation={automation()} dirty={false} />);
    expect(screen.getByRole('note')).toHaveTextContent('No changes are made');

    const issue = screen.getByRole('textbox', { name: 'Issue' });
    await user.type(issue, 'not an id');
    await user.click(screen.getByRole('button', { name: 'Run dry run' }));
    expect(issue).toHaveAccessibleDescription(
      'Identifier of an issue you can see, for example ENG-42. Enter an identifier like ENG-42',
    );
    expect(issue).toHaveFocus();
    expect(http.post).not.toHaveBeenCalled();

    await user.clear(issue);
    await user.type(issue, 'eng-42');
    await waitFor(() => expect(screen.getByRole('option', { name: 'Done' })).toBeInTheDocument());
    await user.selectOptions(screen.getByLabelText('Previous status'), STATE_DONE);
    await user.selectOptions(screen.getByLabelText('Previous priority'), '4');
    await user.click(screen.getByRole('button', { name: 'Run dry run' }));
    await waitFor(() =>
      expect(http.post).toHaveBeenCalledWith(expect.stringMatching(/\/test$/), {
        issue: 'ENG-42',
        previous: { stateId: STATE_DONE, priority: 4 },
      }),
    );
    const section = await screen.findByRole('region', { name: 'Result' });
    expect(section).toHaveTextContent('Would run');
    expect(within(section).getByRole('link', { name: 'ENG-42 Crash on save' })).toHaveAttribute(
      'href',
      '/acme/issue/ENG-42',
    );
    const row = within(section).getByRole('row', { name: /Priority changed to Urgent/ });
    expect(row).toHaveTextContent('Matches');
    expect(row).toHaveTextContent('Urgent');
    expect(row).toHaveTextContent('Low');
    const actions = within(section).getAllByRole('listitem');
    expect(actions[0]).toHaveTextContent('Assign to the team lead');
    expect(actions[0]).toHaveTextContent('Would succeed');
    await waitFor(() => expect(actions[0]).toHaveTextContent('Assignee: Lea Lead'));
    expect(actions[1]).toHaveTextContent('Would fail');
    expect(actions[1]).toHaveTextContent('Comments are disabled');
  });

  it('explains why a rule would not run', async () => {
    const user = userEvent.setup();
    http.post.mockResolvedValue({
      data: result({
        wouldRun: false,
        inScope: false,
        conditionsMatch: false,
        conditions: [
          {
            index: 0,
            field: 'priority',
            op: 'changed_to',
            value: 1,
            result: false,
            actual: 2,
            previous: 2,
          },
        ],
      }),
    });
    renderWithProviders(<TestPanel automation={automation()} dirty />);
    expect(
      screen.getByText('You have unsaved changes. The dry run uses the saved version of the rule.'),
    ).toBeInTheDocument();
    await user.type(screen.getByRole('textbox', { name: 'Issue' }), 'DES-3');
    await user.click(screen.getByRole('button', { name: 'Run dry run' }));
    const section = await screen.findByRole('region', { name: 'Result' });
    expect(section).toHaveTextContent('Would not run');
    // Only the verdict is announced.
    expect(screen.getAllByRole('status').map((el) => el.textContent)).toContain('Would not run');
    expect(section).toHaveTextContent(
      'The issue is not in this rule’s team. The conditions do not match.',
    );
    expect(within(section).getByRole('row', { name: /Priority/ })).toHaveTextContent(
      'Does not match',
    );
  });

  it('shows an unknown or invisible issue at the field', async () => {
    const user = userEvent.setup();
    http.post.mockRejectedValue(new ApiError(404, 'not_found', 'Issue not found'));
    renderWithProviders(
      <TestPanel
        automation={automation({
          rule: { ...automation().rule, trigger: 'issue.created', conditions: [] },
        })}
        dirty={false}
      />,
    );
    expect(screen.queryByLabelText('Previous priority')).not.toBeInTheDocument();
    const issue = screen.getByRole('textbox', { name: 'Issue' });
    await user.type(issue, 'ENG-999');
    await user.click(screen.getByRole('button', { name: 'Run dry run' }));
    await waitFor(() => expect(issue).toHaveAttribute('aria-invalid', 'true'));
    expect(issue).toHaveAccessibleDescription(
      'Identifier of an issue you can see, for example ENG-42. No issue ENG-999 that you can see',
    );
  });
});

function History() {
  const [status, setStatus] = useState<'' | 'succeeded' | 'failed' | 'skipped'>('');
  return <RunHistory automationId={AUTOMATION_ID} status={status} onStatusChange={setStatus} />;
}

describe('RunHistory', { timeout: 30_000 }, () => {
  it('labels reasons and tallies action outcomes', () => {
    const t = (key: Parameters<typeof translate>[1]) => translate('en', key);
    expect(reasonLabel('rate_limited', t)).toBe('Run limit per minute reached');
    expect(reasonLabel('something_new', t)).toBe('something_new');
    expect(reasonLabel(null, t)).toBeNull();
    expect(
      actionTally(
        run({
          actions: [
            { index: 0, type: 'assign', status: 'noop', code: null, message: null },
            { index: 1, type: 'add_label', status: 'rolled_back', code: null, message: null },
            { index: 2, type: 'add_comment', status: 'failed', code: 'x', message: 'y' },
            { index: 3, type: 'set_priority', status: 'not_run', code: null, message: null },
          ],
        }),
      ),
    ).toEqual({ succeeded: 1, failed: 2 });
  });

  it('lists runs with issue links, hidden issues, reasons and expandable outcomes; pages and filters', async () => {
    const user = userEvent.setup();
    const failed = run({
      id: '0190a3b4-0000-7000-8000-0000000000e9',
      status: 'failed',
      reason: 'action_failed',
      error: 'The issue’s team has no lead',
      issue: null,
      entityId: null,
      actions: [
        {
          index: 0,
          type: 'assign',
          status: 'failed',
          code: 'team_has_no_lead',
          message: 'No lead',
        },
        { index: 1, type: 'add_comment', status: 'not_run', code: null, message: null },
      ],
    });
    const skipped = run({
      id: '0190a3b4-0000-7000-8000-0000000000ea',
      status: 'skipped',
      reason: 'cycle',
      depth: 2,
      actions: [],
    });
    routes.get.mockImplementation((path: string, query?: Record<string, unknown>) => {
      if (path !== `automations/${AUTOMATION_ID}/runs`) throw new Error(`unexpected ${path}`);
      if (query?.status === 'failed') return page([failed]);
      if (query?.cursor === 'next') return page([skipped]);
      return page([run(), failed], 'next');
    });
    renderWithProviders(<History />);
    const table = await screen.findByRole('table', {
      name: 'Runs of this automation, newest first',
    });
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows[0]).toHaveTextContent('Succeeded');
    expect(within(rows[0]!).getByRole('link', { name: 'ENG-7 Crash on save' })).toHaveAttribute(
      'href',
      '/acme/issue/ENG-7',
    );
    expect(rows[0]).toHaveTextContent('2 done · 0 failed');
    expect(rows[1]).toHaveTextContent('Failed');
    expect(rows[1]).toHaveTextContent('Hidden issue');
    expect(rows[1]).toHaveTextContent('An action failed');

    const toggle = within(rows[1]!).getByRole('button', { name: /Show actions of the run at/ });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    const details = document.getElementById(toggle.getAttribute('aria-controls')!)!;
    expect(details).toHaveTextContent('Error: The issue’s team has no lead');
    expect(details).toHaveTextContent('1.AssignFailedNo leadteam_has_no_lead');
    expect(details).toHaveTextContent('2.Add commentNot run');

    await user.click(screen.getByRole('button', { name: 'Load more runs' }));
    await waitFor(() => expect(within(table).getAllByRole('row')).toHaveLength(1 + 3 + 1));
    expect(table).toHaveTextContent('Stopped a loop');
    expect(screen.queryByRole('button', { name: 'Load more runs' })).not.toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Status'), 'failed');
    await waitFor(() =>
      expect(routes.get).toHaveBeenLastCalledWith(
        `automations/${AUTOMATION_ID}/runs`,
        expect.objectContaining({ status: 'failed' }),
      ),
    );
    // Header, the failed run and its (still expanded) details.
    await waitFor(() =>
      expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(3),
    );
    expect(screen.getByRole('table')).not.toHaveTextContent('Crash on save');
  });

  it('shows an empty state and refreshes on demand', async () => {
    const user = userEvent.setup();
    routes.get.mockReturnValueOnce(page([]));
    routes.get.mockReturnValue(page([run()]));
    renderWithProviders(<History />);
    expect(
      await screen.findByText('No runs yet. Runs appear here when the rule reacts to an event.'),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Refresh' }));
    expect(await screen.findByRole('link', { name: 'ENG-7 Crash on save' })).toBeInTheDocument();
  });
});
