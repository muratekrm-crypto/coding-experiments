import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const members = {
  data: undefined as unknown,
  isLoading: true,
  isSuccess: false,
  isError: false,
};
vi.mock('@/lib/api/org-data', () => ({
  useMembers: () => members,
  useTeams: () => ({ data: [], isLoading: false }),
}));
vi.mock('@/lib/org/org-provider', () => ({ useOrgId: () => 'org-1' }));

const { localTime, usePerson } = await import('@/lib/api/people');

afterEach(cleanup);

const ADA = '00000000-0000-4000-8000-0000000000a1';
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
);

describe('usePerson', () => {
  it('is loading until the member list arrives, then finds the member', () => {
    Object.assign(members, { data: undefined, isLoading: true, isSuccess: false });
    expect(renderHook(() => usePerson(ADA), { wrapper }).result.current).toMatchObject({
      isLoading: true,
      notFound: false,
    });
    Object.assign(members, {
      data: [{ userId: ADA, name: 'Ada', email: null, avatarUrl: null, role: 'member' }],
      isLoading: false,
      isSuccess: true,
    });
    const found = renderHook(() => usePerson(ADA), { wrapper }).result.current;
    expect(found.member?.name).toBe('Ada');
    expect(found.notFound).toBe(false);
  });

  it('reports not found for non-members and malformed ids (no request needed)', () => {
    Object.assign(members, { data: [], isLoading: false, isSuccess: true });
    expect(renderHook(() => usePerson(ADA), { wrapper }).result.current.notFound).toBe(true);
    Object.assign(members, { data: undefined, isLoading: true, isSuccess: false });
    const bad = renderHook(() => usePerson('../../etc'), { wrapper }).result.current;
    expect(bad).toMatchObject({ notFound: true, isLoading: false });
  });
});

describe('localTime', () => {
  const now = new Date('2026-10-04T12:05:00Z');
  it('formats the time in the given zone', () => {
    expect(localTime('Europe/Istanbul', 'en', now)).toMatch(/^3:05\sPM$/); // ICU may use U+202F
    expect(localTime('UTC', 'tr', now)).toBe('12:05');
  });
  it('returns null for unknown zones', () => {
    expect(localTime('Mars/Olympus', 'en', now)).toBeNull();
  });
});
