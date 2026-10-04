import { DOMAIN_EVENT_TYPES, WEBHOOK_DELIVERY_STATUSES } from '@nexus/shared';
import type { webhooksContract } from '@nexus/shared/contracts';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '@/lib/i18n/provider';
import {
  DeliveryDetailDialog,
  DeliveryStatusBadge,
  ResponseCode,
} from '../webhooks/delivery-status';
import { EventsPicker } from '../webhooks/events-picker';
import { EndpointStatus, WebhooksSettings } from '../webhooks/webhooks-settings';
import { cacheDump, http, page, renderWithProviders, session } from './harness';

vi.mock('@/lib/api/client', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  http: (await import('./harness')).http,
}));
vi.mock('@/lib/org/org-provider', async () => (await import('./harness')).orgProviderMock);
vi.mock('@/lib/auth/auth-provider', async () => (await import('./harness')).authProviderMock);
const push = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push, replace: vi.fn() }),
  usePathname: () => '/acme/settings/webhooks',
  useSearchParams: () => new URLSearchParams(),
}));
const toastInfo = vi.fn();
const toastError = vi.fn();
const toastSuccess = vi.fn();
vi.mock('@/components/ui/toast', () => ({
  toast: {
    info: (...a: unknown[]) => toastInfo(...a),
    error: (...a: unknown[]) => toastError(...a),
    success: (...a: unknown[]) => toastSuccess(...a),
  },
}));

const ENDPOINT_ID = '0190a3b4-0000-7000-8000-000000000201';
const SECRET = 'whsec_ONE-TIME-SIGNING-SECRET-abcdefghijklmnop';

function PickerHarness({
  initial = [],
  allowWildcard = true,
}: {
  initial?: string[];
  allowWildcard?: boolean;
}) {
  const [value, setValue] = useState<string[]>(initial);
  return (
    <I18nProvider initialLocale="en">
      <EventsPicker
        legend="Events"
        value={value}
        onChange={setValue}
        allowWildcard={allowWildcard}
      />
      <output data-testid="value">{JSON.stringify(value)}</output>
    </I18nProvider>
  );
}
const value = () => JSON.parse(screen.getByTestId('value').textContent!) as string[];

describe('EventsPicker', { timeout: 30_000 }, () => {
  it('selects groups, single events and everything; tri-state group headers', async () => {
    const user = userEvent.setup();
    render(<PickerHarness />);
    expect(screen.getByText('No events selected')).toBeInTheDocument();
    await user.click(screen.getByRole('checkbox', { name: 'All Issues events' }));
    expect(value()).toEqual(DOMAIN_EVENT_TYPES.filter((e) => e.startsWith('issue.')));
    expect(screen.getByText('5 events selected')).toBeInTheDocument();
    await user.click(screen.getByRole('checkbox', { name: 'issue.deleted' }));
    expect(screen.getByRole('checkbox', { name: 'All Issues events' })).toHaveAttribute(
      'aria-checked',
      'mixed',
    );
    await user.click(screen.getByRole('checkbox', { name: 'team.created' }));
    expect(value()).toEqual([
      'issue.created',
      'issue.updated',
      'issue.archived',
      'issue.restored',
      'team.created',
    ]);
    await user.click(screen.getByRole('button', { name: 'Select all' }));
    expect(value()).toEqual([...DOMAIN_EVENT_TYPES]);
    await user.click(screen.getByRole('button', { name: 'Clear' }));
    expect(value()).toEqual([]);
  });

  it('wildcard mode subscribes to every (future) event type', async () => {
    const user = userEvent.setup();
    render(<PickerHarness />);
    await user.click(
      screen.getByRole('radio', { name: 'All events (including future event types)' }),
    );
    expect(value()).toEqual(['*']);
    expect(screen.queryByRole('checkbox', { name: 'issue.created' })).toBeNull();
    expect(screen.getByText(/delivered automatically/)).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'Selected events' }));
    expect(value()).toEqual([]);
  });

  it('integrations cannot use the wildcard', () => {
    render(<PickerHarness allowWildcard={false} />);
    expect(screen.queryByRole('radio')).toBeNull();
  });
});

const delivery = (over: Partial<webhooksContract.WebhookDeliveryDetail> = {}) =>
  ({
    id: '0190a3b4-0000-7000-8000-000000000301',
    endpointId: ENDPOINT_ID,
    eventId: '0190a3b4-0000-7000-8000-000000000302',
    eventType: 'ping',
    status: 'failed',
    attemptCount: 1,
    nextAttemptAt: null,
    lastAttemptAt: '2026-10-01T10:00:00.000Z',
    lastResponseStatus: 500,
    lastError: 'HTTP 500',
    createdAt: '2026-10-01T10:00:00.000Z',
    updatedAt: '2026-10-01T10:00:00.000Z',
    payload: { id: 'evt', type: 'ping', data: { message: 'hello' } },
    attempts: [
      {
        id: '0190a3b4-0000-7000-8000-000000000303',
        attemptNumber: 1,
        requestHeaders: { 'nexus-signature': '[REDACTED]' },
        responseStatus: 500,
        responseHeaders: null,
        responseBodyExcerpt: 'Internal oops',
        error: 'Endpoint answered 500',
        durationMs: 1234,
        manual: true,
        createdAt: '2026-10-01T10:00:00.000Z',
      },
    ],
    ...over,
  }) as webhooksContract.WebhookDeliveryDetail;

describe('delivery status rendering', { timeout: 30_000 }, () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders a text label for every status and HTTP codes', () => {
    render(
      <I18nProvider initialLocale="en">
        {WEBHOOK_DELIVERY_STATUSES.map((s) => (
          <DeliveryStatusBadge key={s} status={s} />
        ))}
        <ResponseCode status={204} />
        <ResponseCode status={null} />
      </I18nProvider>,
    );
    for (const label of ['Pending', 'Retrying', 'Succeeded', 'Failed', 'Gave up'])
      expect(screen.getByText(label)).toBeInTheDocument();
    expect(screen.getByText('HTTP 204')).toBeInTheDocument();
    expect(screen.getByText('No response')).toBeInTheDocument();
  });

  it('shows payload and attempts (status, latency, error) and retries failed deliveries', async () => {
    const user = userEvent.setup();
    http.post.mockResolvedValue({
      data: delivery({ status: 'succeeded', lastResponseStatus: 200, attemptCount: 2 }),
    });
    renderWithProviders(
      <DeliveryDetailDialog
        webhookId={ENDPOINT_ID}
        deliveryId={null}
        initial={delivery()}
        onClose={() => {}}
      />,
    );
    const dialog = screen.getByRole('dialog', { name: 'Delivery' });
    expect(within(dialog).getAllByText('Failed').length).toBeGreaterThan(0);
    expect(within(dialog).getByText('Attempt 1')).toBeInTheDocument();
    expect(within(dialog).getAllByText('HTTP 500').length).toBeGreaterThan(0);
    expect(within(dialog).getByText('Latency 1.2 s')).toBeInTheDocument();
    expect(within(dialog).getByText(/Endpoint answered 500/)).toBeInTheDocument();
    expect(within(dialog).getByRole('region', { name: 'Request payload' })).toHaveTextContent(
      '"message": "hello"',
    );
    await user.click(within(dialog).getByRole('button', { name: 'Redeliver now' }));
    expect(http.post).toHaveBeenCalledWith(
      expect.stringMatching(/\/webhooks\/.+\/deliveries\/.+\/retry$/),
    );
    await waitFor(() => expect(within(dialog).getAllByText('Succeeded').length).toBeGreaterThan(0));
    expect(within(dialog).queryByRole('button', { name: 'Redeliver now' })).toBeNull();
    expect(toastSuccess).toHaveBeenCalledWith('Delivery succeeded');
  });

  it('handles a 409 on retry (already succeeded / in progress) with an info toast', async () => {
    const user = userEvent.setup();
    const { ApiError } = await import('@/lib/api/client');
    http.post.mockRejectedValue(new ApiError(409, 'conflict', 'This delivery already succeeded'));
    renderWithProviders(
      <DeliveryDetailDialog
        webhookId={ENDPOINT_ID}
        deliveryId={null}
        initial={delivery()}
        onClose={() => {}}
      />,
    );
    await user.click(screen.getByRole('button', { name: 'Redeliver now' }));
    await waitFor(() => expect(toastInfo).toHaveBeenCalledWith('This delivery already succeeded'));
    expect(toastError).not.toHaveBeenCalled();
  });
});

describe('endpoint health wording', () => {
  const endpoint = (over: Partial<webhooksContract.WebhookEndpoint>) =>
    ({
      id: ENDPOINT_ID,
      url: 'https://example.com/hook',
      description: null,
      events: ['*'],
      enabled: true,
      disabledReason: null,
      consecutiveFailures: 0,
      secretPrefix: 'whsec_ONE',
      createdBy: null,
      createdAt: '2026-10-01T10:00:00.000Z',
      updatedAt: '2026-10-01T10:00:00.000Z',
      ...over,
    }) as webhooksContract.WebhookEndpoint;

  it('counts failed attempts in a row (the server counts attempts, not deliveries)', () => {
    render(
      <I18nProvider initialLocale="en">
        <EndpointStatus endpoint={endpoint({ consecutiveFailures: 1 })} />
        <EndpointStatus endpoint={endpoint({ consecutiveFailures: 7 })} />
      </I18nProvider>,
    );
    expect(screen.getByText('1 failed attempt in a row')).toBeInTheDocument();
    expect(screen.getByText('7 failed attempts in a row')).toBeInTheDocument();
    expect(screen.queryByText(/failed deliver/)).toBeNull();
  });

  it('says so in Turkish too', () => {
    render(
      <I18nProvider initialLocale="tr">
        <EndpointStatus endpoint={endpoint({ consecutiveFailures: 3 })} />
      </I18nProvider>,
    );
    expect(screen.getByText('Art arda 3 başarısız deneme')).toBeInTheDocument();
  });
});

describe('webhook creation', { timeout: 30_000 }, () => {
  beforeEach(() => {
    vi.clearAllMocks();
    session.role = 'admin';
  });

  it('shows the signing secret once, then drops it and opens the endpoint', async () => {
    const user = userEvent.setup();
    http.get.mockResolvedValue(page([]));
    http.post.mockImplementation(async (_p: string, body: { url: string; events: string[] }) => ({
      data: {
        id: ENDPOINT_ID,
        url: body.url,
        description: null,
        events: body.events,
        enabled: true,
        disabledReason: null,
        consecutiveFailures: 0,
        secretPrefix: 'whsec_ONE',
        createdBy: null,
        createdAt: '2026-10-01T10:00:00.000Z',
        updatedAt: '2026-10-01T10:00:00.000Z',
        secret: SECRET,
      },
    }));
    const { queryClient } = renderWithProviders(<WebhooksSettings />);
    await user.click(await screen.findByRole('button', { name: 'Add endpoint' }));
    const dialog = screen.getByRole('dialog', { name: 'Add endpoint' });
    await user.type(within(dialog).getByLabelText(/^Endpoint URL/), 'https://example.com/hook');
    await user.click(within(dialog).getByRole('button', { name: 'Add endpoint' }));
    // No events selected yet: validated client-side.
    expect(within(dialog).getByText('Select at least one event')).toBeInTheDocument();
    expect(http.post).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole('checkbox', { name: 'All Members events' }));
    await user.click(within(dialog).getByRole('button', { name: 'Add endpoint' }));
    expect(http.post.mock.calls[0]![1]).toEqual({
      url: 'https://example.com/hook',
      events: ['member.joined', 'member.removed', 'member.role_changed'],
      description: null,
      enabled: true,
    });
    const reveal = await screen.findByRole('dialog', { name: 'Webhook signing secret' });
    expect(within(reveal).getByLabelText('Signing secret')).toHaveValue(SECRET);
    await user.click(within(reveal).getByRole('button', { name: 'I have copied it' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(push).toHaveBeenCalledWith(`/acme/settings/webhooks/${ENDPOINT_ID}`);
    expect(document.body.innerHTML).not.toContain(SECRET);
    expect(cacheDump(queryClient)).not.toContain(SECRET);
  });

  it('members get a "No access" page without calling the API', () => {
    session.role = 'member';
    renderWithProviders(<WebhooksSettings />);
    expect(screen.getByRole('heading', { level: 1, name: 'Webhooks' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'No access' })).toBeInTheDocument();
    expect(http.get).not.toHaveBeenCalled();
  });
});
