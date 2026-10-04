import type { RecurrenceRule } from '@nexus/shared';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '@/lib/i18n/provider';
import { RecurrenceField } from '../recurrence';

/** The issue "Repeat" property: summary, editor, client-side validation, save and remove. */

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});
afterEach(cleanup);

type FieldIssue = Parameters<typeof RecurrenceField>[0]['issue'];
const base: FieldIssue = { recurrence: null, dueDate: '2026-10-05', startDate: null };

function renderField(
  issue: FieldIssue,
  onSave = vi.fn().mockResolvedValue(undefined),
  locale: 'en' | 'tr' = 'en',
) {
  render(
    <I18nProvider initialLocale={locale} timeZone="UTC">
      <RecurrenceField issue={issue} onSave={onSave} />
    </I18nProvider>,
  );
  return onSave;
}

describe('RecurrenceField', () => {
  it('shows "Does not repeat" and saves a weekly rule picked in the editor', async () => {
    const user = userEvent.setup();
    const onSave = renderField(base);
    await user.click(screen.getByRole('button', { name: 'Repeat: Does not repeat' }));
    const dialog = screen.getByRole('dialog', { name: 'Repeat issue' });
    // Defaults: weekly, every 1 week, on the due date's weekday (Monday), starting on it.
    expect(within(dialog).getByLabelText('Repeats')).toHaveValue('weekly');
    expect(within(dialog).getByRole('checkbox', { name: 'Monday' })).toBeChecked();
    expect(within(dialog).getByLabelText(/^Starts/)).toHaveValue('2026-10-05');
    await user.click(within(dialog).getByRole('checkbox', { name: 'Thursday' }));
    await user.clear(within(dialog).getByLabelText('Every'));
    await user.type(within(dialog).getByLabelText('Every'), '2');
    expect(within(dialog).getByText('Every 2 weeks on Mon, Thu')).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Every')).toHaveAccessibleDescription('weeks');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(onSave).toHaveBeenCalledWith({
      frequency: 'weekly',
      interval: 2,
      weekdays: [1, 4],
      startDate: '2026-10-05',
    });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('validates on the client with the shared schema (nothing is sent)', async () => {
    const user = userEvent.setup();
    const onSave = renderField(base);
    await user.click(screen.getByRole('button', { name: /^Repeat:/ }));
    const dialog = screen.getByRole('dialog', { name: 'Repeat issue' });
    await user.click(within(dialog).getByRole('checkbox', { name: 'Monday' })); // no day left
    await user.clear(within(dialog).getByLabelText('Every'));
    await user.type(within(dialog).getByLabelText('Every'), '60');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(onSave).not.toHaveBeenCalled();
    expect(within(dialog).getByText('Pick at least one day.')).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Every')).toHaveAttribute('aria-invalid', 'true');
    expect(within(dialog).getByText('Enter a whole number from 1 to 52.')).toBeInTheDocument();

    // Monthly: day of month, end before start.
    await user.selectOptions(within(dialog).getByLabelText('Repeats'), 'monthly');
    await user.clear(within(dialog).getByLabelText('Every'));
    await user.type(within(dialog).getByLabelText('Every'), '1');
    await user.type(within(dialog).getByLabelText('Day of the month'), '31');
    await user.type(within(dialog).getByLabelText('Ends (optional)'), '2026-10-01');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(
      within(dialog).getByText('The end date cannot be before the start date.'),
    ).toBeInTheDocument();
    await user.clear(within(dialog).getByLabelText('Ends (optional)'));
    await user.type(within(dialog).getByLabelText('Ends (optional)'), '2027-03-31');
    expect(
      within(dialog).getByText('Every month on day 31, until Mar 31, 2027'),
    ).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(onSave).toHaveBeenCalledWith({
      frequency: 'monthly',
      interval: 1,
      dayOfMonth: 31,
      startDate: '2026-10-05',
      endDate: '2027-03-31',
    });
  });

  it('summarizes an existing rule with its next date and can stop it', async () => {
    const user = userEvent.setup();
    const rule: RecurrenceRule = {
      frequency: 'weekly',
      interval: 1,
      weekdays: [1, 4],
      startDate: '2026-10-05',
    };
    const onSave = renderField({ ...base, recurrence: { rule, nextDate: '2026-10-08' } });
    expect(
      screen.getByRole('button', { name: 'Repeat: Every week on Mon, Thu' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Next issue on Oct 8, 2026')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^Repeat:/ }));
    await user.click(screen.getByRole('button', { name: 'Stop repeating' }));
    expect(onSave).toHaveBeenCalledWith(null);
  });

  it('keeps the editor open when saving fails', async () => {
    const user = userEvent.setup();
    const onSave = renderField(base, vi.fn().mockRejectedValue(new Error('409')));
    await user.click(screen.getByRole('button', { name: /^Repeat:/ }));
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSave).toHaveBeenCalled();
    expect(await screen.findByRole('dialog', { name: 'Repeat issue' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
  });

  it('speaks Turkish', async () => {
    const user = userEvent.setup();
    renderField(base, undefined, 'tr');
    await user.click(screen.getByRole('button', { name: 'Tekrar: Tekrarlanmıyor' }));
    const dialog = screen.getByRole('dialog', { name: 'İş kaydını tekrarla' });
    expect(within(dialog).getByRole('checkbox', { name: 'Pazartesi' })).toBeChecked();
    expect(within(dialog).getByText(/^Her hafta/)).toBeInTheDocument();
  });
});
