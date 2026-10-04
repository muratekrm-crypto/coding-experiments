import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { useEffect, type ReactNode } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type * as ClientModule from '@/lib/api/client';
import { CommandProvider, useCommandRegistry } from '@/lib/hooks/use-commands';
import { formatHotkey, isApplePlatform, useIsApplePlatform } from '@/lib/hooks/use-hotkeys';
import { I18nProvider } from '@/lib/i18n/provider';

/**
 * Shell strings go through useT (regression: shortcut groups, list shortcuts, palette headings,
 * "No results" and the palette description were hard-coded English), and the search button
 * shows Ctrl+K off Apple platforms without guessing during server rendering.
 */

const m = vi.hoisted(() => ({ post: vi.fn(), logout: vi.fn() }));
vi.mock('@/lib/api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof ClientModule>()),
  http: { get: vi.fn(), post: m.post, patch: vi.fn(), delete: vi.fn() },
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/acme/inbox',
  useSearchParams: () => new URLSearchParams('token=abcdefghijklmnopqrstuvwxyz'),
}));
vi.mock('@/lib/org/org-provider', () => {
  const value = {
    org: { organizationId: 'o1', slug: 'acme', role: 'member', name: 'Acme' },
    can: () => true,
  };
  return { useOrg: () => value, useOrgId: () => 'o1' };
});
vi.mock('@/lib/auth/auth-provider', () => {
  const value = {
    user: { id: 'u1', name: 'Ada', email: 'ada@example.com' },
    memberships: [],
    isLoading: false,
    logout: m.logout,
  };
  return { useAuth: () => value, meQueryKey: ['me'] };
});
vi.mock('@/components/search/palette-provider', () => ({ SearchPaletteResults: () => null }));
vi.mock('@/components/ui/toast', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

const { ShortcutsDialog } = await import('../shortcuts-dialog');
const { CommandPalette } = await import('../command-palette');
const { InviteView } = await import('@/app/invite/invite-view');

beforeAll(() => {
  Element.prototype.scrollIntoView ??= vi.fn();
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});
afterEach(cleanup);

function wrap(children: ReactNode, locale: 'en' | 'tr' = 'tr') {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return (
    <QueryClientProvider client={qc}>
      <I18nProvider initialLocale={locale} timeZone="UTC">
        {children}
      </I18nProvider>
    </QueryClientProvider>
  );
}

describe('shortcuts dialog', () => {
  it('translates group names and list shortcuts', () => {
    render(wrap(<ShortcutsDialog open onOpenChange={() => undefined} />));
    const dialog = screen.getByRole('dialog', { name: 'Klavye kısayolları' });
    for (const heading of ['Genel', 'Gezinme', 'Listeler'])
      expect(within(dialog).getByRole('heading', { name: heading })).toBeInTheDocument();
    expect(within(dialog).getByText('Listede sonraki öğe')).toBeInTheDocument();
    expect(within(dialog).getByText('Odaktaki öğeyi seç')).toBeInTheDocument();
    expect(dialog.textContent).not.toMatch(/General|Navigation|Lists|Next item/);
    // Sections are labelled by their headings (ids no longer derive from translated text).
    const section = within(dialog).getByRole('region', { name: 'Listeler' });
    expect(within(section).getByText('Odaktaki öğeyi aç')).toBeInTheDocument();
    // The dialog's close button is translated too.
    expect(within(dialog).getByRole('button', { name: 'Kapat' })).toBeInTheDocument();
  });
});

function OpenPalette() {
  const { setOpen } = useCommandRegistry();
  useEffect(() => setOpen(true), [setOpen]);
  return null;
}

describe('command palette', () => {
  it('translates group headings, the description and "No results"', async () => {
    const user = userEvent.setup();
    render(
      wrap(
        <CommandProvider>
          <OpenPalette />
          <CommandPalette onShowShortcuts={() => undefined} />
        </CommandProvider>,
      ),
    );
    const dialog = await screen.findByRole('dialog', { name: 'Komut paleti' });
    expect(dialog).toHaveAccessibleDescription(/Bir komut yazın veya arayın/);
    for (const group of ['Git', 'Organizasyonlar', 'Tercihler', 'Yardım'])
      expect(within(dialog).getByText(group, { selector: '[cmdk-group-heading]' })).toBeVisible();
    expect(dialog.textContent).not.toMatch(/Navigate|Organizations|Preferences|Help/);
    await user.type(within(dialog).getByRole('combobox'), 'zzzzqqqq');
    expect(await within(dialog).findByText('Sonuç yok')).toBeInTheDocument();
  });
});

describe('invitation for another account', () => {
  it('explains the mismatch in the user’s language', async () => {
    m.post.mockResolvedValue({
      data: {
        organization: { id: 'o2', name: 'Globex', slug: 'globex', icon: null },
        email: 'bob@example.com',
        role: 'member',
        invitedByName: 'Carol',
        expiresAt: '2026-12-01T00:00:00.000Z',
        emailMatches: false,
      },
    });
    render(wrap(<InviteView />));
    expect(
      await screen.findByText(
        'Bu davet bob@example.com adresine gönderildi. ada@example.com olarak oturum açtınız.',
      ),
    ).toBeInTheDocument();
    // Public pages localize their title on the client (server metadata stays static).
    expect(document.title).toBe('Davetler · NEXUS');
  });
});

function HintProbe() {
  const apple = useIsApplePlatform();
  return <kbd>{apple === null ? '' : formatHotkey('mod+k', apple).join(' ')}</kbd>;
}

describe('command palette shortcut hint (sidebar)', () => {
  it('detects Apple platforms', () => {
    expect(isApplePlatform({ platform: 'MacIntel', userAgent: '' })).toBe(true);
    expect(isApplePlatform({ platform: 'iPhone', userAgent: '' })).toBe(true);
    expect(isApplePlatform({ platform: 'Win32', userAgent: '' })).toBe(false);
    expect(isApplePlatform({ platform: 'Linux x86_64', userAgent: '' })).toBe(false);
    expect(isApplePlatform({ platform: '', userAgent: 'Mozilla/5.0 (Macintosh)' })).toBe(true);
    expect(isApplePlatform(undefined)).toBe(false);
  });

  it('formats mod as ⌘ on Apple platforms and Ctrl elsewhere', () => {
    expect(formatHotkey('mod+k', true)).toEqual(['⌘ K']);
    expect(formatHotkey('mod+k', false)).toEqual(['Ctrl K']);
    expect(formatHotkey('alt+shift+x', false)).toEqual(['Alt ⇧ X']);
  });

  it('renders no hint on the server, then the platform’s one in the browser', async () => {
    expect(renderToString(<HintProbe />)).toBe('<kbd></kbd>');
    const platform = vi.spyOn(navigator, 'platform', 'get').mockReturnValue('Win32');
    render(<HintProbe />);
    await waitFor(() => expect(screen.getByText('Ctrl K')).toBeInTheDocument());
    cleanup();
    platform.mockReturnValue('MacIntel');
    render(<HintProbe />);
    await waitFor(() => expect(screen.getByText('⌘ K')).toBeInTheDocument());
    platform.mockRestore();
  });
});

/** Cheap guard against new hard-coded JSX text in the shell and the app routes. */
describe('no hard-coded JSX text in shell / app files', () => {
  const root = path.resolve(import.meta.dirname, '../../..');
  const files = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
      const full = path.join(dir, name);
      if (name === '__tests__') return [];
      if (statSync(full).isDirectory()) return files(full);
      return full.endsWith('.tsx') ? [full] : [];
    });
  // Language names are shown in their own language on purpose; URL / domain examples are not text.
  const ALLOWED = new Set(['English', 'Türkçe', 'https://…', 'example.com']);

  it.each([...files(path.join(root, 'components/shell')), ...files(path.join(root, 'app'))])(
    '%s',
    (file) => {
      const source = readFileSync(file, 'utf8');
      const offenders: string[] = [];
      // Text between a closing ">" and the next "<" / "{" on the same line or on its own line
      // (not after arrows `=>` / `->` or comparisons such as `a > b`).
      for (const match of source.matchAll(
        /(?<![=-])(?<!\S )>\s*([^<>{}=`'";]*[A-Za-zÀ-ž]{3,}[^<>{}=`'";]*)\s*</g,
      )) {
        const text = match[1]!.trim();
        // Skip code that merely looks like text (generic calls such as `http.get<…>`).
        const code = /^[\w.]+$/.test(text) && !/^[A-Z][a-z]+$/.test(text);
        if (text && !ALLOWED.has(text) && !code && !text.includes('=>')) offenders.push(text);
      }
      for (const match of source.matchAll(
        /\s(?:aria-label|title|placeholder|alt|label|description|message)="([^"]*[A-Za-z]{3,}[^"]*)"/g,
      ))
        if (!ALLOWED.has(match[1]!)) offenders.push(match[1]!);
      expect(offenders).toEqual([]);
    },
  );
});
