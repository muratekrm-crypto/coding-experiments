import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { docKeys, useDocumentRealtime } from '../docs';

/**
 * Bug hunt round 4: a page whose room is revoked (removed from its private space, page moved
 * into one) must stop showing the last copy; it used to stay on screen until a reload.
 */
const ORG = '00000000-0000-4000-8000-0000000000aa';
const DOC = '00000000-0000-4000-8000-0000000000d1';

const rt = vi.hoisted(() => ({
  events: new Map<string, (event: unknown) => void>(),
  revoked: new Map<string, () => void>(),
}));
vi.mock('@/lib/org/org-provider', () => ({ useOrgId: () => ORG }));
vi.mock('@/lib/realtime/provider', () => ({
  useRealtimeRoom: (room: string | null, handler: (event: unknown) => void) => {
    if (room) rt.events.set(room, handler);
  },
  useRoomRevoked: (room: string | null, onRevoked: () => void) => {
    if (room) rt.revoked.set(room, onRevoked);
  },
}));

function Page({ fetchDoc, onDeleted }: { fetchDoc: () => Promise<string>; onDeleted: () => void }) {
  useDocumentRealtime(DOC, onDeleted);
  const doc = useQuery({ queryKey: docKeys.doc(ORG, DOC), queryFn: fetchDoc });
  if (doc.isPending) return <p>loading</p>;
  return <p>{doc.data ?? `error: ${(doc.error as Error).message}`}</p>;
}

describe('useDocumentRealtime', () => {
  beforeEach(() => {
    rt.events.clear();
    rt.revoked.clear();
  });

  it('a revoked page room forgets the cached copy and asks again', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const fetchDoc = vi
      .fn<() => Promise<string>>()
      .mockResolvedValueOnce('Salary bands')
      .mockRejectedValueOnce(new Error('not found'));
    render(
      <QueryClientProvider client={qc}>
        <Page fetchDoc={fetchDoc} onDeleted={vi.fn()} />
      </QueryClientProvider>,
    );
    expect(await screen.findByText('Salary bands')).toBeInTheDocument();
    act(() => rt.revoked.get(`doc:${DOC}`)!());
    expect(await screen.findByText('error: not found')).toBeInTheDocument();
    expect(screen.queryByText('Salary bands')).toBeNull();
    expect(fetchDoc).toHaveBeenCalledTimes(2);
  });

  it('a deleted page calls onDeleted', () => {
    const qc = new QueryClient();
    const onDeleted = vi.fn();
    render(
      <QueryClientProvider client={qc}>
        <Page fetchDoc={async () => 'x'} onDeleted={onDeleted} />
      </QueryClientProvider>,
    );
    act(() => rt.events.get(`doc:${DOC}`)!({ type: 'document.deleted', data: {} }));
    expect(onDeleted).toHaveBeenCalledOnce();
  });
});
