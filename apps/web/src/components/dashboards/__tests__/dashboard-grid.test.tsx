import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Widget } from '@/lib/api/dashboards';
import { I18nProvider } from '@/lib/i18n/provider';

vi.mock('../widgets', () => ({ WidgetBody: () => <p>body</p> }));
const { DashboardGrid } = await import('../dashboard-grid');
const { draftFromWidget, widgetFromDraft } = await import('../widget-dialog');

afterEach(cleanup);

const widget = (id: string, x: number, y: number, w: number, h: number, title: string): Widget =>
  ({
    id,
    type: 'my_issues',
    title,
    config: { stateTypes: ['started'], limit: 5 },
    layout: { x, y, w, h },
  }) as Widget;

function Harness({ initial, onAnnounce }: { initial: Widget[]; onAnnounce: (m: string) => void }) {
  const [widgets, setWidgets] = useState(initial);
  return (
    <I18nProvider initialLocale="en" timeZone="UTC">
      <DashboardGrid
        widgets={widgets}
        editing
        onChange={setWidgets}
        onAnnounce={onAnnounce}
        onConfigure={() => undefined}
        onRemove={() => undefined}
      />
    </I18nProvider>
  );
}

const layoutOf = (title: string) =>
  screen.getByRole('region', { name: title }).getAttribute('data-layout');

describe('DashboardGrid keyboard editing', () => {
  it('moves with arrow keys and announces the new position', async () => {
    const user = userEvent.setup();
    const announce = vi.fn();
    render(<Harness initial={[widget('a', 0, 0, 4, 2, 'Alpha')]} onAnnounce={announce} />);
    screen.getByRole('button', { name: 'Move Alpha' }).focus();
    await user.keyboard('{ArrowRight}{ArrowRight}');
    expect(layoutOf('Alpha')).toBe('2,0,4,2');
    expect(announce).toHaveBeenLastCalledWith('Alpha moved to column 3, row 1.');
  });

  it('shift+arrows on the move handle resize; the resize handle resizes with plain arrows', async () => {
    const user = userEvent.setup();
    const announce = vi.fn();
    render(<Harness initial={[widget('a', 0, 0, 4, 2, 'Alpha')]} onAnnounce={announce} />);
    screen.getByRole('button', { name: 'Move Alpha' }).focus();
    await user.keyboard('{Shift>}{ArrowRight}{ArrowDown}{/Shift}');
    expect(layoutOf('Alpha')).toBe('0,0,5,3');
    expect(announce).toHaveBeenLastCalledWith('Alpha resized to 5 columns by 3 rows.');
    screen.getByRole('button', { name: 'Resize Alpha' }).focus();
    await user.keyboard('{ArrowLeft}');
    expect(layoutOf('Alpha')).toBe('0,0,4,3');
  });

  it('announces when a move is blocked by the grid edge', async () => {
    const user = userEvent.setup();
    const announce = vi.fn();
    render(<Harness initial={[widget('a', 0, 0, 4, 2, 'Alpha')]} onAnnounce={announce} />);
    screen.getByRole('button', { name: 'Move Alpha' }).focus();
    await user.keyboard('{ArrowLeft}');
    expect(layoutOf('Alpha')).toBe('0,0,4,2');
    expect(announce).toHaveBeenLastCalledWith('Alpha cannot move further that way.');
  });

  it('swaps with the widget above and keeps DOM order = reading order', async () => {
    const user = userEvent.setup();
    render(
      <Harness
        initial={[widget('a', 0, 0, 4, 2, 'Alpha'), widget('b', 0, 2, 4, 2, 'Beta')]}
        onAnnounce={() => undefined}
      />,
    );
    screen.getByRole('button', { name: 'Move Beta' }).focus();
    await user.keyboard('{ArrowUp}');
    expect(layoutOf('Beta')).toBe('0,0,4,2');
    expect(layoutOf('Alpha')).toBe('0,2,4,2');
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'Beta',
      'Alpha',
    ]);
  });
});

describe('widget configuration form model', () => {
  it('round-trips an issue_count widget and keeps filters the form does not edit', () => {
    const existing = {
      id: 'w1',
      type: 'issue_count',
      title: null,
      layout: { x: 0, y: 0, w: 4, h: 3 },
      config: {
        filters: { teamId: '00000000-0000-4000-8000-0000000000aa', labelIds: ['l1'] },
        groupBy: 'priority',
        display: 'bar',
      },
    } as unknown as Widget;
    const draft = draftFromWidget(existing);
    expect(draft).toMatchObject({
      teamId: '00000000-0000-4000-8000-0000000000aa',
      groupBy: 'priority',
      display: 'bar',
    });
    const out = widgetFromDraft({ ...draft, assignee: 'me', teamId: '__any' }, existing);
    expect(out).toEqual({
      type: 'issue_count',
      config: {
        filters: { labelIds: ['l1'], assigneeId: 'me' },
        groupBy: 'priority',
        display: 'bar',
      },
    });
  });

  it('builds configs for the other widget types', () => {
    const base = draftFromWidget();
    expect(widgetFromDraft({ ...base, type: 'throughput', weeks: 26, title: '  Flow ' })).toEqual({
      type: 'throughput',
      title: 'Flow',
      config: { weeks: 26 },
    });
    expect(
      widgetFromDraft({ ...base, type: 'project_progress', projectIds: ['p1', 'p2'] }),
    ).toEqual({
      type: 'project_progress',
      config: { projectIds: ['p1', 'p2'] },
    });
    expect(widgetFromDraft({ ...base, type: 'my_issues', limit: 20 }).config).toEqual({
      stateTypes: ['backlog', 'unstarted', 'started'],
      limit: 20,
    });
    expect(
      widgetFromDraft({ ...base, type: 'recent_activity', limit: 5, projectId: 'p9' }).config,
    ).toEqual({ limit: 5, projectId: 'p9' });
  });
});
