import type { WebhookDeliveryStatus } from '@nexus/shared';

export type Tone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger';

/** Visual tone per delivery status (always paired with a text label: color is never the only cue). */
export const DELIVERY_STATUS_TONE: Record<WebhookDeliveryStatus, Tone> = {
  pending: 'neutral',
  retrying: 'warning',
  succeeded: 'success',
  failed: 'danger',
  dead: 'danger',
};

/** A delivery can be redelivered manually unless it already succeeded. */
export function canRetryDelivery(status: WebhookDeliveryStatus): boolean {
  return status !== 'succeeded';
}

/** HTTP status class for a response code: 2xx is success, everything else is a failure. */
export function responseTone(status: number | null): Tone {
  if (status === null) return 'danger';
  if (status >= 200 && status < 300) return 'success';
  if (status >= 300 && status < 500) return 'warning';
  return 'danger';
}

/** "120 ms" / "1.4 s"; null for unknown durations. */
export function formatLatency(ms: number | null): string | null {
  if (ms === null || !Number.isFinite(ms)) return null;
  if (ms < 1000) return `${Math.round(ms)} ms`;
  return `${(ms / 1000).toFixed(ms < 10_000 ? 1 : 0)} s`;
}

/** Pretty-printed JSON for payload / metadata viewers. */
export function prettyJson(value: unknown): string {
  try {
    return JSON.stringify(value, null, 2) ?? '';
  } catch {
    return String(value);
  }
}
