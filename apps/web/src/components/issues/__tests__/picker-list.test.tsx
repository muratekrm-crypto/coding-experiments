import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '@/lib/i18n/provider';
import { PickerList, PickerPopover, type PickerOption } from '../pickers/picker-list';

beforeAll(() => {
  Element.prototype.scrollIntoView ??= vi.fn();
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});

afterEach(cleanup);

const OPTIONS: PickerOption[] = [
  { value: 'backlog', label: 'Backlog', shortcut: '1' },
  { value: 'todo', label: 'Todo', shortcut: '2' },
  { value: 'progress', label: 'In Progress', keywords: ['doing'], shortcut: '3' },
  { value: 'done', label: 'Done', shortcut: '4' },
];

const wrap = (ui: React.ReactNode) => render(<I18nProvider initialLocale="en">{ui}</I18nProvider>);

describe('PickerList', () => {
  it('is a labelled combobox + listbox; typing filters fuzzily (keywords too)', async () => {
    const user = userEvent.setup();
    wrap(<PickerList label="Change status…" options={OPTIONS} onSelect={() => undefined} />);
    const input = screen.getByRole('combobox', { name: 'Change status…' });
    expect(screen.getAllByRole('option')).toHaveLength(4);
    await user.type(input, 'doin');
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual([
      expect.stringContaining('In Progress'),
    ]);
    await user.clear(input);
    await user.type(input, 'zzz');
    expect(screen.queryAllByRole('option')).toHaveLength(0);
    expect(screen.getByRole('status')).toHaveTextContent('No results');
  });

  it('picks with arrow keys + Enter', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    wrap(<PickerList label="Status" options={OPTIONS} onSelect={onSelect} />);
    await user.click(screen.getByRole('combobox'));
    await user.keyboard('{ArrowDown}{ArrowDown}{Enter}');
    expect(onSelect).toHaveBeenCalledWith(
      'progress',
      expect.objectContaining({ label: 'In Progress' }),
    );
  });

  it('picks by shortcut digit while the search box is empty', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    wrap(<PickerList label="Status" options={OPTIONS} onSelect={onSelect} />);
    await user.click(screen.getByRole('combobox'));
    await user.keyboard('4');
    expect(onSelect).toHaveBeenCalledWith('done', expect.anything());
    onSelect.mockClear();
    await user.keyboard('x2');
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('marks selected options for assistive tech and shows mixed state in multi mode', () => {
    wrap(
      <PickerList
        label="Labels"
        multiple
        options={[...OPTIONS.slice(0, 2), { ...OPTIONS[2]!, mixed: true }]}
        selected={['todo']}
        onSelect={() => undefined}
      />,
    );
    const todo = screen.getByRole('option', { name: /Todo/ });
    expect(todo).toHaveTextContent('selected');
    expect(screen.getByRole('option', { name: /In Progress/ })).toHaveTextContent('–');
  });
});

describe('PickerPopover', () => {
  it('opens from its trigger, focuses the search box, closes on pick and restores focus', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    wrap(
      <PickerPopover
        label="Set priority…"
        options={OPTIONS}
        onSelect={onSelect}
        trigger={<button type="button">Priority: none</button>}
      />,
    );
    const trigger = screen.getByRole('button', { name: 'Priority: none' });
    await user.click(trigger);
    const input = await screen.findByRole('combobox', { name: 'Set priority…' });
    expect(input).toHaveFocus();
    await user.keyboard('{ArrowDown}{Enter}');
    expect(onSelect).toHaveBeenCalledWith('todo', expect.anything());
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it('stays open in multi-select mode', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    wrap(
      <PickerPopover
        label="Labels"
        multiple
        options={OPTIONS}
        onSelect={onSelect}
        trigger={<button type="button">Labels</button>}
      />,
    );
    await user.click(screen.getByRole('button', { name: 'Labels' }));
    await user.keyboard('{Enter}');
    await user.keyboard('{ArrowDown}{Enter}');
    expect(onSelect.mock.calls.map((c) => c[0])).toEqual(['backlog', 'todo']);
    expect(screen.getByRole('combobox')).toBeInTheDocument();
  });
});
