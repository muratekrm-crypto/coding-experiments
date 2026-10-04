import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { ApiError, buildQuery, orgPath } from '@/lib/api/client';
import { isTypingTarget, useHotkeys } from '@/lib/hooks/use-hotkeys';
import { resolveLocale, translate } from '@/lib/i18n';
import { safeNext } from '@/lib/utils/navigation';

describe('safeNext (open-redirect defense)', () => {
  it.each([
    ['/acme/inbox', '/acme/inbox'],
    ['/invite?token=abc', '/invite?token=abc'],
    ['https://evil.example', '/'],
    ['//evil.example/x', '/'],
    ['/\\evil.example', '/'],
    ['javascript:alert(1)', '/'],
    ['/ok\n/evil', '/'],
    [null, '/'],
  ])('%s → %s', (input, expected) => {
    expect(safeNext(input)).toBe(expected);
  });
});

describe('api client helpers', () => {
  it('builds query strings skipping empty values and joining arrays', () => {
    expect(buildQuery({ a: 'x', b: undefined, c: '', d: ['1', '2'], e: 0, f: false })).toBe(
      '?a=x&d=1%2C2&e=0&f=false',
    );
    expect(buildQuery({})).toBe('');
  });

  it('encodes org path segments', () => {
    expect(orgPath('o1', 'issues', 'ENG-1/../x')).toBe('/api/v1/orgs/o1/issues/ENG-1%2F..%2Fx');
  });

  it('maps validation issues to field errors', () => {
    const err = new ApiError(400, 'validation_error', 'Invalid', {
      issues: [
        { path: 'body.email', message: 'Bad email' },
        { path: 'body.settings.ttl', message: 'Too big' },
      ],
    });
    expect(err.fieldErrors()).toEqual({ email: 'Bad email', 'settings.ttl': 'Too big' });
  });
});

describe('i18n', () => {
  it('translates with interpolation and falls back to English', () => {
    expect(translate('tr', 'auth.signIn')).toBe('Giriş yap');
    expect(translate('en', 'settings.inviteSent', { email: 'a@b.c' })).toBe(
      'Invitation sent to a@b.c',
    );
  });

  it('selects plural forms per locale', () => {
    expect(translate('en', 'common.count', { count: 1 })).toBe('1 item');
    expect(translate('en', 'common.count', { count: 3 })).toBe('3 items');
  });

  it('resolves locale from candidates', () => {
    expect(resolveLocale([undefined, 'tr-TR,tr;q=0.9'])).toBe('tr');
    expect(resolveLocale(['de-DE'])).toBe('en');
  });
});

function HotkeyProbe({ onFire }: { onFire: (k: string) => void }) {
  useHotkeys([
    { keys: 'c', handler: () => onFire('c') },
    { keys: 'g i', handler: () => onFire('g i') },
  ]);
  return <input aria-label="text" />;
}

describe('keyboard shortcuts', () => {
  it('fire on the page but never while typing', async () => {
    const onFire = vi.fn();
    render(<HotkeyProbe onFire={onFire} />);
    const user = userEvent.setup();
    await user.keyboard('c');
    await user.keyboard('gi');
    expect(onFire.mock.calls.map((c) => c[0])).toEqual(['c', 'g i']);
    onFire.mockClear();
    await user.click(screen.getByLabelText('text'));
    await user.keyboard('cgi');
    expect(onFire).not.toHaveBeenCalled();
  });

  it('detects typing targets', () => {
    const div = document.createElement('div');
    div.setAttribute('contenteditable', 'true');
    document.body.appendChild(div);
    expect(isTypingTarget(div)).toBe(true);
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    expect(isTypingTarget(checkbox)).toBe(false);
  });
});

describe('Field', () => {
  it('wires label, description and error for assistive tech', () => {
    render(
      <Field label="Email" description="Work address" error="Required" required>
        <Input />
      </Field>,
    );
    const input = screen.getByLabelText(/Email/);
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAttribute('aria-required', 'true');
    expect(input.getAttribute('aria-describedby')!.split(' ')).toHaveLength(2);
    expect(screen.getByRole('alert')).toHaveTextContent('Required');
  });
});
