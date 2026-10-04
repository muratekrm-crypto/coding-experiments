import { trace, TraceFlags } from '@opentelemetry/api';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { traceMixin } from './logger';
import { currentTraceId, withSpan } from './tracing';

afterEach(() => vi.restoreAllMocks());

describe('tracing', () => {
  it('withSpan passes results and errors through (no SDK registered: no-op spans)', async () => {
    await expect(withSpan('ok', { a: 1 }, async () => 42)).resolves.toBe(42);
    const boom = new Error('boom');
    await expect(
      withSpan('fails', {}, async () => {
        throw boom;
      }),
    ).rejects.toBe(boom);
  });

  it('logs carry the active trace id, and nothing when no span is recording', () => {
    expect(currentTraceId()).toBeUndefined();
    expect(traceMixin()).toEqual({});
    const traceId = '4bf92f3577b34da6a3ce929d0e0e4736';
    vi.spyOn(trace, 'getActiveSpan').mockReturnValue(
      trace.wrapSpanContext({
        traceId,
        spanId: '00f067aa0ba902b7',
        traceFlags: TraceFlags.SAMPLED,
      }),
    );
    expect(currentTraceId()).toBe(traceId);
    expect(traceMixin()).toEqual({ traceId });
  });

  it('ignores the all-zero invalid trace id', () => {
    vi.spyOn(trace, 'getActiveSpan').mockReturnValue(
      trace.wrapSpanContext({
        traceId: '00000000000000000000000000000000',
        spanId: '0000000000000000',
        traceFlags: TraceFlags.NONE,
      }),
    );
    expect(traceMixin()).toEqual({});
  });
});
