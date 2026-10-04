import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api/client';
import { RuleBuilder } from '../rule-builder';
import { emptyDraft } from '../rule-model';
import {
  AUTOMATION_ID,
  TEAM_ID,
  automation,
  http,
  installReferenceData,
  renderWithProviders,
  session,
} from './harness';

vi.mock('@/lib/api/client', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  http: (await import('./harness')).http,
}));
vi.mock('@/lib/org/org-provider', async () => (await import('./harness')).orgProviderMock);
vi.mock('@/lib/auth/auth-provider', async () => (await import('./harness')).authProviderMock);
const replace = vi.fn();
const push = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push, replace }),
  usePathname: () => '/acme/automations/new',
  useSearchParams: () => new URLSearchParams(),
}));
const toastSuccess = vi.fn();
vi.mock('@/components/ui/toast', () => ({
  toast: { success: (...a: unknown[]) => toastSuccess(...a), error: vi.fn(), info: vi.fn() },
}));

/** Choosable options of a native select (the "Choose…" placeholder left out). */
const optionLabels = (select: HTMLElement) =>
  within(select)
    .getAllByRole('option')
    .filter((o) => !(o as HTMLOptionElement).disabled && (o as HTMLOptionElement).value !== '')
    .map((o) => o.textContent);

/** Control by its label, ignoring the visual "required" asterisk. */
const control = (name: string) =>
  screen.getByLabelText((content) => content.replace(/\s*\*$/, '').trim() === name);

function renderCreate(teamId: string | null = null) {
  return renderWithProviders(
    <RuleBuilder
      initialDraft={emptyDraft(teamId)}
      scopes={{ orgWide: true, teamIds: [TEAM_ID] }}
    />,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  session.role = 'admin';
  session.teamRole = null;
  installReferenceData();
});

describe('RuleBuilder: conditions', { timeout: 30_000 }, () => {
  it('restricts operators by field and trigger and focuses new rows', async () => {
    const user = userEvent.setup();
    renderCreate(TEAM_ID);
    await user.click(screen.getByRole('button', { name: 'Add condition' }));
    const field = screen.getByLabelText('Condition 1 Field');
    expect(field).toHaveFocus();
    expect(screen.getByText('Condition 1 added.')).toBeInTheDocument();

    await user.selectOptions(field, 'labelIds');
    const op = screen.getByLabelText('Condition 1 Operator');
    expect(optionLabels(op)).toEqual([
      'contains',
      'does not contain',
      'changed',
      'changed to',
      'changed from',
      'is empty',
      'is not empty',
    ]);
    await user.selectOptions(screen.getByLabelText('Trigger'), 'comment.created');
    expect(optionLabels(screen.getByLabelText('Condition 1 Operator'))).toEqual([
      'contains',
      'does not contain',
      'is empty',
      'is not empty',
    ]);
    await user.selectOptions(screen.getByLabelText('Trigger'), 'issue.created');
    await user.selectOptions(screen.getByLabelText('Condition 1 Field'), 'priority');
    expect(optionLabels(screen.getByLabelText('Condition 1 Operator'))).toEqual([
      'is',
      'is not',
      'is any of',
      'is none of',
      'is set at creation to',
    ]);
  });

  it('shows the value editor of each field and operator', async () => {
    const user = userEvent.setup();
    renderCreate(TEAM_ID);
    await user.click(screen.getByRole('button', { name: 'Add condition' }));
    const set = async (field: string, op: string) => {
      await user.selectOptions(screen.getByLabelText('Condition 1 Field'), field);
      await user.selectOptions(screen.getByLabelText('Condition 1 Operator'), op);
    };

    await set('priority', 'eq');
    expect(optionLabels(screen.getByLabelText('Condition 1 Value'))).toEqual([
      'No priority',
      'Urgent',
      'High',
      'Medium',
      'Low',
    ]);
    await set('stateId', 'eq');
    await waitFor(() =>
      expect(optionLabels(screen.getByLabelText('Condition 1 Value'))).toEqual(['Todo', 'Done']),
    );
    await set('stateType', 'changed_from');
    expect(optionLabels(screen.getByLabelText('Condition 1 Value'))).toContain('In progress');
    await set('assigneeId', 'eq');
    await waitFor(() =>
      expect(optionLabels(screen.getByLabelText('Condition 1 Value'))).toEqual([
        'Unassigned',
        'Ada Admin',
        'Lea Lead',
      ]),
    );
    await set('projectId', 'neq');
    await waitFor(() =>
      expect(optionLabels(screen.getByLabelText('Condition 1 Value'))).toEqual([
        'No project',
        'Launch',
      ]),
    );
    // Team rules see their own team only.
    await set('teamId', 'eq');
    expect(optionLabels(screen.getByLabelText('Condition 1 Value'))).toEqual(['Engineering (ENG)']);
    // Team labels of this team plus workspace labels, never another team's.
    await set('labelIds', 'contains');
    await waitFor(() =>
      expect(optionLabels(screen.getByLabelText('Condition 1 Value'))).toEqual(['Backend', 'Bug']),
    );
    await set('title', 'contains');
    expect(screen.getByLabelText('Condition 1 Value')).toHaveAttribute('type', 'text');
    await set('estimate', 'eq');
    expect(screen.getByLabelText('Condition 1 Value')).toHaveAttribute('type', 'number');
    await set('estimate', 'is_empty');
    expect(screen.queryByLabelText('Condition 1 Value')).not.toBeInTheDocument();
    expect(screen.getByText('This operator needs no value.')).toBeInTheDocument();
  });

  it('edits several values for in/not_in with removable chips', async () => {
    const user = userEvent.setup();
    renderCreate(TEAM_ID);
    await user.click(screen.getByRole('button', { name: 'Add condition' }));
    await user.selectOptions(screen.getByLabelText('Condition 1 Field'), 'priority');
    await user.selectOptions(screen.getByLabelText('Condition 1 Operator'), 'in');
    const group = screen.getByRole('group', { name: 'Condition 1 Values' });
    const add = within(group).getByLabelText('Condition 1 Values: Add a value…');
    await user.selectOptions(add, '1');
    await user.selectOptions(add, '2');
    expect(
      within(group)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(['Urgent', 'High']);
    // Chosen values leave the picker.
    expect(optionLabels(add)).toEqual(['No priority', 'Medium', 'Low']);
    await user.click(within(group).getByRole('button', { name: 'Remove Urgent' }));
    expect(
      within(group)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(['High']);
    expect(add).toHaveFocus();
    expect(screen.getByTestId('rule-summary')).toHaveTextContent('priority is any of High');

    await user.selectOptions(screen.getByLabelText('Condition 1 Field'), 'estimate');
    await user.selectOptions(screen.getByLabelText('Condition 1 Operator'), 'not_in');
    const input = screen.getByLabelText('Condition 1 Values: Add a value…');
    await user.type(input, '3{Enter}');
    await user.type(input, '5');
    await user.click(screen.getByRole('button', { name: 'Add' }));
    expect(
      within(screen.getByRole('group', { name: 'Condition 1 Values' }))
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(['3', '5']);
  });

  it('org-wide rules offer state categories and workspace labels only', async () => {
    const user = userEvent.setup();
    renderCreate(null);
    await user.click(screen.getByRole('button', { name: 'Add condition' }));
    const field = screen.getByLabelText('Condition 1 Field');
    const stateOption = within(field).getByRole('option', { name: 'Status (team rules only)' });
    expect(stateOption).toBeDisabled();
    await user.selectOptions(field, 'labelIds');
    await waitFor(() =>
      expect(optionLabels(screen.getByLabelText('Condition 1 Value'))).toEqual(['Bug']),
    );
    expect(
      within(screen.getByLabelText('Action 1 Action')).getByRole('option', {
        name: 'Set status (team rules only)',
      }),
    ).toBeDisabled();
  });
});

describe('RuleBuilder: rows', { timeout: 30_000 }, () => {
  it('reorders and removes rows with buttons, keeping focus and announcing', async () => {
    const user = userEvent.setup();
    renderCreate(TEAM_ID);
    await user.selectOptions(screen.getByLabelText('Action 1 Action'), 'set_priority');
    await user.click(screen.getByRole('button', { name: 'Add action' }));
    expect(screen.getByLabelText('Action 2 Action')).toHaveFocus();
    await user.selectOptions(screen.getByLabelText('Action 2 Action'), 'add_comment');
    await user.type(control('Action 2 Comment'), 'Moved');

    expect(screen.getByRole('button', { name: 'Move Action 1 up' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Move Action 2 up' }));
    expect(screen.getByLabelText('Action 1 Action')).toHaveValue('add_comment');
    expect(screen.getByLabelText('Action 2 Action')).toHaveValue('set_priority');
    // The row reached the top: focus moves to its other reorder button.
    expect(screen.getByRole('button', { name: 'Move Action 1 down' })).toHaveFocus();
    expect(screen.getByText('Action 2 moved to position 1.')).toBeInTheDocument();
    expect(screen.getByTestId('rule-summary')).toHaveTextContent(
      'add comment “Moved” and set priority to …',
    );

    await user.keyboard('{Enter}');
    expect(screen.getByLabelText('Action 1 Action')).toHaveValue('set_priority');
    expect(screen.getByRole('button', { name: 'Move Action 2 up' })).toHaveFocus();

    await user.click(screen.getByRole('button', { name: 'Remove Action 1' }));
    expect(screen.getByText('Action 1 removed.')).toBeInTheDocument();
    expect(screen.getByLabelText('Action 1 Action')).toHaveValue('add_comment');
    expect(screen.getByLabelText('Action 1 Action')).toHaveFocus();
    await user.click(screen.getByRole('button', { name: 'Remove Action 1' }));
    expect(screen.getByRole('button', { name: 'Add action' })).toHaveFocus();
  });
});

describe('RuleBuilder: saving', { timeout: 30_000 }, () => {
  it('validates with the shared schema, links errors and focuses the first one', async () => {
    const user = userEvent.setup();
    renderCreate(TEAM_ID);
    await user.click(screen.getByRole('button', { name: 'Add condition' }));
    await user.selectOptions(screen.getByLabelText('Condition 1 Field'), 'priority');
    await user.selectOptions(screen.getByLabelText('Action 1 Action'), 'add_label');
    await user.click(screen.getByRole('button', { name: 'Create automation' }));

    expect(http.post).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent(
      'The rule has 3 problems. Fix them and save again.',
    );
    const name = screen.getByRole('textbox', { name: 'Name' });
    expect(name).toHaveFocus();
    expect(name).toHaveAttribute('aria-invalid', 'true');
    expect(name).toHaveAccessibleDescription('Required');
    const value = screen.getByLabelText('Condition 1 Value');
    expect(value).toHaveAttribute('aria-invalid', 'true');
    expect(value).toHaveAccessibleDescription('Required');
    expect(control('Action 1 Label')).toHaveAccessibleDescription('Required');

    // Errors update live once a save was attempted.
    await user.type(name, 'Escalate');
    expect(name).not.toHaveAttribute('aria-invalid');
    expect(screen.getByRole('alert')).toHaveTextContent('The rule has 2 problems.');
  });

  it('creates the rule and opens it', async () => {
    const user = userEvent.setup();
    http.post.mockResolvedValue({ data: automation() });
    renderCreate(null);
    await user.type(screen.getByRole('textbox', { name: 'Name' }), '  Escalate  ');
    await user.selectOptions(screen.getByLabelText('Scope'), TEAM_ID);
    await user.click(screen.getByRole('button', { name: 'Add condition' }));
    await user.selectOptions(screen.getByLabelText('Condition 1 Field'), 'priority');
    await user.selectOptions(screen.getByLabelText('Condition 1 Value'), '1');
    await user.selectOptions(screen.getByLabelText('Action 1 Action'), 'assign');
    await user.click(screen.getByRole('button', { name: 'Create automation' }));

    await waitFor(() => expect(http.post).toHaveBeenCalled());
    expect(http.post).toHaveBeenCalledWith(expect.stringMatching(/\/automations$/), {
      name: 'Escalate',
      description: null,
      teamId: TEAM_ID,
      enabled: true,
      rule: {
        trigger: 'issue.updated',
        match: 'all',
        conditions: [{ field: 'priority', op: 'changed_to', value: 1 }],
        actions: [{ type: 'assign', assignee: 'team_lead' }],
      },
    });
    await waitFor(() => expect(replace).toHaveBeenCalledWith(`/acme/automations/${AUTOMATION_ID}`));
    expect(toastSuccess).toHaveBeenCalledWith('Automation created');
  });

  it('shows server reference errors at the exact row and field', async () => {
    const user = userEvent.setup();
    http.post.mockRejectedValue(
      new ApiError(400, 'validation_error', 'The rule references unknown or incompatible items', {
        issues: [
          { path: 'body.rule.actions.1.labelId', message: 'The label is archived' },
          { path: 'body.rule.conditions.0.value.1', message: 'Not a member of this organization' },
        ],
      }),
    );
    renderCreate(TEAM_ID);
    await user.type(screen.getByRole('textbox', { name: 'Name' }), 'Refs');
    await user.click(screen.getByRole('button', { name: 'Add condition' }));
    await user.selectOptions(screen.getByLabelText('Condition 1 Field'), 'assigneeId');
    await user.selectOptions(screen.getByLabelText('Condition 1 Operator'), 'in');
    const add = await screen.findByLabelText('Condition 1 Values: Add a value…');
    await waitFor(() => expect(optionLabels(add)).toContain('Lea Lead'));
    await user.selectOptions(add, 'Ada Admin');
    await user.selectOptions(add, 'Lea Lead');
    await user.click(screen.getByRole('button', { name: 'Add action' }));
    await user.selectOptions(screen.getByLabelText('Action 2 Action'), 'add_label');
    await waitFor(() => expect(optionLabels(control('Action 2 Label'))).toContain('Bug'));
    await user.selectOptions(control('Action 2 Label'), 'Bug');
    await user.click(screen.getByRole('button', { name: 'Create automation' }));

    await waitFor(() =>
      expect(screen.getByLabelText('Condition 1 Values: Add a value…')).toHaveAccessibleDescription(
        'Value 2: Not a member of this organization',
      ),
    );
    const label = control('Action 2 Label');
    expect(label).toHaveAttribute('aria-invalid', 'true');
    expect(label).toHaveAccessibleDescription('The label is archived');
    // The first problem in page order gets focus; the wrong value chip is marked.
    expect(screen.getByLabelText('Condition 1 Values: Add a value…')).toHaveFocus();
    const chips = within(screen.getByRole('group', { name: 'Condition 1 Values' })).getAllByRole(
      'listitem',
    );
    expect(chips[1]).toHaveTextContent('Lea Lead(This value is not valid)');

    // Fixing the field clears its server error.
    await user.selectOptions(label, 'Backend');
    expect(label).not.toHaveAttribute('aria-invalid');
  });

  it('saves with the version and offers a reload on a version conflict', async () => {
    const user = userEvent.setup();
    const mine = automation({ version: 3 });
    const theirs = automation({ version: 4, name: 'Renamed elsewhere' });
    http.patch.mockRejectedValueOnce(
      new ApiError(409, 'version_conflict', 'The automation was modified by someone else', {
        current: theirs,
      }),
    );
    http.patch.mockResolvedValueOnce({
      data: automation({ version: 5, name: 'Renamed elsewhere!' }),
    });
    renderWithProviders(<RuleBuilder automation={mine} />);

    expect(screen.getByLabelText('Scope')).toBeDisabled();
    const name = screen.getByRole('textbox', { name: 'Name' });
    await user.clear(name);
    await user.type(name, 'Mine');
    expect(screen.getByText('Unsaved changes')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() =>
      expect(http.patch).toHaveBeenCalledWith(expect.stringContaining(AUTOMATION_ID), {
        name: 'Mine',
        description: null,
        rule: mine.rule,
        version: 3,
      }),
    );
    const dialog = await screen.findByRole('dialog', {
      name: 'This rule was changed by someone else',
    });
    await user.click(within(dialog).getByRole('button', { name: 'Reload latest version' }));
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue('Renamed elsewhere');
    expect(screen.queryByText('Unsaved changes')).not.toBeInTheDocument();

    await user.type(screen.getByRole('textbox', { name: 'Name' }), '!');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() =>
      expect(http.patch).toHaveBeenLastCalledWith(
        expect.stringContaining(AUTOMATION_ID),
        expect.objectContaining({ name: 'Renamed elsewhere!', version: 4 }),
      ),
    );
    expect(toastSuccess).toHaveBeenCalledWith('Automation saved');
  });

  it('adopts a newer version of an unedited rule (e.g. after toggling it)', async () => {
    const { rerender } = renderWithProviders(
      <RuleBuilder automation={automation({ version: 1 })} />,
    );
    rerender(<RuleBuilder automation={automation({ version: 2, name: 'Fresh' })} />);
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue('Fresh');
  });

  it('is fully localized (Turkish)', async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <RuleBuilder
        initialDraft={emptyDraft(TEAM_ID)}
        scopes={{ orgWide: true, teamIds: [TEAM_ID] }}
      />,
      'tr',
    );
    await user.click(screen.getByRole('button', { name: 'Koşul ekle' }));
    await user.selectOptions(screen.getByLabelText('Koşul 1 Alan'), 'priority');
    await user.selectOptions(screen.getByLabelText('Koşul 1 Değer'), '1');
    expect(screen.getByTestId('rule-summary')).toHaveTextContent(
      'Bir iş güncellendiğinde, şu koşullar sağlanırsa (öncelik Acil olarak değişti): izleyicileri bilgilendir.',
    );
    expect(screen.getByRole('button', { name: 'Otomasyonu oluştur' })).toBeInTheDocument();
  });
});
