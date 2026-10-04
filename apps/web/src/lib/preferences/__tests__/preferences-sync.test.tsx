import type { MeResponse, User } from '@nexus/shared/contracts';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, configure, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type * as ClientModule from '@/lib/api/client';
import { AuthProvider, meQueryKey } from '@/lib/auth/auth-provider';
import { I18nProvider, useI18n } from '@/lib/i18n/provider';
import { ThemeProvider, useTheme } from '@/lib/theme/theme';
import { PreferencesSync, useSavePreferences } from '../preferences';
import { browserTimeZone } from '../resolve';

/**
 * The signed-in user's profile drives language, time zone and theme (regression: the profile
 * time zone was ignored and theme / language only came from this browser's storage).
 */

// Effects chain (query cache → sync effect → providers): allow for slow, loaded CI machines.
configure({ asyncUtilTimeout: 5000 });

const m = vi.hoisted(() => ({ get: vi.fn(), patch: vi.fn(), toastError: vi.fn() }));
vi.mock('@/lib/api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof ClientModule>()),
  http: { get: m.get, patch: m.patch, post: vi.fn(), delete: vi.fn() },
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/acme/inbox',
}));
vi.mock('@/components/ui/toast', () => ({
  toast: { error: m.toastError, success: vi.fn(), info: vi.fn() },
}));

const user = (over: Partial<User> = {}): User => ({
  id: '00000000-0000-4000-8000-000000000001',
  email: 'ada@example.com',
  name: 'Ada',
  avatarUrl: null,
  emailVerified: true,
  locale: 'tr',
  timezone: 'Asia/Tokyo',
  theme: 'dark',
  hasPassword: true,
  createdAt: '2026-01-01T00:00:00.000Z',
  ...over,
});
const me = (u: User | null): MeResponse | null =>
  u ? { user: u, memberships: [], session: null } : null;

function Probe() {
  const { locale, timeZone, t, formatDate } = useI18n();
  const { preference } = useTheme();
  const save = useSavePreferences();
  return (
    <div>
      <p data-testid="locale">{locale}</p>
      <p data-testid="zone">{timeZone}</p>
      <p data-testid="theme">{preference}</p>
      <p data-testid="label">{t('nav.inbox')}</p>
      <p data-testid="date">
        {formatDate('2026-03-01T20:00:00.000Z', { dateStyle: 'short', timeStyle: 'short' })}
      </p>
      <button type="button" onClick={() => save.mutate({ theme: 'light', locale: 'en' })}>
        save
      </button>
    </div>
  );
}

function renderApp(
  initial: MeResponse | null | 'loading',
  options: { locale?: 'en' | 'tr'; zoneCookie?: string } = {},
) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity }, mutations: { retry: false } },
  });
  if (initial === 'loading') m.get.mockReturnValue(new Promise(() => undefined));
  else qc.setQueryData(meQueryKey, initial);
  const tree = (children: ReactNode) => (
    <QueryClientProvider client={qc}>
      <ThemeProvider>
        <I18nProvider initialLocale={options.locale ?? 'en'} timeZone={options.zoneCookie}>
          <AuthProvider>
            <PreferencesSync />
            {children}
          </AuthProvider>
        </I18nProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
  render(tree(<Probe />));
  return qc;
}

const text = (id: string) => screen.getByTestId(id).textContent;

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  document.cookie = 'nx_sess=1; path=/';
  document.cookie = 'nx_tz=; path=/; max-age=0';
  document.cookie = 'nx_locale=; path=/; max-age=0';
  document.documentElement.className = '';
  // jsdom has no matchMedia.
  window.matchMedia ??= ((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  })) as unknown as typeof window.matchMedia;
});
afterEach(cleanup);

describe('PreferencesSync', () => {
  it('applies the profile language, time zone and theme on a fresh browser', async () => {
    renderApp(me(user()));
    await waitFor(() => expect(text('locale')).toBe('tr'));
    expect(text('label')).toBe('Gelen kutusu');
    expect(text('zone')).toBe('Asia/Tokyo');
    // 20:00 UTC is 05:00 the next day in Tokyo.
    expect(text('date')).toMatch(/0?2\.03\.2026 05:00/);
    expect(text('theme')).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(document.documentElement.lang).toBe('tr');
    // Mirrored for the next server render / first paint (no flash on reload).
    expect(document.cookie).toContain('nx_locale=tr');
    expect(document.cookie).toContain('nx_tz=Asia%2FTokyo');
    expect(localStorage.getItem('nx-theme')).toBe('dark');
  });

  it('follows profile changes (account settings, another tab)', async () => {
    const qc = renderApp(me(user()));
    await waitFor(() => expect(text('zone')).toBe('Asia/Tokyo'));
    act(() =>
      qc.setQueryData(
        meQueryKey,
        me(user({ locale: 'en', timezone: 'America/New_York', theme: 'light' })),
      ),
    );
    await waitFor(() => expect(text('zone')).toBe('America/New_York'));
    expect(text('locale')).toBe('en');
    expect(text('theme')).toBe('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(text('date')).toMatch(/3\/1\/26, 3:00\s?PM/);
  });

  it('uses the browser’s time zone and keeps the cookie locale / stored theme when signed out', async () => {
    localStorage.setItem('nx-theme', 'dark');
    renderApp(null, { locale: 'tr', zoneCookie: 'Asia/Tokyo' });
    await waitFor(() => expect(text('zone')).toBe(browserTimeZone()));
    expect(text('locale')).toBe('tr');
    expect(text('theme')).toBe('dark');
    expect(document.cookie).not.toContain('nx_tz=Asia');
  });

  it('keeps the last profile time zone (cookie) while /me is still loading', async () => {
    renderApp('loading', { zoneCookie: 'Asia/Tokyo' });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 20));
    });
    expect(text('zone')).toBe('Asia/Tokyo');
  });

  it('falls back to the browser time zone when the profile one is unusable', async () => {
    renderApp(me(user({ timezone: 'Mars/Olympus' })));
    await waitFor(() => expect(text('locale')).toBe('tr'));
    expect(text('zone')).toBe(browserTimeZone());
  });
});

describe('useSavePreferences', () => {
  it('applies a change at once and saves it to the profile', async () => {
    const u = userEvent.setup();
    m.patch.mockImplementation(async (_p: string, body: Partial<User>) => ({
      user: user(body),
    }));
    renderApp(me(user()));
    await waitFor(() => expect(text('theme')).toBe('dark'));
    await u.click(screen.getByRole('button', { name: 'save' }));
    await waitFor(() => expect(text('theme')).toBe('light'));
    expect(text('locale')).toBe('en');
    expect(m.patch).toHaveBeenCalledWith('/api/v1/account/profile', {
      theme: 'light',
      locale: 'en',
    });
  });

  it('rolls back and tells the user when the server rejects it', async () => {
    const u = userEvent.setup();
    let reject!: (e: Error) => void;
    m.patch.mockReturnValue(new Promise((_r, rej) => (reject = rej)));
    renderApp(me(user()));
    await waitFor(() => expect(text('theme')).toBe('dark'));
    await u.click(screen.getByRole('button', { name: 'save' }));
    await waitFor(() => expect(text('theme')).toBe('light')); // optimistic
    await act(async () => reject(new Error('boom')));
    await waitFor(() => expect(text('theme')).toBe('dark'));
    expect(text('locale')).toBe('tr');
    expect(m.toastError).toHaveBeenCalledWith(
      expect.stringMatching(/Could not save your preference|kaydedilemedi/),
    );
  });
});
