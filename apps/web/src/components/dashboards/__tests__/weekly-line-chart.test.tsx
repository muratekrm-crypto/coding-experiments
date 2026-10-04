import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { BurnupChart } from '@/components/projects/analytics/burnup-chart';
import { I18nProvider } from '@/lib/i18n/provider';
import { ThroughputChart } from '../throughput-chart';

/**
 * The weekly line chart shared by the dashboards throughput widget and the project burn-up:
 * the data table view must be a keyboard-reachable, labelled scroll region (axe
 * scrollable-region-focusable) and add no tab stop while hidden.
 */

afterEach(cleanup);

const WEEKS = [
  { weekStart: '2026-01-05', isoWeek: '2026-W02', created: 4, completed: 1 },
  { weekStart: '2026-01-12', isoWeek: '2026-W03', created: 2, completed: 5 },
  { weekStart: '2026-01-19', isoWeek: '2026-W04', created: 0, completed: 3 },
];
const BURNUP = [
  { weekStart: '2026-01-05', scope: 10, completed: 2 },
  { weekStart: '2026-01-12', scope: 12, completed: 7 },
];

const renderEn = (ui: ReactElement) =>
  render(
    <I18nProvider initialLocale="en" timeZone="UTC">
      {ui}
    </I18nProvider>,
  );

const cases = [
  {
    name: 'ThroughputChart',
    ui: () => <ThroughputChart weeks={WEEKS} />,
    title: 'Throughput',
    chart: /^Created and completed issues per week/,
    columns: ['Week', 'Created', 'Completed'],
    firstRow: ['Jan 5 (2026-W02)', '4', '1'],
  },
  {
    name: 'BurnupChart',
    ui: () => <BurnupChart points={BURNUP} />,
    title: 'Scope and progress',
    chart: /^Scope and completed issues per week/,
    columns: ['Week', 'Scope', 'Completed'],
    firstRow: ['Jan 5 (2026-W02)', '10', '2'],
  },
];

describe.each(cases)('$name table view', ({ ui, title, chart, columns, firstRow }) => {
  it('hidden: the table stays available to screen readers but adds no tab stop', async () => {
    const user = userEvent.setup();
    renderEn(ui());
    const table = screen.getByRole('table', { name: title });
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((c) => c.textContent),
    ).toEqual(columns);
    expect(screen.queryByRole('region', { name: title })).toBeNull();
    expect(table.parentElement).not.toHaveAttribute('tabindex');
    await user.tab();
    expect(screen.getByRole('button', { name: 'Show table' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('group', { name: chart })).toHaveFocus();
    await user.tab();
    expect(document.body).toHaveFocus();
  });

  it('shown: a labelled scroll region reachable with Tab, the chart out of the tab order', async () => {
    const user = userEvent.setup();
    renderEn(ui());
    const toggle = screen.getByRole('button', { name: 'Show table' });
    await user.click(toggle);
    expect(toggle).toHaveAccessibleName('Show chart');
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    const region = screen.getByRole('region', { name: title });
    expect(toggle).toHaveAttribute('aria-controls', region.id);
    expect(region).toHaveClass('overflow-auto');
    expect(within(region).getByRole('table', { name: title })).toBeVisible();
    const row = within(region).getAllByRole('row')[1]!;
    expect(
      [...within(row).getAllByRole('rowheader'), ...within(row).getAllByRole('cell')].map(
        (c) => c.textContent,
      ),
    ).toEqual(firstRow);
    await user.tab();
    expect(region).toHaveFocus();
    await user.tab();
    expect(document.body).toHaveFocus(); // the hidden plot is skipped
    await user.click(toggle);
    expect(screen.queryByRole('region', { name: title })).toBeNull();
  });
});

describe('ThroughputChart keyboard reading', () => {
  const tooltip = () =>
    [...screen.getByRole('status').querySelectorAll('p')].map((p) => p.textContent);

  it('focus shows the last week; arrows, Home and Escape move / hide the tooltip', async () => {
    const user = userEvent.setup();
    renderEn(<ThroughputChart weeks={WEEKS} />);
    await user.tab();
    await user.tab();
    expect(tooltip()).toEqual(['Week of Jan 19', '0Created', '3Completed']);
    await user.keyboard('{ArrowLeft}');
    expect(tooltip()).toEqual(['Week of Jan 12', '2Created', '5Completed']);
    await user.keyboard('{Home}');
    expect(tooltip()).toEqual(['Week of Jan 5', '4Created', '1Completed']);
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('status')).toBeNull();
  });
});
