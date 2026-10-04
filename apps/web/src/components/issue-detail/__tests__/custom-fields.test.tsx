import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import fc from 'fast-check';
import { useState } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '@/lib/i18n/provider';
import {
  changes,
  displayOf,
  inputOf,
  kindOf,
  linkOf,
  parseFieldInput,
  TEXT_MAX,
  type FieldDefinition,
  type FieldValue,
} from '../custom-field-model';
import { CustomFieldEditor } from '../custom-fields';

const def = (type: string, options: FieldDefinition['options'] = []): FieldDefinition => ({
  id: '00000000-0000-4000-8000-000000000001',
  name: 'Field',
  type,
  options,
});
const SELECT = def('select', [
  { id: 'opt-a', name: 'Alpha' },
  { id: 'opt-b', name: 'Beta' },
]);

describe('custom field model', () => {
  it('maps definition types to editor kinds', () => {
    expect(['text', 'number', 'select', 'date', 'checkbox', 'multi_select'].map(kindOf)).toEqual([
      'text',
      'number',
      'select',
      'date',
      'checkbox',
      'unknown',
    ]);
  });

  it.each<[FieldDefinition, string | boolean, ReturnType<typeof parseFieldInput>]>([
    [def('text'), '  hello ', { ok: true, value: 'hello' }],
    [def('text'), '   ', { ok: true, value: null }],
    [def('text'), 'x'.repeat(TEXT_MAX + 1), { ok: false, error: 'tooLong' }],
    [def('number'), '42', { ok: true, value: 42 }],
    [def('number'), ' -3,5 ', { ok: true, value: -3.5 }],
    [def('number'), '1e3', { ok: true, value: 1000 }],
    [def('number'), '12abc', { ok: false, error: 'number' }],
    [def('number'), '1e999', { ok: false, error: 'number' }],
    [def('number'), '', { ok: true, value: null }],
    [def('date'), '2026-02-28', { ok: true, value: '2026-02-28' }],
    [def('date'), '2026-02-30', { ok: false, error: 'date' }],
    [def('checkbox'), true, { ok: true, value: true }],
    [def('checkbox'), false, { ok: true, value: false }],
    [SELECT, 'opt-b', { ok: true, value: 'opt-b' }],
    [SELECT, 'opt-z', { ok: false, error: 'option' }],
    [SELECT, '', { ok: true, value: null }],
  ])('parses %j %j', (d, raw, expected) => {
    expect(parseFieldInput(d, raw)).toEqual(expected);
  });

  it('round-trips stored values through the editor input', () => {
    fc.assert(
      fc.property(fc.double({ noNaN: true, noDefaultInfinity: true }), (n) => {
        const parsed = parseFieldInput(def('number'), inputOf(def('number'), n));
        expect(parsed).toEqual({ ok: true, value: n === 0 ? 0 : n });
      }),
    );
    fc.assert(
      fc.property(fc.string({ maxLength: 50 }), (s) => {
        const parsed = parseFieldInput(def('text'), inputOf(def('text'), s));
        expect(parsed).toEqual({ ok: true, value: s.trim() === '' ? null : s.trim() });
      }),
    );
  });

  it('displays values and ignores malformed ones', () => {
    const date = (d: string) => `D:${d}`;
    expect(displayOf(SELECT, 'opt-a')).toBe('Alpha');
    expect(displayOf(SELECT, 'gone')).toBeNull();
    expect(displayOf(def('date'), '2026-01-02', date)).toBe('D:2026-01-02');
    expect(displayOf(def('date'), 'not a date', date)).toBeNull();
    expect(displayOf(def('number'), Number.NaN)).toBeNull();
    expect(displayOf(def('text'), { nested: true })).toBeNull();
    expect(displayOf(def('text'), '')).toBeNull();
  });

  it('links only http(s) URLs', () => {
    expect(linkOf('https://example.com/a?b=1')).toBe('https://example.com/a?b=1');
    expect(linkOf('javascript:alert(1)')).toBeNull();
    expect(linkOf('example.com')).toBeNull();
    expect(linkOf(42)).toBeNull();
  });

  it('detects real changes only', () => {
    expect(changes(def('text'), undefined, null)).toBe(false);
    expect(changes(def('text'), 'a', 'a')).toBe(false);
    expect(changes(def('text'), 'a', 'b')).toBe(true);
    expect(changes(def('checkbox'), undefined, false)).toBe(false);
    expect(changes(def('checkbox'), false, true)).toBe(true);
  });
});

describe('CustomFieldEditor', () => {
  beforeAll(() => {
    Element.prototype.scrollIntoView ??= vi.fn();
    Element.prototype.hasPointerCapture ??= () => false;
  });
  afterEach(cleanup);

  function Harness({
    d,
    initial,
    onCommit,
  }: {
    d: FieldDefinition;
    initial: unknown;
    onCommit: (v: FieldValue) => void;
  }) {
    const [value, setValue] = useState<unknown>(initial);
    return (
      <I18nProvider initialLocale="en">
        <CustomFieldEditor
          def={{ ...d, name: 'Severity' }}
          value={value}
          onCommit={(v) => {
            onCommit(v);
            setValue(v);
          }}
        />
      </I18nProvider>
    );
  }

  it('text: Enter commits, Escape restores, the label names the field', async () => {
    const onCommit = vi.fn();
    render(<Harness d={def('text')} initial="old" onCommit={onCommit} />);
    const input = screen.getByRole('textbox', { name: 'Severity' });
    await userEvent.clear(input);
    await userEvent.type(input, 'temporary');
    await userEvent.keyboard('{Escape}');
    expect(input).toHaveValue('old');
    expect(onCommit).not.toHaveBeenCalled();
    await userEvent.clear(input);
    await userEvent.type(input, 'new value{Enter}');
    expect(onCommit).toHaveBeenCalledWith('new value');
  });

  it('number: invalid input shows an error and does not commit; blur commits valid input', async () => {
    const onCommit = vi.fn();
    render(<Harness d={def('number')} initial={1} onCommit={onCommit} />);
    const input = screen.getByRole('textbox', { name: 'Severity' });
    await userEvent.clear(input);
    await userEvent.type(input, 'abc{Enter}');
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a number.');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(onCommit).not.toHaveBeenCalled();
    await userEvent.clear(input);
    await userEvent.type(input, '7');
    fireEvent.blur(input);
    expect(onCommit).toHaveBeenCalledWith(7);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('text URLs get an "open" link with a safe href', () => {
    render(<Harness d={def('text')} initial="https://example.com/x" onCommit={vi.fn()} />);
    expect(screen.getByRole('link', { name: 'Open Severity' })).toHaveAttribute(
      'href',
      'https://example.com/x',
    );
  });

  it('checkbox commits immediately', async () => {
    const onCommit = vi.fn();
    render(<Harness d={def('checkbox')} initial={null} onCommit={onCommit} />);
    const box = screen.getByRole('checkbox', { name: 'Severity' });
    await userEvent.click(box);
    expect(onCommit).toHaveBeenCalledWith(true);
    expect(box).toHaveAttribute('data-state', 'checked');
  });

  it('select lists "None" and the options', async () => {
    const onCommit = vi.fn();
    render(<Harness d={SELECT} initial="opt-a" onCommit={onCommit} />);
    const trigger = screen.getByRole('combobox', { name: 'Severity' });
    expect(trigger).toHaveTextContent('Alpha');
    await userEvent.click(trigger);
    await userEvent.click(await screen.findByRole('option', { name: 'Beta' }));
    expect(onCommit).toHaveBeenCalledWith('opt-b');
  });

  it('unknown types are read-only text', () => {
    render(<Harness d={def('multi_select')} initial="x" onCommit={vi.fn()} />);
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.getByText('x')).toBeInTheDocument();
  });
});
